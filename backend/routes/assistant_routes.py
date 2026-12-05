from flask import Blueprint, g, jsonify, request
from middleware.auth import require_auth
from services.gemini_service import ask_medical_assistant

assistant_bp = Blueprint("assistant", __name__, url_prefix="/api/assistant")


@assistant_bp.route("/chat", methods=["POST"])
@require_auth
def chat_with_assistant():
    data = request.get_json(silent=True) or {}
    message = str(data.get("message", "")).strip()
    history = data.get("history") or []
    language = data.get("language", "en")

    if not message:
        return jsonify({"error": "Message cannot be empty."}), 400
    if len(message) > 2000:
        return jsonify({"error": "Message exceeds maximum length of 2000 characters."}), 400
    if language not in ("en", "te", "hi"):
        language = "en"

    res = ask_medical_assistant(message=message, history=history, language=language)
    if not res.get("available"):
        return jsonify(res), 503
    if res.get("error"):
        return jsonify(res), 502
    return jsonify(res), 200
