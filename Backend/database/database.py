import os
from collections.abc import Generator
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from config.settings import Settings, settings
from utils.logger import app_logger


class DatabaseManager:
    def __init__(self, app_settings: Settings) -> None:
        self.settings = app_settings
        self._ensure_sqlite_directory()

        self.engine = create_engine(
            self.settings.DATABASE_URL,
            connect_args={"check_same_thread": False},
            echo=False,
        )
        self._register_sqlite_pragmas()
        self.session_factory = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=self.engine,
        )
        app_logger.info(
            f"Database engine initialized at '{self.settings.DATABASE_URL}'."
        )

    def _ensure_sqlite_directory(self) -> None:
        if self.settings.DATABASE_URL.startswith("sqlite:///"):
            db_path = self.settings.DATABASE_URL.replace("sqlite:///", "", 1)
            db_dir = os.path.dirname(db_path)
            if db_dir and not os.path.exists(db_dir):
                os.makedirs(db_dir, exist_ok=True)
                app_logger.info(f"Created SQLite data directory at '{db_dir}'.")

    def _register_sqlite_pragmas(self) -> None:
        @event.listens_for(Engine, "connect")
        def set_sqlite_pragma(dbapi_connection, connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    def get_session(self) -> Generator[Session, None, None]:
        db = self.session_factory()
        try:
            yield db
        except Exception as exc:
            app_logger.error(f"Database session error, rolling back: {exc}")
            db.rollback()
            raise
        finally:
            db.close()


db_manager = DatabaseManager(settings)
