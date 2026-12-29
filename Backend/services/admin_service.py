from fastapi import status
from sqlalchemy.orm import Session

from models.user import AccountStatus, User
from repositories.feedback_repository import FeedbackRepository
from repositories.ticket_repository import TicketRepository
from repositories.user_repository import UserRepository
from services.email_service import EmailService
from services.ticket_service import TicketService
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
        self.ticket_repo = TicketRepository(db)
        self.ticket_service = TicketService(db)
        self.email_service = email_service or EmailService()

    def get_users(
        self, status_filter: AccountStatus | None = None
    ) -> tuple[list[User], set[int]]:
        users = self.user_repo.list_users(status_filter=status_filter)
        active_support_ids = self.ticket_repo.get_active_support_user_ids()
        app_logger.info(
            f"Admin fetched {len(users)} users (filter={status_filter})."
        )
        return users, active_support_ids

    async def approve_user(
        self,
        target_user_id: int,
        admin_email: str,
    ) -> tuple[User, bool]:
        user = self.user_repo.get_by_id(target_user_id)
        if (
            user is None
            or user.role_name == "Admin"
            or user.account_status == AccountStatus.DELETED.value
        ):
            app_logger.warning(
                f"Admin '{admin_email}' tried to approve missing or restricted user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
                message="User not found.",
            )

        if user.account_status == AccountStatus.APPROVED.value:
            app_logger.warning(
                f"Admin '{admin_email}' tried to approve already-approved user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="USER_ALREADY_APPROVED",
                message="This user is already approved and active.",
            )

        user.account_status = AccountStatus.APPROVED.value
        user.modified_by = admin_email
        self.user_repo.add(user)

        if user.role_name == "Support":
            assigned_ticket = self.ticket_service.assign_next_pending_ticket_to_support(
                support_user=user,
                modified_by=admin_email,
            )
            if assigned_ticket is not None:
                self.ticket_repo.add(assigned_ticket)

        self.db.commit()
        self.db.refresh(user)

        email_sent = await self.email_service.send_approval_email(
            recipient_email=user.email,
            recipient_name=user.name,
            role_name=user.role_name,
        )
        app_logger.info(
            f"Admin '{admin_email}' approved user_id={user.user_id} (email_sent={email_sent})."
        )
        return user, email_sent

    async def reject_user(
        self,
        target_user_id: int,
        admin_email: str,
        reason: str,
    ) -> tuple[User, bool]:
        user = self.user_repo.get_by_id(target_user_id)
        if (
            user is None
            or user.role_name == "Admin"
            or user.account_status == AccountStatus.DELETED.value
        ):
            app_logger.warning(
                f"Admin '{admin_email}' tried to reject missing or restricted user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
                message="User not found.",
            )

        if user.account_status == AccountStatus.APPROVED.value:
            app_logger.warning(
                f"Admin '{admin_email}' tried to reject already-approved user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="USER_ALREADY_APPROVED",
                message="This user is already approved and cannot be rejected. Delete the user instead.",
            )

        if user.account_status == AccountStatus.REJECTED.value:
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
        updated_user = self.user_repo.update_account_status(
            user=user,
            account_status=AccountStatus.REJECTED,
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

    def delete_user(
        self,
        target_user_id: int,
        admin_email: str,
    ) -> User:
        user = self.user_repo.get_by_id(target_user_id)
        if (
            user is None
            or user.role_name == "Admin"
            or user.account_status == AccountStatus.DELETED.value
        ):
            app_logger.warning(
                f"Admin '{admin_email}' tried to delete missing, restricted, or already-deleted user_id={target_user_id}."
            )
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
                message="User not found",
            )

        user.account_status = AccountStatus.DELETED.value
        user.is_active = False
        user.modified_by = admin_email
        # Flush BEFORE searching for free Support users so the deleted user is excluded
        self.user_repo.add(user)

        if user.role_name == "Support":
            self.ticket_service.handle_support_user_deleted(
                support_user=user,
                modified_by=admin_email,
            )
        elif user.role_name == "Employee":
            self.ticket_service.cancel_employee_pending_tickets(
                employee_id=user.user_id,
                modified_by=admin_email,
            )

        self.db.commit()
        self.db.refresh(user)
        app_logger.info(
            f"Admin '{admin_email}' deleted user_id={user.user_id}."
        )
        return user
