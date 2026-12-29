from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile, status
from sqlalchemy.orm import Session

from config.settings import settings
from models.ticket import SlaStatus, Ticket, TicketStatus
from models.user import User
from services.notification_service import NotificationService
from repositories.category_repository import CategoryRepository
from repositories.ticket_repository import TicketRepository
from utils.exceptions import CustomAppException
from utils.logger import app_logger

class TicketService:
    MIME_TO_EXT: dict[str, str] = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
    }

    def __init__(self, db: Session) -> None:
        self.db = db
        self.ticket_repo = TicketRepository(db)
        self.category_repo = CategoryRepository(db)
        self.notification_service = NotificationService(db)

    @staticmethod
    def _utc_now() -> datetime:
        return datetime.now(timezone.utc).replace(tzinfo=None)

    def assign_ticket_to_support(
        self,
        ticket: Ticket,
        support_user: User,
        modified_by: str,
        is_reassignment: bool = False,
    ) -> None:
        """
        Assigns the ticket and notifies the employee and the Support user.
        The ticket must already have an ID. Flushes without committing.
        """
        now = self._utc_now()
        ticket.assigned_to = support_user.user_id
        ticket.assignee = support_user
        ticket.status = TicketStatus.ASSIGNED.value
        ticket.sla_status = SlaStatus.ON_TIME.value
        ticket.overdue_reason = None
        ticket.assigned_at = now
        ticket.due_at = now + timedelta(minutes=ticket.category.sla_minutes)
        ticket.modified_by = modified_by
        self.ticket_repo.add(ticket)

        action = "reassigned" if is_reassignment else "assigned"
        self.notification_service.notify_user(
            recipient=ticket.employee,
            title=f"Ticket {action}",
            message=(
                f'Your ticket #{ticket.ticket_id} "{ticket.subject}" '
                f"has been {action} to {support_user.name}."
            ),
            created_by=modified_by,
        )
        self.notification_service.notify_user(
            recipient=support_user,
            title="New ticket assigned",
            message=(
                f'Ticket #{ticket.ticket_id} "{ticket.subject}" '
                "has been assigned to you."
            ),
            created_by=modified_by,
        )
        app_logger.info(
            f"Assigned ticket_id={ticket.ticket_id} to support '{support_user.email}' "
            f"(due_at={ticket.due_at.isoformat()} UTC)."
        )

    def assign_next_pending_ticket_to_support(
        self,
        support_user: User,
        modified_by: str,
    ) -> Ticket | None:
        pending_ticket = self.ticket_repo.get_oldest_pending_ticket()
        if pending_ticket is None:
            return None

        self.assign_ticket_to_support(
            ticket=pending_ticket,
            support_user=support_user,
            modified_by=modified_by,
        )
        return pending_ticket

    async def _save_ticket_image(self, image: UploadFile) -> str:
        content_type = (image.content_type or "").lower()
        if (
            content_type not in settings.ALLOWED_IMAGE_TYPES
            or content_type not in self.MIME_TO_EXT
        ):
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_IMAGE_TYPE",
                message="Only JPEG, PNG, and WebP images are allowed.",
            )

        content = await image.read()
        if len(content) == 0:
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="EMPTY_IMAGE_FILE",
                message="Uploaded image file is empty.",
            )

        if len(content) > settings.MAX_IMAGE_SIZE_BYTES:
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="IMAGE_TOO_LARGE",
                message="Image size must not exceed 5 MB.",
            )

        upload_dir = Path(settings.UPLOAD_DIR)
        upload_dir.mkdir(parents=True, exist_ok=True)

        ext = self.MIME_TO_EXT[content_type]
        filename = f"{uuid4().hex}{ext}"
        file_path = upload_dir / filename
        file_path.write_bytes(content)

        return f"{settings.UPLOAD_DIR}/{filename}"

    async def create_ticket(
        self,
        employee: User,
        subject: str,
        description: str,
        category_id: int,
        image: UploadFile | None = None,
    ) -> Ticket:
        clean_subject = subject.strip()
        clean_description = description.strip()

        if not clean_subject or len(clean_subject) > 100:
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_TICKET_SUBJECT",
                message="Subject must be between 1 and 100 characters.",
            )

        if not clean_description or len(clean_description) > 1000:
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_TICKET_DESCRIPTION",
                message="Description must be between 1 and 1000 characters.",
            )

        category = self.category_repo.get_by_id(category_id)
        if category is None:
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="CATEGORY_NOT_FOUND",
                message="Selected category does not exist.",
            )

        saved_image_path: str | None = None
        if image is not None and image.filename:
            saved_image_path = await self._save_ticket_image(image)

        try:
            ticket = Ticket(
                subject=clean_subject,
                description=clean_description,
                image_path=saved_image_path,
                category_id=category.category_id,
                category=category,
                employee_id=employee.user_id,
                employee=employee,
                status=TicketStatus.PENDING.value,
                sla_status=SlaStatus.ON_TIME.value,
                created_by=employee.email,
                modified_by=employee.email,
                is_active=True,
            )

            # Flush first so the ticket has an ID to mention in notifications
            self.ticket_repo.add(ticket)

            free_support = self.ticket_repo.find_longest_idle_support_user()
            if free_support is not None:
                self.assign_ticket_to_support(
                    ticket=ticket,
                    support_user=free_support,
                    modified_by=employee.email,
                )

            saved_ticket = self.ticket_repo.save(ticket)
            app_logger.info(
                f"Employee '{employee.email}' created ticket_id={saved_ticket.ticket_id} "
                f"(status={saved_ticket.status})."
            )
            return saved_ticket
        except Exception:
            if saved_image_path:
                Path(saved_image_path).unlink(missing_ok=True)
            raise

    def get_support_tickets(
        self, support_user: User
    ) -> tuple[Ticket | None, list[Ticket]]:
        active_ticket = self.ticket_repo.get_active_for_support(support_user.user_id)
        resolved_tickets = self.ticket_repo.list_resolved_for_support(
            support_user.user_id
        )
        return active_ticket, resolved_tickets

    def _get_ticket_assigned_to(self, ticket_id: int, support_user: User) -> Ticket:
        ticket = self.ticket_repo.get_by_id(ticket_id)
        if ticket is None:
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="TICKET_NOT_FOUND",
                message="Ticket not found.",
            )

        if ticket.assigned_to != support_user.user_id:
            raise CustomAppException(
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="TICKET_NOT_ASSIGNED_TO_USER",
                message="You are not assigned to this ticket.",
            )

        return ticket

    def resolve_ticket(
        self,
        ticket_id: int,
        support_user: User,
        resolution_comment: str,
    ) -> tuple[Ticket, Ticket | None]:
        ticket = self._get_ticket_assigned_to(ticket_id, support_user)
        if ticket.status != TicketStatus.ASSIGNED.value:
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="TICKET_NOT_ASSIGNED",
                message="Only assigned tickets can be resolved.",
            )

        # The monitor runs once a minute, so catch a deadline it has not seen yet
        if (
            ticket.sla_status == SlaStatus.ON_TIME.value
            and ticket.due_at is not None
            and ticket.due_at < self._utc_now()
        ):
            self._mark_overdue(ticket)
            self.db.commit()

        if ticket.needs_overdue_reason:
            raise CustomAppException(
                status_code=status.HTTP_409_CONFLICT,
                error_code="OVERDUE_REASON_REQUIRED",
                message="This ticket is overdue. Submit the overdue reason first.",
            )

        ticket.status = TicketStatus.RESOLVED.value
        ticket.resolved_at = self._utc_now()
        ticket.resolution_comment = resolution_comment
        ticket.modified_by = support_user.email
        self.ticket_repo.add(ticket)
        self.notification_service.notify_user(
            recipient=ticket.employee,
            title="Ticket resolved",
            message=(
                f'Your ticket #{ticket.ticket_id} "{ticket.subject}" '
                "has been resolved."
            ),
            created_by=support_user.email,
        )

        next_ticket = self.assign_next_pending_ticket_to_support(
            support_user=support_user,
            modified_by=support_user.email,
        )

        self.db.commit()
        self.db.refresh(ticket)
        if next_ticket is not None:
            self.db.refresh(next_ticket)

        app_logger.info(
            f"Support '{support_user.email}' resolved ticket_id={ticket.ticket_id}"
            + (
                f" and was auto-assigned next ticket_id={next_ticket.ticket_id}."
                if next_ticket is not None
                else "."
            )
        )
        return ticket, next_ticket

    def get_ticket_image_path(
        self,
        ticket_id: int,
        current_user: User,
    ) -> Path:
        ticket = self.ticket_repo.get_by_id(ticket_id)
        if ticket is None:
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="TICKET_NOT_FOUND",
                message="Ticket not found.",
            )

        is_admin = current_user.role_name == "Admin"
        is_creator = ticket.employee_id == current_user.user_id
        is_assignee = (
            ticket.assigned_to is not None
            and ticket.assigned_to == current_user.user_id
        )

        if not (is_admin or is_creator or is_assignee):
            app_logger.warning(
                f"Blocked unauthorized image access for ticket_id={ticket_id} "
                f"by user '{current_user.email}'."
            )
            raise CustomAppException(
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="TICKET_IMAGE_FORBIDDEN",
                message="You do not have permission to view this ticket's image.",
            )

        if not ticket.image_path:
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="TICKET_IMAGE_NOT_FOUND",
                message="This ticket does not have an attached image.",
            )

        upload_root = Path(settings.UPLOAD_DIR).resolve()
        file_path = Path(ticket.image_path).resolve()

        if upload_root not in file_path.parents or not file_path.is_file():
            app_logger.error(
                f"Missing or invalid image file on disk for ticket_id={ticket_id}: '{ticket.image_path}'."
            )
            raise CustomAppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="TICKET_IMAGE_NOT_FOUND",
                message="Ticket image file could not be found.",
            )

        return file_path

    def handle_support_user_deleted(
        self,
        support_user: User,
        modified_by: str,
    ) -> None:
        active_ticket = self.ticket_repo.get_active_for_support(support_user.user_id)
        if active_ticket is None:
            return

        next_support = self.ticket_repo.find_longest_idle_support_user()
        if next_support is not None:
            self.assign_ticket_to_support(
                ticket=active_ticket,
                support_user=next_support,
                modified_by=modified_by,
                is_reassignment=True,
            )
            app_logger.info(
                f"Handed over ticket_id={active_ticket.ticket_id} from deleted support "
                f"'{support_user.email}' to '{next_support.email}'."
            )
        else:
            active_ticket.assigned_to = None
            active_ticket.assignee = None
            active_ticket.status = TicketStatus.PENDING.value
            active_ticket.sla_status = SlaStatus.ON_TIME.value
            active_ticket.overdue_reason = None
            active_ticket.assigned_at = None
            active_ticket.due_at = None
            active_ticket.modified_by = modified_by
            app_logger.info(
                f"Returned ticket_id={active_ticket.ticket_id} to PENDING queue after "
                f"support '{support_user.email}' was deleted (all remaining support busy)."
            )

        self.ticket_repo.add(active_ticket)

    def cancel_employee_pending_tickets(
        self,
        employee_id: int,
        modified_by: str,
    ) -> int:
        pending_tickets = self.ticket_repo.list_pending_by_employee(employee_id)
        for ticket in pending_tickets:
            ticket.is_active = False
            ticket.modified_by = modified_by
            self.ticket_repo.add(ticket)

        if pending_tickets:
            app_logger.info(
                f"Cancelled {len(pending_tickets)} pending ticket(s) for deleted employee_id={employee_id}."
            )
        return len(pending_tickets)

    def _mark_overdue(self, ticket: Ticket) -> None:
        """
        Marks the ticket overdue and notifies its Support user, who must now give a reason.
        Admins are notified once that reason is submitted. Flushes without committing.
        """
        ticket.sla_status = SlaStatus.OVERDUE.value
        ticket.modified_by = "SYSTEM"
        self.ticket_repo.add(ticket)
        if ticket.assignee is not None:
            self.notification_service.notify_user(
                recipient=ticket.assignee,
                title="Ticket overdue",
                message=f'Ticket #{ticket.ticket_id} "{ticket.subject}" is overdue.',
            )

    def mark_overdue_tickets_and_notify(self) -> int:
        overdue_tickets = self.ticket_repo.list_newly_overdue_tickets(self._utc_now())
        if not overdue_tickets:
            return 0

        for ticket in overdue_tickets:
            self._mark_overdue(ticket)

        self.db.commit()
        app_logger.warning(
            f"Marked {len(overdue_tickets)} ticket(s) as OVERDUE and notified support."
        )
        return len(overdue_tickets)

    def submit_overdue_reason(
        self,
        ticket_id: int,
        support_user: User,
        overdue_reason: str,
    ) -> Ticket:
        ticket = self._get_ticket_assigned_to(ticket_id, support_user)
        if not ticket.needs_overdue_reason:
            raise CustomAppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="OVERDUE_REASON_NOT_NEEDED",
                message="This ticket does not need an overdue reason.",
            )

        ticket.overdue_reason = overdue_reason
        ticket.modified_by = support_user.email
        self.ticket_repo.add(ticket)
        self.notification_service.notify_admins(
            title="Overdue reason submitted",
            message=(
                f'Ticket #{ticket.ticket_id} "{ticket.subject}" went overdue. '
                f"{support_user.name} has given the reason."
            ),
            created_by=support_user.email,
        )
        self.db.commit()
        self.db.refresh(ticket)
        app_logger.info(
            f"Support '{support_user.email}' gave an overdue reason for ticket_id={ticket_id}."
        )
        return ticket

    def get_overdue_tickets(self) -> list[Ticket]:
        return self.ticket_repo.list_overdue()

    def get_employee_tickets(self, employee: User) -> list[Ticket]:
        return self.ticket_repo.list_by_employee(employee.user_id)
