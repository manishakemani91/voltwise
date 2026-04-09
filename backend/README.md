# Voltwise — Backend

FastAPI backend for the Voltwise grid connection request platform.

## Tech Stack

- **FastAPI** — REST API framework
- **SQLAlchemy** — ORM
- **Pydantic** — request/response serialisation and validation
- **Alembic** — database migrations
- **PostgreSQL 16 + PostGIS 3.4** — relational database with geospatial support
- **JWT** — stateless authentication
- **Loguru** — structured logging (shipped to Loki via Promtail)
- **pytest** — unit and integration tests
- **Docker / Docker Compose** — containerisation

## Running with Docker Compose

From the repository root, follow the [root README](../README.md) quick-start guide. The backend container runs migrations automatically on start-up.

## Local Development (without Docker)

### Prerequisites

- Python 3.11+
- PostgreSQL 16 with PostGIS extension

### Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env` from the example:

```bash
cp .env.example .env
# Edit .env with your local Postgres credentials
```

### Run migrations

```bash
alembic upgrade head
```

### Seed the database

```bash
python -m app.voltwise_backend.seed
```

### Start the development server

```bash
uvicorn app.main:app --reload --port 8000
```

API available at `http://localhost:8000`  
Swagger docs at `http://localhost:8000/docs`

## Running Tests

```bash
pytest
```

## Project Structure

```
backend/
├── alembic/               # Migration scripts
│   └── versions/
├── app/
│   ├── core/
│   │   ├── auth.py        # JWT utilities, password hashing
│   │   ├── db/            # SQLAlchemy session management
│   │   ├── logger.py      # Loguru setup
│   │   └── main_router.py # Root API router
│   ├── voltwise_backend/
│   │   ├── models.py      # SQLAlchemy models
│   │   ├── schema.py      # Pydantic schemas
│   │   ├── views.py       # Connection request endpoints
│   │   ├── auth_views.py  # Authentication endpoints
│   │   └── seed.py        # Database seeder
│   └── main.py            # FastAPI app entry point
├── .env.example
├── requirements.txt
└── Dockerfile
```
