"""Request/response DTOs for multi-org SSO authentication."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class _StrictDTO(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


class ProviderInfo(_StrictDTO):
    id: str
    label: str
    configured: bool


class ProvidersResponse(_StrictDTO):
    providers: list[ProviderInfo]
    dev_login_enabled: bool = False


class SessionStateResponse(_StrictDTO):
    authenticated: bool


class MembershipDTO(_StrictDTO):
    org_id: int
    org_name: str
    org_slug: str
    role: str


class UserDTO(_StrictDTO):
    id: int
    email: str
    name: str
    is_active: bool
    last_login_at: datetime | None = None


class MeResponse(_StrictDTO):
    user: UserDTO
    active_org_id: int | None
    memberships: list[MembershipDTO]


class SwitchOrgRequest(_StrictDTO):
    org_id: int = Field(gt=0)


class CreateOrgRequest(_StrictDTO):
    name: str = Field(min_length=2, max_length=200)
    slug: str = Field(min_length=2, max_length=80, pattern=r"^[a-z0-9][a-z0-9-]*$")


class InviteMemberRequest(_StrictDTO):
    email: str = Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    role: str = Field(pattern=r"^(admin|preparer|reviewer)$")


class InvitationDTO(_StrictDTO):
    id: int
    org_id: int
    email: str
    role: str
    expires_at: datetime
    accepted_at: datetime | None = None


class MemberDTO(_StrictDTO):
    membership_id: int
    user_id: int
    email: str
    name: str
    role: str
    created_at: datetime


class UpdateMemberRoleRequest(_StrictDTO):
    role: str = Field(pattern=r"^(owner|admin|preparer|reviewer)$")


class DevLoginRequest(_StrictDTO):
    email: str = Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    name: str | None = Field(default=None, max_length=200)
