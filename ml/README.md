# Smart Intel Financial Fraud Detection System - Machine Learning Module

This module provides end-to-end preprocessing, causal customer behaviour feature engineering, model training/comparison, explainable predictions, and a Flask REST API consumed by the Spring Boot backend.

## Implemented Architecture

1. **`scripts/preprocess_data.py`**:
   - Cleans raw transaction records, handles missing numeric/categorical values via `SimpleImputer`, scales numeric features with `StandardScaler`, and one-hot encodes categoricals via `OneHotEncoder(handle_unknown='ignore')`.
   - Engineers temporal (`hour`, `is_night`, cyclical `hour_sin`/`hour_cos`, `is_weekend`) and **causal prior-only customer behaviour features** (`cust_prior_txn_count`, `cust_has_history`, `cust_avg_amount`, `amount_to_cust_avg_ratio`, `amount_zscore_cust`, `cust_txn_freq_24h`, `hours_since_last_txn`, `is_new_location`, `is_new_device`, `is_new_merchant_cat`, `is_new_payment_method`).
   - Uses a chronological 80/20 split with preprocessing fit strictly on training data to prevent temporal and target leakage.

2. **`scripts/train_model.py`**:
   - Trains and compares four algorithms on the held-out test set:
     - **Logistic Regression** (`class_weight='balanced'`)
     - **Random Forest** (`class_weight='balanced_subsample'`)
     - **XGBoost** (`scale_pos_weight`)
     - **Isolation Forest** (unsupervised anomaly detection)
   - Evaluates Accuracy, Precision, Recall, F1-score, ROC-AUC, Confusion Matrices, and ROC Curves.
   - Saves trained artifacts to `models/` and evaluation plots to `plots/`.

3. **`predictor.py` & `app.py`**:
   - Loads saved artifacts (`best_supervised_model.joblib`, `isolation_forest.joblib`, `preprocessor.joblib`, `model_comparison.json`).
   - Computes local feature attributions (Random Forest Tree Path Contributions / XGBoost TreeSHAP / Linear SHAP) and contextual customer behaviour calibration (never auto-flagging single travel/new-location transactions without corroborating risk).
   - Serves REST endpoints on `http://127.0.0.1:5001`:
     - `GET /health`
     - `GET /models/metrics`
     - `POST /predict`
     - `POST /predict/batch`

## Setup & Execution

```bash
cd ml
pip install -r requirements.txt
python scripts/preprocess_data.py
python scripts/train_model.py
python app.py
```

Optional environment variables:
- `ML_HOST` (default `127.0.0.1`)
- `ML_PORT` (default `5001`)
- `ML_API_KEY` (optional shared key checked via `X-API-Key` header)
