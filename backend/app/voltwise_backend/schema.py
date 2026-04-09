from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List
from datetime import datetime
from uuid import UUID

from app.voltwise_backend.models import ConnectionType, RequestStatus, UserRole


# ── Auth ───────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: UserRole
    username: str


# ── Status History ─────────────────────────────────────────────────────────────

class StatusHistoryOut(BaseModel):
    """Read-only view of a single status change event."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    old_status: Optional[RequestStatus] = None  # NULL on the very first (creation) record
    new_status: RequestStatus
    changed_at: datetime
    changed_by: Optional[str] = None


# ── Grid Area ──────────────────────────────────────────────────────────────────

class GridAreaOut(BaseModel):
    """Summary of a grid area including capacity and current load."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    total_capacity_kw: float
    current_requested_load_kw: float


# ── Connection Request ─────────────────────────────────────────────────────────

class ConnectionRequestCreate(BaseModel):
    """Payload for submitting a new connection request (always starts as PENDING)."""

    grid_area_id: UUID
    latitude: float = Field(..., ge=-90, le=90, description="Latitude of the connection site")
    longitude: float = Field(..., ge=-180, le=180, description="Longitude of the connection site")
    connection_type: ConnectionType
    requested_load_kw: float = Field(..., gt=0, description="Power load requested in kW")


class ConnectionRequestUpdate(BaseModel):
    """Partial update for editable fields. Status is handled via the /status endpoint."""

    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    connection_type: Optional[ConnectionType] = None
    requested_load_kw: Optional[float] = Field(None, gt=0)


class ConnectionRequestStatusUpdate(BaseModel):
    """Payload for approving or rejecting a pending request."""

    status: RequestStatus
    changed_by: Optional[str] = Field(None, description="Identifier of the user or system making the change")


class ConnectionRequestOut(BaseModel):
    """Flat view of a connection request (used in list endpoints)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    grid_area_id: UUID
    latitude: float
    longitude: float
    connection_type: ConnectionType
    requested_load_kw: float
    status: RequestStatus
    submitted_at: datetime
    updated_at: Optional[datetime] = None


class ConnectionRequestDetail(ConnectionRequestOut):
    """Full detail view including the status history timeline (used in single-item endpoints)."""

    status_history: List[StatusHistoryOut] = []
