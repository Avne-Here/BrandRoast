

import hashlib
import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.database.models import Business, CampaignCache
from app.services.matchmaking import generate_business_pairs
from app.services.ai_campaign import generate_ai_campaign

router = APIRouter()


def create_fingerprint(business1, business2, score, reasons):

    details = {
        "business1": {
            "name": business1.business_name,
            "industry": business1.industry,
            "location": business1.location,
            "target_audience": business1.target_audience,
            "description": business1.business_description,
            "collaboration_goal": business1.collaboration_goal
        },
        "business2": {
            "name": business2.business_name,
            "industry": business2.industry,
            "location": business2.location,
            "target_audience": business2.target_audience,
            "description": business2.business_description,
            "collaboration_goal": business2.collaboration_goal
        },
        "score": score,
        "reasons": reasons
    }

    details_json = json.dumps(
        details,
        sort_keys=True,
        ensure_ascii=False
    )

    return hashlib.sha256(
        details_json.encode("utf-8")
    ).hexdigest()


@router.get("/matches")
def get_matches(db: Session = Depends(get_db)):

    businesses = (
        db.query(Business)
        .order_by(Business.id)
        .all()
    )

    matches = generate_business_pairs(businesses)

    business_lookup = {
        business.id: business
        for business in businesses
    }

    try:

        for match in matches:

            business1 = business_lookup[match["business1_id"]]
            business2 = business_lookup[match["business2_id"]]

            fingerprint = create_fingerprint(
                business1,
                business2,
                match["score"],
                match["reasons"]
            )

            cached_campaign = (
                db.query(CampaignCache)
                .filter(
                    CampaignCache.business1_id == business1.id,
                    CampaignCache.business2_id == business2.id
                )
                .first()
            )

            if (
                cached_campaign is not None
                and cached_campaign.fingerprint == fingerprint
            ):

                print(
                    f"CACHE HIT: {business1.business_name} + "
                    f"{business2.business_name}"
                )

                campaign = cached_campaign.campaign

            else:

                print(
                    f"CACHE MISS: {business1.business_name} + "
                    f"{business2.business_name}"
                )

                try:
                    campaign = generate_ai_campaign(
                        business1,
                        business2,
                        match["score"],
                        match["reasons"]
                    )

                except Exception:
                    db.rollback()

                    print("GEMINI ERROR: Campaign generation failed")

                    raise HTTPException(
                        status_code=502,
                        detail="AI campaign generation failed. Please try again."
                    )

                if cached_campaign is None:

                    cached_campaign = CampaignCache(
                        business1_id=business1.id,
                        business2_id=business2.id,
                        fingerprint=fingerprint,
                        campaign=campaign
                    )

                    db.add(cached_campaign)

                else:

                    cached_campaign.fingerprint = fingerprint
                    cached_campaign.campaign = campaign

            match["campaign"] = campaign

        db.commit()

    except HTTPException:
        raise

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Something went wrong while retrieving matches."
        )

    return matches
