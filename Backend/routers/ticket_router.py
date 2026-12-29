from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database.database import db_manager
from dependencies.auth_deps import auth_deps
from models.user import User
from schemas.ticket import (
    EmployeeTicketResponse,
    OverdueReasonRequest,
    OverdueTicketResponse,
    ResolveTicketRequest,
    ResolveTicketResponse,
    SupportAssignedTicketsResponse,
    SupportTicketResponse,
)
from services.ticket_service import TicketService

class TicketRouter:
    def __init__(self) -> None:
        self.router = APIRouter(prefix="/tickets", tags=["Tickets"])
        self._register_routes()

    def _register_routes(self) -> None:
        self.router.add_api_route(
            "",
            self.create_ticket,
            methods=["POST"],
            status_code=status.HTTP_201_CREATED,
            response_model=EmployeeTicketResponse,
        )
        self.router.add_api_route(
            "/my",
            self.list_my_tickets,
            methods=["GET"],
            response_model=list[EmployeeTicketResponse],
        )
        self.router.add_api_route(
            "/assigned",
            self.get_assigned_tickets,
            methods=["GET"],
            response_model=SupportAssignedTicketsResponse,
        )
        self.router.add_api_route(
            "/overdue",
            self.list_overdue_tickets,
            methods=["GET"],
            response_model=list[OverdueTicketResponse],
        )
        self.router.add_api_route(
            "/{ticket_id}/overdue-reason",
            self.submit_overdue_reason,
            methods=["PATCH"],
            response_model=SupportTicketResponse,
        )
        self.router.add_api_route(
            "/{ticket_id}/resolve",
            self.resolve_ticket,
            methods=["PATCH"],
            response_model=ResolveTicketResponse,
        )
        self.router.add_api_route(
            "/{ticket_id}/image",
            self.get_ticket_image,
            methods=["GET"],
        )

    async def create_ticket(
        self,
        subject: str = Form(...),
        description: str = Form(...),
        category_id: int = Form(...),
        image: UploadFile | None = File(default=None),
        employee_user: User = Depends(auth_deps.require_employee),
        db: Session = Depends(db_manager.get_session),
    ) -> EmployeeTicketResponse:
        ticket = await TicketService(db).create_ticket(
            employee=employee_user,
            subject=subject,
            description=description,
            category_id=category_id,
            image=image,
        )
        return EmployeeTicketResponse.from_ticket(ticket)

    def list_my_tickets(
        self,
        employee_user: User = Depends(auth_deps.require_employee),
        db: Session = Depends(db_manager.get_session),
    ) -> list[EmployeeTicketResponse]:
        tickets = TicketService(db).get_employee_tickets(employee_user)
        return [EmployeeTicketResponse.from_ticket(t) for t in tickets]

    def get_assigned_tickets(
        self,
        support_user: User = Depends(auth_deps.require_support),
        db: Session = Depends(db_manager.get_session),
    ) -> SupportAssignedTicketsResponse:
        active_ticket, resolved_tickets = TicketService(db).get_support_tickets(
            support_user
        )
        return SupportAssignedTicketsResponse(
            active_ticket=(
                SupportTicketResponse.from_ticket(active_ticket)
                if active_ticket is not None
                else None
            ),
            resolved_tickets=[
                SupportTicketResponse.from_ticket(ticket)
                for ticket in resolved_tickets
            ],
        )

    def list_overdue_tickets(
        self,
        _: User = Depends(auth_deps.require_admin),
        db: Session = Depends(db_manager.get_session),
    ) -> list[OverdueTicketResponse]:
        tickets = TicketService(db).get_overdue_tickets()
        return [OverdueTicketResponse.from_ticket(t) for t in tickets]

    def submit_overdue_reason(
        self,
        ticket_id: int,
        payload: OverdueReasonRequest,
        support_user: User = Depends(auth_deps.require_support),
        db: Session = Depends(db_manager.get_session),
    ) -> SupportTicketResponse:
        ticket = TicketService(db).submit_overdue_reason(
            ticket_id=ticket_id,
            support_user=support_user,
            overdue_reason=payload.overdue_reason,
        )
        return SupportTicketResponse.from_ticket(ticket)

    def resolve_ticket(
        self,
        ticket_id: int,
        payload: ResolveTicketRequest,
        support_user: User = Depends(auth_deps.require_support),
        db: Session = Depends(db_manager.get_session),
    ) -> ResolveTicketResponse:
        resolved_ticket, next_ticket = TicketService(db).resolve_ticket(
            ticket_id=ticket_id,
            support_user=support_user,
            resolution_comment=payload.resolution_comment,
        )
        return ResolveTicketResponse(
            resolved_ticket=SupportTicketResponse.from_ticket(resolved_ticket),
            next_assigned_ticket=(
                SupportTicketResponse.from_ticket(next_ticket)
                if next_ticket is not None
                else None
            ),
        )

    def get_ticket_image(
        self,
        ticket_id: int,
        current_user: User = Depends(auth_deps.get_current_active_user),
        db: Session = Depends(db_manager.get_session),
    ) -> FileResponse:
        file_path = TicketService(db).get_ticket_image_path(
            ticket_id=ticket_id,
            current_user=current_user,
        )
        return FileResponse(path=file_path)
