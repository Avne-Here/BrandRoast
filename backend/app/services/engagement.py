import os
from datetime import datetime, timezone

from sqlalchemy.dialects.postgresql import insert

from app.database.models import EngagementCount, SharedCampaign


def increment(db, event, referral=""):
    if os.getenv("ANALYTICS_ENABLED", "true").lower() != "true":
        return
    ref = referral if referral and db.get(SharedCampaign, referral) else ""
    if event == "referral_opened" and not ref:
        return
    stmt = insert(EngagementCount).values(day=datetime.now(timezone.utc).date(), event=event,
                                         referral=ref, count=1)
    db.execute(stmt.on_conflict_do_update(index_elements=["day", "event", "referral"],
                                          set_={"count": EngagementCount.count + 1}))
