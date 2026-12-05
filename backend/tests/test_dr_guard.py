import os
import sys
import numpy as np
import pytest

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BACKEND_DIR)

from app import create_app  # noqa: E402
from image_processing.quality_assessor import assess_image_quality  # noqa: E402
from ai.bilateral import compute_bilateral_comparison  # noqa: E402
from reports.pdf_generator import generate_examination_pdf  # noqa: E402


@pytest.fixture
def client():
    app = create_app()
    app.config["TESTING"] = True
    return app.test_client()


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "online"
    assert "opencv_version" in data


def test_iqa_good_and_blurry_samples(client):
    good_res = client.post("/api/assess-quality", json={"filename": "sample_good_normal.jpg"})
    assert good_res.status_code == 200
    good_qa = good_res.get_json()
    assert good_qa["overall_status"] in ("Good", "Acceptable")
    assert good_qa["can_proceed"] is True

    blur_res = client.post("/api/assess-quality", json={"filename": "sample_unsuitable_blurry.jpg"})
    assert blur_res.status_code == 200
    blur_qa = blur_res.get_json()
    assert blur_qa["overall_status"] in ("Poor", "Unsuitable")
    assert blur_qa["can_proceed"] is False


def test_iqa_rejects_blank_image():
    blank = np.zeros((400, 400, 3), dtype=np.uint8)
    qa = assess_image_quality(blank)
    assert qa["overall_status"] == "Unsuitable"
    assert qa["can_proceed"] is False


def test_bilateral_comparison_logic():
    # Complete bilateral with asymmetry >= 2
    res = compute_bilateral_comparison(
        {"quality_status": "Good", "predicted_grade": 0, "predicted_label": "No DR"},
        {"quality_status": "Good", "predicted_grade": 3, "predicted_label": "Severe"},
        asymmetry_threshold=2,
    )
    assert res["comparison_status"] == "complete"
    assert res["grade_difference"] == 3
    assert res["review_suggested"] is True

    # Missing left eye
    inc_missing = compute_bilateral_comparison(
        {"quality_status": "Good", "predicted_grade": 1, "predicted_label": "Mild"},
        None,
    )
    assert inc_missing["comparison_status"] == "incomplete_missing_eye"
    assert inc_missing["status_label"] == "Bilateral comparison incomplete"
    assert inc_missing["grade_difference"] is None

    # Poor quality right eye
    inc_bad_qa = compute_bilateral_comparison(
        {"quality_status": "Unsuitable", "predicted_grade": None, "predicted_label": None},
        {"quality_status": "Good", "predicted_grade": 1, "predicted_label": "Mild"},
    )
    assert inc_bad_qa["comparison_status"] == "incomplete_unsuitable_quality"
    assert inc_bad_qa["status_label"] == "Bilateral comparison incomplete"


def test_protected_routes_require_auth(client):
    for path in [
        "/api/profile/me",
        "/api/examinations",
        "/api/progression",
        "/api/doctor/cases",
        "/api/admin/users",
        "/api/admin/audit-logs",
    ]:
        res = client.get(path)
        assert res.status_code == 401, f"Expected 401 for {path}, got {res.status_code}"


def test_role_enforcement_blocks_patient_from_doctor_and_admin(client, monkeypatch):
    import middleware.auth as auth_mod

    monkeypatch.setattr(
        auth_mod,
        "resolve_authenticated_user",
        lambda _tok: (
            {"id": "auth-1", "email": "p@example.com", "email_confirmed_at": "2026-01-01"},
            {"id": "prof-1", "auth_user_id": "auth-1", "role": "patient", "account_status": "active"},
            None,
        ),
    )
    headers = {"Authorization": "Bearer test-token"}
    assert client.get("/api/doctor/cases", headers=headers).status_code == 403
    assert client.get("/api/admin/users", headers=headers).status_code == 403
    assert client.get("/api/admin/audit-logs", headers=headers).status_code == 403


def test_pdf_generation_real_structure():
    sample_path = os.path.join(BACKEND_DIR, "sample_images", "sample_good_normal.jpg")
    pdf_bytes = generate_examination_pdf({
        "session_code": "DRG-TEST-001",
        "model_version": "dr-mobilenetv2-aptos2019-v1.0",
        "examination": {"id": "ex-1", "session_code": "DRG-TEST-001", "examination_date": "2026-12-05T10:00:00Z", "status": "reviewed"},
        "patient": {"full_name": "Test Patient", "email": "patient@example.com", "age": 52, "phone": "+91 9000000000"},
        "eyes": {
            "OD": {
                "image_path": sample_path,
                "quality": {"quality_status": "Good", "overall_score": 88.4, "blur_status": "Sharp", "blur_variance": 42.1, "brightness_status": "Optimal", "contrast_status": "Good"},
                "prediction": {"predicted_grade": 0, "predicted_label": "No DR", "confidence": 91.2},
                "review": {"agreement_status": "agree", "reviewed_label": "No DR", "comments": "Verified clear.", "reviewed_at": "2026-12-05T10:05:00Z"},
            },
            "OS": None,
        },
        "bilateral": {
            "od_label": "No DR",
            "od_grade": 0,
            "os_label": "Not provided",
            "os_grade": None,
            "grade_difference": None,
            "status_label": "Bilateral comparison incomplete",
            "summary_notes": "Left eye not provided.",
        },
    })
    assert pdf_bytes.startswith(b"%PDF-")
    assert len(pdf_bytes) > 2000


def test_trained_model_and_gradcam_if_present():
    from config import Config
    if not os.path.exists(Config.DR_MODEL_PATH):
        pytest.skip("Trained APTOS model weights not yet present.")
    from ai.dr_classifier import predict_dr_grade
    from ai.gradcam import generate_real_gradcam

    sample_path = os.path.join(BACKEND_DIR, "sample_images", "sample_good_npdr.jpg")
    pred = predict_dr_grade(sample_path)
    assert pred["model_configured"] is True
    assert pred["predicted_grade"] in range(5)
    assert len(pred["class_probabilities"]) == 5

    gcam = generate_real_gradcam(sample_path, class_index=pred["predicted_grade"])
    assert gcam["available"] is True
    assert gcam["overlay_base64"].startswith("data:image/jpeg;base64,")
    assert gcam["heatmap_base64"].startswith("data:image/jpeg;base64,")


def test_gemini_unavailable_when_key_missing(monkeypatch):
    from config import Config
    from services.gemini_service import ask_medical_assistant

    monkeypatch.setattr(Config, "GEMINI_API_KEY", "")
    res = ask_medical_assistant("What is DR?", language="en")
    assert res["available"] is False
    assert "not configured" in res["error"].lower()


def test_fl_dp_results_loaded_if_present():
    from config import Config
    from federated_learning.fl_dp_service import load_fl_dp_results

    if not os.path.exists(Config.FL_DP_RESULTS_PATH):
        pytest.skip("FL/DP results not yet generated.")
    data = load_fl_dp_results()
    assert data["is_simulated_federation"] is True
    assert len(data["client_summary"]) == 3
    assert len(data["fedavg_rounds"]) >= 3
    assert len(data["dp_mechanism"]["experiments"]) >= 3


def test_email_report_service_unconfigured_and_mocked(monkeypatch):
    from config import Config
    from services.email_service import send_report_email
    import smtplib

    monkeypatch.setattr(Config, "SMTP_USER", "")
    monkeypatch.setattr(Config, "SMTP_PASSWORD", "")
    unconf = send_report_email("p@example.com", "Patient", "DRG-1")
    assert unconf["configured"] is False
    assert unconf["sent"] is False

    sent_msgs = []

    class DummySMTP:
        def __init__(self, *_a, **_kw):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *_a):
            return False

        def login(self, _u, _p):
            pass

        def send_message(self, msg):
            sent_msgs.append(msg)

    monkeypatch.setattr(Config, "SMTP_USER", "sender@example.com")
    monkeypatch.setattr(Config, "SMTP_PASSWORD", "app-pass")
    monkeypatch.setattr(Config, "SMTP_PORT", 465)
    monkeypatch.setattr(smtplib, "SMTP_SSL", DummySMTP)

    res = send_report_email(
        "p@example.com",
        "Patient",
        "DRG-1",
        delivery_mode="both",
        pdf_bytes=b"%PDF-1.4 test",
        pdf_filename="report.pdf",
        signed_url="https://example.com/signed.pdf",
    )
    assert res["sent"] is True
    assert len(sent_msgs) == 1
    assert "https://example.com/signed.pdf" in sent_msgs[0].get_body(preferencelist=("plain",)).get_content()


def test_validate_email_blocks_disposable_and_invalid_domains(client):
    res_bad = client.post("/api/auth/validate-email", json={"email": "not-an-email"})
    assert res_bad.status_code == 400

    res_disp = client.post("/api/auth/validate-email", json={"email": "user@mailinator.com"})
    assert res_disp.status_code == 400
