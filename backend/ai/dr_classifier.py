import json
import os
import cv2
import numpy as np
from config import Config

IMG_SIZE = 224
MODEL_VERSION = "dr-mobilenetv2-aptos2019-v1.0"

_cached_model = None
_model_load_error = None


def load_dr_model():
    global _cached_model, _model_load_error
    if _cached_model is not None:
        return _cached_model, None
    if not os.path.exists(Config.DR_MODEL_PATH):
        return None, "Trained DR model file not found. Run backend/ai/train_aptos_model.py first."
    try:
        import tensorflow as tf
        _cached_model = tf.keras.models.load_model(Config.DR_MODEL_PATH)
        _model_load_error = None
        return _cached_model, None
    except Exception as exc:
        _model_load_error = str(exc)
        return None, _model_load_error


def preprocess_fundus_for_model(image_path_or_bytes):
    if isinstance(image_path_or_bytes, str):
        img_bgr = cv2.imread(image_path_or_bytes)
    elif isinstance(image_path_or_bytes, (bytes, bytearray)):
        nparr = np.frombuffer(image_path_or_bytes, np.uint8)
        img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    else:
        return None, None

    if img_bgr is None or img_bgr.size == 0:
        return None, None

    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    mask = gray > 7
    if mask.any():
        coords = np.argwhere(mask)
        y0, x0 = coords.min(axis=0)
        y1, x1 = coords.max(axis=0) + 1
        cropped = img_bgr[y0:y1, x0:x1]
    else:
        cropped = img_bgr

    img_rgb = cv2.cvtColor(cropped, cv2.COLOR_BGR2RGB)
    img_resized = cv2.resize(img_rgb, (IMG_SIZE, IMG_SIZE), interpolation=cv2.INTER_AREA)
    batch = np.expand_dims(img_resized.astype(np.float32), axis=0)
    return batch, img_bgr


def predict_dr_grade(image_path_or_bytes):
    """
    Runs the trained MobileNetV2 APTOS 2019 5-class classifier.
    If model weights are missing, returns an explicit unavailable state instead of fabricating predictions.
    """
    model, err = load_dr_model()
    if model is None:
        return {
            "model_configured": False,
            "is_demo_mode": False,
            "model_version": "unconfigured",
            "error": err or "Model not configured",
            "predicted_grade": None,
            "predicted_label": "Model not configured",
            "confidence": None,
        }

    batch, orig_bgr = preprocess_fundus_for_model(image_path_or_bytes)
    if batch is None:
        return {
            "model_configured": True,
            "error": "Could not decode retinal image for classification.",
        }

    probs = model.predict(batch, verbose=0)[0]
    grade = int(np.argmax(probs))
    confidence = round(float(probs[grade]) * 100.0, 2)
    cls_info = Config.DR_CLASSES[grade]

    prob_map = {
        Config.DR_CLASSES[i]["label"]: round(float(probs[i]) * 100.0, 2)
        for i in range(len(Config.DR_CLASSES))
    }

    return {
        "model_configured": True,
        "is_demo_mode": False,
        "model_version": MODEL_VERSION,
        "model_architecture": "MobileNetV2 (APTOS 2019 5-Class)",
        "predicted_grade": grade,
        "predicted_label": cls_info["label"],
        "full_stage_name": cls_info["full_name"],
        "confidence": confidence,
        "class_probabilities": prob_map,
        "clinical_notes": (
            f"Classifier output: {cls_info['full_name']} (softmax score {confidence:.1f}%). "
            "Academic research output only; requires ophthalmologist verification."
        ),
        "disclaimer": (
            "DR-Guard is an educational and research prototype and is not a medical device. "
            "Predictions must not be used for clinical diagnosis without a qualified ophthalmologist."
        ),
    }


def get_model_metrics():
    if not os.path.exists(Config.METRICS_PATH):
        return None
    with open(Config.METRICS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)
