import smtplib
from email.message import EmailMessage
from config import Config


def send_report_email(
    to_email,
    patient_name,
    session_code,
    delivery_mode="attachment",
    pdf_bytes=None,
    pdf_filename="DRGuard_Report.pdf",
    signed_url=None,
):
    """
    Sends the examination report to the patient's email using SMTP over SSL/TLS.
    Supports 'attachment', 'link', or 'both'.
    Returns an explicit unavailable response if SMTP credentials are not configured.
    """
    if not Config.SMTP_USER or not Config.SMTP_PASSWORD:
        return {
            "sent": False,
            "configured": False,
            "error": "Email delivery is not configured yet. Add SMTP_USER and SMTP_PASSWORD (e.g., Gmail address and 16-character App Password) to backend/.env.",
        }

    if not to_email:
        return {"sent": False, "configured": True, "error": "Patient email address is missing."}

    msg = EmailMessage()
    msg["Subject"] = f"DR-Guard Screening Report — Session {session_code}"
    msg["From"] = f"{Config.SMTP_FROM_NAME} <{Config.SMTP_USER}>"
    msg["To"] = to_email

    lines = [
        f"Hello {patient_name or 'Patient'},",
        "",
        f"Please find your DR-Guard diabetic retinopathy screening report for examination session {session_code} below.",
    ]

    if delivery_mode in ("link", "both") and signed_url:
        lines.extend([
            "",
            "Secure Expiring Report Link (valid for 1 hour):",
            signed_url,
        ])

    if delivery_mode in ("attachment", "both") and pdf_bytes:
        lines.extend([
            "",
            f"Attached file: {pdf_filename}",
        ])

    lines.extend([
        "",
        "---",
        "Medical & Research Disclaimer: DR-Guard is an educational and research prototype and is not a medical device. "
        "Please consult a qualified ophthalmologist for professional examination or diagnosis.",
    ])

    msg.set_content("\n".join(lines))

    if delivery_mode in ("attachment", "both") and pdf_bytes:
        msg.add_attachment(
            pdf_bytes,
            maintype="application",
            subtype="pdf",
            filename=pdf_filename,
        )

    try:
        if Config.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(Config.SMTP_HOST, Config.SMTP_PORT, timeout=20) as smtp:
                smtp.login(Config.SMTP_USER, Config.SMTP_PASSWORD)
                smtp.send_message(msg)
        else:
            with smtplib.SMTP(Config.SMTP_HOST, Config.SMTP_PORT, timeout=20) as smtp:
                smtp.starttls()
                smtp.login(Config.SMTP_USER, Config.SMTP_PASSWORD)
                smtp.send_message(msg)

        return {
            "sent": True,
            "configured": True,
            "recipient": to_email,
            "delivery_mode": delivery_mode,
        }
    except Exception as exc:
        return {
            "sent": False,
            "configured": True,
            "error": f"Failed to send email via SMTP: {exc}",
        }
