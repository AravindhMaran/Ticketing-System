from pydantic import BaseModel, Field, field_validator

from schemas.user import UserResponse


class UserRegisterRequest(BaseModel):
    employee_id: str = Field(
        ...,
        min_length=2,
        max_length=50,
        description="Company Employee ID entered during registration",
    )
    role_id: int = Field(
        ...,
        gt=0,
        description="Selected role ID from registrable roles (excludes Admin)",
    )

    @field_validator("employee_id")
    @classmethod
    def clean_employee_id(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Employee ID cannot be blank or whitespace only.")
        return cleaned


class UserRegisterResponse(BaseModel):
    message: str
    user: UserResponse


class LogoutResponse(BaseModel):
    message: str

class AccessDeniedReasonResponse(BaseModel):
    status: str  # "REJECTED" or "OTHER"
    rejection_reason: str | None = None
