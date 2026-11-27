"""
Smart Intel Financial Fraud Detection System
Model Loader, Contextual Behavioural Scoring & Explainability Engine
"""

import json
import os
import sys
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import xgboost as xgb

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
SCRIPTS_DIR = os.path.join(CURRENT_DIR, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from preprocess_data import (
    CATEGORICAL_FEATURES,
    NUMERIC_FEATURES,
    build_single_transaction_row,
)


FEATURE_DISPLAY_NAMES = {
    "amount": "Transaction Amount",
    "log_amount": "Log Transaction Amount",
    "hour": "Hour of Day",
    "day_of_week": "Day of Week",
    "is_weekend": "Weekend Activity",
    "is_night": "Late-Night Window (23:00-04:59)",
    "hour_sin": "Time-of-Day Cycle (Sin)",
    "hour_cos": "Time-of-Day Cycle (Cos)",
    "is_high_risk_method_transfer": "Bank Wire Transfer Indicator",
    "is_atm_cashout": "ATM Cashout Indicator",
    "cust_prior_txn_count": "Customer Prior Transaction Count",
    "cust_has_history": "Sufficient Customer History Flag",
    "cust_avg_amount": "Customer Historical Average Spend",
    "cust_std_amount": "Customer Spend Variability",
    "amount_to_cust_avg_ratio": "Amount vs Customer Average Ratio",
    "amount_zscore_cust": "Spend Deviation Z-Score",
    "cust_txn_freq_24h": "24-Hour Transaction Velocity",
    "hours_since_last_txn": "Hours Since Previous Transaction",
    "is_new_location": "New Location for Customer",
    "is_new_device": "New Device for Customer",
    "is_new_merchant_cat": "New Merchant Category for Customer",
    "is_new_payment_method": "New Payment Method for Customer",
    "behaviour_novelty_count": "Combined Behavioural Novelty Signals",
    "merchant_category": "Merchant Category",
    "transaction_type": "Transaction Type",
    "payment_method": "Payment Method",
    "device_type": "Device Type",
    "location": "Location",
    "merchant_name": "Merchant Name",
}


class FraudPredictorService:
    """Loads persisted ML artifacts and performs explainable fraud inference."""

    def __init__(self, models_dir: Optional[str] = None):
        if models_dir is None:
            models_dir = os.path.join(CURRENT_DIR, "models")
        self.models_dir = models_dir

        self.preprocessor = joblib.load(os.path.join(models_dir, "preprocessor.joblib"))
        self.best_model = joblib.load(os.path.join(models_dir, "best_supervised_model.joblib"))
        self.lr_model = joblib.load(os.path.join(models_dir, "logistic_regression.joblib"))
        self.rf_model = joblib.load(os.path.join(models_dir, "random_forest.joblib"))
        self.xgb_model = joblib.load(os.path.join(models_dir, "xgboost.joblib"))
        self.iso_model = joblib.load(os.path.join(models_dir, "isolation_forest.joblib"))

        with open(os.path.join(models_dir, "feature_names.json"), "r", encoding="utf-8") as f:
            self.feature_names: List[str] = json.load(f)

        with open(os.path.join(models_dir, "model_comparison.json"), "r", encoding="utf-8") as f:
            self.model_comparison: Dict[str, Any] = json.load(f)

        with open(os.path.join(models_dir, "train_feature_means.json"), "r", encoding="utf-8") as f:
            self.train_feature_means: np.ndarray = np.array(json.load(f), dtype=float)

        with open(os.path.join(models_dir, "isolation_forest_stats.json"), "r", encoding="utf-8") as f:
            self.iso_stats: Dict[str, Any] = json.load(f)

        self.primary_model_name: str = self.model_comparison.get("selected_primary_model", "Random Forest")

    def _normalize_iso_score(self, raw_anomaly: float) -> float:
        """Map Isolation Forest raw negative decision function to a 0-100 anomaly index."""
        low = self.iso_stats.get("p5", -0.2)
        high = self.iso_stats.get("p99", 0.2)
        if high <= low:
            return 50.0
        scaled = (raw_anomaly - low) / (high - low) * 100.0
        return round(float(np.clip(scaled, 0.0, 100.0)), 2)

    def _compute_rf_tree_contributions(self, rf_model: Any, x_row: np.ndarray) -> np.ndarray:
        """
        Compute exact Saabas / TreeInterpreter local feature contributions for RandomForestClassifier
        in probability space for class 1 (fraud).
        """
        n_features = x_row.shape[0]
        total_contribs = np.zeros(n_features, dtype=float)
        n_trees = len(rf_model.estimators_)

        for est in rf_model.estimators_:
            tree = est.tree_
            node = 0
            # Value shape in sklearn DecisionTreeClassifier: (n_nodes, 1, 2)
            node_vals = tree.value[node][0]
            parent_prob = float(node_vals[1] / max(np.sum(node_vals), 1e-9))

            while tree.children_left[node] != tree.children_right[node]:
                feat_idx = int(tree.feature[node])
                thresh = float(tree.threshold[node])
                if x_row[feat_idx] <= thresh:
                    next_node = int(tree.children_left[node])
                else:
                    next_node = int(tree.children_right[node])

                child_vals = tree.value[next_node][0]
                child_prob = float(child_vals[1] / max(np.sum(child_vals), 1e-9))
                total_contribs[feat_idx] += (child_prob - parent_prob)
                parent_prob = child_prob
                node = next_node

        return total_contribs / max(n_trees, 1)

    def _compute_xgb_shap_contributions(self, x_vec: np.ndarray) -> np.ndarray:
        """Compute exact TreeSHAP values using XGBoost's native pred_contribs=True."""
        dmat = xgb.DMatrix(x_vec)
        contribs = self.xgb_model.get_booster().predict(dmat, pred_contribs=True)
        # Last column is bias/expected value
        return contribs[0][:-1]

    def _compute_lr_contributions(self, x_row: np.ndarray) -> np.ndarray:
        """Compute exact linear SHAP-style feature contributions in log-odds space."""
        return self.lr_model.coef_[0] * (x_row - self.train_feature_means)

    def _compute_local_explanations(
        self,
        x_vec: np.ndarray,
        row_df: Any,
        behaviour: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Compute local feature attributions and aggregate one-hot columns back to parent features."""
        x_row = x_vec[0]
        if self.primary_model_name == "Random Forest":
            raw_contribs = self._compute_rf_tree_contributions(self.rf_model, x_row)
            method_name = "Tree Path Feature Contributions (Random Forest)"
        elif self.primary_model_name == "XGBoost":
            raw_contribs = self._compute_xgb_shap_contributions(x_vec)
            method_name = "Exact TreeSHAP (XGBoost)"
        else:
            raw_contribs = self._compute_lr_contributions(x_row)
            method_name = "Linear SHAP Attribution (Logistic Regression)"

        # Also compute XGBoost TreeSHAP as supplementary SHAP attribution
        xgb_shap = self._compute_xgb_shap_contributions(x_vec)

        # Group one-hot encoded categorical features into their parent feature
        grouped: Dict[str, float] = {}
        grouped_shap: Dict[str, float] = {}
        for idx, fname in enumerate(self.feature_names):
            parent = fname.split("=", 1)[0] if "=" in fname else fname
            grouped[parent] = grouped.get(parent, 0.0) + float(raw_contribs[idx])
            grouped_shap[parent] = grouped_shap.get(parent, 0.0) + float(xgb_shap[idx])

        # Merge redundant temporal encodings for cleaner analyst presentation
        row_dict = row_df.iloc[0].to_dict()
        skip_technical = {"hour_sin", "hour_cos", "log_amount"}
        if "hour_sin" in grouped or "hour_cos" in grouped:
            grouped["hour"] = grouped.get("hour", 0.0) + grouped.get("hour_sin", 0.0) + grouped.get("hour_cos", 0.0)
            grouped_shap["hour"] = grouped_shap.get("hour", 0.0) + grouped_shap.get("hour_sin", 0.0) + grouped_shap.get("hour_cos", 0.0)
        if "log_amount" in grouped:
            grouped["amount"] = grouped.get("amount", 0.0) + grouped.get("log_amount", 0.0)
            grouped_shap["amount"] = grouped_shap.get("amount", 0.0) + grouped_shap.get("log_amount", 0.0)

        factors = []
        for feat, val in grouped.items():
            if feat in skip_technical:
                continue
            # Do not surface customer-history-dependent ratios if there is zero history
            if behaviour["prior_transaction_count"] == 0 and feat in {
                "cust_avg_amount",
                "cust_std_amount",
                "amount_to_cust_avg_ratio",
                "amount_zscore_cust",
                "hours_since_last_txn",
                "is_new_location",
                "is_new_device",
                "is_new_merchant_cat",
                "is_new_payment_method",
                "behaviour_novelty_count",
            }:
                continue

            raw_val = row_dict.get(feat)
            if isinstance(raw_val, float) and np.isnan(raw_val):
                display_val = "Unavailable"
            elif isinstance(raw_val, float):
                display_val = f"{raw_val:.2f}" if feat not in {"hour", "cust_prior_txn_count", "cust_txn_freq_24h"} else f"{int(round(raw_val))}"
            else:
                display_val = str(raw_val)

            direction = "INCREASES_RISK" if val >= 0 else "DECREASES_RISK"
            factors.append(
                {
                    "feature": feat,
                    "display_name": FEATURE_DISPLAY_NAMES.get(feat, feat),
                    "value": display_val,
                    "contribution": round(float(val), 4),
                    "shap_log_odds_xgb": round(float(grouped_shap.get(feat, 0.0)), 4),
                    "direction": direction,
                }
            )

        factors.sort(key=lambda item: abs(item["contribution"]), reverse=True)
        return {
            "explainability_method": method_name,
            "top_factors": factors[:8],
            "risk_increasing_factors": [f for f in factors if f["contribution"] > 0.005][:5],
            "risk_mitigating_factors": [f for f in factors if f["contribution"] < -0.005][:4],
        }

    def _compute_contextual_adjustment(
        self,
        txn: Dict[str, Any],
        behaviour: Dict[str, Any],
        ml_prob: float,
    ) -> Dict[str, Any]:
        """
        Apply contextual customer behaviour calibration.
        A single new location, device, or high spend does NOT automatically trigger high risk
        (e.g., travelling customer making a daytime retail/travel purchase).
        """
        adjustment = 0.0
        context_notes: List[str] = []

        prior_cnt = behaviour["prior_transaction_count"]
        category = str(txn.get("merchant_category") or "")
        amt_ratio = behaviour.get("amount_to_avg_ratio")
        novelty_count = (
            int(behaviour["is_new_location"])
            + int(behaviour["is_new_device"])
            + int(behaviour["is_new_merchant_category"])
            + int(behaviour["is_new_payment_method"])
        )

        # Extract hour from transaction_time
        hour = None
        try:
            import pandas as pd
            hour = int(pd.Timestamp(txn.get("transaction_time")).hour)
        except Exception:
            pass

        is_night = hour is not None and (hour >= 23 or hour <= 4)

        if prior_cnt == 0:
            context_notes.append(
                "Insufficient customer history (0 prior transactions); risk assessment is based on transaction-level ML features without fabricated baseline."
            )
        elif not behaviour["has_sufficient_history"]:
            context_notes.append(
                f"Limited customer history ({prior_cnt} prior transaction(s)); behavioural deviations are weighted conservatively."
            )
        else:
            # Travel / single-novelty mitigation
            if behaviour["is_new_location"] and novelty_count == 1 and not is_night and (amt_ratio is not None and amt_ratio <= 2.5):
                adjustment -= 6.0
                context_notes.append(
                    "New location observed, but transaction amount, device, and daytime timing align with historical behaviour (possible travel)."
                )
            elif category.lower() == "travel" and behaviour["is_new_location"] and not behaviour["is_new_device"] and not is_night:
                adjustment -= 5.0
                context_notes.append(
                    "Travel-category purchase in a new location on a recognized device during normal hours reduces travel-anomaly concern."
                )

            # Corroborated multi-signal escalation
            if amt_ratio is not None and amt_ratio >= 5.0 and (is_night or novelty_count >= 2):
                adjustment += 10.0
                context_notes.append(
                    f"Transaction amount is {amt_ratio:.1f}x customer average combined with off-hours or multiple novel behavioural signals."
                )
            elif novelty_count >= 3 and ml_prob >= 0.35:
                adjustment += 7.0
                context_notes.append(
                    "Multiple simultaneous behavioural shifts (location, device, category/method) corroborate elevated ML risk."
                )

            if behaviour["transactions_last_24h"] >= 5:
                adjustment += 5.0
                context_notes.append(
                    f"Elevated short-term velocity: {behaviour['transactions_last_24h']} transactions recorded in the past 24 hours."
                )

        return {
            "adjustment_points": round(adjustment, 2),
            "context_notes": context_notes,
        }

    def predict(
        self,
        transaction: Dict[str, Any],
        customer_history: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """Score a transaction using the trained ML models, anomaly detector, and customer context."""
        row_df, behaviour = build_single_transaction_row(transaction, customer_history)
        feature_cols = NUMERIC_FEATURES + CATEGORICAL_FEATURES
        X_vec = self.preprocessor.transform(row_df[feature_cols])

        # 1. Supervised model probabilities (genuine probability estimates)
        primary_prob = float(self.best_model.predict_proba(X_vec)[0][1])
        lr_prob = float(self.lr_model.predict_proba(X_vec)[0][1])
        rf_prob = float(self.rf_model.predict_proba(X_vec)[0][1])
        xgb_prob = float(self.xgb_model.predict_proba(X_vec)[0][1])

        predicted_class = 1 if primary_prob >= 0.5 else 0
        model_confidence = round(float(max(primary_prob, 1.0 - primary_prob)), 4)

        # 2. Isolation Forest anomaly detection
        iso_raw = float(-self.iso_model.decision_function(X_vec)[0])
        iso_anomaly_index = self._normalize_iso_score(iso_raw)
        iso_is_anomaly = bool(self.iso_model.predict(X_vec)[0] == -1)

        # 3. Contextual customer behaviour calibration
        context = self._compute_contextual_adjustment(transaction, behaviour, primary_prob)

        # 4. Composite Risk Score (0 - 100) — explicitly NOT a probability
        raw_composite = (
            (primary_prob * 100.0) * 0.78
            + iso_anomaly_index * 0.22
            + context["adjustment_points"]
        )
        risk_score = round(float(np.clip(raw_composite, 1.0, 99.9)), 2)

        if risk_score < 30.0:
            risk_level = "LOW"
        elif risk_score < 60.0:
            risk_level = "MEDIUM"
        elif risk_score < 80.0:
            risk_level = "HIGH"
        else:
            risk_level = "CRITICAL"

        # 5. Explainability
        explanation_data = self._compute_local_explanations(X_vec, row_df, behaviour)

        # Build concise analyst-friendly indicators & explanation summary
        indicators: List[str] = []
        amount_val = float(row_df["amount"].iloc[0]) if not np.isnan(row_df["amount"].iloc[0]) else 0.0
        is_night = bool(row_df["is_night"].iloc[0] == 1.0)

        if primary_prob >= 0.5:
            indicators.append(f"ML Fraud Signal ({self.primary_model_name})")
        if iso_is_anomaly:
            indicators.append("Isolation Forest Anomaly")
        if amount_val > 2000:
            indicators.append("High Transaction Amount")
        if is_night:
            indicators.append("Off-Hours Activity")
        if str(transaction.get("payment_method", "")).lower() == "bank wire":
            indicators.append("Irreversible Wire Method")
        if behaviour["has_sufficient_history"] and (behaviour.get("amount_to_avg_ratio") or 1.0) >= 3.0:
            indicators.append(f"Spend {behaviour['amount_to_avg_ratio']:.1f}x Above Avg")
        if behaviour["has_sufficient_history"] and behaviour["is_new_location"] and behaviour["is_new_device"]:
            indicators.append("New Location & Device")
        if not behaviour["has_sufficient_history"]:
            indicators.append(
                "No Customer History" if behaviour["prior_transaction_count"] == 0 else "Limited History"
            )
        if not indicators:
            indicators.append("Normal Behavioural Pattern")

        top_risk_names = [
            f"{f['display_name']} ({f['value']})"
            for f in explanation_data["risk_increasing_factors"][:3]
        ]
        summary_parts = [
            f"{self.primary_model_name} estimated fraud probability: {primary_prob * 100:.1f}% "
            f"(model confidence: {model_confidence * 100:.1f}%).",
            f"Composite Risk Index: {risk_score:.1f}/100 ({risk_level}) combining supervised ML probability, "
            f"Isolation Forest anomaly index ({iso_anomaly_index:.1f}/100), and customer behavioural context.",
        ]
        if top_risk_names:
            summary_parts.append("Key risk-increasing drivers: " + ", ".join(top_risk_names) + ".")
        if context["context_notes"]:
            summary_parts.extend(context["context_notes"])

        return {
            "predicted_fraud_class": predicted_class,
            "predicted_label": "FRAUD" if predicted_class == 1 else "GENUINE",
            "fraud_probability": round(primary_prob, 4),
            "model_confidence": model_confidence,
            "primary_model": self.primary_model_name,
            "risk_score": risk_score,
            "risk_score_type": "COMPOSITE_RISK_INDEX",
            "risk_level": risk_level,
            "anomaly_detection": {
                "model": "Isolation Forest",
                "is_anomaly": iso_is_anomaly,
                "anomaly_index": iso_anomaly_index,
                "raw_score": round(iso_raw, 4),
            },
            "model_breakdown": {
                "logistic_regression_probability": round(lr_prob, 4),
                "random_forest_probability": round(rf_prob, 4),
                "xgboost_probability": round(xgb_prob, 4),
                "isolation_forest_anomaly": iso_is_anomaly,
            },
            "customer_behaviour": behaviour,
            "contextual_adjustment": context,
            "indicators": indicators,
            "explanation": {
                "method": explanation_data["explainability_method"],
                "summary": " ".join(summary_parts),
                "top_factors": explanation_data["top_factors"],
                "risk_increasing_factors": explanation_data["risk_increasing_factors"],
                "risk_mitigating_factors": explanation_data["risk_mitigating_factors"],
            },
        }
