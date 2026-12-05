from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request
from config import Config
from middleware.auth import require_roles
from services.supabase_client import supabase_client, SupabaseServiceError
from services.audit_service import log_audit_event
from routes.screening_routes import _hydrate_examination

doctor_bp = Blueprint("doctor", __name__, url_prefix="/api/doctor")

GRADE_TO_LABEL = {c["grade"]: c["label"] for c in Config.DR_CLASSES}


@doctor_bp.route("/cases", methods=["GET"])
@require_roles("doctor", "admin")
def list_doctor_cases():
    use_srv = supabase_client.has_service_role
    try:
        exams = supabase_client.query_table(
            "examinations",
            params={"select": "*", "order": "examination_date.desc"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        # Filter to assigned or unassigned queue for doctors (admins can view authorized overview)
        if g.profile["role"] == "doctor":
            exams = [
                e for e in exams
                if e.get("assigned_doctor_id") in (None, g.profile["id"])
            ]

        cases = []
        for ex in exams:
            hyd = _hydrate_examination(ex, g.jwt_token)
            pat = supabase_client.query_table(
                "profiles",
                params={"id": f"eq.{ex['patient_id']}", "select": "id,full_name,email,age"},
                jwt_token=g.jwt_token,
                use_service=use_srv,
            )
            hyd["patient"] = pat[0] if pat else {"full_name": "Patient"}
            cases.append(hyd)
        return jsonify({"cases": cases}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@doctor_bp.route("/cases/<exam_id>/review", methods=["POST"])
@require_roles("doctor")
def submit_doctor_review(exam_id):
    data = request.get_json(silent=True) or {}
    eye_side = (data.get("eye_side") or "").upper()
    agreement = (data.get("agreement_status") or "").lower()
    comments = str(data.get("comments", "")).strip()[:1500]

    if eye_side not in ("OD", "OS"):
        return jsonify({"error": "eye_side ('OD' or 'OS') is required."}), 400
    if agreement not in ("agree", "disagree"):
        return jsonify({"error": "agreement_status must be 'agree' or 'disagree'."}), 400

    use_srv = supabase_client.has_service_role
    try:
        exam_rows = supabase_client.query_table(
            "examinations",
            params={"id": f"eq.{exam_id}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        if not exam_rows:
            return jsonify({"error": "Examination not found."}), 404
        exam = exam_rows[0]
        if exam.get("assigned_doctor_id") not in (None, g.profile["id"]):
            return jsonify({"error": "This case is assigned to another doctor."}), 403

        preds = supabase_client.query_table(
            "predictions",
            params={"examination_id": f"eq.{exam_id}", "eye_side": f"eq.{eye_side}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        if not preds:
            return jsonify({"error": f"No AI prediction exists for {eye_side} in this examination."}), 404
        pred = preds[0]
        ai_grade = int(pred["predicted_grade"])
        ai_label = pred["predicted_label"]

        if agreement == "agree":
            reviewed_grade = ai_grade
        else:
            try:
                reviewed_grade = int(data.get("reviewed_grade"))
                if reviewed_grade not in range(5):
                    raise ValueError()
            except (TypeError, ValueError):
                return jsonify({"error": "When disagreeing, a valid reviewed_grade (0-4) must be selected."}), 400

        reviewed_label = GRADE_TO_LABEL[reviewed_grade]

        # Store doctor review SEPARATELY from AI predictions; never overwrite predictions table
        review_row = supabase_client.insert_row(
            "doctor_reviews",
            {
                "examination_id": exam_id,
                "patient_id": exam["patient_id"],
                "doctor_id": g.profile["id"],
                "eye_side": eye_side,
                "ai_grade": ai_grade,
                "ai_label": ai_label,
                "agreement_status": agreement,
                "reviewed_grade": reviewed_grade,
                "reviewed_label": reviewed_label,
                "comments": comments or None,
                "reviewed_at": datetime.now(timezone.utc).isoformat(),
            },
            jwt_token=g.jwt_token,
            use_service=use_srv,
            upsert=True,
            on_conflict="examination_id,eye_side",
        )

        # Assign doctor if unassigned and mark reviewed
        supabase_client.update_rows(
            "examinations",
            {"id": f"eq.{exam_id}"},
            {"assigned_doctor_id": g.profile["id"], "status": "reviewed"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )

        log_audit_event(
            action="doctor_review_submit",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="doctor_reviews",
            record_id=review_row["id"],
            details={
                "examination_id": exam_id,
                "eye_side": eye_side,
                "agreement": agreement,
                "ai_grade": ai_grade,
                "reviewed_grade": reviewed_grade,
            },
            jwt_token=g.jwt_token,
        )

        return jsonify({"review": review_row}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@doctor_bp.route("/stats", methods=["GET"])
@require_roles("doctor", "admin")
def doctor_stats():
    use_srv = supabase_client.has_service_role
    try:
        params = {"select": "*"}
        if g.profile["role"] == "doctor":
            params["doctor_id"] = f"eq.{g.profile['id']}"
        reviews = supabase_client.query_table(
            "doctor_reviews",
            params=params,
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        total = len(reviews)
        agrees = sum(1 for r in reviews if r["agreement_status"] == "agree")
        disagrees = total - agrees
        agreement_pct = round((agrees / total) * 100.0, 1) if total > 0 else None

        cm = None
        if total >= 5:
            cm = [[0] * 5 for _ in range(5)]
            for r in reviews:
                ag = r.get("ai_grade")
                rg = r.get("reviewed_grade")
                if ag in range(5) and rg in range(5):
                    cm[rg][ag] += 1

        return jsonify({
            "total_reviewed": total,
            "agreement_count": agrees,
            "disagreement_count": disagrees,
            "agreement_percentage": agreement_pct,
            "confusion_matrix": cm,
            "confusion_matrix_available": total >= 5,
            "min_for_confusion_matrix": 5,
        }), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code
