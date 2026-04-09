"""
Integration tests for the VoltWise connection-request API.

Uses an in-memory SQLite database so no real PostgreSQL instance is required.
Each test function gets a fresh, isolated database via the `client` fixture.

Run from the backend/ directory:
    pytest app/tests/test_properties.py -v
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.core.db.session import Base, get_db
from app.voltwise_backend.models import (
    GridArea, ConnectionRequest, StatusHistory,
    ConnectionType, RequestStatus,
)

# ── Test DB setup ──────────────────────────────────────────────────────────────

SQLITE_URL = "sqlite:///./test_voltwise.db"

engine = create_engine(SQLITE_URL, connect_args={"check_same_thread": False})
TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(autouse=True)
def reset_db():
    """Drop and recreate all tables before each test for full isolation."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def db():
    """Yield a test DB session and close it afterwards."""
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db):
    """
    TestClient wired to use the SQLite test session instead of the real DB.
    Override the get_db FastAPI dependency so no Postgres connection is needed.
    """
    def override_get_db():
        try:
            yield db
        finally:
            pass  # session lifecycle managed by the `db` fixture

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


# ── Helpers ────────────────────────────────────────────────────────────────────

def _create_area(db, name="Oslo North", capacity=1000.0) -> GridArea:
    """Insert a GridArea directly into the test DB and return it."""
    area = GridArea(name=name, total_capacity_kw=capacity, current_requested_load_kw=0.0)
    db.add(area)
    db.commit()
    db.refresh(area)
    return area


def _create_request(db, area: GridArea, load=100.0, status=RequestStatus.PENDING) -> ConnectionRequest:
    """Insert a ConnectionRequest (+ initial history) and return it."""
    req = ConnectionRequest(
        grid_area_id=area.id,
        latitude=59.91,
        longitude=10.75,
        connection_type=ConnectionType.EV_CHARGER,
        requested_load_kw=load,
        status=status,
    )
    db.add(req)
    db.flush()
    db.add(StatusHistory(
        connection_request_id=req.id,
        old_status=None,
        new_status=RequestStatus.PENDING,
    ))
    db.commit()
    db.refresh(req)
    return req


# ── Grid Area tests ────────────────────────────────────────────────────────────

def test_list_grid_areas_empty(client):
    """GET /grid-areas returns an empty list when no zones exist."""
    response = client.get("/api/v1/grid-areas")
    assert response.status_code == 200
    assert response.json() == []


def test_list_grid_areas_returns_all(client, db):
    """GET /grid-areas returns all inserted zones ordered by name."""
    _create_area(db, "Zone B", 500.0)
    _create_area(db, "Zone A", 800.0)
    response = client.get("/api/v1/grid-areas")
    assert response.status_code == 200
    names = [a["name"] for a in response.json()]
    assert names == ["Zone A", "Zone B"]  # alphabetical order


def test_get_grid_area_not_found(client):
    """GET /grid-areas/{id} returns 404 for an unknown ID."""
    response = client.get("/api/v1/grid-areas/00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404


# ── Connection Request creation tests ─────────────────────────────────────────

def test_create_connection_request(client, db):
    """POST /connection-requests creates a PENDING request and seeds history."""
    area = _create_area(db)
    payload = {
        "grid_area_id": str(area.id),
        "latitude": 59.91,
        "longitude": 10.75,
        "connection_type": "EV_CHARGER",
        "requested_load_kw": 75.0,
    }
    response = client.post("/api/v1/connection-requests", json=payload)
    assert response.status_code == 201

    body = response.json()
    assert body["status"] == "PENDING"
    assert body["requested_load_kw"] == 75.0
    # Creation must produce exactly one history entry (old=null, new=PENDING)
    assert len(body["status_history"]) == 1
    assert body["status_history"][0]["old_status"] is None
    assert body["status_history"][0]["new_status"] == "PENDING"


def test_create_request_unknown_grid_area(client):
    """POST /connection-requests returns 404 when grid_area_id doesn't exist."""
    payload = {
        "grid_area_id": "00000000-0000-0000-0000-000000000000",
        "latitude": 59.91,
        "longitude": 10.75,
        "connection_type": "SOLAR",
        "requested_load_kw": 50.0,
    }
    response = client.post("/api/v1/connection-requests", json=payload)
    assert response.status_code == 404


# ── Filtering and sorting tests ────────────────────────────────────────────────

def test_filter_by_status(client, db):
    """GET /connection-requests?status=PENDING returns only pending requests."""
    area = _create_area(db)
    _create_request(db, area, load=100.0, status=RequestStatus.PENDING)
    approved = _create_request(db, area, load=50.0, status=RequestStatus.APPROVED)
    # Update area load for consistency
    area.current_requested_load_kw = 50.0
    db.commit()

    response = client.get("/api/v1/connection-requests", params={"status": "PENDING"})
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 1
    assert results[0]["status"] == "PENDING"


def test_filter_by_connection_type(client, db):
    """GET /connection-requests?connection_type=SOLAR returns only solar requests."""
    area = _create_area(db)
    req = ConnectionRequest(
        grid_area_id=area.id, latitude=59.9, longitude=10.7,
        connection_type=ConnectionType.SOLAR, requested_load_kw=40.0,
        status=RequestStatus.PENDING,
    )
    db.add(req)
    _create_request(db, area, load=80.0)  # EV_CHARGER
    db.commit()

    response = client.get("/api/v1/connection-requests", params={"connection_type": "SOLAR"})
    assert response.status_code == 200
    assert all(r["connection_type"] == "SOLAR" for r in response.json())


# ── Approve / Reject tests ─────────────────────────────────────────────────────

def test_approve_request_updates_grid_load(client, db):
    """
    PATCH /status APPROVED should increment grid area current_requested_load_kw
    and record a history entry.
    """
    area = _create_area(db, capacity=500.0)
    req = _create_request(db, area, load=150.0)

    response = client.patch(
        f"/api/v1/connection-requests/{req.id}/status",
        json={"status": "APPROVED", "changed_by": "test_user"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "APPROVED"
    # Two history records: creation (PENDING) + approval
    assert len(body["status_history"]) == 2
    assert body["status_history"][-1]["old_status"] == "PENDING"
    assert body["status_history"][-1]["new_status"] == "APPROVED"
    assert body["status_history"][-1]["changed_by"] == "test_user"

    # Verify grid load was incremented in the DB
    db.refresh(area)
    assert float(area.current_requested_load_kw) == 150.0


def test_reject_request_does_not_change_grid_load(client, db):
    """PATCH /status REJECTED must not alter current_requested_load_kw."""
    area = _create_area(db, capacity=500.0)
    req = _create_request(db, area, load=100.0)

    response = client.patch(
        f"/api/v1/connection-requests/{req.id}/status",
        json={"status": "REJECTED"},
    )
    assert response.status_code == 200
    db.refresh(area)
    assert float(area.current_requested_load_kw) == 0.0


def test_approve_exceeds_capacity_returns_422(client, db):
    """Approving a request that exceeds remaining capacity returns HTTP 422."""
    area = _create_area(db, capacity=100.0)
    req = _create_request(db, area, load=150.0)  # exceeds 100 kW capacity

    response = client.patch(
        f"/api/v1/connection-requests/{req.id}/status",
        json={"status": "APPROVED"},
    )
    assert response.status_code == 422
    assert "Insufficient capacity" in response.json()["detail"]


def test_cannot_action_non_pending_request(client, db):
    """Attempting to approve an already-approved request returns HTTP 409."""
    area = _create_area(db, capacity=500.0)
    req = _create_request(db, area, load=50.0, status=RequestStatus.APPROVED)
    area.current_requested_load_kw = 50.0
    db.commit()

    response = client.patch(
        f"/api/v1/connection-requests/{req.id}/status",
        json={"status": "REJECTED"},
    )
    assert response.status_code == 409


def test_cannot_transition_back_to_pending(client, db):
    """Passing status=PENDING to the /status endpoint returns HTTP 400."""
    area = _create_area(db)
    req = _create_request(db, area)

    response = client.patch(
        f"/api/v1/connection-requests/{req.id}/status",
        json={"status": "PENDING"},
    )
    assert response.status_code == 400


# ── Edit fields tests ──────────────────────────────────────────────────────────

def test_edit_connection_request(client, db):
    """PATCH /connection-requests/{id} updates only the supplied fields."""
    area = _create_area(db)
    req = _create_request(db, area, load=100.0)

    response = client.patch(
        f"/api/v1/connection-requests/{req.id}",
        json={"requested_load_kw": 200.0, "connection_type": "SOLAR"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["requested_load_kw"] == 200.0
    assert body["connection_type"] == "SOLAR"
    assert body["latitude"] == 59.91  # unchanged


# ── Status history tests ───────────────────────────────────────────────────────

def test_get_status_history(client, db):
    """GET /connection-requests/{id}/history returns the full timeline."""
    area = _create_area(db)
    req = _create_request(db, area)

    response = client.get(f"/api/v1/connection-requests/{req.id}/history")
    assert response.status_code == 200
    history = response.json()
    assert len(history) == 1
    assert history[0]["new_status"] == "PENDING"
    assert history[0]["old_status"] is None


def test_get_status_history_not_found(client):
    """GET /history for an unknown request returns 404."""
    response = client.get("/api/v1/connection-requests/00000000-0000-0000-0000-000000000000/history")
    assert response.status_code == 404
