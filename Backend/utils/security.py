from typing import Any
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from utils.logger import app_logger


class CookieSigner:
    SESSION_SALT = "ticketing-session-cookie"
    REGISTRATION_SALT = "ticketing-pending-registration-cookie"

    SESSION_MAX_AGE = 60 * 60 * 24 * 7       # 7 days
    REGISTRATION_MAX_AGE = 60 * 15           # 15 minutes

    def __init__(self, secret_key: str) -> None:
        self.serializer = URLSafeTimedSerializer(secret_key)

    def sign_session(self, payload: dict[str, Any]) -> str:
        return self.serializer.dumps(payload, salt=self.SESSION_SALT)

    def verify_session(self, token: str) -> dict[str, Any] | None:
        try:
            return self.serializer.loads(
                token,
                salt=self.SESSION_SALT,
                max_age=self.SESSION_MAX_AGE,
            )
        except SignatureExpired:
            app_logger.info("Session cookie expired.")
            return None
        except BadSignature:
            app_logger.warning("Invalid or tampered session cookie detected.")
            return None

    def sign_pending_registration(self, payload: dict[str, Any]) -> str:
        return self.serializer.dumps(payload, salt=self.REGISTRATION_SALT)

    def verify_pending_registration(self, token: str) -> dict[str, Any] | None:
        try:
            return self.serializer.loads(
                token,
                salt=self.REGISTRATION_SALT,
                max_age=self.REGISTRATION_MAX_AGE,
            )
        except SignatureExpired:
            app_logger.info("Pending registration cookie expired.")
            return None
        except BadSignature:
            app_logger.warning("Invalid or tampered pending registration cookie detected.")
            return None
