# Voltwise

Voltwise is a full-stack application for managing electricity grid connection requests. Grid operators can review, approve, or reject incoming requests (residential, commercial, EV chargers, solar) visualised on an interactive map with status tracking and an audit timeline.

## Table of Contents

- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Service URLs](#service-urls)
- [Running Services Individually](#running-services-individually)
- [Directory Structure](#directory-structure)
- [Troubleshooting](#troubleshooting)

## Tech Stack

| Layer            | Technology                               |
| ---------------- | ---------------------------------------- |
| Frontend         | React 18, TypeScript, Vite, Tailwind CSS |
| Backend          | FastAPI, SQLAlchemy, Pydantic, JWT auth  |
| Database         | PostgreSQL 16 + PostGIS 3.4              |
| Migrations       | Alembic                                  |
| Observability    | Grafana, Loki, Promtail                  |
| Containerisation | Docker, Docker Compose                   |

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/)

## Quick Start

1. **Clone the repository**

   ```bash
   git clone <repo-url>
   cd voltwise
   ```

2. **Create environment files**

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Fill in the values in `backend/.env` (see [Environment Variables](#environment-variables)).

3. **Start all services**

   ```bash
   chmod +x start.sh
   ./start.sh
   ```

   The script builds images and runs `docker-compose up -d`. The seed container runs automatically after the backend is healthy and populates the database with sample data.

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and set the following:

```env
# PostgreSQL
POSTGRES_USER=voltwise
POSTGRES_PASSWORD=<strong-password>
POSTGRES_DB=voltwise

# PgAdmin
PGADMIN_EMAIL=admin@example.com
PGADMIN_PASSWORD=<strong-password>

# Backend
DATABASE_URL=postgresql+psycopg://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}
SECRET_KEY=<run: python -c "import secrets; print(secrets.token_hex(32))">
ALLOWED_ORIGINS=http://localhost:8080
```

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

## Service URLs

| Service      | URL                        |
| ------------ | -------------------------- |
| Frontend     | http://localhost:8080      |
| Backend API  | http://localhost:8000      |
| Swagger docs | http://localhost:8000/docs |
| PgAdmin      | http://localhost:5050      |
| Grafana      | http://localhost:3000      |
| Loki         | http://localhost:3100      |

## Running Services Individually

For local development without Docker, see the README in each sub-directory:

- [`backend/README.md`](backend/README.md)
- [`frontend/README.md`](frontend/README.md)

## Directory Structure

```
voltwise/
├── backend/            # FastAPI application
│   ├── alembic/        # Database migrations
│   ├── app/
│   │   ├── core/       # Auth, DB session, logging, router
│   │   └── voltwise_backend/  # Models, schemas, views, seed
│   ├── .env.example
│   └── Dockerfile
├── frontend/           # React + Vite application
│   ├── src/
│   │   ├── api/        # API client functions
│   │   ├── components/ # UI components
│   │   ├── views/      # Page-level components
│   │   └── contexts/   # Auth, Toast contexts
│   ├── .env.example
│   └── Dockerfile
├── monitoring/         # Grafana, Loki, Promtail config
├── docker-compose.yml
├── start.sh
└── README.md
```

## Troubleshooting

**Containers not starting** — ensure Docker daemon is running. Check logs with:

```bash
docker-compose logs <service-name>
```

**Backend unhealthy** — verify `DATABASE_URL` in `backend/.env` matches your Postgres credentials and the `db` service is healthy:

```bash
docker-compose ps
```

**Seed fails** — the seed container retries on failure. If it keeps failing, check the backend logs for migration errors.
