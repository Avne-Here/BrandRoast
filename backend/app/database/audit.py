"""Read-only data audit. Print aggregate counts only."""
import json
import re
from collections import Counter

from pydantic import ValidationError
from sqlalchemy import select, text

from app.database.connection import SessionLocal
from app.database.models import Business, CampaignCache
from app.routers.matches import create_fingerprint
from app.schemas.business import Business as BusinessInput
from app.services.ai_campaign import CampaignOutput
from app.services.matchmaking import eligible_pair, identity


def inspect_data(db):
    profiles = {b.id: b for b in db.scalars(select(Business))}
    identities = Counter(identity(b) for b in profiles.values())
    counts = {"businesses": len(profiles), "duplicate_profile_rows": sum(n - 1 for n in identities.values()),
              "incomplete_or_invalid_profiles": 0, "cache_rows": 0, "duplicate_unordered_cache_pairs": 0,
              "reversed_cache_pairs": 0, "orphan_cache_rows": 0, "invalid_campaigns": 0,
              "invalid_fingerprint_lengths": 0, "outdated_or_ineligible_cache_rows": 0}
    for b in profiles.values():
        try:
            BusinessInput.model_validate(b, from_attributes=True)
        except ValidationError:
            counts["incomplete_or_invalid_profiles"] += 1
    seen = set()
    for row in db.scalars(select(CampaignCache)):
        counts["cache_rows"] += 1
        pair = tuple(sorted((row.business1_id, row.business2_id)))
        counts["duplicate_unordered_cache_pairs"] += int(pair in seen)
        seen.add(pair)
        counts["reversed_cache_pairs"] += int(row.business1_id > row.business2_id)
        counts["invalid_fingerprint_lengths"] += int(re.fullmatch(r"[a-f0-9]{64}", row.fingerprint or "") is None)
        try:
            CampaignOutput.model_validate(row.campaign)
        except ValidationError:
            counts["invalid_campaigns"] += 1
        a, b = (profiles.get(key) for key in pair)
        if not a or not b:
            counts["orphan_cache_rows"] += 1
            continue
        m = eligible_pair(a, b)
        if not m or identity(a) == identity(b) or row.fingerprint != create_fingerprint(a, b, m["score"], m["reasons"]):
            counts["outdated_or_ineligible_cache_rows"] += 1
    return counts


if __name__ == "__main__":
    with SessionLocal.begin() as session:
        session.execute(text("SET TRANSACTION READ ONLY"))
        print(json.dumps(inspect_data(session), indent=2))
