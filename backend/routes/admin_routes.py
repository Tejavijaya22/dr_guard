import requests
from flask import Blueprint, g, jsonify, request
from config import Config
from middleware.auth import require_roles
from services.supabase_client import supabase_client, SupabaseServiceError
from services.audit_service import log_audit_event

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.route("/stats", methods=["GET"])
@require_roles("admin")
def admin_stats():
    use_srv = supabase_client.has_service_role
    try:
        profiles = supabase_client.query_table(
            "profiles", params={"select": "id,role,account_status"}, jwt_token=g.jwt_token, use_service=use_srv
        )
        exams = supabase_client.query_table(
            "examinations", params={"select": "id,status"}, jwt_token=g.jwt_token, use_service=use_srv
        )
        reports = supabase_client.query_table(
            "reports", params={"select": "id"}, jwt_token=g.jwt_token, use_service=use_srv
        )

        return jsonify({
            "total_users": len(profiles),
            "total_patients": sum(1 for p in profiles if p["role"] == "patient"),
            "total_doctors": sum(1 for p in profiles if p["role"] == "doctor"),
            "total_hospital_users": sum(1 for p in profiles if p["role"] == "hospital"),
            "total_admins": sum(1 for p in profiles if p["role"] == "admin"),
            "total_examinations": len(exams),
            "pending_doctor_reviews": sum(1 for e in exams if e["status"] in ("pending_review", "screened")),
            "reviewed_examinations": sum(1 for e in exams if e["status"] == "reviewed"),
            "total_reports": len(reports),
            "service_role_configured": supabase_client.has_service_role,
        }), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@admin_bp.route("/users", methods=["GET"])
@require_roles("admin")
def list_users():
    search = (request.args.get("search") or "").strip().lower()
    role_filter = (request.args.get("role") or "").strip().lower()
    status_filter = (request.args.get("status") or "").strip().lower()
    use_srv = supabase_client.has_service_role

    try:
        users = supabase_client.query_table(
            "profiles",
            params={
                "select": "id,auth_user_id,full_name,email,phone,age,role,account_status,email_verified,consent_given,hospital_label,created_at,updated_at",
                "order": "created_at.desc",
            },
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        filtered = []
        for u in users:
            if search and search not in (u.get("full_name") or "").lower() and search not in (u.get("email") or "").lower():
                continue
            if role_filter and role_filter != "all" and u.get("role") != role_filter:
                continue
            if status_filter and status_filter != "all" and u.get("account_status") != status_filter:
                continue
            filtered.append(u)
        return jsonify({"users": filtered}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@admin_bp.route("/users/<profile_id>", methods=["PATCH"])
@require_roles("admin")
def update_user_admin(profile_id):
    data = request.get_json(silent=True) or {}
    updates = {}
    if "role" in data:
        if data["role"] not in ("patient", "doctor", "hospital", "admin"):
            return jsonify({"error": "Invalid role."}), 400
        updates["role"] = data["role"]
    if "account_status" in data:
        if data["account_status"] not in ("active", "suspended", "pending"):
            return jsonify({"error": "Invalid account_status."}), 400
        updates["account_status"] = data["account_status"]
    if "hospital_label" in data:
        updates["hospital_label"] = data["hospital_label"]

    if not updates:
        return jsonify({"error": "No valid admin update fields provided."}), 400

    use_srv = supabase_client.has_service_role
    try:
        updated = supabase_client.update_rows(
            "profiles",
            {"id": f"eq.{profile_id}"},
            updates,
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        log_audit_event(
            action="admin_user_update",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="profiles",
            record_id=profile_id,
            details=updates,
            jwt_token=g.jwt_token,
        )
        return jsonify({"user": updated[0] if isinstance(updated, list) and updated else updated}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@admin_bp.route("/users/provision-doctor", methods=["POST"])
@require_roles("admin")
def provision_doctor():
    """
    Authorizes a Doctor account:
    - If SUPABASE_SERVICE_ROLE_KEY is configured and password is supplied, creates a verified Auth user + doctor profile.
    - Otherwise promotes an existing registered user by email to 'doctor'.
    """
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    full_name = str(data.get("full_name", "")).strip()
    password = data.get("password")

    if not email:
        return jsonify({"error": "Email address is required."}), 400

    use_srv = supabase_client.has_service_role
    try:
        existing = supabase_client.query_table(
            "profiles",
            params={"email": f"eq.{email}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        if existing:
            updated = supabase_client.update_rows(
                "profiles",
                {"id": f"eq.{existing[0]['id']}"},
                {"role": "doctor", "account_status": "active", **({"full_name": full_name} if full_name else {})},
                jwt_token=g.jwt_token,
                use_service=use_srv,
            )
            log_audit_event(
                action="admin_promote_doctor",
                outcome="success",
                user_profile_id=g.profile["id"],
                auth_user_id=g.auth_user["id"],
                resource_type="profiles",
                record_id=existing[0]["id"],
                details={"email": email},
                jwt_token=g.jwt_token,
            )
            return jsonify({"user": updated[0] if isinstance(updated, list) and updated else updated, "mode": "promoted_existing"}), 200

        if not use_srv:
            return jsonify({
                "error": "User not registered yet. Either have the doctor register via email first (then promote them here), or configure SUPABASE_SERVICE_ROLE_KEY in backend/.env to create accounts directly."
            }), 400

        if not password or len(password) < 8:
            return jsonify({"error": "Password (min 8 chars) is required to create a new doctor account."}), 400

        r = requests.post(
            f"{Config.SUPABASE_URL}/auth/v1/admin/users",
            headers={
                "apikey": Config.SUPABASE_SERVICE_ROLE_KEY,
                "Authorization": f"Bearer {Config.SUPABASE_SERVICE_ROLE_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "email": email,
                "password": password,
                "email_confirm": True,
                "user_metadata": {"full_name": full_name or email.split("@")[0]},
            },
            timeout=10,
        )
        if r.status_code >= 400:
            return jsonify({"error": f"Supabase Auth Admin error: {r.text}"}), r.status_code
        created_auth = r.json()
        auth_uid = created_auth.get("id")
        updated = supabase_client.update_rows(
            "profiles",
            {"auth_user_id": f"eq.{auth_uid}"},
            {"role": "doctor", "account_status": "active", "email_verified": True},
            use_service=True,
        )
        log_audit_event(
            action="admin_create_doctor",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="profiles",
            record_id=auth_uid,
            details={"email": email},
            jwt_token=g.jwt_token,
        )
        return jsonify({"user": updated[0] if isinstance(updated, list) and updated else updated, "mode": "created_new"}), 201
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@admin_bp.route("/examinations", methods=["GET"])
@require_roles("admin")
def admin_examinations():
    """
    Returns examination metadata, IQA statuses, AI prediction statuses, and doctor review statuses
    without exposing raw retinal image URLs unnecessarily.
    """
    use_srv = supabase_client.has_service_role
    try:
        exams = supabase_client.query_table(
            "examinations",
            params={"select": "id,session_code,patient_id,assigned_doctor_id,examination_date,status,created_at", "order": "examination_date.desc"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        iqas = supabase_client.query_table(
            "image_quality_results",
            params={"select": "examination_id,quality_status,overall_score"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        preds = supabase_client.query_table(
            "predictions",
            params={"select": "examination_id,eye_side,predicted_label,model_version"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        reviews = supabase_client.query_table(
            "doctor_reviews",
            params={"select": "examination_id,eye_side,agreement_status,reviewed_label"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )

        iqa_map = {}
        for q in iqas:
            iqa_map.setdefault(q["examination_id"], []).append(q["quality_status"])
        pred_map = {}
        for p in preds:
            pred_map.setdefault(p["examination_id"], []).append(f"{p['eye_side']}: {p['predicted_label']}")
        rev_map = {}
        for r in reviews:
            rev_map.setdefault(r["examination_id"], []).append(f"{r['eye_side']}: {r['agreement_status']}")

        rows = []
        for ex in exams:
            eid = ex["id"]
            rows.append({
                **ex,
                "quality_statuses": iqa_map.get(eid, []),
                "ai_predictions": pred_map.get(eid, []),
                "doctor_reviews": rev_map.get(eid, []),
            })
        return jsonify({"examinations": rows}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@admin_bp.route("/audit-logs", methods=["GET"])
@require_roles("admin")
def admin_audit_logs():
    use_srv = supabase_client.has_service_role
    try:
        logs = supabase_client.query_table(
            "audit_logs",
            params={"select": "*", "order": "created_at.desc", "limit": "200"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        return jsonify({"logs": logs}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code
