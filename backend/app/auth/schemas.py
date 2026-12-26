from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=100, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=12, max_length=256)


class LoginRequest(BaseModel):
    username: str
    password: str
    role: str = Field(default="VIEWER", min_length=1, max_length=50, pattern=r"^[A-Z_]+$")


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    active_role: str


class RoleSwitchRequest(BaseModel):
    role: str = Field(min_length=1, max_length=50, pattern=r"^[A-Z_]+$")


class UserResponse(BaseModel):
    id: str
    username: str
    is_active: bool
    roles: list[str]
    active_role: str
