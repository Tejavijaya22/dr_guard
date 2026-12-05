import os
import requests
from flask import Blueprint, g, jsonify, request, send_file
import io

from config import Config
from middleware.auth import require_auth
from services.supabase_client import supabase_client, SupabaseServiceError
from services.audit_service import log_audit_event
from services.email_service import send_report_email
from reports.pdf_generator import generate_examination_pdf
from routes.screening_routes import _can_access_exam, _hydrate_examination, _load_image_bytes_for_record

report_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


def _build_and_store_report(exam_id):
    use_srv = supabase_client.has_service_role
    exam_rows = supabase_client.query_table(
        "examinations",
        params={"id": f"eq.{exam_id}", "select": "*"},
        jwt_token=g.jwt_token,
        use_service=use_srv,
    )
    if not exam_rows:
        return None, ("Examination not found.", 404)
    exam = exam_rows[0]
    if not _can_access_exam(exam):
        return None, ("You are not authorized to access a report for this examination.", 403)

    hyd = _hydrate_examination(exam, g.jwt_token)
    pat_rows = supabase_client.query_table(
        "profiles",
        params={"id": f"eq.{exam['patient_id']}", "select": "id,full_name,email,age,phone,auth_user_id"},
        jwt_token=g.jwt_token,
        use_service=use_srv,
    )
    patient = pat_rows[0] if pat_rows else {}

    model_version = None
    for eye_side in ("OD", "OS"):
        eye = hyd["eyes"].get(eye_side)
        if not eye:
            continue
        img_row = eye.get("image")
        if img_row:
            eye["image_bytes"] = _load_image_bytes_for_record(img_row, g.jwt_token)
        gcam = eye.get("gradcam")
        if gcam:
            local_overlay = os.path.join(
                Config.UPLOAD_FOLDER,
                gcam["overlay_storage_path"].replace("/", os.sep),
            )
            if os.path.exists(local_overlay):
                with open(local_overlay, "rb") as fh:
                    eye["gradcam_overlay_bytes"] = fh.read()
            elif gcam.get("overlay_signed_url"):
                r = requests.get(gcam["overlay_signed_url"], timeout=15)
                if r.status_code == 200:
                    eye["gradcam_overlay_bytes"] = r.content
        if eye.get("prediction") and not model_version:
            model_version = eye["prediction"].get("model_version")

    pdf_bytes = generate_examination_pdf({
        "session_code": exam["session_code"],
        "examination": exam,
        "patient": patient,
        "eyes": hyd["eyes"],
        "bilateral": hyd.get("bilateral"),
        "model_version": model_version,
    })

    filename = f"DRGuard_Report_{exam['session_code']}.pdf"
    owner_auth_uid = patient.get("auth_user_id") or g.auth_user["id"]
    storage_path = f"{owner_auth_uid}/{exam_id}/{filename}"

    local_dir = os.path.join(Config.REPORTS_FOLDER, owner_auth_uid, exam_id)
    os.makedirs(local_dir, exist_ok=True)
    with open(os.path.join(local_dir, filename), "wb") as fh:
        fh.write(pdf_bytes)

    supabase_client.upload_storage_file(
        "pdf-reports",
        storage_path,
        pdf_bytes,
        "application/pdf",
        jwt_token=g.jwt_token,
        use_service=use_srv,
    )
    rep_row = supabase_client.insert_row(
        "reports",
        {
            "examination_id": exam_id,
            "patient_id": exam["patient_id"],
            "generated_by": g.profile["id"],
            "storage_path": storage_path,
            "file_name": filename,
        },
        jwt_token=g.jwt_token,
        use_service=use_srv,
    )
    signed_url = supabase_client.create_signed_url(
        "pdf-reports", storage_path, expires_in=3600, jwt_token=g.jwt_token, use_service=use_srv
    )
    return {
        "exam": exam,
        "patient": patient,
        "report": {**rep_row, "signed_url": signed_url},
        "pdf_bytes": pdf_bytes,
        "filename": filename,
        "signed_url": signed_url,
    }, None


@report_bp.route("/generate/<exam_id>", methods=["POST"])
@require_auth
def generate_report(exam_id):
    try:
        built, err = _build_and_store_report(exam_id)
        if err:
            return jsonify({"error": err[0]}), err[1]

        log_audit_event(
            action="report_generate",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="reports",
            record_id=built["report"]["id"],
            details={"examination_id": exam_id},
            jwt_token=g.jwt_token,
        )

        return jsonify({
            "report": built["report"],
            "download_endpoint": f"/api/reports/{built['report']['id']}/download",
        }), 201
    except SupabaseServiceError as exc:
        return jsonify({"error": f"Failed to generate report: {exc}"}), exc.status_code


@report_bp.route("/email/<exam_id>", methods=["POST"])
@require_auth
def email_report(exam_id):
    data = request.get_json(silent=True) or {}
    delivery_mode = (data.get("delivery_mode") or "attachment").lower()
    if delivery_mode not in ("attachment", "link", "both"):
        delivery_mode = "attachment"

    try:
        built, err = _build_and_store_report(exam_id)
        if err:
            return jsonify({"error": err[0]}), err[1]

        patient = built["patient"]
        res = send_report_email(
            to_email=patient.get("email"),
            patient_name=patient.get("full_name"),
            session_code=built["exam"]["session_code"],
            delivery_mode=delivery_mode,
            pdf_bytes=built["pdf_bytes"],
            pdf_filename=built["filename"],
            signed_url=built["signed_url"],
        )
        if not res.get("configured"):
            return jsonify(res), 503
        if not res.get("sent"):
            return jsonify(res), 502

        log_audit_event(
            action="report_emailed",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="reports",
            record_id=built["report"]["id"],
            details={"examination_id": exam_id, "delivery_mode": delivery_mode},
            jwt_token=g.jwt_token,
        )
        return jsonify(res), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": f"Failed to email report: {exc}"}), exc.status_code


@report_bp.route("/<report_id>/download", methods=["GET"])
@require_auth
def download_report(report_id):
    use_srv = supabase_client.has_service_role
    try:
        rows = supabase_client.query_table(
            "reports",
            params={"id": f"eq.{report_id}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        if not rows:
            return jsonify({"error": "Report not found."}), 404
        rep = rows[0]

        exam_rows = supabase_client.query_table(
            "examinations",
            params={"id": f"eq.{rep['examination_id']}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        if not exam_rows or not _can_access_exam(exam_rows[0]):
            return jsonify({"error": "Forbidden"}), 403

        local_file = os.path.join(Config.REPORTS_FOLDER, rep["storage_path"].replace("/", os.sep))
        if os.path.exists(local_file):
            return send_file(local_file, mimetype="application/pdf", as_attachment=True, download_name=rep["file_name"])

        signed = supabase_client.create_signed_url(
            "pdf-reports", rep["storage_path"], expires_in=300, jwt_token=g.jwt_token, use_service=use_srv
        )
        if signed:
            r = requests.get(signed, timeout=20)
            if r.status_code == 200:
                return send_file(
                    io.BytesIO(r.content),
                    mimetype="application/pdf",
                    as_attachment=True,
                    download_name=rep["file_name"],
                )
        return jsonify({"error": "Report file unavailable in storage."}), 404
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@report_bp.route("/<report_id>", methods=["DELETE"])
@require_auth
def delete_report(report_id):
    use_srv = supabase_client.has_service_role
    try:
        rows = supabase_client.query_table(
            "reports",
            params={"id": f"eq.{report_id}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        if not rows:
            return jsonify({"error": "Report not found."}), 404
        rep = rows[0]
        if rep["patient_id"] != g.profile["id"] and g.profile["role"] != "admin":
            return jsonify({"error": "You are not authorized to delete this report."}), 403

        supabase_client.delete_storage_file(
            "pdf-reports", rep["storage_path"], jwt_token=g.jwt_token, use_service=use_srv
        )
        local_file = os.path.join(Config.REPORTS_FOLDER, rep["storage_path"].replace("/", os.sep))
        if os.path.exists(local_file):
            try:
                os.remove(local_file)
            except OSError:
                pass

        supabase_client.delete_rows(
            "reports",
            {"id": f"eq.{report_id}"},
            jwt_token=g.jwt_token,
            use_service=use_srv,
        )
        log_audit_event(
            action="report_delete",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="reports",
            record_id=report_id,
            jwt_token=g.jwt_token,
        )
        return jsonify({"deleted": True, "report_id": report_id}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code
