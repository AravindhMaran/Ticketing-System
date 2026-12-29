from sqlalchemy.orm import Session

from models.category import Category
from repositories.category_repository import CategoryRepository


class CategoryService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.category_repo = CategoryRepository(db)

    def get_active_categories(self) -> list[Category]:
        return self.category_repo.get_all_active()
