from sqlalchemy import select
from sqlalchemy.orm import Session

from config.settings import Settings, settings
from database.database import DatabaseManager, db_manager
from models import ApprovalStatus, Base, Role, User
from utils.logger import app_logger


class DatabaseSeeder:
    DEFAULT_ROLES: list[str] = ["Admin", "Employee", "Support"]

    def __init__(self, manager: DatabaseManager, app_settings: Settings) -> None:
        self.manager = manager
        self.settings = app_settings

    def seed_roles(self, db: Session) -> dict[str, Role]:
        existing_roles = {
            role.role_name: role for role in db.scalars(select(Role)).all()
        }

        for role_name in self.DEFAULT_ROLES:
            if role_name not in existing_roles:
                new_role = Role(
                    role_name=role_name,
                    created_by="SYSTEM",
                    modified_by="SYSTEM",
                    is_active=True,
                )
                db.add(new_role)
                db.flush()
                existing_roles[role_name] = new_role
                app_logger.info(f"Seeded default role: '{role_name}'.")
            else:
                app_logger.debug(f"Role '{role_name}' already exists; skipping.")

        return existing_roles

    def seed_initial_admin(self, db: Session, admin_role: Role) -> None:
        existing_admin = db.scalar(
            select(User).where(User.email == self.settings.INITIAL_ADMIN_EMAIL)
        )

        if not existing_admin:
            admin_user = User(
                name=self.settings.INITIAL_ADMIN_NAME,
                email=self.settings.INITIAL_ADMIN_EMAIL,
                employee_id=self.settings.INITIAL_ADMIN_EMP_ID,
                role_id=admin_role.role_id,
                approval_status=ApprovalStatus.APPROVED.value,
                is_active=True,
                created_by="SYSTEM",
                modified_by="SYSTEM",
            )
            db.add(admin_user)
            app_logger.info(
                f"Seeded initial Admin user: '{self.settings.INITIAL_ADMIN_EMAIL}'."
            )
        else:
            app_logger.debug(
                f"Initial Admin '{self.settings.INITIAL_ADMIN_EMAIL}' already exists; skipping."
            )

    def run(self) -> None:
        app_logger.info("Starting database initialization and seeding...")
        Base.metadata.create_all(bind=self.manager.engine)
        with self.manager.session_factory() as db:
            try:
                roles_map = self.seed_roles(db)
                self.seed_initial_admin(db, roles_map["Admin"])
                db.commit()
                app_logger.info("Database initialization and seeding completed.")
            except Exception as exc:
                db.rollback()
                app_logger.exception(f"Database seeding failed: {exc}")
                raise


if __name__ == "__main__":
    seeder = DatabaseSeeder(manager=db_manager, app_settings=settings)
    seeder.run()
