from enum import StrEnum
from typing import TYPE_CHECKING
from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base
from models.feedback import FeedbackType

if TYPE_CHECKING:
    from models.feedback import Feedback
    from models.role import Role


class ApprovalStatus(StrEnum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "approval_status IN ('PENDING', 'APPROVED', 'REJECTED')",
            name="ck_users_approval_status",
        ),
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )
    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )
    email: Mapped[str] = mapped_column(
        String(100),
        unique=True,
        nullable=False,
    )
    employee_id: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
    )
    role_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("roles.role_id", ondelete="RESTRICT"),
        nullable=False,
    )
    approval_status: Mapped[str] = mapped_column(
        String(20),
        default=ApprovalStatus.PENDING.value,
        nullable=False,
    )
    # Override Base default: new users remain inactive until Admin approves
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    # Many-to-One: Many Users -> One Role
    role: Mapped["Role"] = relationship(
        "Role",
        back_populates="users",
    )

    # One-to-Many: One User -> Many Feedbacks (latest first)
    feedbacks: Mapped[list["Feedback"]] = relationship(
        "Feedback",
        back_populates="user",
        order_by="Feedback.feedback_id.desc()",
    )

    @property
    def role_name(self) -> str:
        return self.role.role_name if self.role else ""

    @property
    def rejection_reason(self) -> str | None:
        """Latest rejection feedback, exposed only while the user is REJECTED."""
        if self.approval_status != ApprovalStatus.REJECTED.value:
            return None
        return next(
            (
                feedback.message
                for feedback in self.feedbacks
                if feedback.feedback_type == FeedbackType.REJECTION.value
            ),
            None,
        )
