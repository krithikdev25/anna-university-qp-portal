from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: str
    college: Optional[str] = None
    department: Optional[str] = None
    designation: Optional[str] = None
    is_active: Optional[bool] = True
    must_change_password: Optional[bool] = False
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class PasswordChange(BaseModel):
    old_password: str = Field(..., max_length=128)
    new_password: str = Field(..., max_length=128)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class AcceptInvite(BaseModel):
    token: str = Field(..., min_length=10, max_length=80)
    password: str = Field(..., max_length=128)
    name: Optional[str] = Field(None, max_length=150)
