from sqlalchemy import select
from sqlalchemy.orm import Session

from models.category import Category
from repositories.base_repository import BaseRepository


class CategoryRepository(BaseRepository[Category]):
    def __init__(self, db: Session) -> None:
        super().__init__(Category, db)

    def get_all_active(self) -> list[Category]:
        stmt = (
            select(Category)
            .where(Category.is_active.is_(True))
            .order_by(Category.category_id.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_by_id(self, category_id: int) -> Category | None:
        stmt = select(Category).where(
            Category.category_id == category_id,
            Category.is_active.is_(True),
        )
        return self.db.scalar(stmt)
