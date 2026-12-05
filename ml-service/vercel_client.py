"""HTTP client for the deployed RoadSafe AI Vercel prediction API.

The historical scoring job sends small, bounded batches to /predict/batch.
This avoids loading a second classifier for the primary accident risk scores.
"""

import json
import os
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import numpy as np
import pandas as pd
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, "..", ".env"))

DEFAULT_API_URL = "https://road-accident-severity-prediction-five.vercel.app"
CLASS_ORDER = ("Fatal", "Serious", "Slight")
RISK_WEIGHTS = np.array([10.0, 3.0, 1.0])


def _json_safe_records(frame):
    """Convert a feature frame to JSON-safe dictionaries without changing values."""
    records = []
    for row in frame.to_dict(orient="records"):
        clean = {}
        for key, value in row.items():
            if pd.isna(value):
                clean[key] = None
            elif key == "Number_of_Vehicles":
                clean[key] = float(value)
            else:
                clean[key] = str(value).strip()
        records.append(clean)
    return records


def _post_batch(records):
    base_url = os.getenv("VERCEL_ML_API_URL", DEFAULT_API_URL).rstrip("/")
    endpoint = os.getenv("VERCEL_ML_BATCH_PATH", "/predict/batch")
    if not endpoint.startswith("/"):
        endpoint = "/" + endpoint

    timeout = float(os.getenv("VERCEL_ML_TIMEOUT_SECONDS", "90"))
    payload = json.dumps({"records": records}, allow_nan=False).encode("utf-8")
    request = Request(
        base_url + endpoint,
        data=payload,
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )

    try:
        with urlopen(request, timeout=timeout) as response:
            body = response.read().decode("utf-8")
            result = json.loads(body)
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")[:1000]
        raise RuntimeError(
            f"Vercel ML API returned HTTP {error.code}: {detail}"
        ) from error
    except (URLError, TimeoutError) as error:
        raise RuntimeError(f"Vercel ML API is unreachable: {error}") from error
    except json.JSONDecodeError as error:
        raise RuntimeError("Vercel ML API returned invalid JSON.") from error

    predictions = result.get("predictions")
    if not isinstance(predictions, list) or len(predictions) != len(records):
        raise RuntimeError(
            "Unexpected /predict/batch response: expected one prediction per input record."
        )
    return predictions


def predict_with_vercel(features):
    """Return an (n, 3) float array ordered as Fatal, Serious, Slight.

    Batch size and parallel request count are configurable. Defaults are kept
    conservative for serverless APIs; increase only after checking Vercel limits.
    """
    if features.empty:
        return np.empty((0, 3), dtype=float)

    batch_size = max(1, min(int(os.getenv("VERCEL_ML_BATCH_SIZE", "200")), 250))
    workers = max(1, min(int(os.getenv("VERCEL_ML_CONCURRENCY", "2")), 4))
    records = _json_safe_records(features)
    chunks = [records[i:i + batch_size] for i in range(0, len(records), batch_size)]

    # Results are collected in input order even when HTTP requests finish out of order.
    with ThreadPoolExecutor(max_workers=workers) as executor:
        predictions_by_chunk = list(executor.map(_post_batch, chunks))

    probabilities = []
    for prediction in (item for chunk in predictions_by_chunk for item in chunk):
        probability_map = prediction.get("probabilities") or {}
        try:
            probabilities.append([float(probability_map[label]) for label in CLASS_ORDER])
        except (KeyError, TypeError, ValueError) as error:
            raise RuntimeError(
                "Vercel prediction did not include Fatal, Serious and Slight probabilities."
            ) from error

    values = np.asarray(probabilities, dtype=float)
    if values.shape != (len(features), 3) or not np.isfinite(values).all():
        raise RuntimeError("Vercel ML API returned invalid probability values.")
    return values


def risk_scores(probabilities):
    """Weighted risk score matching RoadSafe AI's existing ranking calculation."""
    return probabilities @ RISK_WEIGHTS
