from models.base import Base
from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

class Category(Base):
    __tablename__ = "categories"

    category_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    name: Mapped[str] = mapped_column(
        String(100),
        unique=True,
        nullable=False,
    )

    sla_minutes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )