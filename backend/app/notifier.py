"""Pluggable SMS / Voice notification dispatcher (Twilio or custom webhook)."""

import logging

import httpx

from app.config import settings
from app.models import SimulatedNotification

logger = logging.getLogger("sevasathi")


async def dispatch_notification(notif: SimulatedNotification, alert_id: str) -> SimulatedNotification:
    """Send a real notification when configured; otherwise keep simulated=True."""
    if (
        settings.twilio_account_sid.strip()
        and settings.twilio_auth_token.strip()
        and settings.twilio_from_number.strip()
        and notif.target_phone.strip()
    ):
        url = (
            f"https://api.twilio.com/2010-04-01/Accounts/"
            f"{settings.twilio_account_sid.strip()}/Messages.json"
        )
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    url,
                    auth=(settings.twilio_account_sid.strip(), settings.twilio_auth_token.strip()),
                    data={
                        "From": settings.twilio_from_number.strip(),
                        "To": notif.target_phone.strip(),
                        "Body": notif.message,
                    },
                )
                resp.raise_for_status()
            notif.simulated = False
            return notif
        except Exception as exc:
            logger.warning("Twilio notification failed for alert %s: %s", alert_id, exc)
            return notif

    if settings.notification_webhook_url.strip():
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    settings.notification_webhook_url.strip(),
                    json={
                        "alert_id": alert_id,
                        "level": notif.level,
                        "target_role": notif.target_role,
                        "target_name": notif.target_name,
                        "target_phone": notif.target_phone,
                        "channel": notif.channel,
                        "message": notif.message,
                    },
                )
                resp.raise_for_status()
            notif.simulated = False
            return notif
        except Exception as exc:
            logger.warning("Webhook notification failed for alert %s: %s", alert_id, exc)
            return notif

    return notif
