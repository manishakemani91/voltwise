import os
import time
from fastapi import FastAPI, APIRouter, Request
from fastapi.responses import Response
from fastapi_sqlalchemy import DBSessionMiddleware
from fastapi.middleware.cors import CORSMiddleware

from dotenv import load_dotenv
from loguru import logger

from app.voltwise_backend import api_router
from app.core.main_router import router as main_router
from app.core.logger import init_logging

load_dotenv(".env")

root_router = APIRouter()

# ALLOWED_ORIGINS is a comma-separated list of origins, e.g.:
#   http://localhost:8080,http://127.0.0.1:8080
# Falls back to the Vite dev default so local dev works without extra config.
_raw_origins = os.environ.get("ALLOWED_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080")
allowed_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app = FastAPI()

app.add_middleware(DBSessionMiddleware, db_url=os.environ["DATABASE_URL"])

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

app.include_router(main_router)
app.include_router(api_router)
app.include_router(root_router)

init_logging()


@app.middleware("http")
async def log_requests(request: Request, call_next) -> Response:
    start = time.perf_counter()
    logger.debug("→ {} {}", request.method, request.url.path)
    try:
        response: Response = await call_next(request)
        elapsed_ms = (time.perf_counter() - start) * 1000
        level = "warning" if response.status_code >= 400 else "info"
        logger.log(
            level.upper(),
            "← {} {} {} {:.1f}ms",
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
        )
        return response
    except Exception as exc:
        elapsed_ms = (time.perf_counter() - start) * 1000
        logger.error(
            "✗ {} {} unhandled error after {:.1f}ms: {}",
            request.method,
            request.url.path,
            elapsed_ms,
            exc,
        )
        raise

if __name__ == "__main__":
   
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8001, log_level="debug")
