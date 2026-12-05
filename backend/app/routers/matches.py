import hashlib
import json

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import get_db, lock_transaction
from app.database.models import Business, CampaignCache
from app.services.ai_campaign import (CampaignError, InvalidCampaign, generate_ai_campaign,
                                      get_business_details, validate_for_pair)
from app.services.matchmaking import eligible_pair, generate_business_pairs, identity
from app.services.public_card import card_revision, make_card
from app.services.reality import reality_check

router = APIRouter()


def create_fingerprint(a, b, score, reasons):
    if a is None or b is None:
        raise ValueError("Two business profiles are required.")
    details = [2, a.id, b.id, get_business_details(a), get_business_details(b), score, reasons]
    return hashlib.sha256(json.dumps(details, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def resolve_pair(db, first, second):
    a, b = (db.get(Business, key) for key in sorted((first, second)))
    if not a or not b:
        raise HTTPException(404, "Business profile unavailable.")
    # Links made from a legacy duplicate resolve to the directory's oldest ID.
    canonical = {identity(a): a, identity(b): b}
    for row in db.scalars(select(Business).where(Business.id < max(a.id, b.id)).order_by(Business.id)):
        key = identity(row)
        if key in canonical and row.id < canonical[key].id:
            canonical[key] = row
    a, b = sorted((canonical[identity(a)], canonical[identity(b)]), key=lambda row: row.id)
    match = eligible_pair(a, b)
    if identity(a) == identity(b) or not match:
        raise HTTPException(422, "There is insufficient evidence for a collaboration between these profiles.")
    return a, b, match


def campaign_for_pair(db, a, b, match):
    # Serialize the read/generate/write sequence across workers and both pair orders.
    lock_transaction(db, f"campaign:{a.id}:{b.id}")
    fingerprint = create_fingerprint(a, b, match["score"], match["reasons"])
    cached = db.scalar(select(CampaignCache).where(CampaignCache.business1_id == a.id,
                                                    CampaignCache.business2_id == b.id))
    campaign = None
    if cached and cached.fingerprint == fingerprint:
        try:
            campaign = validate_for_pair(cached.campaign, a, b)
        except (ValidationError, InvalidCampaign):
            pass  # Rebuild only this invalid entry.
    if campaign is None:
        try:
            campaign = validate_for_pair(generate_ai_campaign(a, b, match["score"], match["reasons"]), a, b)
        except CampaignError as exc:
            raise HTTPException(502, str(exc)) from None
        if cached is None:
            cached = CampaignCache(business1_id=a.id, business2_id=b.id)
            db.add(cached)
        cached.fingerprint, cached.campaign = fingerprint, campaign
    db.commit()
    card = make_card(a, b, campaign)
    return {**match, "campaign": campaign, "fingerprint": fingerprint, "reality_check": reality_check(campaign, a, b),
            "share_card": card, "share_revision": card_revision(fingerprint, card)}


@router.get("/matches")
def get_matches(response: Response, business_id: int | None = Query(None, ge=1),
                include_campaign: bool = True, limit: int = Query(5, ge=1, le=25),
                offset: int = Query(0, ge=0), db: Session = Depends(get_db)):
    if include_campaign and limit > 5:
        raise HTTPException(422, "Request up to five campaigns per page, or use include_campaign=false for scores.")
    businesses = db.scalars(select(Business).order_by(Business.id)).all()
    lookup = {b.id: b for b in businesses}
    if business_id is not None and business_id not in lookup:
        raise HTTPException(404, "Business profile unavailable.")
    matches = generate_business_pairs(businesses, business_id)
    response.headers["X-Total-Count"] = str(len(matches))
    page = matches[offset:offset + limit]
    if not include_campaign:
        return page
    return [campaign_for_pair(db, lookup[m["business1_id"]], lookup[m["business2_id"]], m) for m in page]


@router.get("/campaigns/{first}/{second}")
def get_campaign(first: int, second: int, db: Session = Depends(get_db)):
    return campaign_for_pair(db, *resolve_pair(db, first, second))
