from fastapi import status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from models.role import Role
from models.user import AccountStatus, User
from repositories.role_repository import RoleRepository
from repositories.user_repository import UserRepository
from schemas.auth import UserRegisterRequest
from services.notification_service import NotificationService
from utils.exceptions import CustomAppException
from utils.logger import app_logger


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.user_repo = UserRepository(db)
        self.role_repo = RoleRepository(db)
        self.notification_service = NotificationService(db)

    def get_registrable_roles(self) -> list[Role]:
        roles = self.role_repo.get_registrable_roles()
        app_logger.info(f"Retrieved {len(roles)} registrable roles for dropdown.")
        return roles

    def evaluate_google_login(self, email: str) -> tuple[str, User | None]:
        """
        Determines next step after Google SSO verification.
        Returns tuple of (outcome, user):
          - ("APPROVED", user) -> Approved user, issue session cookie & redirect to dashboard
          - ("PENDING", user)  -> Awaiting admin approval
          - ("DENIED", user)   -> Rejected or deleted user
          - ("NEW", None)      -> Not in DB, open registration popup
        """
        user = self.user_repo.get_by_email(email)

        if user is None:
            app_logger.info(f"New Google SSO user detected: '{email}'.")
            return ("NEW", None)

        if user.account_status == AccountStatus.APPROVED.value:
            app_logger.info(
                f"Approved user '{email}' (role='{user.role_name}') authenticated via SSO."
            )
            return ("APPROVED", user)

        if user.account_status == AccountStatus.PENDING.value:
            app_logger.info(f"Pending user '{email}' attempted SSO login.")
            return ("PENDING", user)

        app_logger.warning(
            f"Blocked login for '{email}' (status={user.account_status})."
        )
        return ("DENIED", user)

    def _ensure_not_registered(self, google_email: str, employee_id: str) -> None:
        # 1. Prevent duplicate email
        if self.user_repo.get_by_email(google_email) is not None:
            app_logger.warning(
                f"Registration blocked: duplicate email '{google_email}'."
            )
            raise CustomAppException(
                status_code=status.HTTP_409_CONFLICT,
                error_code="DUPLICATE_EMAIL",
                message="An account with this Google email is already registered.",
            )

        # 2. Prevent duplicate employee ID
        if self.user_repo.get_by_employee_id(employee_id) is not None:
            app_logger.warning(
                f"Registration blocked: duplicate employee_id '{employee_id}'."
            )
            raise CustomAppException(
                status_code=status.HTTP_409_CONFLICT,
                error_code="DUPLICATE_EMPLOYEE_ID",
                message="This Employee ID is already registered in the system.",
            )

    def register_new_user(
        self,
        google_name: str,
        google_email: str,
        payload: UserRegisterRequest,
    ) -> User:
        # 1 & 2. Prevent duplicate email and employee ID
        self._ensure_not_registered(google_email, payload.employee_id)

        # 3. Validate selected role exists, is active, and is NOT 'Admin'
        selected_role = self.role_repo.get_by_id(payload.role_id)
        if (
            selected_role is None
            or not selected_role.is_active
            or selected_role.role_name == "Admin"
        ):
            app_logger.warning(
                f"Registration blocked: invalid role_id={payload.role_id} selected by '{google_email}'."
            )
            raise CustomAppException(
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="INVALID_ROLE_SELECTION",
                message="Selected department/role is invalid or restricted.",
            )

        # 4. Save user with PENDING status and notify Admins in the same commit
        try:
            self.notification_service.notify_admins(
                title="New registration",
                message=(
                    f"{google_name} ({google_email}) is waiting for approval "
                    f"as {selected_role.role_name}."
                ),
                created_by=google_email,
            )
            created_user = self.user_repo.create_user(
                name=google_name,
                email=google_email,
                employee_id=payload.employee_id,
                role_id=selected_role.role_id,
            )
        except IntegrityError:
            # A concurrent registration may have claimed the email or employee ID
            self.db.rollback()
            self._ensure_not_registered(google_email, payload.employee_id)
            raise
        app_logger.info(
            f"User '{google_email}' registered with role='{selected_role.role_name}' (PENDING approval)."
        )
        return created_user

    # Retrieves the rejection reason only if the user exists and is currently REJECTED
    def get_rejection_reason_for_user(self, user_id: int) -> str | None:
        user = self.user_repo.get_by_id(user_id)
        if user is None or user.account_status != AccountStatus.REJECTED.value:
            return None
        return user.rejection_reason
