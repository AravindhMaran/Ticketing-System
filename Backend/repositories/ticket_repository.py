from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session, joinedload
from datetime import datetime

from models.role import Role
from models.ticket import Ticket, TicketStatus, SlaStatus
from models.user import AccountStatus, User
from repositories.base_repository import BaseRepository

class TicketRepository(BaseRepository[Ticket]):
    def __init__(self, db: Session) -> None:
        super().__init__(Ticket, db)

    def get_by_id(self, ticket_id: int) -> Ticket | None:
        stmt = (
            select(Ticket)
            .options(
                joinedload(Ticket.category),
                joinedload(Ticket.employee),
                joinedload(Ticket.assignee),
            )
            .where(
                Ticket.ticket_id == ticket_id,
                Ticket.is_active.is_(True),
            )
        )
        return self.db.scalar(stmt)

    def find_longest_idle_support_user(self) -> User | None:
        busy_support_subquery = select(Ticket.assigned_to).where(
            Ticket.status == TicketStatus.ASSIGNED.value,
            Ticket.is_active.is_(True),
            Ticket.assigned_to.is_not(None),
        )

        stmt = (
            select(User)
            .join(User.role)
            .outerjoin(
                Ticket,
                and_(
                    Ticket.assigned_to == User.user_id,
                    Ticket.status == TicketStatus.RESOLVED.value,
                    Ticket.is_active.is_(True),
                ),
            )
            .where(
                Role.role_name == "Support",
                User.account_status == AccountStatus.APPROVED.value,
                User.user_id.not_in(busy_support_subquery),
            )
            .group_by(User.user_id)
            .order_by(
                func.max(Ticket.resolved_at).asc().nulls_first(),
                User.user_id.asc(),
            )
            .limit(1)
        )
        return self.db.scalar(stmt)

    def get_oldest_pending_ticket(self) -> Ticket | None:
        stmt = (
            select(Ticket)
            .options(
                joinedload(Ticket.category),
                joinedload(Ticket.employee),
            )
            .where(
                Ticket.status == TicketStatus.PENDING.value,
                Ticket.is_active.is_(True),
            )
            .order_by(
                Ticket.created_at.asc(),
                Ticket.ticket_id.asc(),
            )
            .limit(1)
        )
        return self.db.scalar(stmt)

    def get_active_for_support(self, support_user_id: int) -> Ticket | None:
        stmt = (
            select(Ticket)
            .options(
                joinedload(Ticket.category),
                joinedload(Ticket.employee),
            )
            .where(
                Ticket.assigned_to == support_user_id,
                Ticket.status == TicketStatus.ASSIGNED.value,
                Ticket.is_active.is_(True),
            )
            .limit(1)
        )
        return self.db.scalar(stmt)

    def list_resolved_for_support(self, support_user_id: int) -> list[Ticket]:
        stmt = (
            select(Ticket)
            .options(
                joinedload(Ticket.category),
                joinedload(Ticket.employee),
            )
            .where(
                Ticket.assigned_to == support_user_id,
                Ticket.status == TicketStatus.RESOLVED.value,
                Ticket.is_active.is_(True),
            )
            .order_by(
                Ticket.resolved_at.desc(),
                Ticket.ticket_id.desc(),
            )
        )
        return list(self.db.scalars(stmt).all())  

    def get_active_support_user_ids(self) -> set[int]:
        stmt = select(Ticket.assigned_to).where(
            Ticket.status == TicketStatus.ASSIGNED.value,
            Ticket.is_active.is_(True),
            Ticket.assigned_to.is_not(None),
        )
        return set(self.db.scalars(stmt).all())

    def list_pending_by_employee(self, employee_id: int) -> list[Ticket]:
        stmt = select(Ticket).where(
            Ticket.employee_id == employee_id,
            Ticket.status == TicketStatus.PENDING.value,
            Ticket.is_active.is_(True),
        )
        return list(self.db.scalars(stmt).all())

    def list_newly_overdue_tickets(self, now: datetime) -> list[Ticket]:
        stmt = (
            select(Ticket)
            .options(
                joinedload(Ticket.category),
                joinedload(Ticket.assignee),
            )
            .where(
                Ticket.status == TicketStatus.ASSIGNED.value,
                Ticket.sla_status == SlaStatus.ON_TIME.value,
                Ticket.is_active.is_(True),
                Ticket.due_at.is_not(None),
                Ticket.due_at < now,
            )
            .order_by(Ticket.due_at.asc())
        )
        return list(self.db.scalars(stmt).all())

    def list_overdue(self) -> list[Ticket]:
        stmt = (
            select(Ticket)
            .options(
                joinedload(Ticket.category),
                joinedload(Ticket.employee),
                joinedload(Ticket.assignee),
            )
            .where(
                Ticket.sla_status == SlaStatus.OVERDUE.value,
                Ticket.is_active.is_(True),
            )
            .order_by(
                Ticket.due_at.desc(),
                Ticket.ticket_id.desc(),
            )
        )
        return list(self.db.scalars(stmt).all())

    def list_by_employee(self, employee_id: int) -> list[Ticket]:
        stmt = (
            select(Ticket)
            .options(
                joinedload(Ticket.category),
                joinedload(Ticket.assignee),
            )
            .where(
                Ticket.employee_id == employee_id,
                Ticket.is_active.is_(True),
            )
            .order_by(
                Ticket.created_at.desc(),
                Ticket.ticket_id.desc(),
            )
        )
        return list(self.db.scalars(stmt).all())
