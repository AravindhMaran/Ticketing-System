from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from models.role import Role
from models.user import AccountStatus, User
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
            account_status=AccountStatus.PENDING.value,
            created_by=email.lower().strip(),
            modified_by=email.lower().strip(),
        )
        saved_user = self.save(new_user)
        loaded_user = self.get_by_id(saved_user.user_id)
        app_logger.info(
            f"Created new pending user: email='{new_user.email}', employee_id='{new_user.employee_id}'."
        )
        return loaded_user or saved_user

    def list_users(self, status_filter: AccountStatus | None = None) -> list[User]:
        stmt = (
            select(User)
            .join(User.role)
            .options(joinedload(User.role), selectinload(User.feedbacks))
            .where(
                Role.role_name != "Admin",
                User.account_status != AccountStatus.DELETED.value,
            )
            .order_by(User.created_at.desc())
        )
        if status_filter is not None:
            stmt = stmt.where(User.account_status == status_filter.value)

        users = list(self.db.scalars(stmt).all())
        app_logger.debug(
            f"Listed {len(users)} non-admin users (status_filter={status_filter})."
        )
        return users

    def list_approved_admins(self) -> list[User]:
        stmt = (
            select(User)
            .join(User.role)
            .where(
                Role.role_name == "Admin",
                User.account_status == AccountStatus.APPROVED.value,
            )
            .order_by(User.user_id.asc())
        )
        return list(self.db.scalars(stmt).all())

    def update_account_status(
        self,
        user: User,
        account_status: AccountStatus,
        modified_by: str,
    ) -> User:
        user.account_status = account_status.value
        user.modified_by = modified_by
        updated_user = self.save(user)
        app_logger.info(
            f"Updated user_id={user.user_id} ({user.email}) -> status={account_status.value} by '{modified_by}'."
        )
        return updated_user

    def soft_delete_user(
        self,
        user: User,
        modified_by: str,
    ) -> User:
        user.account_status = AccountStatus.DELETED.value
        user.is_active = False
        user.modified_by = modified_by
        deleted_user = self.save(user)
        app_logger.info(
            f"Soft-deleted user_id={user.user_id} ({user.email}) by '{modified_by}'."
        )
        return deleted_user
