import uuid
import enum
from sqlalchemy import (
    Column, Integer, String, Float, Numeric,
    DateTime, ForeignKey, Enum, CheckConstraint, Index, Boolean
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from geoalchemy2 import Geometry
from app.core.db.session import Base


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    USER = "user"


class ConnectionType(str, enum.Enum):
    EV_CHARGER = "EV_CHARGER"
    RESIDENTIAL = "RESIDENTIAL"
    SOLAR = "SOLAR"


class RequestStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username = Column(String, nullable=False, unique=True, index=True)
    hashed_password = Column(String, nullable=False)
    role = Column(Enum(UserRole, values_callable=lambda x: [e.value for e in x]), nullable=False, default=UserRole.USER)
    is_active = Column(Boolean, nullable=False, default=True)


class GridArea(Base):
    __tablename__ = "grid_area"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False, unique=True)
    total_capacity_kw = Column(Numeric, nullable=False)
    # Derived: SUM of approved connection_requests.requested_load_kw
    # Stored for performance; updated by application logic on status change
    current_requested_load_kw = Column(Numeric, default=0)

    # PostGIS polygon defining the geographic boundary of this grid area.
    # Used to validate that connection request coordinates fall within the zone.
    boundary = Column(Geometry('POLYGON', srid=4326), nullable=True)

    connection_requests = relationship("ConnectionRequest", back_populates="grid_area")

    __table_args__ = (
        CheckConstraint("total_capacity_kw > 0", name="chk_capacity_positive"),
        CheckConstraint("current_requested_load_kw >= 0", name="chk_load_non_negative"),
    )


class ConnectionRequest(Base):
    __tablename__ = "connection_requests"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    grid_area_id = Column(UUID(as_uuid=True), ForeignKey("grid_area.id", ondelete="RESTRICT"), nullable=False)
    
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    
    connection_type = Column(Enum(ConnectionType), nullable=False)
    requested_load_kw = Column(Numeric, nullable=False)
    status = Column(Enum(RequestStatus), nullable=False, default=RequestStatus.PENDING)
    submitted_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    grid_area = relationship("GridArea", back_populates="connection_requests")
    status_history = relationship(
        "StatusHistory", back_populates="connection_request", order_by="StatusHistory.changed_at"
    )

    __table_args__ = (
        CheckConstraint("requested_load_kw > 0", name="chk_load_positive"),
        CheckConstraint("latitude BETWEEN -90 AND 90", name="chk_lat_range"),
        CheckConstraint("longitude BETWEEN -180 AND 180", name="chk_lng_range"),
        Index("ix_connection_request_grid_area_id", "grid_area_id"),
        Index("ix_connection_request_status", "status"),
        Index("ix_connection_request_submitted_at", "submitted_at"),
    )


class StatusHistory(Base):
    __tablename__ = "status_history"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    connection_request_id = Column(
        UUID(as_uuid=True), ForeignKey("connection_requests.id", ondelete="CASCADE"), nullable=False
    )
    old_status = Column(Enum(RequestStatus), nullable=True)  # NULL on first insert
    new_status = Column(Enum(RequestStatus), nullable=False)
    changed_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    changed_by = Column(String, nullable=True)  # user/system identifier

    connection_request = relationship("ConnectionRequest", back_populates="status_history")

    __table_args__ = (
        Index("ix_status_history_connection_request_id", "connection_request_id"),
    )