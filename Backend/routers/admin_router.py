from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database.database import db_manager
from models.user import AccountStatus, User
from schemas.admin import UserApproveResponse, UserRejectRequest, UserRejectResponse, UserDeleteResponse
from schemas.user import UserAdminListItem, UserResponse
from services.admin_service import AdminService
from dependencies.auth_deps import auth_deps 

class AdminRouter:
    def __init__(self) -> None:
        self.router = APIRouter(prefix="/admin", tags=["Admin"])
        self._register_routes()

    def _register_routes(self) -> None:
        self.router.add_api_route(
            "/users",
            self.list_users,
            methods=["GET"],
            response_model=list[UserAdminListItem],
        )
        self.router.add_api_route(
            "/users/{user_id}/approve",
            self.approve_user,
            methods=["PATCH"],
            response_model=UserApproveResponse,
        )
        self.router.add_api_route(
            "/users/{user_id}/reject",
            self.reject_user,
            methods=["PATCH"],
            response_model=UserRejectResponse,
        )
        self.router.add_api_route(
            "/users/{user_id}",
            self.delete_user,
            methods=["DELETE"],
            response_model=UserDeleteResponse,
        )

    def list_users(
        self,
        status: AccountStatus | None = Query(
            default=None,
            description="Optional filter: PENDING, APPROVED, or REJECTED",
        ),
        _: User = Depends(auth_deps.require_admin),
        db: Session = Depends(db_manager.get_session),
    ) -> list[UserAdminListItem]:
        admin_service = AdminService(db)
        users, active_support_ids = admin_service.get_users(status_filter=status)
        items: list[UserAdminListItem] = []
        for user in users:
            item = UserAdminListItem.model_validate(user)
            item.has_active_ticket = (
                user.role_name == "Support" and user.user_id in active_support_ids
            )
            items.append(item)
        return items

    async def approve_user(
        self,
        user_id: int,
        admin_user: User = Depends(auth_deps.require_admin),
        db: Session = Depends(db_manager.get_session),
    ) -> UserApproveResponse:
        admin_service = AdminService(db)
        updated_user, email_sent = await admin_service.approve_user(
            target_user_id=user_id,
            admin_email=admin_user.email,
        )
        return UserApproveResponse(
            message="User approved and notification email sent."
            if email_sent
            else "User approved, but confirmation email failed to send.",
            email_sent=email_sent,
            user=UserResponse.model_validate(updated_user),
        )

    async def reject_user(
        self,
        user_id: int,
        payload: UserRejectRequest,
        admin_user: User = Depends(auth_deps.require_admin),
        db: Session = Depends(db_manager.get_session),
    ) -> UserRejectResponse:
        admin_service = AdminService(db)
        updated_user, email_sent = await admin_service.reject_user(
            target_user_id=user_id,
            admin_email=admin_user.email,
            reason=payload.reason,
        )
        return UserRejectResponse(
            message="User rejected and notification email sent."
            if email_sent
            else "User rejected, but notification email failed to send.",
            email_sent=email_sent,
            user_id=updated_user.user_id,
            account_status=AccountStatus(updated_user.account_status),
            rejection_reason=payload.reason,
        )

    def delete_user(
            self,
            user_id: int,
            admin_user: User = Depends(auth_deps.require_admin),
            db: Session = Depends(db_manager.get_session),
    ) -> UserDeleteResponse:
        admin_service = AdminService(db)
        deleted_user = admin_service.delete_user(
            target_user_id=user_id,
            admin_email=admin_user.email,
        )
        return UserDeleteResponse(
            message="User deleted successfully",
            user_id=deleted_user.user_id,
        )
    