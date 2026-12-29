from datetime import datetime
from enum import StrEnum
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, ForeignKey, Integer, String, TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base

if TYPE_CHECKING:
    from models.category import Category
    from models.user import User


class TicketStatus(StrEnum):
    PENDING = "PENDING"
    ASSIGNED = "ASSIGNED"
    RESOLVED = "RESOLVED"


class SlaStatus(StrEnum):
    ON_TIME = "ON_TIME"
    OVERDUE = "OVERDUE"


class Ticket(Base):
    __tablename__ = "tickets"
    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING', 'ASSIGNED', 'RESOLVED')",
            name="ck_ticket_status",
        ),
        CheckConstraint(
            "sla_status IN ('ON_TIME', 'OVERDUE')",
            name="ck_sla_status",
        ),
    )

    ticket_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    subject: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    description: Mapped[str] = mapped_column(
        String(1000),
        nullable=False,
    )

    image_path: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    category_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("categories.category_id"),
        nullable=False,
    )

    employee_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=False,
    )

    assigned_to: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=True,
    )

    status: Mapped[TicketStatus] = mapped_column(
        String(20),
        nullable=False,
        default=TicketStatus.PENDING,
    )

    sla_status: Mapped[SlaStatus] = mapped_column(
        String(20),
        nullable=False,
        default=SlaStatus.ON_TIME,
    )

    assigned_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP,
        nullable=True,
    )

    due_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP,
        nullable=True,
    )

    resolved_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP,
        nullable=True,
    )

    # Written by the Support user when resolving; empty until then
    resolution_comment: Mapped[str | None] = mapped_column(
        String(2000),
        nullable=True,
    )

    # Written by the assigned Support user when the ticket goes overdue.
    # Cleared on reassignment, so it always belongs to the current assignee.
    overdue_reason: Mapped[str | None] = mapped_column(
        String(2000),
        nullable=True,
    )

    @property
    def needs_overdue_reason(self) -> bool:
        return (
            self.status == TicketStatus.ASSIGNED.value
            and self.sla_status == SlaStatus.OVERDUE.value
            and self.overdue_reason is None
        )

    # Relationships
    category: Mapped["Category"] = relationship(
        "Category",
        foreign_keys=[category_id],
    )

    employee: Mapped["User"] = relationship(
        "User",
        foreign_keys=[employee_id],
    )

    assignee: Mapped["User | None"] = relationship(
        "User",
        foreign_keys=[assigned_to],
    )
