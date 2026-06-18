"""Brevo (Sendinblue) transactional email service for Ava Finance OS.

Uses Brevo REST API directly via httpx. Only used server-side.
"""
import os
import logging
import httpx
from typing import Optional

log = logging.getLogger("ava.email")

BREVO_API_KEY = os.environ.get("BREVO_API_KEY", "")
BREVO_SENDER_EMAIL = os.environ.get("BREVO_SENDER_EMAIL", "")
BREVO_SENDER_NAME = os.environ.get("BREVO_SENDER_NAME", "Ava Finance OS")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "").rstrip("/")

BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email"


async def _send(to_email: str, to_name: Optional[str], subject: str, html: str) -> bool:
    if not BREVO_API_KEY or not BREVO_SENDER_EMAIL:
        log.warning("Brevo not configured; skipping email to %s", to_email)
        return False
    payload = {
        "sender": {"email": BREVO_SENDER_EMAIL, "name": BREVO_SENDER_NAME},
        "to": [{"email": to_email, "name": to_name or to_email}],
        "subject": subject,
        "htmlContent": html,
    }
    try:
        async with httpx.AsyncClient(timeout=15.0) as cli:
            r = await cli.post(
                BREVO_ENDPOINT,
                headers={
                    "api-key": BREVO_API_KEY,
                    "accept": "application/json",
                    "content-type": "application/json",
                },
                json=payload,
            )
        if r.status_code in (200, 201, 202):
            log.info("Brevo email sent to %s (subject=%s)", to_email, subject)
            return True
        log.error("Brevo failed (%s): %s", r.status_code, r.text[:300])
        return False
    except Exception as e:
        log.exception("Brevo exception sending to %s: %s", to_email, e)
        return False


def _shell(title: str, preheader: str, body_html: str) -> str:
    return f"""<!doctype html><html><head><meta charset="utf-8"><title>{title}</title></head>
<body style="margin:0;padding:0;background:#FDFCF8;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#1c1917;">
<span style="display:none!important;opacity:0;color:transparent;">{preheader}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FDFCF8;padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
      <tr><td style="padding:28px 32px 8px 32px;border-bottom:1px solid #f5f5f4;">
        <div style="font-size:22px;font-weight:700;letter-spacing:-0.01em;color:#1c1917;">Ava <span style="color:#b45309;font-style:italic;font-weight:600;">Finance OS</span></div>
      </td></tr>
      <tr><td style="padding:28px 32px;line-height:1.55;font-size:15px;color:#292524;">{body_html}</td></tr>
      <tr><td style="padding:18px 32px;background:#fafaf9;border-top:1px solid #f5f5f4;font-size:12px;color:#78716c;">
        This email was sent automatically by Ava Finance OS. If you didn't request it, you can ignore this message.
      </td></tr>
    </table>
  </td></tr>
</table></body></html>"""


async def send_verification_email(to_email: str, to_name: str, token: str) -> bool:
    link = f"{FRONTEND_URL}/verify-email?email={to_email}&token={token}"
    body = f"""
<p>Hi {to_name},</p>
<p>Welcome to Ava Finance OS. Please confirm your email address to activate your account:</p>
<p style="margin:28px 0;"><a href="{link}" style="background:#1c1917;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;display:inline-block;font-weight:600;">Verify my email</a></p>
<p style="font-size:13px;color:#78716c;">Or paste this link into your browser:<br><span style="word-break:break-all;color:#44403c;">{link}</span></p>
<p style="font-size:13px;color:#78716c;">This link expires in 24 hours.</p>
"""
    return await _send(to_email, to_name, "Verify your Ava Finance OS account",
                       _shell("Verify your email", "Confirm your email to activate Ava.", body))


async def send_password_reset_email(to_email: str, to_name: str, token: str) -> bool:
    link = f"{FRONTEND_URL}/reset-password?email={to_email}&token={token}"
    body = f"""
<p>Hi {to_name or 'there'},</p>
<p>We received a request to reset the password for your Ava Finance OS account. Click below to choose a new password:</p>
<p style="margin:28px 0;"><a href="{link}" style="background:#1c1917;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;display:inline-block;font-weight:600;">Reset password</a></p>
<p style="font-size:13px;color:#78716c;">Or paste this link into your browser:<br><span style="word-break:break-all;color:#44403c;">{link}</span></p>
<p style="font-size:13px;color:#78716c;">This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.</p>
"""
    return await _send(to_email, to_name, "Reset your Ava Finance OS password",
                       _shell("Reset your password", "Reset your Ava Finance OS password.", body))
