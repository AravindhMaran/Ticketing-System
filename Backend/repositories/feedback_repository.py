from sqlalchemy.orm import Session

from models.feedback import Feedback, FeedbackType
from repositories.base_repository import BaseRepository
from utils.logger import app_logger

class FeedbackRepository(BaseRepository[Feedback]):
    def __init__(self, db: Session) -> None:
        super().__init__(Feedback, db)

    def add_rejection_feedback(
        self,
        user_id: int,
        message: str,
        admin_email: str,
    ) -> Feedback:
        """Flush without committing, so the caller can commit it with the status change."""
        feedback = self.add(
            Feedback(
                user_id=user_id,
                feedback_type=FeedbackType.REJECTION.value,
                message=message,
                created_by=admin_email,
                modified_by=admin_email,
            )
        )
        app_logger.info(
            f"Added rejection feedback_id={feedback.feedback_id} for user_id={user_id} by '{admin_email}'."
        )
        return feedback
