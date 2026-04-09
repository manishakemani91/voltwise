from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from geoalchemy2.shape import to_shape
from shapely.geometry import Point
from loguru import logger

from app.core.db.session import get_db
from app.core.auth import get_current_user, require_admin
from app.voltwise_backend.models import (
    GridArea, ConnectionRequest, StatusHistory, RequestStatus, ConnectionType, User,
)
from app.voltwise_backend.schema import (
    GridAreaOut,
    ConnectionRequestCreate,
    ConnectionRequestUpdate,
    ConnectionRequestStatusUpdate,
    ConnectionRequestOut,
    ConnectionRequestDetail,
    StatusHistoryOut,
)

router = APIRouter()


def _validate_coords_within_area(area: GridArea, latitude: float, longitude: float) -> None:
    """Raise HTTP 422 if the given point falls outside the area's polygon boundary."""
    if area.boundary is None:
        logger.trace("Skipping geo-validation for area '{}': no boundary set", area.name)
        return
    boundary_shape = to_shape(area.boundary)
    if not boundary_shape.contains(Point(longitude, latitude)):
        logger.warning(
            "Geo-validation failed | area='{}' coords=({}, {}) are outside polygon boundary",
            area.name, latitude, longitude,
        )
        raise HTTPException(
            status_code=422,
            detail=(
                f"Coordinates ({latitude}, {longitude}) fall outside the boundary "
                f"of grid area '{area.name}'. Update grid_area_id explicitly if "
                f"the site has moved to a different zone."
            ),
        )


# ── Grid Areas ─────────────────────────────────────────────────────────────────

@router.get(
    "/grid-areas",
    response_model=List[GridAreaOut],
    summary="List all grid areas",
    tags=["Grid Areas"],
)
def list_grid_areas(db: Session = Depends(get_db)):
    """Return all grid areas ordered by name, including capacity and current load."""
    logger.debug("Listing all grid areas")
    areas = db.query(GridArea).order_by(GridArea.name).all()
    logger.debug("Returned {} grid areas", len(areas))
    return areas


@router.get(
    "/grid-areas/{grid_area_id}",
    response_model=GridAreaOut,
    summary="Get a single grid area",
    tags=["Grid Areas"],
)
def get_grid_area(grid_area_id: UUID, db: Session = Depends(get_db)):
    """Return a single grid area by its UUID."""
    logger.trace("Fetching grid area | id={}", grid_area_id)
    area = db.get(GridArea, grid_area_id)
    if not area:
        logger.warning("Grid area not found | id={}", grid_area_id)
        raise HTTPException(status_code=404, detail="Grid area not found")
    logger.debug("Fetched grid area | id={} name='{}'", area.id, area.name)
    return area


# ── Connection Requests ────────────────────────────────────────────────────────

@router.get(
    "/connection-requests",
    response_model=List[ConnectionRequestOut],
    summary="List connection requests",
    tags=["Connection Requests"],
)
def list_connection_requests(
    status: Optional[RequestStatus] = Query(None, description="Filter by status: PENDING | APPROVED | REJECTED"),
    connection_type: Optional[ConnectionType] = Query(None, description="Filter by type: EV_CHARGER | RESIDENTIAL | SOLAR"),
    sort_by: str = Query("submitted_at", description="Sort field: submitted_at | requested_load_kw"),
    sort_order: str = Query("desc", description="Sort direction: asc | desc"),
    db: Session = Depends(get_db),
):
    """
    List all connection requests with optional filtering and sorting.

    - Filter by `status` and/or `connection_type`.
    - Sort by `submitted_at` (default) or `requested_load_kw`.
    """
    logger.debug(
        "Listing connection requests | status={} type={} sort_by={} sort_order={}",
        status, connection_type, sort_by, sort_order,
    )
    query = db.query(ConnectionRequest)

    if status:
        query = query.filter(ConnectionRequest.status == status)
    if connection_type:
        query = query.filter(ConnectionRequest.connection_type == connection_type)

    # Whitelist sort fields to prevent SQL injection
    sort_column_map = {
        "submitted_at": ConnectionRequest.submitted_at,
        "requested_load_kw": ConnectionRequest.requested_load_kw,
    }
    sort_column = sort_column_map.get(sort_by, ConnectionRequest.submitted_at)
    query = query.order_by(sort_column.asc() if sort_order == "asc" else sort_column.desc())

    results = query.all()
    logger.debug("Returned {} connection requests", len(results))
    return results


@router.post(
    "/connection-requests",
    response_model=ConnectionRequestDetail,
    status_code=201,
    summary="Submit a new connection request",
    tags=["Connection Requests"],
)
def create_connection_request(
    payload: ConnectionRequestCreate,
    db: Session = Depends(get_db),
):
    """
    Submit a new connection request (status is always PENDING on creation).

    Creates an initial status history record (old_status=None → new_status=PENDING)
    so the history timeline is complete from the moment of creation.
    """
    logger.info(
        "Creating connection request | area_id={} type={} load={} kW lat={} lng={}",
        payload.grid_area_id, payload.connection_type, payload.requested_load_kw,
        payload.latitude, payload.longitude,
    )
    # Verify the referenced grid area exists
    area = db.get(GridArea, payload.grid_area_id)
    if not area:
        logger.warning("Create failed: grid area not found | area_id={}", payload.grid_area_id)
        raise HTTPException(status_code=404, detail="Grid area not found")

    # Validate coordinates fall within the area's polygon boundary
    _validate_coords_within_area(area, payload.latitude, payload.longitude)

    request = ConnectionRequest(**payload.model_dump())
    db.add(request)
    db.flush()  # Populate request.id without committing, so history FK is valid

    # Record the initial PENDING status in history
    db.add(StatusHistory(
        connection_request_id=request.id,
        old_status=None,          # No prior status — this is the creation event
        new_status=RequestStatus.PENDING,
    ))

    db.commit()
    db.refresh(request)
    logger.info(
        "Connection request created | id={} area='{}' type={} load={} kW",
        request.id, area.name, request.connection_type, request.requested_load_kw,
    )
    return request


@router.get(
    "/connection-requests/{request_id}",
    response_model=ConnectionRequestDetail,
    summary="Get connection request detail with history",
    tags=["Connection Requests"],
)
def get_connection_request(request_id: UUID, db: Session = Depends(get_db)):
    """Return full detail for a connection request including its status history timeline."""
    logger.trace("Fetching connection request | id={}", request_id)
    request = db.get(ConnectionRequest, request_id)
    if not request:
        logger.warning("Connection request not found | id={}", request_id)
        raise HTTPException(status_code=404, detail="Connection request not found")
    logger.debug("Fetched connection request | id={} status={}", request.id, request.status)
    return request


@router.put(
    "/connection-requests/{request_id}",
    response_model=ConnectionRequestOut,
    summary="Edit connection request fields",
    tags=["Connection Requests"],
)
def update_connection_request(
    request_id: UUID,
    payload: ConnectionRequestUpdate,
    db: Session = Depends(get_db),
):
    """
    Edit non-status fields on a connection request (coordinates, type, load).

    Business rules enforced:
    - New coordinates are validated against the area's PostGIS polygon; 422 if outside.
    - If the request is APPROVED, editing reverts it to PENDING and subtracts its
      load from the grid area's current_requested_load_kw counter.
    - If the request is REJECTED, editing reverts it to PENDING.
    - If the request is PENDING, it stays PENDING.
    - In all cases a status history entry is written with changed_by='system:edit'
      to provide a complete audit trail of all edits.
    """
    request = (
        db.query(ConnectionRequest)
        .with_for_update()
        .filter(ConnectionRequest.id == request_id)
        .first()
    )
    if not request:
        logger.warning("Update failed: connection request not found | id={}", request_id)
        raise HTTPException(status_code=404, detail="Connection request not found")

    updates = payload.model_dump(exclude_unset=True)
    logger.info(
        "Updating connection request | id={} current_status={} fields={}",
        request_id, request.status, list(updates.keys()),
    )

    # Determine effective coordinates after this update (for geo-validation)
    new_lat = updates.get("latitude", request.latitude)
    new_lng = updates.get("longitude", request.longitude)

    area = (
        db.query(GridArea)
        .with_for_update()
        .filter(GridArea.id == request.grid_area_id)
        .first()
    )

    # Geo-validation: ensure new coordinates are within the area's polygon
    _validate_coords_within_area(area, new_lat, new_lng)

    old_status = request.status

    # Capacity roll-back for approved requests: subtract the OLD load before applying changes
    if old_status == RequestStatus.APPROVED:
        logger.warning(
            "Editing APPROVED request reverts it to PENDING | id={} rolling back {:.1f} kW from area",
            request.id, float(request.requested_load_kw),
        )
        area.current_requested_load_kw = area.current_requested_load_kw - request.requested_load_kw

    # Apply field updates
    for field, value in updates.items():
        setattr(request, field, value)

    # Status reversion workflow — always write a history entry for full audit trail
    if old_status in (RequestStatus.APPROVED, RequestStatus.REJECTED):
        logger.warning(
            "Request status reverted to PENDING due to edit | id={} previous_status={}",
            request.id, old_status,
        )
        db.add(StatusHistory(
            connection_request_id=request.id,
            old_status=old_status,
            new_status=RequestStatus.PENDING,
            changed_by="system:edit",
        ))
        request.status = RequestStatus.PENDING
    else:
        # PENDING → PENDING: record the edit without a status change
        db.add(StatusHistory(
            connection_request_id=request.id,
            old_status=RequestStatus.PENDING,
            new_status=RequestStatus.PENDING,
            changed_by="system:edit",
        ))

    db.commit()
    db.refresh(request)
    logger.info(
        "Connection request updated | id={} status={}",
        request.id, request.status,
    )
    return request


@router.put(
    "/connection-requests/{request_id}/status",
    response_model=ConnectionRequestDetail,
    summary="Approve or reject a pending request (admin only)",
    tags=["Connection Requests"],
)
def update_request_status(
    request_id: UUID,
    payload: ConnectionRequestStatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """
    Approve or reject a connection request.

    Business rules enforced:
    - Only `PENDING` requests can be actioned.
    - Cannot transition back to `PENDING`.
    - Approving a request checks that the grid area has sufficient remaining capacity.
    - Grid area `current_requested_load_kw` is updated atomically using `SELECT FOR UPDATE`
      to prevent race conditions under concurrent approvals.
    - Every transition is recorded in the status history table.
    """
    # Lock the row so concurrent approvals on the same request are serialised
    request = (
        db.query(ConnectionRequest)
        .with_for_update()
        .filter(ConnectionRequest.id == request_id)
        .first()
    )
    if not request:
        logger.warning("Status update failed: request not found | id={}", request_id)
        raise HTTPException(status_code=404, detail="Connection request not found")

    logger.info(
        "Status update requested | id={} current={} requested={}",
        request_id, request.status, payload.status,
    )

    if request.status != RequestStatus.PENDING:
        logger.warning(
            "Status update rejected: request not PENDING | id={} current_status={}",
            request_id, request.status,
        )
        raise HTTPException(
            status_code=409,
            detail=f"Only PENDING requests can be actioned. Current status: {request.status.value}",
        )

    new_status = payload.status
    if new_status == RequestStatus.PENDING:
        logger.warning("Status update rejected: cannot transition back to PENDING | id={}", request_id)
        raise HTTPException(status_code=400, detail="Cannot transition a request back to PENDING")

    # Capacity guard — only needed when approving
    if new_status == RequestStatus.APPROVED:
        area = (
            db.query(GridArea)
            .with_for_update()
            .filter(GridArea.id == request.grid_area_id)
            .first()
        )
        available_kw = area.total_capacity_kw - area.current_requested_load_kw
        if request.requested_load_kw > available_kw:
            logger.warning(
                "Approval rejected: insufficient capacity | area='{}' requested={:.1f} kW available={:.1f} kW",
                area.name, float(request.requested_load_kw), float(available_kw),
            )
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Insufficient capacity in '{area.name}': "
                    f"{float(request.requested_load_kw):.1f} kW requested, "
                    f"{float(available_kw):.1f} kW available."
                ),
            )
        # Update the grid area's running load total
        area.current_requested_load_kw += request.requested_load_kw
        logger.debug(
            "Grid area load updated | area='{}' new_load={:.1f} kW / {:.1f} kW capacity",
            area.name,
            float(area.current_requested_load_kw),
            float(area.total_capacity_kw),
        )

    # Record the transition before changing the status
    db.add(StatusHistory(
        connection_request_id=request.id,
        old_status=request.status,
        new_status=new_status,
        changed_by=payload.changed_by,
    ))

    request.status = new_status
    db.commit()
    db.refresh(request)
    logger.info(
        "Status transition complete | id={} PENDING → {} changed_by={}",
        request.id, new_status, payload.changed_by,
    )
    return request


@router.get(
    "/connection-requests/{request_id}/history",
    response_model=List[StatusHistoryOut],
    summary="Get status history for a request",
    tags=["Connection Requests"],
)
def get_status_history(request_id: UUID, db: Session = Depends(get_db)):
    """Return the full ordered status change timeline for a given connection request."""
    logger.trace("Fetching status history | request_id={}", request_id)
    request = db.get(ConnectionRequest, request_id)
    if not request:
        logger.warning("History fetch failed: request not found | id={}", request_id)
        raise HTTPException(status_code=404, detail="Connection request not found")
    logger.debug("Returned {} history records | request_id={}", len(request.status_history), request_id)
    return request.status_history
