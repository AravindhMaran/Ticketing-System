from typing import Annotated
from pydantic import BaseModel, Field, StringConstraints

from models.user import AccountStatus
from schemas.user import UserResponse


class UserApproveResponse(BaseModel):
    message: str
    email_sent: bool
    user: UserResponse


class UserRejectRequest(BaseModel):
    reason: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=1000),
    ] = Field(
        ...,
        description="Rejection feedback saved and emailed to the user",
    )


class UserRejectResponse(BaseModel):
    message: str
    email_sent: bool
    user_id: int
    account_status: AccountStatus
    rejection_reason: str


class UserDeleteResponse(BaseModel):
    message: str
    user_id: int
    