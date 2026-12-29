from fastapi import status
from sqlalchemy.orm import Session

from models.notification import Notification
from models.user import AccountStatus, User
from repositories.notification_repository import NotificationRepository
from repositories.user_repository import UserRepository
from utils.exceptions import CustomAppException
from utils.logger import app_logger


class NotificationService:
    LIST_LIMIT = 50

    def __init__(self, db: Session) -> None:
        self.db = db
        self.notification_repo = NotificationRepository(db)
        self.user_repo = UserRepository(db)

    def notify_admins(self, title: str, message: str, created_by: str = "SYSTEM") -> int:
        """
        Adds one unread notification for every approved Admin.
        Flushes without committing, so the caller commits it with its own change.
        """
        admins = self.user_repo.list_approved_admins()
        for admin in admins:
            self.notification_repo.add(
                Notification(
                    recipient_id=admin.user_id,
                    title=title,
                    message=message,
                    created_by=created_by,
                    modified_by=created_by,
                )
            )
        app_logger.info(f"Added notification '{title}' for {len(admins)} admins.")
        return len(admins)

    def notify_user(
        self,
        recipient: User,
        title: str,
        message: str,
        created_by: str = "SYSTEM",
    ) -> None:
        """
        Adds one unread notification for a single user.
        Flushes without committing, so the caller commits it with its own change.
        """
        if recipient.account_status != AccountStatus.APPROVED.value:
            app_logger.debug(
                f"Skipped notification '{title}' for user_id={recipient.user_id}, who cannot sign in."
            )
            return

        self.notification_repo.add(
            Notification(
                recipient_id=recipient.user_id,
                title=title,
                message=message,
                created_by=created_by,
                modified_by=created_by,
            )
        )
        app_logger.info(
            f"Added notification '{title}' for user_id={recipient.user_id}."
        )

    def get_notifications(self, recipient: User) -> tuple[list[Notification], int]:
        """Returns the latest notifications and the total unread count."""
        notifications = self.notification_repo.list_for_recipient(
            recipient_id=recipient.user_id,
            limit=self.LIST_LIMIT,
        )
        return notifications, self.notification_repo.count_unread(recipient.user_id)

    def mark_read(self, notification_id: int, recipient: User) -> Notification:
        notification = self.notification_repo.get_for_recipient(
            notification_id=notification_id,
            recipient_id=recipient.user_id,
        )
        if notification is None:
            app_logger.warning(
                f"User '{recipient.email}' tried to read missing or restricted notification_id={notification_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="NOTIFICATION_NOT_FOUND",
                message="Notification not found.",
            )

        if notification.is_read:
            return notification

        notification.is_read = True
        notification.modified_by = recipient.email
        return self.notification_repo.save(notification)

    def mark_all_read(self, recipient: User) -> int:
        return self.notification_repo.mark_all_read(
            recipient_id=recipient.user_id,
            modified_by=recipient.email,
        )
