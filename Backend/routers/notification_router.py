from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database.database import db_manager
from dependencies.auth_deps import auth_deps
from models.user import User
from schemas.notification import (
    NotificationListResponse,
    NotificationReadAllResponse,
    NotificationResponse,
)
from services.notification_service import NotificationService

class NotificationRouter:
    def __init__(self) -> None:
        self.router = APIRouter(prefix="/notifications", tags=["Notifications"])
        self._register_routes()

    def _register_routes(self) -> None:
        self.router.add_api_route(
            "",
            self.list_notifications,
            methods=["GET"],
            response_model=NotificationListResponse,
        )
        self.router.add_api_route(
            "/read-all",
            self.mark_all_read,
            methods=["PATCH"],
            response_model=NotificationReadAllResponse,
        )
        self.router.add_api_route(
            "/{notification_id}/read",
            self.mark_read,
            methods=["PATCH"],
            response_model=NotificationResponse,
        )

    def list_notifications(
        self,
        current_user: User = Depends(auth_deps.get_current_active_user),
        db: Session = Depends(db_manager.get_session),
    ) -> NotificationListResponse:
        notifications, unread_count = NotificationService(db).get_notifications(
            recipient=current_user
        )
        return NotificationListResponse(
            unread_count=unread_count,
            notifications=[
                NotificationResponse.model_validate(n) for n in notifications
            ],
        )

    def mark_read(
        self,
        notification_id: int,
        current_user: User = Depends(auth_deps.get_current_active_user),
        db: Session = Depends(db_manager.get_session),
    ) -> NotificationResponse:
        notification = NotificationService(db).mark_read(
            notification_id=notification_id,
            recipient=current_user,
        )
        return NotificationResponse.model_validate(notification)

    def mark_all_read(
        self,
        current_user: User = Depends(auth_deps.get_current_active_user),
        db: Session = Depends(db_manager.get_session),
    ) -> NotificationReadAllResponse:
        updated_count = NotificationService(db).mark_all_read(recipient=current_user)
        return NotificationReadAllResponse(
            message="All notifications marked as read.",
            updated_count=updated_count,
        )
