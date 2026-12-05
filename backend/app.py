import base64
import os
from datetime import datetime, timezone
import cv2
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from config import Config
from image_processing.quality_assessor import assess_image_quality, get_thresholds
from services.supabase_client import supabase_client
from routes.profile_routes import profile_bp
from routes.screening_routes import screening_bp
from routes.doctor_routes import doctor_bp
from routes.report_routes import report_bp
from routes.admin_routes import admin_bp
from routes.research_routes import research_bp
from routes.assistant_routes import assistant_bp


def create_app():
    app = Flask(__name__)
    CORS(app, resources={r"/api/*": {"origins": "*"}})
    app.config["UPLOAD_FOLDER"] = Config.UPLOAD_FOLDER
    app.config["MAX_CONTENT_LENGTH"] = Config.MAX_UPLOAD_BYTES

    # Register modular DR-Guard blueprints
    app.register_blueprint(profile_bp)
    app.register_blueprint(screening_bp)
    app.register_blueprint(doctor_bp)
    app.register_blueprint(report_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(research_bp)
    app.register_blueprint(assistant_bp)

    @app.route("/api/health", methods=["GET"])
    def health_check():
        model_exists = os.path.exists(Config.DR_MODEL_PATH)
        return jsonify({
            "status": "online",
            "service": "DR-Guard Backend API",
            "version": "2.0.0",
            "opencv_version": cv2.__version__,
            "model_configured": model_exists,
            "model_error": None if model_exists else "Trained DR model file not found.",
            "supabase_configured": supabase_client.is_configured,
            "service_role_configured": supabase_client.has_service_role,
            "gemini_configured": bool(Config.GEMINI_API_KEY),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "qa_thresholds": get_thresholds(),
        }), 200

    @app.route("/api/assess-quality", methods=["POST"])
    def standalone_assess_quality():
        """
        Standalone OpenCV Image Quality Assessment endpoint (also preserves Phase 1 test compatibility).
        """
        img_target = None
        if request.is_json:
            data = request.json or {}
            if "filename" in data:
                safe_name = os.path.basename(data["filename"])
                filepath = os.path.join(Config.UPLOAD_FOLDER, safe_name)
                if not os.path.exists(filepath):
                    filepath = os.path.join(Config.SAMPLE_IMAGES_FOLDER, safe_name)
                if not os.path.exists(filepath):
                    return jsonify({"error": "Specified image file not found"}), 404
                img_target = filepath
            elif "image_base64" in data:
                b64_str = data["image_base64"]
                if "," in b64_str:
                    b64_str = b64_str.split(",", 1)[1]
                try:
                    img_target = base64.b64decode(b64_str)
                except Exception as exc:
                    return jsonify({"error": f"Invalid base64 image data: {exc}"}), 400
        elif "image" in request.files:
            img_target = request.files["image"].read()

        if img_target is None:
            return jsonify({"error": "No image input provided for quality assessment"}), 400

        return jsonify(assess_image_quality(img_target)), 200

    @app.route("/api/sample-images/<path:filename>", methods=["GET"])
    def serve_sample_image(filename):
        safe_name = os.path.basename(filename)
        return send_from_directory(Config.SAMPLE_IMAGES_FOLDER, safe_name)

    @app.route("/api/setup/schema-sql", methods=["GET"])
    def get_schema_sql():
        schema_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "supabase", "schema.sql"))
        if not os.path.exists(schema_path):
            return jsonify({"error": "schema.sql not found"}), 404
        with open(schema_path, "r", encoding="utf-8") as f:
            return jsonify({"sql": f.read()}), 200

    @app.errorhandler(413)
    def file_too_large(_err):
        return jsonify({"error": f"File exceeds maximum allowed upload size ({Config.MAX_UPLOAD_BYTES // (1024 * 1024)} MB)."}), 413

    return app


app = create_app()

if __name__ == "__main__":
    print(f"Starting DR-Guard Flask backend on port {Config.PORT}...")
    app.run(host="0.0.0.0", port=Config.PORT, debug=False)
