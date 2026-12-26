from sqlalchemy import select
from sqlalchemy.orm import Session

from models.role import Role
from repositories.base_repository import BaseRepository
from utils.logger import app_logger

class RoleRepository(BaseRepository[Role]):
    def __init__(self, db: Session) -> None:
        super().__init__(Role, db)

    def get_by_id(self, role_id: int) -> Role | None:
        stmt = select(Role).where(Role.role_id == role_id)
        return self.db.scalar(stmt)

    def get_by_name(self, role_name: str) -> Role | None:
        stmt = select(Role).where(Role.role_name == role_name)
        return self.db.scalar(stmt)

    def get_registrable_roles(self) -> list[Role]:
        """Fetch all active roles excluding 'Admin' for the registration dropdown."""
        stmt = (
            select(Role)
            .where(Role.role_name != "Admin", Role.is_active.is_(True))
            .order_by(Role.role_id.asc())
        )
        roles = list(self.db.scalars(stmt).all())
        app_logger.debug(f"Fetched {len(roles)} registrable roles.")
        return roles
