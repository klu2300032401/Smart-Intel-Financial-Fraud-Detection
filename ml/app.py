"""
Smart Intel Financial Fraud Detection System
Flask REST API for Real-Time ML Fraud Prediction, Explainability & Model Metrics
"""

import hmac
import os
import sys
from functools import wraps
from typing import Any, Dict

from flask import Flask, jsonify, request
from pydantic import BaseModel, Field, ValidationError

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from predictor import FraudPredictorService


app = Flask(__name__)

# Optional API key configured via environment variable (never hardcoded)
ML_API_KEY = os.environ.get("ML_API_KEY", "").strip()
predictor_service = FraudPredictorService()


class TransactionInput(BaseModel):
    transaction_id: str = Field(default="TXN-PREVIEW")
    customer_id: str = Field(..., min_length=1)
    customer_name: str = Field(default="Unknown Customer")
    amount: float = Field(..., gt=0)
    merchant_name: str = Field(..., min_length=1)
    merchant_category: str = Field(..., min_length=1)
    transaction_type: str = Field(..., min_length=1)
    payment_method: str = Field(..., min_length=1)
    device_type: str = Field(default="Unknown")
    location: str = Field(..., min_length=1)
    transaction_time: str = Field(..., min_length=1)


def require_api_key_if_configured(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if ML_API_KEY:
            provided = request.headers.get("X-API-Key", "")
            if not hmac.compare_digest(provided, ML_API_KEY):
                return jsonify({"success": False, "error": "Unauthorized ML API access"}), 401
        return fn(*args, **kwargs)

    return wrapper


@app.route("/health", methods=["GET"])
def health():
    return jsonify(
        {
            "status": "UP",
            "service": "Smart Intel ML Fraud Prediction Service",
            "primary_model": predictor_service.primary_model_name,
            "anomaly_model": "Isolation Forest",
            "models_loaded": True,
        }
    )


@app.route("/models/metrics", methods=["GET"])
@require_api_key_if_configured
def model_metrics():
    return jsonify({"success": True, "data": predictor_service.model_comparison})


@app.route("/predict", methods=["POST"])
@require_api_key_if_configured
def predict():
    payload = request.get_json(silent=True)
    if not payload:
        return jsonify({"success": False, "error": "JSON request body is required"}), 400

    # Support either {transaction: {...}, customer_history: [...]} or flat transaction JSON
    if "transaction" in payload and isinstance(payload["transaction"], dict):
        txn_raw = payload["transaction"]
        history_raw = payload.get("customer_history", [])
    else:
        txn_raw = payload
        history_raw = payload.get("customer_history", [])

    try:
        validated = TransactionInput(**txn_raw)
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation error", "details": exc.errors()}), 400

    result = predictor_service.predict(validated.dict(), customer_history=history_raw)
    return jsonify({"success": True, "data": result})


@app.route("/predict/batch", methods=["POST"])
@require_api_key_if_configured
def predict_batch():
    payload = request.get_json(silent=True)
    if not payload or not isinstance(payload.get("items"), list):
        return jsonify({"success": False, "error": "Expected JSON body with 'items' list"}), 400

    results = []
    for item in payload["items"]:
        txn_raw = item.get("transaction", item)
        history_raw = item.get("customer_history", [])
        try:
            validated = TransactionInput(**txn_raw)
            pred = predictor_service.predict(validated.dict(), customer_history=history_raw)
            results.append({"transaction_id": validated.transaction_id, "success": True, "prediction": pred})
        except ValidationError as exc:
            results.append(
                {
                    "transaction_id": txn_raw.get("transaction_id"),
                    "success": False,
                    "error": exc.errors(),
                }
            )

    return jsonify({"success": True, "data": results})


if __name__ == "__main__":
    host = os.environ.get("ML_HOST", "127.0.0.1")
    port = int(os.environ.get("ML_PORT", "5001"))
    print(f"Starting Smart Intel ML Service on http://{host}:{port} (Primary: {predictor_service.primary_model_name})")
    app.run(host=host, port=port, debug=False)
