from typing import Generic, TypeVar
from sqlalchemy.orm import Session

from models.base import Base
from utils.logger import app_logger

ModelType = TypeVar("ModelType", bound=Base)

class BaseRepository(Generic[ModelType]):
    def __init__(self, model: type[ModelType], db: Session) -> None:
        self.model = model
        self.db = db

    def add(self, instance: ModelType) -> ModelType:
        self.db.add(instance)
        self.db.flush()
        self.db.refresh(instance)
        app_logger.debug(f"Added and flushed {self.model.__name__} instance.")
        return instance

    def save(self, instance: ModelType) -> ModelType:
        self.db.add(instance)
        self.db.commit()
        self.db.refresh(instance)
        app_logger.debug(f"Committed {self.model.__name__} instance.")
        return instance
