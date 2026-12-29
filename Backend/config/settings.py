from functools import lru_cache
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from utils.logger import app_logger


class Settings(BaseSettings):
    # App
    APP_NAME: str = "Ticketing System"
    API_V1_PREFIX: str = "/api/v1"
    FRONTEND_URL: str = "http://localhost:5173"
    SECRET_KEY: str
    COOKIE_SECURE: bool = False  # Set to True when served over HTTPS

    # Database (SQLite inside Backend/data/)
    DATABASE_URL: str = "sqlite:///./data/app.db"

    # Google SSO (OAuth 2.0 / OpenID Connect)
    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/api/v1/auth/google/callback"

    # Google SMTP (Gmail App Password)
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str
    SMTP_PASSWORD: str
    SMTP_FROM_NAME: str = "Ticketing System Support"

    # Initial Admin Seed Details
    INITIAL_ADMIN_NAME: str = "System Admin"
    INITIAL_ADMIN_EMAIL: str = "admin@company.com"
    INITIAL_ADMIN_EMP_ID: str = "EMP001"

    # Ticket Uploads
    UPLOAD_DIR: str = "uploads/tickets"
    MAX_IMAGE_SIZE_BYTES: int = 5 * 1024 * 1024
    ALLOWED_IMAGE_TYPES: tuple[str, ...] = ("image/jpeg", "image/png", "image/webp")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        hide_input_in_errors=True,
    )

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        if len(value) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters long.")
        return value

    @field_validator("INITIAL_ADMIN_EMAIL")
    @classmethod
    def normalize_admin_email(cls, value: str) -> str:
        return value.strip().lower()

    @classmethod
    @lru_cache
    def load(cls) -> "Settings":
        instance = cls()
        app_logger.info(
            f"Application settings loaded successfully for '{instance.APP_NAME}'."
        )
        return instance


settings = Settings.load()
