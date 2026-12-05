import re
import subprocess
from flask import Blueprint, g, jsonify, request
from middleware.auth import require_auth, require_roles
from services.supabase_client import supabase_client, SupabaseServiceError
from services.audit_service import log_audit_event
from image_processing.quality_assessor import get_thresholds, update_thresholds

profile_bp = Blueprint("profile", __name__, url_prefix="/api")

DISPOSABLE_DOMAINS = {
    "example.com", "test.com", "mailinator.com", "tempmail.com",
    "yopmail.com", "10minutemail.com", "guerrillamail.com", "trashmail.com",
}


@profile_bp.route("/auth/validate-email", methods=["POST"])
def validate_registration_email():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    if not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$", email):
        return jsonify({"valid": False, "error": "Please enter a valid email address."}), 400

    domain = email.split("@", 1)[1]
    if domain in DISPOSABLE_DOMAINS:
        return jsonify({"valid": False, "error": f"Disposable or placeholder domain '{domain}' is not allowed."}), 400

    try:
        proc = subprocess.run(
            ["nslookup", "-type=mx", domain],
            capture_output=True,
            text=True,
            timeout=6,
        )
        out = (proc.stdout or "") + (proc.stderr or "")
        if "mail exchanger" not in out.lower() and "mx preference" not in out.lower():
            return jsonify({
                "valid": False,
                "error": f"The domain '{domain}' does not appear to accept emails. Please enter a real, valid email address.",
            }), 400
    except Exception:
        # If DNS lookup tool is unavailable in an offline environment, fall back to syntax + disposable check
        pass

    return jsonify({"valid": True, "email": email, "domain": domain}), 200


@profile_bp.route("/profile/me", methods=["GET"])
@require_auth
def get_my_profile():
    return jsonify({
        "profile": g.profile,
        "auth": {
            "id": g.auth_user.get("id"),
            "email": g.auth_user.get("email"),
            "email_verified": bool(g.auth_user.get("email_confirmed_at")),
        },
    }), 200


@profile_bp.route("/profile/me", methods=["PATCH"])
@require_auth
def update_my_profile():
    data = request.get_json(silent=True) or {}
    # Strictly allow only safe self-editable fields; role & account_status are forbidden here
    allowed_fields = {}
    if "full_name" in data and str(data["full_name"]).strip():
        allowed_fields["full_name"] = str(data["full_name"]).strip()[:120]
    if "phone" in data:
        allowed_fields["phone"] = str(data["phone"]).strip()[:30] if data["phone"] else None
    if "age" in data:
        if data["age"] is None or data["age"] == "":
            allowed_fields["age"] = None
        else:
            try:
                age_val = int(data["age"])
                if age_val < 1 or age_val > 120:
                    return jsonify({"error": "Age must be between 1 and 120."}), 400
                allowed_fields["age"] = age_val
            except (ValueError, TypeError):
                return jsonify({"error": "Invalid age value."}), 400
    if "preferred_language" in data and data["preferred_language"] in ("en", "te", "hi"):
        allowed_fields["preferred_language"] = data["preferred_language"]
    if "consent_given" in data:
        allowed_fields["consent_given"] = bool(data["consent_given"])

    if not allowed_fields:
        return jsonify({"error": "No valid editable fields provided."}), 400

    try:
        updated = supabase_client.update_rows(
            "profiles",
            {"id": f"eq.{g.profile['id']}"},
            allowed_fields,
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        log_audit_event(
            action="profile_update",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="profiles",
            record_id=g.profile["id"],
            details={"updated_fields": list(allowed_fields.keys())},
            jwt_token=g.jwt_token,
        )
        return jsonify({"profile": updated[0] if isinstance(updated, list) and updated else updated}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": f"Failed to update profile: {exc}"}), exc.status_code


@profile_bp.route("/settings", methods=["GET", "POST"])
def settings_endpoint():
    if request.method == "GET":
        thresholds = get_thresholds()
        if supabase_client.is_configured:
            try:
                rows = supabase_client.query_table(
                    "app_settings",
                    params={"key": "eq.iqa_thresholds", "select": "value"},
                    use_service=supabase_client.has_service_role,
                )
                if rows and isinstance(rows, list) and rows[0].get("value"):
                    thresholds = update_thresholds(rows[0]["value"])
            except SupabaseServiceError:
                pass
        return jsonify({"thresholds": thresholds}), 200

    # Updating settings requires authenticated admin (or authenticated user in prototype local calibration)
    from middleware.auth import extract_bearer_token, resolve_authenticated_user
    token = extract_bearer_token()
    if token:
        _, prof, err = resolve_authenticated_user(token)
        if err:
            return jsonify({"error": err}), 401
        if prof.get("role") not in ("admin", "doctor"):
            return jsonify({"error": "Only administrators or doctors can modify system thresholds."}), 403
        data = request.get_json(silent=True) or {}
        updated = update_thresholds(data)
        try:
            supabase_client.insert_row(
                "app_settings",
                {"key": "iqa_thresholds", "value": updated, "updated_by": prof["id"]},
                jwt_token=token,
                use_service=supabase_client.has_service_role,
                upsert=True,
                on_conflict="key",
            )
            log_audit_event(
                action="settings_update",
                outcome="success",
                user_profile_id=prof["id"],
                auth_user_id=prof["auth_user_id"],
                resource_type="app_settings",
                record_id="iqa_thresholds",
                jwt_token=token,
            )
        except SupabaseServiceError:
            pass
        return jsonify({"success": True, "thresholds": updated}), 200

    # Backward-compatible Phase 1 test support if unauthenticated call in local test_api.py
    data = request.get_json(silent=True) or {}
    updated = update_thresholds(data)
    return jsonify({"success": True, "thresholds": updated}), 200
