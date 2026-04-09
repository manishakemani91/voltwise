"""Initial schema with PostGIS boundary support

Revision ID: 001
Revises:
Create Date: 2026-04-08
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import geoalchemy2

revision = "001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── PostGIS extension ──────────────────────────────────────────────────────
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

    # ── grid_area ──────────────────────────────────────────────────────────────
    op.create_table(
        "grid_area",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("total_capacity_kw", sa.Numeric(), nullable=False),
        sa.Column("current_requested_load_kw", sa.Numeric(), nullable=True),
        sa.Column(
            "boundary",
            geoalchemy2.types.Geometry("POLYGON", srid=4326),
            nullable=True,
        ),
        sa.CheckConstraint("total_capacity_kw > 0", name="chk_capacity_positive"),
        sa.CheckConstraint(
            "current_requested_load_kw >= 0", name="chk_load_non_negative"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )

    # ── connection_requests ────────────────────────────────────────────────────
    op.create_table(
        "connection_requests",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("grid_area_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column(
            "connection_type",
            sa.Enum("EV_CHARGER", "RESIDENTIAL", "SOLAR", name="connectiontype"),
            nullable=False,
        ),
        sa.Column("requested_load_kw", sa.Numeric(), nullable=False),
        sa.Column(
            "status",
            sa.Enum("PENDING", "APPROVED", "REJECTED", name="requeststatus"),
            nullable=False,
        ),
        sa.Column(
            "submitted_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("requested_load_kw > 0", name="chk_load_positive"),
        sa.CheckConstraint(
            "latitude BETWEEN -90 AND 90", name="chk_lat_range"
        ),
        sa.CheckConstraint(
            "longitude BETWEEN -180 AND 180", name="chk_lng_range"
        ),
        sa.ForeignKeyConstraint(
            ["grid_area_id"], ["grid_area.id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_connection_request_grid_area_id", "connection_requests", ["grid_area_id"]
    )
    op.create_index(
        "ix_connection_request_status", "connection_requests", ["status"]
    )
    op.create_index(
        "ix_connection_request_submitted_at", "connection_requests", ["submitted_at"]
    )

    # ── status_history ─────────────────────────────────────────────────────────
    op.create_table(
        "status_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "connection_request_id", postgresql.UUID(as_uuid=True), nullable=False
        ),
        sa.Column(
            "old_status",
            sa.Enum("PENDING", "APPROVED", "REJECTED", name="requeststatus"),
            nullable=True,
        ),
        sa.Column(
            "new_status",
            sa.Enum("PENDING", "APPROVED", "REJECTED", name="requeststatus"),
            nullable=False,
        ),
        sa.Column(
            "changed_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("changed_by", sa.String(), nullable=True),
        sa.ForeignKeyConstraint(
            ["connection_request_id"],
            ["connection_requests.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_status_history_connection_request_id",
        "status_history",
        ["connection_request_id"],
    )


def downgrade() -> None:
    op.drop_table("status_history")
    op.drop_index("ix_connection_request_submitted_at", "connection_requests")
    op.drop_index("ix_connection_request_status", "connection_requests")
    op.drop_index("ix_connection_request_grid_area_id", "connection_requests")
    op.drop_table("connection_requests")
    op.drop_table("grid_area")
    op.execute("DROP TYPE IF EXISTS connectiontype")
    op.execute("DROP TYPE IF EXISTS requeststatus")
    op.execute("DROP EXTENSION IF EXISTS postgis CASCADE")
