from fastapi import Cookie, Depends, status
from sqlalchemy.orm import Session

from config.settings import settings
from database.database import db_manager
from models.user import AccountStatus, User
from repositories.user_repository import UserRepository
from utils.exceptions import CustomAppException
from utils.logger import app_logger
from utils.security import CookieSigner

cookie_signer = CookieSigner(settings.SECRET_KEY)

class AuthDependencies:
    SESSION_COOKIE_NAME = "session_id"
    REGISTRATION_COOKIE_NAME = "pending_registration"

    def get_current_active_user(
        self,
        session_id: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
        db: Session = Depends(db_manager.get_session),
    ) -> User:
        if not session_id:
            app_logger.debug("Unauthenticated request: missing session_id cookie.")
            raise CustomAppException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="NOT_AUTHENTICATED",
                message="Authentication required. Please sign in with Google.",
            )

        payload = cookie_signer.verify_session(session_id)
        if not payload or "user_id" not in payload:
            raise CustomAppException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="INVALID_SESSION",
                message="Your session has expired or is invalid. Please sign in again.",
            )

        user_repo = UserRepository(db)
        user = user_repo.get_by_id(payload["user_id"])

        if user is None:
            app_logger.warning(
                f"Session referenced non-existent user_id={payload['user_id']}."
            )
            raise CustomAppException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="USER_NOT_FOUND",
                message="User account not found. Please sign in again.",
            )

        if user.account_status != AccountStatus.APPROVED.value:
            app_logger.warning(
                f"Blocked access for unapproved user '{user.email}' (status={user.account_status})."
            )
            raise CustomAppException(
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="ACCOUNT_INACTIVE",
                message="Your account is pending approval or has been deactivated.",
            )

        return user

    def require_admin(
        self,
        session_id: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
        db: Session = Depends(db_manager.get_session),
    ) -> User:
        current_user = self.get_current_active_user(session_id=session_id, db=db)
        if current_user.role_name != "Admin":
            app_logger.warning(
                f"Forbidden Admin access attempt by '{current_user.email}' (role='{current_user.role_name}')."
            )
            raise CustomAppException(
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="ADMIN_REQUIRED",
                message="Administrator privileges are required for this action.",
            )
        return current_user

    def require_employee(
        self,
        session_id: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
        db: Session = Depends(db_manager.get_session),
    ) -> User:
        current_user = self.get_current_active_user(session_id=session_id, db=db)
        if current_user.role_name != "Employee":
            app_logger.warning(
                f"Forbidden Employee access attempt by '{current_user.email}' (role='{current_user.role_name}')."
            )
            raise CustomAppException(
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="EMPLOYEE_REQUIRED",
                message="Employee privileges are required for this action.",
            )
        return current_user

    def require_support(
        self,
        session_id: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
        db: Session = Depends(db_manager.get_session),
    ) -> User:
        current_user = self.get_current_active_user(session_id=session_id, db=db)
        if current_user.role_name != "Support":
            app_logger.warning(
                f"Forbidden Support access attempt by '{current_user.email}' (role='{current_user.role_name}')."
            )
            raise CustomAppException(
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="SUPPORT_REQUIRED",
                message="Support privileges are required for this action.",
            )
        return current_user    

    def get_pending_registration_data(
        self,
        pending_registration: str | None = Cookie(
            default=None, alias=REGISTRATION_COOKIE_NAME
        ),
    ) -> dict[str, str]:
        if not pending_registration:
            app_logger.warning("Registration attempted without pending_registration cookie.")
            raise CustomAppException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="INVALID_REGISTRATION_SESSION",
                message="Google SSO verification expired or missing. Please sign in with Google again.",
            )

        payload = cookie_signer.verify_pending_registration(pending_registration)
        if not payload or "email" not in payload or "name" not in payload:
            raise CustomAppException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="INVALID_REGISTRATION_SESSION",
                message="Registration session expired. Please sign in with Google again.",
            )

        return {
            "name": str(payload["name"]),
            "email": str(payload["email"]),
        }

auth_deps = AuthDependencies()
