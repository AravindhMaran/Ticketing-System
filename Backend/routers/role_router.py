from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database.database import db_manager
from dependencies.auth_deps import AuthDependencies
from schemas.role import RoleResponse
from services.auth_service import AuthService
from dependencies.auth_deps import auth_deps 

class RoleRouter:
    def __init__(self) -> None:
        self.router = APIRouter(prefix="/roles", tags=["Roles"])
        self._register_routes()

    def _register_routes(self) -> None:
        self.router.add_api_route(
            "/registrable",
            self.get_registrable_roles,
            methods=["GET"],
            response_model=list[RoleResponse],
        )

    def get_registrable_roles(
        self,
        _: dict[str, str] = Depends(auth_deps.get_pending_registration_data),
        db: Session = Depends(db_manager.get_session),
    ) -> list[RoleResponse]:
        auth_service = AuthService(db)
        roles = auth_service.get_registrable_roles()
        return [RoleResponse.model_validate(role) for role in roles]
