from typing import Any
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from utils.logger import app_logger


class CookieSigner:
    SESSION_SALT = "ticketing-session-cookie"
    REGISTRATION_SALT = "ticketing-pending-registration-cookie"
    # Salt used to sign the temporary cookie holding the denied user's ID
    ACCESS_DENIED_SALT = "ticketing-access-denied-cookie"

    SESSION_MAX_AGE = 60 * 60 * 24 * 7       # 7 days
    REGISTRATION_MAX_AGE = 60 * 15           # 15 minutes
    # Short 5-minute window to display the rejection reason on /access-denied
    ACCESS_DENIED_MAX_AGE = 60 * 5           # 5 minutes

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

    # Signs a short-lived payload so /access-denied can fetch the rejection reason
    def sign_access_denied(self, payload: dict[str, Any]) -> str:
        return self.serializer.dumps(payload, salt=self.ACCESS_DENIED_SALT)

    # Verifies and decodes the temporary access-denied cookie
    def verify_access_denied(self, token: str) -> dict[str, Any] | None:
        try:
            return self.serializer.loads(
                token,
                salt=self.ACCESS_DENIED_SALT,
                max_age=self.ACCESS_DENIED_MAX_AGE,
            )
        except SignatureExpired:
            app_logger.info("Access-denied cookie expired.")
            return None
        except BadSignature:
            app_logger.warning("Invalid or tampered access-denied cookie detected.")
            return None
