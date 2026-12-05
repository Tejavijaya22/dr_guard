import base64
import os
import uuid
from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request
from PIL import Image
import io

from config import Config
from middleware.auth import require_auth
from services.supabase_client import supabase_client, SupabaseServiceError
from services.audit_service import log_audit_event
from image_processing.quality_assessor import assess_image_quality
from ai.dr_classifier import predict_dr_grade
from ai.gradcam import generate_real_gradcam
from ai.bilateral import compute_bilateral_comparison

screening_bp = Blueprint("screening", __name__, url_prefix="/api")

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg"}
ALLOWED_FORMATS = {"PNG", "JPEG", "JPG"}


def _validate_image_bytes(raw_bytes, filename):
    if not raw_bytes or len(raw_bytes) == 0:
        return None, "Uploaded file is empty."
    if len(raw_bytes) > Config.MAX_UPLOAD_BYTES:
        return None, f"File size exceeds maximum limit of {Config.MAX_UPLOAD_BYTES // (1024 * 1024)} MB."
    if "." not in filename or filename.rsplit(".", 1)[1].lower() not in ALLOWED_EXTENSIONS:
        return None, "Unsupported file extension. Only JPG, JPEG, and PNG are allowed."
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img2:
            fmt = (img2.format or "").upper()
            width, height = img2.size
            if fmt not in ALLOWED_FORMATS:
                return None, f"Invalid actual image format '{fmt}'. Only JPEG and PNG are permitted."
            return {"width": width, "height": height, "format": fmt}, None
    except Exception:
        return None, "Corrupted or invalid image file."


def _can_access_exam(exam):
    role = g.profile["role"]
    if role == "admin":
        return True
    if exam["patient_id"] == g.profile["id"]:
        return True
    if role == "doctor" and (exam.get("assigned_doctor_id") in (None, g.profile["id"])):
        return True
    return False


def _hydrate_examination(exam, jwt_token):
    exam_id = exam["id"]
    use_srv = supabase_client.has_service_role
    images = supabase_client.query_table(
        "retinal_images",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )
    iqas = supabase_client.query_table(
        "image_quality_results",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )
    preds = supabase_client.query_table(
        "predictions",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )
    gcams = supabase_client.query_table(
        "gradcam_results",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )
    bilat = supabase_client.query_table(
        "bilateral_comparisons",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )
    reviews = supabase_client.query_table(
        "doctor_reviews",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )
    reports = supabase_client.query_table(
        "reports",
        params={"examination_id": f"eq.{exam_id}", "select": "*", "order": "created_at.desc"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )

    iqa_by_img = {r["image_id"]: r for r in iqas}
    pred_by_img = {r["image_id"]: r for r in preds}
    gcam_by_img = {r["image_id"]: r for r in gcams}
    rev_by_eye = {r["eye_side"]: r for r in reviews}

    eyes = {"OD": None, "OS": None}
    for img in images:
        eye_side = img["eye_side"]
        signed_img_url = supabase_client.create_signed_url(
            "retinal-images", img["storage_path"], expires_in=3600, jwt_token=jwt_token, use_service=use_srv
        )
        gcam = gcam_by_img.get(img["id"])
        overlay_url = None
        heatmap_url = None
        if gcam:
            overlay_url = supabase_client.create_signed_url(
                "gradcam-heatmaps", gcam["overlay_storage_path"], expires_in=3600, jwt_token=jwt_token, use_service=use_srv
            )
            heatmap_url = supabase_client.create_signed_url(
                "gradcam-heatmaps", gcam["heatmap_storage_path"], expires_in=3600, jwt_token=jwt_token, use_service=use_srv
            )

        eyes[eye_side] = {
            "image": {**img, "signed_url": signed_img_url},
            "quality": iqa_by_img.get(img["id"]),
            "prediction": pred_by_img.get(img["id"]),
            "gradcam": {**gcam, "overlay_signed_url": overlay_url, "heatmap_signed_url": heatmap_url} if gcam else None,
            "review": rev_by_eye.get(eye_side),
        }

    for rep in reports:
        rep["signed_url"] = supabase_client.create_signed_url(
            "pdf-reports", rep["storage_path"], expires_in=3600, jwt_token=jwt_token, use_service=use_srv
        )

    return {
        "examination": exam,
        "eyes": eyes,
        "bilateral": bilat[0] if bilat else None,
        "reviews": reviews,
        "reports": reports,
    }


@screening_bp.route("/examinations", methods=["POST"])
@require_auth
def create_examination():
    data = request.get_json(silent=True) or {}
    session_code = f"DRG-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    payload = {
        "patient_id": g.profile["id"],
        "session_code": session_code,
        "hospital_client": data.get("hospital_client"),
        "notes": data.get("notes"),
        "status": "in_progress",
    }
    try:
        exam = supabase_client.insert_row(
            "examinations",
            payload,
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        log_audit_event(
            action="examination_create",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="examinations",
            record_id=exam["id"],
            jwt_token=g.jwt_token,
        )
        return jsonify({"examination": exam}), 201
    except SupabaseServiceError as exc:
        return jsonify({"error": f"Failed to create examination: {exc}"}), exc.status_code


@screening_bp.route("/examinations", methods=["GET"])
@require_auth
def list_my_examinations():
    try:
        exams = supabase_client.query_table(
            "examinations",
            params={
                "patient_id": f"eq.{g.profile['id']}",
                "select": "*",
                "order": "examination_date.desc",
            },
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        enriched = []
        for ex in exams:
            enriched.append(_hydrate_examination(ex, g.jwt_token))
        return jsonify({"examinations": enriched}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": f"Failed to load examinations: {exc}"}), exc.status_code


@screening_bp.route("/examinations/<exam_id>", methods=["GET"])
@require_auth
def get_examination_detail(exam_id):
    try:
        rows = supabase_client.query_table(
            "examinations",
            params={"id": f"eq.{exam_id}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        if not rows:
            return jsonify({"error": "Examination not found."}), 404
        exam = rows[0]
        if not _can_access_exam(exam):
            log_audit_event(
                action="examination_access_denied",
                outcome="denied",
                user_profile_id=g.profile["id"],
                auth_user_id=g.auth_user["id"],
                resource_type="examinations",
                record_id=exam_id,
                jwt_token=g.jwt_token,
            )
            return jsonify({"error": "You are not authorized to access this examination."}), 403
        hydrated = _hydrate_examination(exam, g.jwt_token)
        # Include patient info for authorized doctor/admin/patient
        pat_rows = supabase_client.query_table(
            "profiles",
            params={"id": f"eq.{exam['patient_id']}", "select": "id,full_name,email,age,phone,created_at"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        hydrated["patient"] = pat_rows[0] if pat_rows else None
        return jsonify(hydrated), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": f"Failed to retrieve examination: {exc}"}), exc.status_code


@screening_bp.route("/examinations/<exam_id>/upload", methods=["POST"])
@require_auth
def upload_eye_image(exam_id):
    try:
        exam_rows = supabase_client.query_table(
            "examinations",
            params={"id": f"eq.{exam_id}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        if not exam_rows:
            return jsonify({"error": "Examination session not found."}), 404
        exam = exam_rows[0]
        if exam["patient_id"] != g.profile["id"] and g.profile["role"] != "admin":
            return jsonify({"error": "Only the examination owner can upload retinal images."}), 403
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code

    eye_side = None
    eye_confirmed = False
    upload_source = "upload"
    raw_bytes = None
    orig_filename = "retinal_scan.jpg"

    if "image" in request.files:
        f = request.files["image"]
        orig_filename = f.filename or "retinal_scan.jpg"
        raw_bytes = f.read()
        eye_side = (request.form.get("eye_side") or "").upper()
        eye_confirmed = str(request.form.get("eye_confirmed", "false")).lower() == "true"
        upload_source = request.form.get("upload_source", "upload")
    elif request.is_json:
        body = request.get_json() or {}
        eye_side = (body.get("eye_side") or "").upper()
        eye_confirmed = bool(body.get("eye_confirmed", False))
        upload_source = body.get("upload_source", "camera")
        orig_filename = body.get("filename", f"camera_{eye_side}_{uuid.uuid4().hex[:6]}.jpg")
        b64 = body.get("image_base64", "")
        if "," in b64:
            b64 = b64.split(",", 1)[1]
        try:
            raw_bytes = base64.b64decode(b64)
        except Exception:
            return jsonify({"error": "Invalid base64 image payload."}), 400
    else:
        return jsonify({"error": "Missing image payload."}), 400

    if eye_side not in ("OD", "OS"):
        return jsonify({"error": "eye_side must be explicitly specified as 'OD' (Right Eye) or 'OS' (Left Eye)."}), 400
    if not eye_confirmed:
        return jsonify({"error": "Please confirm the eye-side label (OD or OS) before submitting."}), 400
    if upload_source not in ("upload", "camera", "sample"):
        upload_source = "upload"

    meta, val_err = _validate_image_bytes(raw_bytes, orig_filename)
    if val_err:
        return jsonify({"error": val_err}), 400

    ext = "png" if meta["format"] == "PNG" else "jpg"
    mime_type = "image/png" if ext == "png" else "image/jpeg"
    storage_filename = f"{eye_side}_{uuid.uuid4().hex[:8]}.{ext}"
    storage_path = f"{g.auth_user['id']}/{exam_id}/{storage_filename}"

    # Save local working copy for fast OpenCV/TensorFlow processing & backup
    local_dir = os.path.join(Config.UPLOAD_FOLDER, g.auth_user["id"], exam_id)
    os.makedirs(local_dir, exist_ok=True)
    local_path = os.path.join(local_dir, storage_filename)
    with open(local_path, "wb") as fh:
        fh.write(raw_bytes)

    try:
        supabase_client.upload_storage_file(
            "retinal-images",
            storage_path,
            raw_bytes,
            mime_type,
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        img_row = supabase_client.insert_row(
            "retinal_images",
            {
                "examination_id": exam_id,
                "patient_id": exam["patient_id"],
                "eye_side": eye_side,
                "eye_confirmed": True,
                "storage_path": storage_path,
                "original_filename": orig_filename,
                "file_size_kb": round(len(raw_bytes) / 1024.0, 1),
                "width": meta["width"],
                "height": meta["height"],
                "mime_type": mime_type,
                "upload_source": upload_source,
            },
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
            upsert=True,
            on_conflict="examination_id,eye_side",
        )
        signed_url = supabase_client.create_signed_url(
            "retinal-images", storage_path, expires_in=3600, jwt_token=g.jwt_token, use_service=supabase_client.has_service_role
        )
        log_audit_event(
            action="image_upload",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="retinal_images",
            record_id=img_row["id"],
            details={"eye_side": eye_side, "source": upload_source},
            jwt_token=g.jwt_token,
        )
        return jsonify({"image": {**img_row, "signed_url": signed_url}}), 201
    except SupabaseServiceError as exc:
        return jsonify({"error": f"Failed to store retinal image: {exc}"}), exc.status_code


@screening_bp.route("/examinations/<exam_id>/images/<image_id>", methods=["DELETE"])
@require_auth
def delete_eye_image(exam_id, image_id):
    try:
        rows = supabase_client.query_table(
            "retinal_images",
            params={"id": f"eq.{image_id}", "examination_id": f"eq.{exam_id}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        if not rows:
            return jsonify({"error": "Image record not found."}), 404
        img_row = rows[0]
        if img_row["patient_id"] != g.profile["id"] and g.profile["role"] != "admin":
            return jsonify({"error": "Not authorized to delete this image."}), 403

        supabase_client.delete_storage_file(
            "retinal-images", img_row["storage_path"], jwt_token=g.jwt_token, use_service=supabase_client.has_service_role
        )
        supabase_client.delete_rows(
            "retinal_images",
            {"id": f"eq.{image_id}"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        log_audit_event(
            action="image_delete",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="retinal_images",
            record_id=image_id,
            jwt_token=g.jwt_token,
        )
        return jsonify({"deleted": True, "image_id": image_id}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


def _load_image_bytes_for_record(img_row, jwt_token):
    local_path = os.path.join(Config.UPLOAD_FOLDER, img_row["storage_path"].replace("/", os.sep))
    if os.path.exists(local_path):
        with open(local_path, "rb") as fh:
            return fh.read()
    signed = supabase_client.create_signed_url(
        "retinal-images", img_row["storage_path"], expires_in=300, jwt_token=jwt_token, use_service=supabase_client.has_service_role
    )
    if signed:
        import requests
        r = requests.get(signed, timeout=15)
        if r.status_code == 200:
            os.makedirs(os.path.dirname(local_path), exist_ok=True)
            with open(local_path, "wb") as fh:
                fh.write(r.content)
            return r.content
    return None


@screening_bp.route("/examinations/<exam_id>/assess-quality", methods=["POST"])
@require_auth
def assess_exam_eye_quality(exam_id):
    body = request.get_json(silent=True) or {}
    eye_side = (body.get("eye_side") or "").upper()
    if eye_side not in ("OD", "OS"):
        return jsonify({"error": "eye_side ('OD' or 'OS') is required."}), 400

    try:
        imgs = supabase_client.query_table(
            "retinal_images",
            params={"examination_id": f"eq.{exam_id}", "eye_side": f"eq.{eye_side}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        if not imgs:
            return jsonify({"error": f"No {eye_side} image uploaded for this examination."}), 404
        img_row = imgs[0]
        if img_row["patient_id"] != g.profile["id"] and g.profile["role"] not in ("admin", "doctor"):
            return jsonify({"error": "Forbidden"}), 403

        raw_bytes = _load_image_bytes_for_record(img_row, g.jwt_token)
        if not raw_bytes:
            return jsonify({"error": "Unable to retrieve stored image bytes for quality assessment."}), 500

        qa = assess_image_quality(raw_bytes)
        metrics = qa.get("metrics", {})
        iqa_row = supabase_client.insert_row(
            "image_quality_results",
            {
                "image_id": img_row["id"],
                "examination_id": exam_id,
                "patient_id": img_row["patient_id"],
                "blur_variance": metrics.get("blur", {}).get("value", 0),
                "blur_status": metrics.get("blur", {}).get("status", "Unknown"),
                "mean_brightness": metrics.get("brightness", {}).get("value", 0),
                "brightness_status": metrics.get("brightness", {}).get("status", "Unknown"),
                "rms_contrast": metrics.get("contrast", {}).get("value", 0),
                "contrast_status": metrics.get("contrast", {}).get("status", "Unknown"),
                "width": metrics.get("dimensions", {}).get("width", 0),
                "height": metrics.get("dimensions", {}).get("height", 0),
                "overall_score": qa.get("overall_score", 0),
                "quality_status": qa.get("overall_status", "Unsuitable"),
                "issues": qa.get("issues", []),
                "recommendation": qa.get("recommendation"),
                "thresholds_used": qa.get("thresholds_used", {}),
            },
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
            upsert=True,
            on_conflict="image_id",
        )
        if not qa.get("can_proceed"):
            supabase_client.update_rows(
                "examinations",
                {"id": f"eq.{exam_id}"},
                {"status": "quality_failed"},
                jwt_token=g.jwt_token,
                use_service=supabase_client.has_service_role,
            )

        return jsonify({"quality_assessment": qa, "record": iqa_row}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@screening_bp.route("/examinations/<exam_id>/predict", methods=["POST"])
@require_auth
def predict_exam_eye(exam_id):
    body = request.get_json(silent=True) or {}
    eye_side = (body.get("eye_side") or "").upper()
    if eye_side not in ("OD", "OS"):
        return jsonify({"error": "eye_side ('OD' or 'OS') is required."}), 400

    try:
        imgs = supabase_client.query_table(
            "retinal_images",
            params={"examination_id": f"eq.{exam_id}", "eye_side": f"eq.{eye_side}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        if not imgs:
            return jsonify({"error": f"No {eye_side} image uploaded for this examination."}), 404
        img_row = imgs[0]
        if img_row["patient_id"] != g.profile["id"] and g.profile["role"] != "admin":
            return jsonify({"error": "Forbidden"}), 403

        # Ensure IQA passed before DR prediction
        iqa_rows = supabase_client.query_table(
            "image_quality_results",
            params={"image_id": f"eq.{img_row['id']}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        raw_bytes = _load_image_bytes_for_record(img_row, g.jwt_token)
        if not raw_bytes:
            return jsonify({"error": "Stored retinal image unavailable."}), 500

        if not iqa_rows:
            qa = assess_image_quality(raw_bytes)
            if not qa.get("can_proceed"):
                return jsonify({
                    "blocked_by_iqa": True,
                    "error": "Image quality is Unsuitable/Poor. DR prediction suppressed.",
                    "quality_assessment": qa,
                }), 422
            qa_status = qa.get("overall_status")
        else:
            qa_status = iqa_rows[0]["quality_status"]
            if qa_status in ("Poor", "Unsuitable"):
                return jsonify({
                    "blocked_by_iqa": True,
                    "error": f"Image quality status is '{qa_status}'. Cannot proceed with DR prediction; please upload or capture a clearer image.",
                }), 422

        pred = predict_dr_grade(raw_bytes)
        if not pred.get("model_configured"):
            return jsonify({
                "model_configured": False,
                "error": pred.get("error", "Model not configured"),
            }), 503

        gcam = generate_real_gradcam(raw_bytes, class_index=pred["predicted_grade"])

        pred_row = supabase_client.insert_row(
            "predictions",
            {
                "image_id": img_row["id"],
                "examination_id": exam_id,
                "patient_id": img_row["patient_id"],
                "eye_side": eye_side,
                "model_version": pred["model_version"],
                "is_demo_mode": False,
                "predicted_grade": pred["predicted_grade"],
                "predicted_label": pred["predicted_label"],
                "confidence": pred["confidence"],
                "class_probabilities": pred["class_probabilities"],
                "clinical_notes": pred["clinical_notes"],
            },
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
            upsert=True,
            on_conflict="image_id",
        )

        gcam_row = None
        overlay_signed = None
        heatmap_signed = None
        if gcam.get("available"):
            auth_uid = g.auth_user["id"]
            overlay_path = f"{auth_uid}/{exam_id}/{eye_side}_gradcam_overlay.jpg"
            heatmap_path = f"{auth_uid}/{exam_id}/{eye_side}_gradcam_heatmap.jpg"

            local_gcam_dir = os.path.join(Config.UPLOAD_FOLDER, auth_uid, exam_id)
            os.makedirs(local_gcam_dir, exist_ok=True)
            with open(os.path.join(local_gcam_dir, f"{eye_side}_gradcam_overlay.jpg"), "wb") as fh:
                fh.write(gcam["overlay_bytes"])
            with open(os.path.join(local_gcam_dir, f"{eye_side}_gradcam_heatmap.jpg"), "wb") as fh:
                fh.write(gcam["heatmap_bytes"])

            supabase_client.upload_storage_file(
                "gradcam-heatmaps", overlay_path, gcam["overlay_bytes"], "image/jpeg",
                jwt_token=g.jwt_token, use_service=supabase_client.has_service_role,
            )
            supabase_client.upload_storage_file(
                "gradcam-heatmaps", heatmap_path, gcam["heatmap_bytes"], "image/jpeg",
                jwt_token=g.jwt_token, use_service=supabase_client.has_service_role,
            )
            gcam_row = supabase_client.insert_row(
                "gradcam_results",
                {
                    "image_id": img_row["id"],
                    "examination_id": exam_id,
                    "patient_id": img_row["patient_id"],
                    "heatmap_storage_path": heatmap_path,
                    "overlay_storage_path": overlay_path,
                    "target_layer": gcam.get("target_layer"),
                    "method": gcam.get("method"),
                    "explanation": gcam.get("explanation"),
                },
                jwt_token=g.jwt_token,
                use_service=supabase_client.has_service_role,
                upsert=True,
                on_conflict="image_id",
            )
            overlay_signed = supabase_client.create_signed_url(
                "gradcam-heatmaps", overlay_path, expires_in=3600, jwt_token=g.jwt_token, use_service=supabase_client.has_service_role
            )
            heatmap_signed = supabase_client.create_signed_url(
                "gradcam-heatmaps", heatmap_path, expires_in=3600, jwt_token=g.jwt_token, use_service=supabase_client.has_service_role
            )

        # Recompute bilateral comparison for this examination
        bilateral = _recompute_bilateral(exam_id, img_row["patient_id"], g.jwt_token)
        supabase_client.update_rows(
            "examinations",
            {"id": f"eq.{exam_id}"},
            {"status": "pending_review"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )

        log_audit_event(
            action="ai_prediction",
            outcome="success",
            user_profile_id=g.profile["id"],
            auth_user_id=g.auth_user["id"],
            resource_type="predictions",
            record_id=pred_row["id"],
            details={"eye_side": eye_side, "grade": pred["predicted_grade"], "model": pred["model_version"]},
            jwt_token=g.jwt_token,
        )

        return jsonify({
            "prediction": pred_row,
            "prediction_meta": pred,
            "gradcam": {
                **(gcam_row or {}),
                "available": gcam.get("available", False),
                "overlay_base64": gcam.get("overlay_base64"),
                "heatmap_base64": gcam.get("heatmap_base64"),
                "overlay_signed_url": overlay_signed,
                "heatmap_signed_url": heatmap_signed,
                "explanation": gcam.get("explanation"),
            },
            "bilateral": bilateral,
        }), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


def _recompute_bilateral(exam_id, patient_id, jwt_token):
    use_srv = supabase_client.has_service_role
    iqas = supabase_client.query_table(
        "image_quality_results",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )
    preds = supabase_client.query_table(
        "predictions",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )
    imgs = supabase_client.query_table(
        "retinal_images",
        params={"examination_id": f"eq.{exam_id}", "select": "*"},
        jwt_token=jwt_token,
        use_service=use_srv,
    )

    iqa_by_img = {r["image_id"]: r for r in iqas}
    pred_by_img = {r["image_id"]: r for r in preds}

    eye_records = {"OD": None, "OS": None}
    for img in imgs:
        es = img["eye_side"]
        iqa = iqa_by_img.get(img["id"])
        pred = pred_by_img.get(img["id"])
        eye_records[es] = {
            "quality_status": iqa["quality_status"] if iqa else "Not Assessed",
            "predicted_grade": pred["predicted_grade"] if pred else None,
            "predicted_label": pred["predicted_label"] if pred else None,
        }

    comp = compute_bilateral_comparison(
        eye_records["OD"],
        eye_records["OS"],
        asymmetry_threshold=Config.BILATERAL_ASYMMETRY_THRESHOLD,
    )
    row = supabase_client.insert_row(
        "bilateral_comparisons",
        {
            "examination_id": exam_id,
            "patient_id": patient_id,
            "od_grade": comp["od_grade"],
            "os_grade": comp["os_grade"],
            "od_label": comp["od_label"],
            "os_label": comp["os_label"],
            "od_quality_status": comp["od_quality_status"],
            "os_quality_status": comp["os_quality_status"],
            "grade_difference": comp["grade_difference"],
            "comparison_status": comp["comparison_status"],
            "asymmetry_threshold": comp["asymmetry_threshold"],
            "review_suggested": comp["review_suggested"],
            "summary_notes": comp["summary_notes"],
        },
        jwt_token=jwt_token,
        use_service=use_srv,
        upsert=True,
        on_conflict="examination_id",
    )
    return {**row, "status_label": comp["status_label"]}


@screening_bp.route("/examinations/<exam_id>/bilateral", methods=["GET"])
@require_auth
def get_bilateral_for_exam(exam_id):
    try:
        rows = supabase_client.query_table(
            "examinations",
            params={"id": f"eq.{exam_id}", "select": "*"},
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        if not rows:
            return jsonify({"error": "Examination not found."}), 404
        exam = rows[0]
        if not _can_access_exam(exam):
            return jsonify({"error": "Forbidden"}), 403
        bilat = _recompute_bilateral(exam_id, exam["patient_id"], g.jwt_token)
        return jsonify({"bilateral": bilat}), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code


@screening_bp.route("/progression", methods=["GET"])
@require_auth
def get_patient_progression():
    """
    Returns chronological OD & OS grades and IQA status for the authenticated patient ONLY.
    """
    try:
        exams = supabase_client.query_table(
            "examinations",
            params={
                "patient_id": f"eq.{g.profile['id']}",
                "select": "*",
                "order": "examination_date.asc",
            },
            jwt_token=g.jwt_token,
            use_service=supabase_client.has_service_role,
        )
        timeline = []
        for ex in exams:
            hyd = _hydrate_examination(ex, g.jwt_token)
            od = hyd["eyes"].get("OD") or {}
            os_eye = hyd["eyes"].get("OS") or {}
            timeline.append({
                "examination_id": ex["id"],
                "session_code": ex["session_code"],
                "examination_date": ex["examination_date"],
                "od_grade": (od.get("prediction") or {}).get("predicted_grade"),
                "od_label": (od.get("prediction") or {}).get("predicted_label"),
                "od_quality": (od.get("quality") or {}).get("quality_status"),
                "os_grade": (os_eye.get("prediction") or {}).get("predicted_grade"),
                "os_label": (os_eye.get("prediction") or {}).get("predicted_label"),
                "os_quality": (os_eye.get("quality") or {}).get("quality_status"),
                "model_version": (od.get("prediction") or {}).get("model_version") or (os_eye.get("prediction") or {}).get("model_version"),
            })
        return jsonify({
            "timeline": timeline,
            "notice": "Recorded AI grade changes over time can be affected by image quality, illumination, and model version differences and do not automatically indicate clinical disease progression.",
        }), 200
    except SupabaseServiceError as exc:
        return jsonify({"error": str(exc)}), exc.status_code
