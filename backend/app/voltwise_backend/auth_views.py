from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from loguru import logger

from app.core.db.session import get_db
from app.core.auth import verify_password, create_access_token
from app.voltwise_backend.models import User
from app.voltwise_backend.schema import LoginRequest, TokenResponse

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Obtain a JWT access token",
)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate with username + password and receive a signed JWT."""
    user = db.query(User).filter(User.username == payload.username).first()
    if user is None or not verify_password(payload.password, user.hashed_password):
        logger.warning("Failed login attempt for username='{}'", payload.username)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is disabled",
        )
    token = create_access_token(username=user.username, role=user.role)
    logger.info("Successful login | username='{}' role={}", user.username, user.role)
    return TokenResponse(
        access_token=token,
        role=user.role,
        username=user.username,
    )
