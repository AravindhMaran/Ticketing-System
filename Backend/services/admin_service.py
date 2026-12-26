from fastapi import status
from sqlalchemy.orm import Session

from models.user import ApprovalStatus, User
from repositories.feedback_repository import FeedbackRepository
from repositories.user_repository import UserRepository
from services.email_service import EmailService
from utils.exceptions import CustomAppException
from utils.logger import app_logger

class AdminService:
    def __init__(
        self,
        db: Session,
        email_service: EmailService | None = None,
    ) -> None:
        self.db = db
        self.user_repo = UserRepository(db)
        self.feedback_repo = FeedbackRepository(db)
        self.email_service = email_service or EmailService()

    def get_users(self, status_filter: ApprovalStatus | None = None) -> list[User]:
        users = self.user_repo.list_users(status_filter=status_filter)
        app_logger.info(
            f"Admin fetched {len(users)} users (filter={status_filter})."
        )
        return users

    async def approve_user(
        self,
        target_user_id: int,
        admin_email: str,
    ) -> tuple[User, bool]:
        user = self.user_repo.get_by_id(target_user_id)
        if user is None or user.role_name == "Admin":
            app_logger.warning(
                f"Admin '{admin_email}' tried to approve missing or restricted user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
                message="User not found.",
            )

        if (
            user.approval_status == ApprovalStatus.APPROVED.value
            and user.is_active
        ):
            app_logger.warning(
                f"Admin '{admin_email}' tried to approve already-approved user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="USER_ALREADY_APPROVED",
                message="This user is already approved and active.",
            )

        updated_user = self.user_repo.update_approval_status(
            user=user,
            approval_status=ApprovalStatus.APPROVED,
            is_active=True,
            modified_by=admin_email,
        )

        email_sent = await self.email_service.send_approval_email(
            recipient_email=updated_user.email,
            recipient_name=updated_user.name,
            role_name=updated_user.role_name,
        )
        app_logger.info(
            f"Admin '{admin_email}' approved user_id={updated_user.user_id} (email_sent={email_sent})."
        )
        return updated_user, email_sent

    async def reject_user(
        self,
        target_user_id: int,
        admin_email: str,
        reason: str,
    ) -> tuple[User, bool]:
        user = self.user_repo.get_by_id(target_user_id)
        if user is None or user.role_name == "Admin":
            app_logger.warning(
                f"Admin '{admin_email}' tried to reject missing or restricted user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
                message="User not found.",
            )

        if user.approval_status == ApprovalStatus.REJECTED.value:
            app_logger.warning(
                f"Admin '{admin_email}' tried to reject already-rejected user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="USER_ALREADY_REJECTED",
                message="This user is already rejected.",
            )

        # Flushed here, then committed together with the status update below
        self.feedback_repo.add_rejection_feedback(
            user_id=user.user_id,
            message=reason,
            admin_email=admin_email,
        )
        updated_user = self.user_repo.update_approval_status(
            user=user,
            approval_status=ApprovalStatus.REJECTED,
            is_active=False,
            modified_by=admin_email,
        )

        email_sent = await self.email_service.send_rejection_email(
            recipient_email=updated_user.email,
            recipient_name=updated_user.name,
            role_name=updated_user.role_name,
            rejection_reason=reason,
        )
        app_logger.info(
            f"Admin '{admin_email}' rejected user_id={updated_user.user_id} (email_sent={email_sent})."
        )
        return updated_user, email_sent
