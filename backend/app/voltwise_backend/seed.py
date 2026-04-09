"""
Seed script — populates the database with sample grid areas and connection
requests for local development and demo purposes.

Run from the backend/ directory:
    python -m app.voltwise_backend.seed

Requires DATABASE_URL to be set in .env (picked up automatically).

NOTE: This file contains only placeholder data.
      Copy it to seed-local.py (gitignored) and fill in real values
      if you need a custom dataset, or use seed1.py for a richer fixture set.
"""

import os

from dotenv import load_dotenv
from loguru import logger
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.db.session import Base
from app.core.logger import init_logging
from app.core.auth import hash_password
from app.voltwise_backend.models import (
    GridArea, ConnectionRequest, StatusHistory, User,
    ConnectionType, RequestStatus, UserRole,
)

load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

# ---------------------------------------------------------------------------
# Default users — override passwords via environment variables in production.
# ---------------------------------------------------------------------------
DEFAULT_USERS = [
    {
        "username": "admin",
        "password": os.getenv("SEED_ADMIN_PASSWORD", "change-me-admin"),
        "role": UserRole.ADMIN,
    },
    {
        "username": "user",
        "password": os.getenv("SEED_USER_PASSWORD", "change-me-user"),
        "role": UserRole.USER,
    },
]

# ---------------------------------------------------------------------------
# Sample grid areas — replace with real data as needed.
# ---------------------------------------------------------------------------
GRID_AREAS: list[dict] = [
    # {"name": "Example Grid", "total_capacity_kw": 1000.0, "lat_center": 0.0, "lng_center": 0.0},
]

CONNECTION_REQUESTS_SEED: list[dict] = []


def seed(session) -> None:
    """
    Idempotent seed: skips records that already exist.
    Safe to re-run without duplicating data.
    """
    logger.info("Starting database seed")

    for u in DEFAULT_USERS:
        existing = session.query(User).filter_by(username=u["username"]).first()
        if existing:
            existing.hashed_password = hash_password(u["password"])
            logger.debug("Refreshed password hash | username='{}'", u["username"])
            continue
        session.add(User(
            username=u["username"],
            hashed_password=hash_password(u["password"]),
            role=u["role"],
            is_active=True,
        ))
        logger.info("Created user | username='{}' role={}", u["username"], u["role"].value)

    session.commit()
    logger.info("Seed complete")


if __name__ == "__main__":
    init_logging()
    db_url = os.environ["DATABASE_URL"]
    engine = create_engine(db_url)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    with Session() as session:
        seed(session)
