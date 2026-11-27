"""
Smart Intel Financial Fraud Detection System
Data Cleaning, Preprocessing & Causal Behavioural Feature Engineering Module
"""

import json
import os
from typing import Dict, List, Optional, Tuple, Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


NUMERIC_FEATURES = [
    "amount",
    "log_amount",
    "hour",
    "day_of_week",
    "is_weekend",
    "is_night",
    "hour_sin",
    "hour_cos",
    "is_high_risk_method_transfer",
    "is_atm_cashout",
    "cust_prior_txn_count",
    "cust_has_history",
    "cust_avg_amount",
    "cust_std_amount",
    "amount_to_cust_avg_ratio",
    "amount_zscore_cust",
    "cust_txn_freq_24h",
    "hours_since_last_txn",
    "is_new_location",
    "is_new_device",
    "is_new_merchant_cat",
    "is_new_payment_method",
    "behaviour_novelty_count",
]

CATEGORICAL_FEATURES = [
    "merchant_category",
    "transaction_type",
    "payment_method",
    "device_type",
    "location",
    "merchant_name",
]

REQUIRED_RAW_COLUMNS = [
    "customer_id",
    "amount",
    "merchant_name",
    "merchant_category",
    "transaction_type",
    "payment_method",
    "device_type",
    "location",
    "transaction_time",
]


def clean_transactions_df(df: pd.DataFrame) -> pd.DataFrame:
    """Clean raw transaction records and standardize types without leaking target."""
    cleaned = df.copy()

    # Standardize string columns
    str_cols = [
        "customer_id",
        "customer_name",
        "merchant_name",
        "merchant_category",
        "transaction_type",
        "payment_method",
        "device_type",
        "location",
        "transaction_id",
    ]
    for col in str_cols:
        if col in cleaned.columns:
            cleaned[col] = cleaned[col].astype(str).str.strip()
            cleaned.loc[cleaned[col].isin(["", "nan", "None", "null", "NaN"]), col] = np.nan

    if "customer_id" in cleaned.columns:
        cleaned["customer_id"] = cleaned["customer_id"].fillna("UNKNOWN_CUSTOMER")

    # Numeric cleaning for amount
    if "amount" in cleaned.columns:
        cleaned["amount"] = pd.to_numeric(cleaned["amount"], errors="coerce")
        cleaned.loc[cleaned["amount"] <= 0, "amount"] = np.nan
    else:
        cleaned["amount"] = np.nan

    # Datetime parsing
    if "transaction_time" in cleaned.columns:
        cleaned["transaction_time"] = pd.to_datetime(cleaned["transaction_time"], errors="coerce")
    else:
        cleaned["transaction_time"] = pd.NaT

    # Fill missing timestamps with median or current timestamp if all missing
    if cleaned["transaction_time"].isna().any():
        valid_times = cleaned["transaction_time"].dropna()
        fallback_time = valid_times.median() if len(valid_times) > 0 else pd.Timestamp.now()
        cleaned["transaction_time"] = cleaned["transaction_time"].fillna(fallback_time)

    # Deduplicate by transaction_id if present
    if "transaction_id" in cleaned.columns:
        cleaned = cleaned.drop_duplicates(subset=["transaction_id"], keep="first")

    return cleaned


def _add_temporal_and_domain_features(df: pd.DataFrame) -> pd.DataFrame:
    """Engineer temporal and domain-level transaction features."""
    out = df.copy()
    dt = pd.to_datetime(out["transaction_time"])

    out["hour"] = dt.dt.hour.astype(float)
    out["day_of_week"] = dt.dt.dayofweek.astype(float)
    out["is_weekend"] = (out["day_of_week"] >= 5).astype(float)
    out["is_night"] = ((out["hour"] >= 23) | (out["hour"] <= 4)).astype(float)
    out["hour_sin"] = np.sin(2.0 * np.pi * out["hour"] / 24.0)
    out["hour_cos"] = np.cos(2.0 * np.pi * out["hour"] / 24.0)

    safe_amount = out["amount"].fillna(0.0).clip(lower=0.0)
    out["log_amount"] = np.log1p(safe_amount)

    txn_type = out.get("transaction_type", pd.Series("", index=out.index)).fillna("").str.lower()
    pay_method = out.get("payment_method", pd.Series("", index=out.index)).fillna("").str.lower()

    out["is_high_risk_method_transfer"] = (
        (txn_type == "transfer") & (pay_method == "bank wire")
    ).astype(float)
    out["is_atm_cashout"] = (pay_method == "atm").astype(float)

    return out


def compute_causal_behavioural_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Compute causal customer behaviour features sorted chronologically.
    Strictly uses transactions strictly prior to the current transaction for each customer.
    Prevents data leakage and target leakage.
    """
    out = _add_temporal_and_domain_features(df)
    out = out.sort_values("transaction_time").reset_index(drop=True)

    n = len(out)
    prior_counts = np.zeros(n, dtype=float)
    has_history = np.zeros(n, dtype=float)
    avg_amounts = np.full(n, np.nan, dtype=float)
    std_amounts = np.zeros(n, dtype=float)
    amount_ratios = np.ones(n, dtype=float)
    amount_zscores = np.zeros(n, dtype=float)
    freq_24h = np.zeros(n, dtype=float)
    hours_since_last = np.full(n, 168.0, dtype=float)
    new_loc = np.zeros(n, dtype=float)
    new_dev = np.zeros(n, dtype=float)
    new_cat = np.zeros(n, dtype=float)
    new_pm = np.zeros(n, dtype=float)

    # Track per-customer state chronologically
    cust_state: Dict[str, Dict[str, Any]] = {}

    times = out["transaction_time"].values
    cust_ids = out["customer_id"].fillna("UNKNOWN_CUSTOMER").values
    amounts = out["amount"].values
    locs = out["location"].fillna("Unknown").values
    devs = out["device_type"].fillna("Unknown").values
    cats = out["merchant_category"].fillna("Unknown").values
    pms = out["payment_method"].fillna("Unknown").values

    for idx in range(n):
        cid = cust_ids[idx]
        t_cur = pd.Timestamp(times[idx])
        amt = amounts[idx]
        loc = locs[idx]
        dev = devs[idx]
        cat = cats[idx]
        pm = pms[idx]

        state = cust_state.get(cid)
        if state is None:
            state = {
                "amounts": [],
                "times": [],
                "locations": set(),
                "devices": set(),
                "categories": set(),
                "payment_methods": set(),
            }
            cust_state[cid] = state

        p_count = len(state["amounts"])
        prior_counts[idx] = float(p_count)
        has_history[idx] = 1.0 if p_count >= 3 else 0.0

        if p_count > 0:
            prior_amts = np.array(state["amounts"], dtype=float)
            mean_amt = float(np.mean(prior_amts))
            std_amt = float(np.std(prior_amts)) if p_count >= 2 else 0.0
            avg_amounts[idx] = mean_amt
            std_amounts[idx] = std_amt

            if not np.isnan(amt):
                amount_ratios[idx] = float(np.clip(amt / max(mean_amt, 1.0), 0.0, 50.0))
                if p_count >= 2:
                    denom = max(std_amt, max(mean_amt * 0.25, 10.0))
                    amount_zscores[idx] = float(np.clip((amt - mean_amt) / denom, -10.0, 10.0))

            last_time = state["times"][-1]
            delta_hours = max(0.0, (t_cur - last_time).total_seconds() / 3600.0)
            hours_since_last[idx] = float(min(delta_hours, 720.0))

            cutoff = t_cur - pd.Timedelta(hours=24)
            recent_24h = sum(1 for pt in state["times"] if pt >= cutoff)
            freq_24h[idx] = float(recent_24h)

            new_loc[idx] = 0.0 if loc in state["locations"] else 1.0
            new_dev[idx] = 0.0 if dev in state["devices"] else 1.0
            new_cat[idx] = 0.0 if cat in state["categories"] else 1.0
            new_pm[idx] = 0.0 if pm in state["payment_methods"] else 1.0

        # Update customer history AFTER computing features for current row
        if not np.isnan(amt):
            state["amounts"].append(float(amt))
        state["times"].append(t_cur)
        if loc != "Unknown":
            state["locations"].add(loc)
        if dev != "Unknown":
            state["devices"].add(dev)
        if cat != "Unknown":
            state["categories"].add(cat)
        if pm != "Unknown":
            state["payment_methods"].add(pm)

    out["cust_prior_txn_count"] = prior_counts
    out["cust_has_history"] = has_history
    out["cust_avg_amount"] = avg_amounts
    out["cust_std_amount"] = std_amounts
    out["amount_to_cust_avg_ratio"] = amount_ratios
    out["amount_zscore_cust"] = amount_zscores
    out["cust_txn_freq_24h"] = freq_24h
    out["hours_since_last_txn"] = hours_since_last
    out["is_new_location"] = new_loc
    out["is_new_device"] = new_dev
    out["is_new_merchant_cat"] = new_cat
    out["is_new_payment_method"] = new_pm
    out["behaviour_novelty_count"] = new_loc + new_dev + new_cat + new_pm

    return out


def build_single_transaction_row(
    transaction: Dict[str, Any],
    customer_history: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Build a single-row feature DataFrame for real-time inference along with
    an explicit customer behaviour summary (without fabricating unavailable history).
    """
    txn_clean = clean_transactions_df(pd.DataFrame([transaction]))
    txn_feat = _add_temporal_and_domain_features(txn_clean).iloc[0].to_dict()

    history_list = customer_history or []
    hist_df = pd.DataFrame(history_list) if len(history_list) > 0 else pd.DataFrame()
    if len(hist_df) > 0:
        hist_df = clean_transactions_df(hist_df)
        cur_id = txn_feat.get("transaction_id")
        if cur_id and "transaction_id" in hist_df.columns:
            hist_df = hist_df[hist_df["transaction_id"] != cur_id]
        cur_time = pd.Timestamp(txn_feat["transaction_time"])
        hist_df = hist_df[hist_df["transaction_time"] <= cur_time].sort_values("transaction_time")

    prior_count = int(len(hist_df))
    has_sufficient_history = prior_count >= 3

    cur_amt = float(txn_feat["amount"]) if not pd.isna(txn_feat["amount"]) else 0.0
    cur_loc = str(txn_feat.get("location") or "Unknown")
    cur_dev = str(txn_feat.get("device_type") or "Unknown")
    cur_cat = str(txn_feat.get("merchant_category") or "Unknown")
    cur_pm = str(txn_feat.get("payment_method") or "Unknown")

    if prior_count > 0:
        valid_amts = hist_df["amount"].dropna().astype(float)
        avg_amt = float(valid_amts.mean()) if len(valid_amts) > 0 else np.nan
        std_amt = float(valid_amts.std(ddof=0)) if len(valid_amts) >= 2 else 0.0
        min_amt = float(valid_amts.min()) if len(valid_amts) > 0 else None
        max_amt = float(valid_amts.max()) if len(valid_amts) > 0 else None

        amt_ratio = float(np.clip(cur_amt / max(avg_amt, 1.0), 0.0, 50.0)) if not np.isnan(avg_amt) else 1.0
        if len(valid_amts) >= 2 and not np.isnan(avg_amt):
            denom = max(std_amt, max(avg_amt * 0.25, 10.0))
            amt_zscore = float(np.clip((cur_amt - avg_amt) / denom, -10.0, 10.0))
        else:
            amt_zscore = 0.0

        cur_time = pd.Timestamp(txn_feat["transaction_time"])
        last_time = pd.Timestamp(hist_df["transaction_time"].iloc[-1])
        hours_since = float(min(max(0.0, (cur_time - last_time).total_seconds() / 3600.0), 720.0))
        cutoff_24h = cur_time - pd.Timedelta(hours=24)
        freq_24h = int((hist_df["transaction_time"] >= cutoff_24h).sum())

        known_locations = sorted(hist_df["location"].dropna().unique().tolist())
        known_devices = sorted(hist_df["device_type"].dropna().unique().tolist())
        known_categories = sorted(hist_df["merchant_category"].dropna().unique().tolist())
        known_methods = sorted(hist_df["payment_method"].dropna().unique().tolist())

        is_new_loc = 1.0 if (cur_loc != "Unknown" and cur_loc not in known_locations) else 0.0
        is_new_dev = 1.0 if (cur_dev != "Unknown" and cur_dev not in known_devices) else 0.0
        is_new_cat = 1.0 if (cur_cat != "Unknown" and cur_cat not in known_categories) else 0.0
        is_new_pm = 1.0 if (cur_pm != "Unknown" and cur_pm not in known_methods) else 0.0
    else:
        avg_amt = np.nan
        std_amt = 0.0
        min_amt = None
        max_amt = None
        amt_ratio = 1.0
        amt_zscore = 0.0
        hours_since = 168.0
        freq_24h = 0
        known_locations = []
        known_devices = []
        known_categories = []
        known_methods = []
        is_new_loc = 0.0
        is_new_dev = 0.0
        is_new_cat = 0.0
        is_new_pm = 0.0

    txn_feat["cust_prior_txn_count"] = float(prior_count)
    txn_feat["cust_has_history"] = 1.0 if has_sufficient_history else 0.0
    txn_feat["cust_avg_amount"] = avg_amt
    txn_feat["cust_std_amount"] = std_amt
    txn_feat["amount_to_cust_avg_ratio"] = amt_ratio
    txn_feat["amount_zscore_cust"] = amt_zscore
    txn_feat["cust_txn_freq_24h"] = float(freq_24h)
    txn_feat["hours_since_last_txn"] = hours_since
    txn_feat["is_new_location"] = is_new_loc
    txn_feat["is_new_device"] = is_new_dev
    txn_feat["is_new_merchant_cat"] = is_new_cat
    txn_feat["is_new_payment_method"] = is_new_pm
    txn_feat["behaviour_novelty_count"] = is_new_loc + is_new_dev + is_new_cat + is_new_pm

    behaviour_summary = {
        "prior_transaction_count": prior_count,
        "has_sufficient_history": has_sufficient_history,
        "history_status": (
            "SUFFICIENT_HISTORY"
            if prior_count >= 3
            else ("LIMITED_HISTORY" if prior_count > 0 else "INSUFFICIENT_HISTORY")
        ),
        "average_amount": round(avg_amt, 2) if not np.isnan(avg_amt) else None,
        "amount_std": round(std_amt, 2) if prior_count >= 2 else None,
        "min_amount": round(min_amt, 2) if min_amt is not None else None,
        "max_amount": round(max_amt, 2) if max_amt is not None else None,
        "amount_to_avg_ratio": round(amt_ratio, 2) if prior_count > 0 else None,
        "transactions_last_24h": freq_24h,
        "hours_since_last_transaction": round(hours_since, 2) if prior_count > 0 else None,
        "known_locations": known_locations,
        "known_devices": known_devices,
        "known_categories": known_categories,
        "known_payment_methods": known_methods,
        "is_new_location": bool(is_new_loc),
        "is_new_device": bool(is_new_dev),
        "is_new_merchant_category": bool(is_new_cat),
        "is_new_payment_method": bool(is_new_pm),
    }

    row_df = pd.DataFrame([txn_feat])
    return row_df, behaviour_summary


def build_preprocessor() -> ColumnTransformer:
    """Create scikit-learn ColumnTransformer for numeric imputation+scaling and categorical encoding."""
    numeric_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )

    categorical_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="constant", fill_value="Unknown")),
            ("onehot", OneHotEncoder(handle_unknown="ignore", sparse=False)),
        ]
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", numeric_transformer, NUMERIC_FEATURES),
            ("cat", categorical_transformer, CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )
    return preprocessor


def get_feature_names_from_preprocessor(preprocessor: ColumnTransformer) -> List[str]:
    """Extract ordered feature names compatible with scikit-learn 1.0.2+."""
    feature_names: List[str] = list(NUMERIC_FEATURES)
    cat_pipeline = preprocessor.named_transformers_["cat"]
    onehot = cat_pipeline.named_steps["onehot"]
    for col, cats in zip(CATEGORICAL_FEATURES, onehot.categories_):
        for cat in cats:
            feature_names.append(f"{col}={cat}")
    return feature_names


def prepare_train_test_data(
    csv_path: str,
    test_size: float = 0.2,
    save_dir: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Load raw dataset, clean it, engineer causal behavioural features,
    perform chronological split (preventing temporal and target leakage),
    and fit preprocessing transformations strictly on training data.
    """
    raw_df = pd.read_csv(csv_path)
    cleaned_df = clean_transactions_df(raw_df)
    featured_df = compute_causal_behavioural_features(cleaned_df)

    # Chronological split to reflect real-world production evaluation and prevent future leakage
    split_idx = int(len(featured_df) * (1.0 - test_size))
    train_df = featured_df.iloc[:split_idx].copy()
    test_df = featured_df.iloc[split_idx:].copy()

    feature_cols = NUMERIC_FEATURES + CATEGORICAL_FEATURES
    X_train_raw = train_df[feature_cols]
    y_train = train_df["is_fraud"].astype(int).values
    X_test_raw = test_df[feature_cols]
    y_test = test_df["is_fraud"].astype(int).values

    preprocessor = build_preprocessor()
    X_train = preprocessor.fit_transform(X_train_raw)
    X_test = preprocessor.transform(X_test_raw)

    feature_names = get_feature_names_from_preprocessor(preprocessor)

    baseline_stats = {
        "total_rows": int(len(featured_df)),
        "train_rows": int(len(train_df)),
        "test_rows": int(len(test_df)),
        "train_fraud_rate": round(float(np.mean(y_train)), 4),
        "test_fraud_rate": round(float(np.mean(y_test)), 4),
        "train_amount_median": float(train_df["amount"].median()),
        "train_amount_mean": float(train_df["amount"].mean()),
        "train_amount_std": float(train_df["amount"].std()),
        "numeric_features": NUMERIC_FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "encoded_feature_count": len(feature_names),
    }

    if save_dir:
        os.makedirs(save_dir, exist_ok=True)
        joblib.dump(preprocessor, os.path.join(save_dir, "preprocessor.joblib"))
        with open(os.path.join(save_dir, "feature_names.json"), "w", encoding="utf-8") as f:
            json.dump(feature_names, f, indent=2)
        with open(os.path.join(save_dir, "baseline_stats.json"), "w", encoding="utf-8") as f:
            json.dump(baseline_stats, f, indent=2)

    return {
        "X_train": X_train,
        "y_train": y_train,
        "X_test": X_test,
        "y_test": y_test,
        "train_df": train_df,
        "test_df": test_df,
        "preprocessor": preprocessor,
        "feature_names": feature_names,
        "baseline_stats": baseline_stats,
    }


def preprocess_financial_data(data_frame: pd.DataFrame) -> pd.DataFrame:
    """Backward-compatible helper for cleaning and engineering features on a DataFrame."""
    cleaned = clean_transactions_df(data_frame)
    return compute_causal_behavioural_features(cleaned)


if __name__ == "__main__":
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    csv_file = os.path.join(base_dir, "data", "transactions_dataset.csv")
    models_dir = os.path.join(base_dir, "models")

    print(f"Loading and preprocessing dataset from: {csv_file}")
    prepared = prepare_train_test_data(csv_file, test_size=0.2, save_dir=models_dir)
    print("Preprocessing completed successfully.")
    print(json.dumps(prepared["baseline_stats"], indent=2))
