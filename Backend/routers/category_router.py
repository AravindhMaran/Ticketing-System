from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database.database import db_manager
from dependencies.auth_deps import auth_deps
from models.user import User
from schemas.category import CategoryResponse
from services.category_service import CategoryService


class CategoryRouter:
    def __init__(self) -> None:
        self.router = APIRouter(prefix="/categories", tags=["Categories"])
        self._register_routes()

    def _register_routes(self) -> None:
        self.router.add_api_route(
            "",
            self.list_categories,
            methods=["GET"],
            response_model=list[CategoryResponse],
        )

    def list_categories(
        self,
        current_user: User = Depends(auth_deps.get_current_active_user),
        db: Session = Depends(db_manager.get_session),
    ) -> list[CategoryResponse]:
        categories = CategoryService(db).get_active_categories()
        return [CategoryResponse.model_validate(c) for c in categories]
