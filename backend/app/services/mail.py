"""Invitation / notification e-mail. With QP_SMTP_HOST set the mail is sent; otherwise it is written
as an .eml file in backend/outbox/ so nothing is lost during development."""
import os
import re
import smtplib
from datetime import datetime
from email.message import EmailMessage

from app import config


def send_mail(to: str, subject: str, body: str) -> dict:
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = config.SMTP_FROM, to, subject
    msg.set_content(body)
    if config.SMTP_HOST:
        try:
            with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=30) as s:
                if config.SMTP_TLS:
                    s.starttls()
                if config.SMTP_USER:
                    s.login(config.SMTP_USER, config.SMTP_PASSWORD)
                s.send_message(msg)
            return {"sent": True, "detail": f"E-mail sent to {to}."}
        except Exception as e:  # noqa: BLE001 - the HOD still gets the link on screen
            err = f"E-mail could not be sent ({e.__class__.__name__}); share the link yourself."
    else:
        err = "SMTP is not configured; the e-mail was saved in backend/outbox/. Share the link yourself."
    os.makedirs(config.OUTBOX_DIR, exist_ok=True)
    name = f"{datetime.now():%Y%m%d_%H%M%S}_{re.sub(r'[^a-z0-9]+', '_', to.lower())}.eml"
    with open(os.path.join(config.OUTBOX_DIR, name), "wb") as fh:
        fh.write(bytes(msg))
    return {"sent": False, "detail": err}
