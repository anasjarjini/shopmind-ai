import hmac
import logging
import os
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from recommendation.recommendation_service import recommendation_service
from recommendation.personalized_engine import recommend_for_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/recommendations", tags=["Personalization"])


class Interaction(BaseModel):
    productId: int = Field(gt=0)
    eventType: Literal["VIEW", "FAVORITE", "NOT_INTERESTED"]
    createdAt: datetime


class PersonalizedRequest(BaseModel):
    interactions: list[Interaction] = Field(default_factory=list, max_length=200)
    limit: int = Field(default=12, ge=1, le=24)


@router.post("/personalized")
def personalized(payload: PersonalizedRequest,x_internal_key: str | None = Header(default=None, alias="X-Internal-Key"), db: Session = Depends(get_db),):
    key = os.getenv("SHOPMIND_AI_INTERNAL_KEY", "")
    if not key:
        raise HTTPException(status_code=503, detail="Internal AI key not configured")
    if not x_internal_key or not hmac.compare_digest(x_internal_key, key):
        raise HTTPException(status_code=401, detail="Unauthorized")

    try:
        engine = recommendation_service.get_engine(db)
        recommendations = recommend_for_user(
            engine=engine,
            interactions=[event.model_dump(mode="json") for event in payload.interactions],
            limit=payload.limit,
        )
        return {"recommendations": recommendations}
    except ValueError:
        logger.exception("Personalized recommendation engine unavailable")
        raise HTTPException(status_code=503, detail="Recommendation index unavailable")
