from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from models.role import Role
from models.user import ApprovalStatus, User
from repositories.base_repository import BaseRepository
from utils.logger import app_logger

class UserRepository(BaseRepository[User]):
    def __init__(self, db: Session) -> None:
        super().__init__(User, db)

    def get_by_id(self, user_id: int) -> User | None:
        stmt = (
            select(User)
            .options(joinedload(User.role))
            .where(User.user_id == user_id)
        )
        return self.db.scalar(stmt)

    def get_by_email(self, email: str) -> User | None:
        stmt = (
            select(User)
            .options(joinedload(User.role))
            .where(User.email == email.lower().strip())
        )
        return self.db.scalar(stmt)

    def get_by_employee_id(self, employee_id: str) -> User | None:
        stmt = (
            select(User)
            .options(joinedload(User.role))
            .where(User.employee_id == employee_id.strip())
        )
        return self.db.scalar(stmt)

    def create_user(
        self,
        name: str,
        email: str,
        employee_id: str,
        role_id: int,
    ) -> User:
        new_user = User(
            name=name.strip(),
            email=email.lower().strip(),
            employee_id=employee_id.strip(),
            role_id=role_id,
            approval_status=ApprovalStatus.PENDING.value,
            is_active=False,
            created_by=email.lower().strip(),
            modified_by=email.lower().strip(),
        )
        saved_user = self.save(new_user)
        loaded_user = self.get_by_id(saved_user.user_id)
        app_logger.info(
            f"Created new pending user: email='{new_user.email}', employee_id='{new_user.employee_id}'."
        )
        return loaded_user or saved_user

    def list_users(self, status_filter: ApprovalStatus | None = None) -> list[User]:
        stmt = (
            select(User)
            .join(User.role)
            .options(joinedload(User.role), selectinload(User.feedbacks))
            .where(Role.role_name != "Admin")
            .order_by(User.created_at.desc())
        )
        if status_filter is not None:
            stmt = stmt.where(User.approval_status == status_filter.value)

        users = list(self.db.scalars(stmt).all())
        app_logger.debug(
            f"Listed {len(users)} non-admin users (status_filter={status_filter})."
        )
        return users

    def update_approval_status(
        self,
        user: User,
        approval_status: ApprovalStatus,
        is_active: bool,
        modified_by: str,
    ) -> User:
        user.approval_status = approval_status.value
        user.is_active = is_active
        user.modified_by = modified_by
        updated_user = self.save(user)
        app_logger.info(
            f"Updated user_id={user.user_id} ({user.email}) -> status={approval_status.value}, is_active={is_active} by '{modified_by}'."
        )
        return updated_user
