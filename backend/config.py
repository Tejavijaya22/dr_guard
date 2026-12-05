import os
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

# Ensure Keras uses local workspace cache so weights load offline in sandbox
KERAS_CACHE_DIR = os.path.join(BASE_DIR, "ai", "keras_cache")
os.makedirs(KERAS_CACHE_DIR, exist_ok=True)
os.environ.setdefault("KERAS_HOME", KERAS_CACHE_DIR)


class Config:
    SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
    SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
    SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    PORT = int(os.getenv("PORT", "5000"))
    MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_MB", "16")) * 1024 * 1024
    CORS_ORIGINS = [
        o.strip()
        for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if o.strip()
    ]

    UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
    REPORTS_FOLDER = os.path.join(BASE_DIR, "reports", "generated")
    SAMPLE_IMAGES_FOLDER = os.path.join(BASE_DIR, "sample_images")
    MODELS_FOLDER = os.path.join(BASE_DIR, "ai", "models")
    DR_MODEL_PATH = os.path.join(MODELS_FOLDER, "dr_mobilenetv2_aptos.keras")
    METRICS_PATH = os.path.join(MODELS_FOLDER, "evaluation_metrics.json")
    FL_DP_RESULTS_PATH = os.path.join(MODELS_FOLDER, "fl_dp_results.json")

    APTOS_ZIP_PATH = os.getenv("APTOS_ZIP_PATH", "")
    BILATERAL_ASYMMETRY_THRESHOLD = int(os.getenv("BILATERAL_ASYMMETRY_THRESHOLD", "2"))

    # Optional SMTP email configuration for sending patient PDF reports
    SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT = int(os.getenv("SMTP_PORT", "465"))
    SMTP_USER = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM_NAME = os.getenv("SMTP_FROM_NAME", "DR-Guard Screening")

    DR_CLASSES = [
        {"grade": 0, "label": "No DR", "full_name": "No Apparent Diabetic Retinopathy"},
        {"grade": 1, "label": "Mild", "full_name": "Mild Non-Proliferative DR (NPDR)"},
        {"grade": 2, "label": "Moderate", "full_name": "Moderate Non-Proliferative DR (NPDR)"},
        {"grade": 3, "label": "Severe", "full_name": "Severe Non-Proliferative DR (NPDR)"},
        {"grade": 4, "label": "Proliferative DR", "full_name": "Proliferative Diabetic Retinopathy (PDR)"},
    ]


for folder in [Config.UPLOAD_FOLDER, Config.REPORTS_FOLDER, Config.MODELS_FOLDER]:
    os.makedirs(folder, exist_ok=True)
