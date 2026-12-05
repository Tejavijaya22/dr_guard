"""
Quick verification script for DR-Guard Flask API (run full suite via `pytest tests/test_dr_guard.py`).
"""
from app import app


def test_routes():
    client = app.test_client()

    print("--- 1. Testing GET /api/health ---")
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    print("Health:", data["status"], "OpenCV:", data["opencv_version"], "Model configured:", data["model_configured"])

    print("\n--- 2. Testing POST /api/assess-quality (Good sample) ---")
    res = client.post("/api/assess-quality", json={"filename": "sample_good_normal.jpg"})
    assert res.status_code == 200
    qa = res.get_json()
    print("QA Status:", qa["overall_status"], "Score:", qa["overall_score"])
    assert qa["can_proceed"] is True

    print("\n--- 3. Testing POST /api/assess-quality (Blurry sample) ---")
    res = client.post("/api/assess-quality", json={"filename": "sample_unsuitable_blurry.jpg"})
    assert res.status_code == 200
    qa_bad = res.get_json()
    print("QA Status (blurry):", qa_bad["overall_status"], "Score:", qa_bad["overall_score"])
    assert qa_bad["can_proceed"] is False

    print("\n--- 4. Testing GET /api/settings ---")
    res = client.get("/api/settings")
    assert res.status_code == 200
    print("Thresholds loaded:", list(res.get_json()["thresholds"].keys()))
    print("\nALL QUICK API CHECKS PASSED!")


if __name__ == "__main__":
    test_routes()
