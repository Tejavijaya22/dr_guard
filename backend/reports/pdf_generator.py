import io
import os
from datetime import datetime, timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    Image as RLImage,
    HRFlowable,
)


def _safe_rl_image(img_bytes_or_path, max_w=65 * mm, max_h=48 * mm):
    try:
        if isinstance(img_bytes_or_path, (bytes, bytearray)) and len(img_bytes_or_path) > 0:
            buf = io.BytesIO(img_bytes_or_path)
            img = RLImage(buf, width=max_w, height=max_h, kind="proportional")
            return img
        if isinstance(img_bytes_or_path, str) and os.path.exists(img_bytes_or_path):
            img = RLImage(img_bytes_or_path, width=max_w, height=max_h, kind="proportional")
            return img
    except Exception:
        pass
    return Paragraph("<i>Image unavailable</i>", getSampleStyleSheet()["Normal"])


def generate_examination_pdf(report_data):
    """
    Generates a downloadable PDF examination report from real examination records.
    Returns raw PDF bytes.
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        rightMargin=16 * mm,
        leftMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"DR-Guard Screening Report - {report_data.get('session_code', '')}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "DRTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#1e1b4b"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "DRSubtitle",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#475569"),
        spaceAfter=10,
    )
    section_style = ParagraphStyle(
        "DRSection",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#4c1d95"),
        spaceBefore=10,
        spaceAfter=6,
    )
    normal = ParagraphStyle(
        "DRNormal",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#1e293b"),
    )
    disclaimer_style = ParagraphStyle(
        "DRDisclaimer",
        parent=styles["Normal"],
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#7f1d1d"),
        backColor=colors.HexColor("#fef2f2"),
        borderColor=colors.HexColor("#fecaca"),
        borderWidth=1,
        borderPadding=6,
    )

    story = []
    story.append(Paragraph("DR-Guard — Diabetic Retinopathy Screening Report", title_style))
    story.append(
        Paragraph(
            "Privacy-Preserving Diabetic Retinopathy Detection with Explainable AI and Image Quality Assessment",
            subtitle_style,
        )
    )
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#cbd5e1")))
    story.append(Spacer(1, 8))

    patient = report_data.get("patient", {})
    exam = report_data.get("examination", {})
    meta_rows = [
        ["Examination ID / Session", exam.get("session_code") or exam.get("id") or "N/A", "Exam Date & Time", str(exam.get("examination_date") or "N/A")],
        ["Patient Name", patient.get("full_name") or "N/A", "Patient Email", patient.get("email") or "N/A"],
        ["Age / Phone", f"{patient.get('age') or 'N/A'} / {patient.get('phone') or 'N/A'}", "Exam Status", str(exam.get("status") or "N/A").replace("_", " ").title()],
        ["Report Generated", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "Model Version", report_data.get("model_version") or "N/A"],
    ]
    meta_table = Table(meta_rows, colWidths=[38 * mm, 52 * mm, 35 * mm, 53 * mm])
    meta_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
            ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#f1f5f9")),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("PADDING", (0, 0), (-1, -1), 5),
        ])
    )
    story.append(meta_table)
    story.append(Spacer(1, 10))

    # Per-eye sections (OD & OS)
    eyes = report_data.get("eyes", {})
    for eye_code, eye_title in [("OD", "Right Eye (OD)"), ("OS", "Left Eye (OS)")]:
        eye = eyes.get(eye_code)
        story.append(Paragraph(eye_title, section_style))
        if not eye:
            story.append(Paragraph("No image uploaded or captured for this eye in this examination session.", normal))
            continue

        iqa = eye.get("quality") or {}
        pred = eye.get("prediction") or {}
        rev = eye.get("review") or {}

        eye_rows = [
            ["Image Quality Status", f"{iqa.get('quality_status', 'N/A')} (Score: {iqa.get('overall_score', 'N/A')}/100)", "Blur (Laplacian)", f"{iqa.get('blur_status', 'N/A')} ({iqa.get('blur_variance', 'N/A')})"],
            ["Brightness / Contrast", f"{iqa.get('brightness_status', 'N/A')} / {iqa.get('contrast_status', 'N/A')}", "AI Predicted Grade", f"{pred.get('predicted_label', 'Not Run')} (Grade {pred.get('predicted_grade', '-')})"],
            ["AI Confidence", f"{pred.get('confidence', 'N/A')}%" if pred.get("confidence") is not None else "N/A", "Doctor Review", f"{rev.get('agreement_status', 'Pending').title()} -> {rev.get('reviewed_label', 'Pending')}" if rev else "Pending Doctor Review"],
        ]
        if rev and rev.get("comments"):
            eye_rows.append(["Doctor Comments", Paragraph(str(rev.get("comments")), normal), "Reviewed At", str(rev.get("reviewed_at", ""))[:19]])

        et = Table(eye_rows, colWidths=[36 * mm, 54 * mm, 36 * mm, 52 * mm])
        et.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f8fafc")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#f8fafc")),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("PADDING", (0, 0), (-1, -1), 5),
            ])
        )
        story.append(et)
        story.append(Spacer(1, 6))

        # Original + Grad-CAM images side by side
        orig_img = _safe_rl_image(eye.get("image_bytes") or eye.get("image_path"))
        grad_img = _safe_rl_image(eye.get("gradcam_overlay_bytes") or eye.get("gradcam_overlay_path"))
        img_tbl = Table(
            [
                [Paragraph("<b>Original Fundus Image</b>", normal), Paragraph("<b>Grad-CAM Explainability Overlay</b>", normal)],
                [orig_img, grad_img],
            ],
            colWidths=[88 * mm, 88 * mm],
        )
        img_tbl.setStyle(
            TableStyle([
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                ("PADDING", (0, 0), (-1, -1), 5),
            ])
        )
        story.append(img_tbl)
        story.append(Spacer(1, 8))

    # Bilateral comparison section
    bilat = report_data.get("bilateral") or {}
    story.append(Paragraph("Bilateral Right-Eye (OD) & Left-Eye (OS) Comparison", section_style))
    bilat_rows = [
        ["Right Eye (OD) Grade", f"{bilat.get('od_label', 'N/A')} ({bilat.get('od_grade', '-')})", "Left Eye (OS) Grade", f"{bilat.get('os_label', 'N/A')} ({bilat.get('os_grade', '-')})"],
        ["Absolute Grade Difference", str(bilat.get("grade_difference")) if bilat.get("grade_difference") is not None else "Incomplete", "Comparison Status", str(bilat.get("status_label") or bilat.get("comparison_status") or "N/A")],
    ]
    bt = Table(bilat_rows, colWidths=[40 * mm, 48 * mm, 40 * mm, 50 * mm])
    bt.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f5f3ff")),
            ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#f5f3ff")),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("PADDING", (0, 0), (-1, -1), 5),
        ])
    )
    story.append(bt)
    if bilat.get("summary_notes"):
        story.append(Spacer(1, 4))
        story.append(Paragraph(bilat["summary_notes"], normal))

    story.append(Spacer(1, 12))
    story.append(
        Paragraph(
            "<b>MEDICAL & RESEARCH DISCLAIMER:</b> DR-Guard is an educational and research prototype designed to demonstrate "
            "diabetic retinopathy screening support using artificial intelligence. It is not a medical device and must not be used "
            "as a substitute for professional examination or diagnosis by a qualified ophthalmologist. Grad-CAM heatmaps indicate "
            "regions influencing model output and are not a confirmed lesion segmentation.",
            disclaimer_style,
        )
    )

    doc.build(story)
    return buf.getvalue()
