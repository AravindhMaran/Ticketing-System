from datetime import datetime, timezone
from pydantic import BaseModel, ConfigDict, field_validator


class NotificationResponse(BaseModel):
    notification_id: int
    title: str
    message: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("created_at")
    @classmethod
    def mark_as_utc(cls, value: datetime) -> datetime:
        # SQLite returns UTC times without a timezone; add it so browsers show local time
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


class NotificationListResponse(BaseModel):
    unread_count: int
    notifications: list[NotificationResponse]


class NotificationReadAllResponse(BaseModel):
    message: str
    updated_count: int
