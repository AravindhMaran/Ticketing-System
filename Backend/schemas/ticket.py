from datetime import datetime
from typing import Annotated
from pydantic import BaseModel, Field, StringConstraints

from models.ticket import Ticket

class ResolveTicketRequest(BaseModel):
    resolution_comment: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=2000),
    ] = Field(
        ...,
        description="How the issue was resolved; shown to the employee",
    )


class OverdueReasonRequest(BaseModel):
    overdue_reason: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=2000),
    ] = Field(
        ...,
        description="Why the ticket went overdue; shown to Admins",
    )


class EmployeeTicketResponse(BaseModel):
    ticket_id: int
    subject: str
    description: str
    category_id: int
    category_name: str
    status: str
    has_image: bool
    created_at: datetime
    assigned_at: datetime | None
    assignee_name: str | None
    assignee_email: str | None
    resolved_at: datetime | None
    resolution_comment: str | None

    @classmethod
    def from_ticket(cls, ticket: Ticket) -> "EmployeeTicketResponse":
        return cls(
            ticket_id=ticket.ticket_id,
            subject=ticket.subject,
            description=ticket.description,
            category_id=ticket.category_id,
            category_name=ticket.category.name,
            status=ticket.status,
            has_image=bool(ticket.image_path),
            created_at=ticket.created_at,
            assigned_at=ticket.assigned_at,
            assignee_name=ticket.assignee.name if ticket.assignee else None,
            assignee_email=ticket.assignee.email if ticket.assignee else None,
            resolved_at=ticket.resolved_at,
            resolution_comment=ticket.resolution_comment,
        )

class SupportTicketResponse(BaseModel):
    ticket_id: int
    subject: str
    description: str
    category_id: int
    category_name: str
    employee_name: str
    employee_email: str
    status: str
    sla_status: str
    has_image: bool
    created_at: datetime
    assigned_at: datetime | None
    due_at: datetime | None
    resolved_at: datetime | None
    resolution_comment: str | None
    overdue_reason: str | None
    needs_overdue_reason: bool

    @classmethod
    def from_ticket(cls, ticket: Ticket) -> "SupportTicketResponse":
        return cls(
            ticket_id=ticket.ticket_id,
            subject=ticket.subject,
            description=ticket.description,
            category_id=ticket.category_id,
            category_name=ticket.category.name,
            employee_name=ticket.employee.name,
            employee_email=ticket.employee.email,
            status=ticket.status,
            sla_status=ticket.sla_status,
            has_image=bool(ticket.image_path),
            created_at=ticket.created_at,
            assigned_at=ticket.assigned_at,
            due_at=ticket.due_at,
            resolved_at=ticket.resolved_at,
            resolution_comment=ticket.resolution_comment,
            overdue_reason=ticket.overdue_reason,
            needs_overdue_reason=ticket.needs_overdue_reason,
        )


class OverdueTicketResponse(BaseModel):
    ticket_id: int
    subject: str
    category_name: str
    employee_name: str
    employee_email: str
    support_name: str | None
    support_email: str | None
    status: str
    due_at: datetime | None
    overdue_reason: str | None
    needs_overdue_reason: bool

    @classmethod
    def from_ticket(cls, ticket: Ticket) -> "OverdueTicketResponse":
        return cls(
            ticket_id=ticket.ticket_id,
            subject=ticket.subject,
            category_name=ticket.category.name,
            employee_name=ticket.employee.name,
            employee_email=ticket.employee.email,
            support_name=ticket.assignee.name if ticket.assignee else None,
            support_email=ticket.assignee.email if ticket.assignee else None,
            status=ticket.status,
            due_at=ticket.due_at,
            overdue_reason=ticket.overdue_reason,
            needs_overdue_reason=ticket.needs_overdue_reason,
        )


class SupportAssignedTicketsResponse(BaseModel):
    active_ticket: SupportTicketResponse | None
    resolved_tickets: list[SupportTicketResponse]

class ResolveTicketResponse(BaseModel):
    resolved_ticket: SupportTicketResponse
    next_assigned_ticket: SupportTicketResponse | None
