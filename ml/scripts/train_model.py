"""
Smart Intel Financial Fraud Detection System
Model Training, Evaluation, Comparison & Artifact Persistence Module
Trains Logistic Regression, Random Forest, XGBoost, and Isolation Forest.
"""

import json
import os
import sys
from datetime import datetime
from typing import Any, Dict, List

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import seaborn as sns
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from xgboost import XGBClassifier

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from preprocess_data import prepare_train_test_data


def _downsample_roc(fpr: np.ndarray, tpr: np.ndarray, max_points: int = 40) -> List[Dict[str, float]]:
    """Downsample ROC curve points for compact JSON serialization."""
    if len(fpr) <= max_points:
        indices = np.arange(len(fpr))
    else:
        indices = np.linspace(0, len(fpr) - 1, max_points, dtype=int)
    return [{"fpr": round(float(fpr[i]), 4), "tpr": round(float(tpr[i]), 4)} for i in indices]


def _evaluate_binary_model(
    name: str,
    model_type: str,
    y_true: np.ndarray,
    y_pred: np.ndarray,
    y_score: np.ndarray,
) -> Dict[str, Any]:
    """Compute genuine classification and ranking metrics from actual predictions."""
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = [int(v) for v in cm.ravel()]

    acc = float(accuracy_score(y_true, y_pred))
    prec = float(precision_score(y_true, y_pred, zero_division=0))
    rec = float(recall_score(y_true, y_pred, zero_division=0))
    f1 = float(f1_score(y_true, y_pred, zero_division=0))
    roc_auc = float(roc_auc_score(y_true, y_score))

    fpr, tpr, _ = roc_curve(y_true, y_score)

    return {
        "model_name": name,
        "model_type": model_type,
        "accuracy": round(acc, 4),
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1_score": round(f1, 4),
        "roc_auc": round(roc_auc, 4),
        "confusion_matrix": {
            "tn": tn,
            "fp": fp,
            "fn": fn,
            "tp": tp,
            "matrix": [[tn, fp], [fn, tp]],
        },
        "roc_curve": _downsample_roc(fpr, tpr),
    }


def _generate_evaluation_plots(
    results: List[Dict[str, Any]],
    roc_curves: Dict[str, Any],
    best_model: Any,
    feature_names: List[str],
    plots_dir: str,
) -> None:
    """Save confusion matrices, ROC curves, model comparison bars, and feature importance charts."""
    os.makedirs(plots_dir, exist_ok=True)
    sns.set_theme(style="darkgrid")
    plt.rcParams["figure.facecolor"] = "#0f172a"
    plt.rcParams["axes.facecolor"] = "#1e293b"
    plt.rcParams["text.color"] = "#f8fafc"
    plt.rcParams["axes.labelcolor"] = "#cbd5e1"
    plt.rcParams["xtick.color"] = "#cbd5e1"
    plt.rcParams["ytick.color"] = "#cbd5e1"

    # 1. Confusion Matrices (2x2 grid)
    fig, axes = plt.subplots(2, 2, figsize=(11, 9))
    for ax, res in zip(axes.ravel(), results):
        cm = np.array(res["confusion_matrix"]["matrix"])
        sns.heatmap(
            cm,
            annot=True,
            fmt="d",
            cmap="Blues",
            cbar=False,
            ax=ax,
            xticklabels=["Genuine (0)", "Fraud (1)"],
            yticklabels=["Genuine (0)", "Fraud (1)"],
            annot_kws={"size": 12, "weight": "bold"},
        )
        ax.set_title(f"{res['model_name']}\nF1={res['f1_score']:.3f} | AUC={res['roc_auc']:.3f}", color="#f8fafc")
        ax.set_xlabel("Predicted")
        ax.set_ylabel("Actual")
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "confusion_matrices.png"), facecolor="#0f172a")
    plt.close()

    # 2. ROC Curves Comparison
    plt.figure(figsize=(8, 6))
    colors = ["#38bdf8", "#10b981", "#f59e0b", "#f43f5e"]
    for idx, res in enumerate(results):
        name = res["model_name"]
        fpr, tpr = roc_curves[name]
        plt.plot(
            fpr,
            tpr,
            color=colors[idx % len(colors)],
            linewidth=2.2,
            label=f"{name} (ROC-AUC = {res['roc_auc']:.4f})",
        )
    plt.plot([0, 1], [0, 1], linestyle="--", color="#94a3b8", linewidth=1.2, label="Random Baseline")
    plt.title("ROC Curves Comparison Across Models", fontsize=14, color="#f8fafc")
    plt.xlabel("False Positive Rate")
    plt.ylabel("True Positive Rate")
    plt.legend(loc="lower right", facecolor="#1e293b", edgecolor="#334155")
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "roc_curves.png"), facecolor="#0f172a")
    plt.close()

    # 3. Metrics Comparison Bar Chart
    metrics_to_plot = ["accuracy", "precision", "recall", "f1_score", "roc_auc"]
    x = np.arange(len(results))
    width = 0.15
    plt.figure(figsize=(11, 6))
    for i, metric in enumerate(metrics_to_plot):
        vals = [r[metric] for r in results]
        plt.bar(x + (i - 2) * width, vals, width, label=metric.upper().replace("_", "-"))
    plt.xticks(x, [r["model_name"] for r in results], fontsize=10)
    plt.ylim(0, 1.08)
    plt.ylabel("Score")
    plt.title("Model Evaluation Metrics Comparison (Held-Out Test Set)", fontsize=14, color="#f8fafc")
    plt.legend(facecolor="#1e293b", edgecolor="#334155", ncol=5, loc="upper center")
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "model_comparison_metrics.png"), facecolor="#0f172a")
    plt.close()

    # 4. Top Feature Importances (best supervised model)
    importances = None
    if hasattr(best_model, "feature_importances_"):
        importances = best_model.feature_importances_
    elif hasattr(best_model, "coef_"):
        importances = np.abs(best_model.coef_[0])

    if importances is not None and len(importances) == len(feature_names):
        top_idx = np.argsort(importances)[-15:]
        top_names = [feature_names[i] for i in top_idx]
        top_vals = [float(importances[i]) for i in top_idx]

        plt.figure(figsize=(9, 6))
        plt.barh(top_names, top_vals, color="#3b82f6")
        plt.title("Top 15 Feature Importances (Best Supervised Model)", fontsize=14, color="#f8fafc")
        plt.xlabel("Importance Magnitude")
        plt.tight_layout()
        plt.savefig(os.path.join(plots_dir, "feature_importance.png"), facecolor="#0f172a")
        plt.close()


def train_and_evaluate(csv_path: str = None, models_dir: str = None, plots_dir: str = None) -> Dict[str, Any]:
    """Train Logistic Regression, Random Forest, XGBoost, and Isolation Forest, compare and save artifacts."""
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if csv_path is None:
        csv_path = os.path.join(base_dir, "data", "transactions_dataset.csv")
    if models_dir is None:
        models_dir = os.path.join(base_dir, "models")
    if plots_dir is None:
        plots_dir = os.path.join(base_dir, "plots")

    os.makedirs(models_dir, exist_ok=True)
    os.makedirs(plots_dir, exist_ok=True)

    prepared = prepare_train_test_data(csv_path, test_size=0.2, save_dir=models_dir)
    X_train = prepared["X_train"]
    y_train = prepared["y_train"]
    X_test = prepared["X_test"]
    y_test = prepared["y_test"]
    feature_names = prepared["feature_names"]
    baseline_stats = prepared["baseline_stats"]

    neg_count = int(np.sum(y_train == 0))
    pos_count = max(int(np.sum(y_train == 1)), 1)
    scale_pos_weight = float(neg_count) / float(pos_count)
    train_fraud_rate = float(np.mean(y_train))

    print(
        f"Training dataset: {len(y_train)} rows (fraud={pos_count}, genuine={neg_count}, "
        f"rate={train_fraud_rate:.4f}, scale_pos_weight={scale_pos_weight:.2f})"
    )
    print(f"Testing dataset:  {len(y_test)} rows (fraud={int(np.sum(y_test==1))}, genuine={int(np.sum(y_test==0))})")

    # 1. Logistic Regression (Class-weighted for imbalance)
    lr_model = LogisticRegression(
        max_iter=1500,
        class_weight="balanced",
        C=1.0,
        random_state=42,
    )
    lr_model.fit(X_train, y_train)
    lr_prob = lr_model.predict_proba(X_test)[:, 1]
    lr_pred = (lr_prob >= 0.5).astype(int)

    # 2. Random Forest (Class-weighted for imbalance)
    rf_model = RandomForestClassifier(
        n_estimators=250,
        max_depth=12,
        min_samples_leaf=3,
        class_weight="balanced_subsample",
        random_state=42,
        n_jobs=-1,
    )
    rf_model.fit(X_train, y_train)
    rf_prob = rf_model.predict_proba(X_test)[:, 1]
    rf_pred = (rf_prob >= 0.5).astype(int)

    # 3. XGBoost (scale_pos_weight for imbalance)
    xgb_model = XGBClassifier(
        n_estimators=250,
        max_depth=4,
        learning_rate=0.05,
        subsample=0.85,
        colsample_bytree=0.85,
        scale_pos_weight=scale_pos_weight,
        eval_metric="logloss",
        random_state=42,
        use_label_encoder=False,
        n_jobs=-1,
    )
    xgb_model.fit(X_train, y_train)
    xgb_prob = xgb_model.predict_proba(X_test)[:, 1]
    xgb_pred = (xgb_prob >= 0.5).astype(int)

    # 4. Isolation Forest (Unsupervised anomaly detection on X_train only)
    contamination = min(max(train_fraud_rate, 0.01), 0.25)
    iso_model = IsolationForest(
        n_estimators=250,
        contamination=contamination,
        random_state=42,
        n_jobs=-1,
    )
    iso_model.fit(X_train)
    iso_raw_test = -iso_model.decision_function(X_test)  # Higher = more anomalous
    iso_pred = (iso_model.predict(X_test) == -1).astype(int)

    # Calibration stats for Isolation Forest anomaly score normalization
    iso_raw_train = -iso_model.decision_function(X_train)
    iso_stats = {
        "min": float(np.min(iso_raw_train)),
        "p5": float(np.percentile(iso_raw_train, 5)),
        "median": float(np.median(iso_raw_train)),
        "p95": float(np.percentile(iso_raw_train, 95)),
        "p99": float(np.percentile(iso_raw_train, 99)),
        "max": float(np.max(iso_raw_train)),
        "contamination": round(contamination, 4),
    }

    # Evaluate all 4 models on held-out test set
    evaluations = [
        _evaluate_binary_model("Logistic Regression", "Supervised", y_test, lr_pred, lr_prob),
        _evaluate_binary_model("Random Forest", "Supervised", y_test, rf_pred, rf_prob),
        _evaluate_binary_model("XGBoost", "Supervised", y_test, xgb_pred, xgb_prob),
        _evaluate_binary_model("Isolation Forest", "Unsupervised Anomaly", y_test, iso_pred, iso_raw_test),
    ]

    roc_curves = {
        "Logistic Regression": roc_curve(y_test, lr_prob)[:2],
        "Random Forest": roc_curve(y_test, rf_prob)[:2],
        "XGBoost": roc_curve(y_test, xgb_prob)[:2],
        "Isolation Forest": roc_curve(y_test, iso_raw_test)[:2],
    }

    # Select best supervised model objectively by ROC-AUC + F1 composite
    supervised_candidates = [
        ("Logistic Regression", lr_model, evaluations[0]),
        ("Random Forest", rf_model, evaluations[1]),
        ("XGBoost", xgb_model, evaluations[2]),
    ]
    best_name, best_model, best_eval = max(
        supervised_candidates,
        key=lambda item: (0.55 * item[2]["roc_auc"] + 0.45 * item[2]["f1_score"], item[2]["f1_score"]),
    )

    # Save trained model artifacts
    joblib.dump(lr_model, os.path.join(models_dir, "logistic_regression.joblib"))
    joblib.dump(rf_model, os.path.join(models_dir, "random_forest.joblib"))
    joblib.dump(xgb_model, os.path.join(models_dir, "xgboost.joblib"))
    joblib.dump(iso_model, os.path.join(models_dir, "isolation_forest.joblib"))
    joblib.dump(best_model, os.path.join(models_dir, "best_supervised_model.joblib"))

    # Save training feature means (for baseline explainability) and isolation forest stats
    train_feature_means = [float(v) for v in np.mean(X_train, axis=0)]
    with open(os.path.join(models_dir, "train_feature_means.json"), "w", encoding="utf-8") as f:
        json.dump(train_feature_means, f)
    with open(os.path.join(models_dir, "isolation_forest_stats.json"), "w", encoding="utf-8") as f:
        json.dump(iso_stats, f, indent=2)

    comparison_report = {
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "dataset_summary": baseline_stats,
        "selected_primary_model": best_name,
        "selection_criterion": "Composite of held-out test ROC-AUC (55%) and F1-score (45%)",
        "anomaly_model": "Isolation Forest",
        "models": evaluations,
    }

    with open(os.path.join(models_dir, "model_comparison.json"), "w", encoding="utf-8") as f:
        json.dump(comparison_report, f, indent=2)

    _generate_evaluation_plots(evaluations, roc_curves, best_model, feature_names, plots_dir)

    print("\n=== MODEL COMPARISON RESULTS (HELD-OUT TEST SET) ===")
    for r in evaluations:
        print(
            f"{r['model_name']:<22} | Acc={r['accuracy']:.4f} | Prec={r['precision']:.4f} | "
            f"Rec={r['recall']:.4f} | F1={r['f1_score']:.4f} | ROC-AUC={r['roc_auc']:.4f} | "
            f"CM={r['confusion_matrix']['matrix']}"
        )
    print(f"\nSelected Primary Supervised Model: {best_name} (ROC-AUC={best_eval['roc_auc']:.4f}, F1={best_eval['f1_score']:.4f})")
    print(f"Artifacts saved to: {models_dir}")
    print(f"Plots saved to:     {plots_dir}")

    return comparison_report


if __name__ == "__main__":
    train_and_evaluate()
