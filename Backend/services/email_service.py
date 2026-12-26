from email.message import EmailMessage
from html import escape
from pathlib import Path
from string import Template
import aiosmtplib

from config.settings import Settings, settings
from utils.logger import app_logger


class EmailService:
    TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "emails"

    def __init__(self, app_settings: Settings = settings) -> None:
        self.settings = app_settings

    def _render_template(self, template_name: str, context: dict[str, str]) -> str:
        template_path = self.TEMPLATES_DIR / template_name
        raw_html = template_path.read_text(encoding="utf-8")
        return Template(raw_html).safe_substitute(context)

    async def send_email(
        self,
        recipient_email: str,
        subject: str,
        template_name: str,
        context: dict[str, str],
    ) -> bool:
        try:
            html_body = self._render_template(template_name, context)

            message = EmailMessage()
            message["From"] = f"{self.settings.SMTP_FROM_NAME} <{self.settings.SMTP_USER}>"
            message["To"] = recipient_email
            message["Subject"] = subject
            message.set_content("Please view this email in an HTML-compatible email client.")
            message.add_alternative(html_body, subtype="html")

            await aiosmtplib.send(
                message,
                hostname=self.settings.SMTP_HOST,
                port=self.settings.SMTP_PORT,
                username=self.settings.SMTP_USER,
                password=self.settings.SMTP_PASSWORD,
                start_tls=True,
            )
            app_logger.info(
                f"Email '{template_name}' sent successfully to '{recipient_email}'."
            )
            return True
        except Exception as exc:
            app_logger.exception(
                f"Failed to send '{template_name}' email to '{recipient_email}': {exc}"
            )
            return False

    async def send_approval_email(
        self,
        recipient_email: str,
        recipient_name: str,
        role_name: str,
    ) -> bool:
        return await self.send_email(
            recipient_email=recipient_email,
            subject="Ticketing System - Your Account Has Been Approved",
            template_name="account_approved.html",
            context={
                "recipient_name": recipient_name,
                "role_name": role_name,
                "login_url": self.settings.FRONTEND_URL,
                "sender_name": self.settings.SMTP_FROM_NAME,
            },
        )

    async def send_rejection_email(
        self,
        recipient_email: str,
        recipient_name: str,
        role_name: str,
        rejection_reason: str,
    ) -> bool:
        # Escape free text so it cannot inject HTML into the email
        return await self.send_email(
            recipient_email=recipient_email,
            subject="Ticketing System - Your Registration Request Was Not Approved",
            template_name="account_rejected.html",
            context={
                "recipient_name": escape(recipient_name),
                "role_name": escape(role_name),
                "rejection_reason": escape(rejection_reason),
                "sender_name": escape(self.settings.SMTP_FROM_NAME),
            },
        )
