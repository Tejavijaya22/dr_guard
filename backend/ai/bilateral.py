from config import Config

GRADE_TO_LABEL = {c["grade"]: c["label"] for c in Config.DR_CLASSES}


def compute_bilateral_comparison(od_record, os_record, asymmetry_threshold=2):
    """
    Compares Right Eye (OD) and Left Eye (OS) from the same patient examination session.
    Never merges two eyes into a single diagnosis and never invents missing eye grades.
    """
    if not od_record or not os_record:
        missing = []
        if not od_record:
            missing.append("Right Eye (OD)")
        if not os_record:
            missing.append("Left Eye (OS)")
        return {
            "comparison_status": "incomplete_missing_eye",
            "status_label": "Bilateral comparison incomplete",
            "od_grade": od_record.get("predicted_grade") if od_record else None,
            "os_grade": os_record.get("predicted_grade") if os_record else None,
            "od_label": od_record.get("predicted_label") if od_record else "Not provided",
            "os_label": os_record.get("predicted_label") if os_record else "Not provided",
            "od_quality_status": od_record.get("quality_status") if od_record else "Missing",
            "os_quality_status": os_record.get("quality_status") if os_record else "Missing",
            "grade_difference": None,
            "asymmetry_threshold": asymmetry_threshold,
            "review_suggested": False,
            "summary_notes": f"Bilateral comparison incomplete: missing {', '.join(missing)} image or prediction.",
        }

    od_qa = od_record.get("quality_status")
    os_qa = os_record.get("quality_status")
    if od_qa in ("Poor", "Unsuitable") or os_qa in ("Poor", "Unsuitable") or od_record.get("predicted_grade") is None or os_record.get("predicted_grade") is None:
        return {
            "comparison_status": "incomplete_unsuitable_quality",
            "status_label": "Bilateral comparison incomplete",
            "od_grade": od_record.get("predicted_grade"),
            "os_grade": os_record.get("predicted_grade"),
            "od_label": od_record.get("predicted_label") or "Unavailable",
            "os_label": os_record.get("predicted_label") or "Unavailable",
            "od_quality_status": od_qa,
            "os_quality_status": os_qa,
            "grade_difference": None,
            "asymmetry_threshold": asymmetry_threshold,
            "review_suggested": True,
            "summary_notes": "Bilateral comparison incomplete because one or both eye images did not pass Image Quality Assessment.",
        }

    od_grade = int(od_record["predicted_grade"])
    os_grade = int(os_record["predicted_grade"])
    diff = abs(od_grade - os_grade)
    review_suggested = diff >= int(asymmetry_threshold) or od_grade >= 2 or os_grade >= 2

    if diff == 0:
        note = "Symmetric recorded AI grades between OD and OS."
    elif diff >= int(asymmetry_threshold):
        note = (
            f"Inter-eye grade asymmetry of {diff} stage(s) detected (configured threshold >= {asymmetry_threshold}). "
            "Asymmetric diabetic retinopathy can occur clinically and is flagged for ophthalmologist review."
        )
    else:
        note = (
            f"Inter-eye difference of {diff} stage(s) observed (below asymmetry review threshold {asymmetry_threshold}). "
            "Different severity between eyes is clinically possible."
        )

    return {
        "comparison_status": "complete",
        "status_label": "Asymmetry Review Suggested" if diff >= int(asymmetry_threshold) else "Bilateral Comparison Complete",
        "od_grade": od_grade,
        "os_grade": os_grade,
        "od_label": GRADE_TO_LABEL.get(od_grade, str(od_grade)),
        "os_label": GRADE_TO_LABEL.get(os_grade, str(os_grade)),
        "od_quality_status": od_qa,
        "os_quality_status": os_qa,
        "grade_difference": diff,
        "asymmetry_threshold": int(asymmetry_threshold),
        "review_suggested": review_suggested,
        "summary_notes": note,
    }
