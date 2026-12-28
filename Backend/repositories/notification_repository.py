from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from models.notification import Notification
from repositories.base_repository import BaseRepository
from utils.logger import app_logger

class NotificationRepository(BaseRepository[Notification]):
    def __init__(self, db: Session) -> None:
        super().__init__(Notification, db)

    def list_for_recipient(self, recipient_id: int, limit: int) -> list[Notification]:
        stmt = (
            select(Notification)
            .where(
                Notification.recipient_id == recipient_id,
                Notification.is_active.is_(True),
            )
            .order_by(Notification.notification_id.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def count_unread(self, recipient_id: int) -> int:
        stmt = select(func.count(Notification.notification_id)).where(
            Notification.recipient_id == recipient_id,
            Notification.is_active.is_(True),
            Notification.is_read.is_(False),
        )
        return self.db.scalar(stmt) or 0

    def get_for_recipient(
        self,
        notification_id: int,
        recipient_id: int,
    ) -> Notification | None:
        stmt = select(Notification).where(
            Notification.notification_id == notification_id,
            Notification.recipient_id == recipient_id,
            Notification.is_active.is_(True),
        )
        return self.db.scalar(stmt)

    def mark_all_read(self, recipient_id: int, modified_by: str) -> int:
        result = self.db.execute(
            update(Notification)
            .where(
                Notification.recipient_id == recipient_id,
                Notification.is_active.is_(True),
                Notification.is_read.is_(False),
            )
            .values(is_read=True, modified_by=modified_by)
            .execution_options(synchronize_session=False)
        )
        self.db.commit()
        app_logger.debug(
            f"Marked {result.rowcount} notifications read for recipient_id={recipient_id}."
        )
        return result.rowcount
