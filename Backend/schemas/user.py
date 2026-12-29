from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr

from models.user import AccountStatus


class UserResponse(BaseModel):
    user_id: int
    name: str
    email: EmailStr
    employee_id: str
    role_id: int
    role_name: str
    account_status: AccountStatus
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class UserAdminListItem(UserResponse):
    created_at: datetime
    modified_at: datetime
    modified_by: str
    rejection_reason: str | None = None
    has_active_ticket: bool = False
