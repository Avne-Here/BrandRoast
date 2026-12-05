import re
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import get_db, lock_transaction
from app.database.models import CampaignCache, SharedCampaign
from app.routers.matches import create_fingerprint, resolve_pair
from app.services.public_card import card_revision, make_card
from app.services.engagement import increment
from app.services.ai_campaign import CampaignOutput

router = APIRouter()
PRIVATE = re.compile(r"@|https?://|www\.|\b(?:\+?\d[\s().-]*){8,}\b|(?:api[_ -]?key|token|secret|password)\s*[:=]|\b(?:sk-|gsk_|AIza)[\w-]{10,}", re.I)


class PublishRequest(BaseModel):
    revision: str = Field(pattern=r"^[a-f0-9]{64}$")


@router.post("/campaigns/{first}/{second}/share")
def publish(first: int, second: int, request: PublishRequest, db: Session = Depends(get_db)):
    a, b, match = resolve_pair(db, first, second)
    lock_transaction(db, f"campaign:{a.id}:{b.id}")
    fingerprint = create_fingerprint(a, b, match["score"], match["reasons"])
    cached = db.scalar(select(CampaignCache).where(CampaignCache.business1_id == a.id,
                                                   CampaignCache.business2_id == b.id))
    if not cached or cached.fingerprint != fingerprint:
        raise HTTPException(409, "This campaign changed. Reopen it before sharing.")
    card = make_card(a, b, CampaignOutput.model_validate(cached.campaign).model_dump())
    revision = card_revision(fingerprint, card)
    if request.revision != revision:
        raise HTTPException(409, "The public card changed. Reopen the campaign to review it.")
    return store_snapshot(db, revision, card)


def store_snapshot(db, revision, card):
    if any(PRIVATE.search(value) for value in card.values()):
        raise HTTPException(422, "This card contains possible contact or private details and cannot be published.")
    shared = db.scalar(select(SharedCampaign).where(SharedCampaign.fingerprint == revision))
    if shared is None:
        shared = SharedCampaign(token=uuid4().hex, fingerprint=revision, card=card)
        db.add(shared)
        db.commit()
    return {"token": shared.token, "card": shared.card}


@router.post("/campaigns/{first}/{second}/invite")
def invite(first: int, second: int, db: Session = Depends(get_db)):
    a, b, _ = resolve_pair(db, first, second)
    card = {"kind": "invitation", "business1": a.business_name, "business2": b.business_name}
    revision = card_revision(f"invite:{a.id}:{b.id}", card)
    lock_transaction(db, revision)
    return store_snapshot(db, revision, card)


@router.get("/shared/{token}")
def get_shared_card(token: str, db: Session = Depends(get_db)):
    shared = db.get(SharedCampaign, token) if re.fullmatch(r"[a-f0-9]{32}", token) else None
    if not shared:
        raise HTTPException(404, "This shared campaign is unavailable.")
    return shared.card


EventName = Literal["page_viewed", "registration_started", "matches_requested",
                    "matches_displayed", "campaign_opened", "campaign_shared", "invitation_shared", "referral_opened", "waitlist_clicked"]


class Engagement(BaseModel):
    event: EventName
    ref: str = Field(default="", pattern=r"^(?:[a-f0-9]{32})?$")


@router.post("/events", status_code=204)
def record_event(event: Engagement, db: Session = Depends(get_db)):
    increment(db, event.event, event.ref)
    db.commit()
    return Response(status_code=204)
