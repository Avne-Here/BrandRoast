
from sqlalchemy import (
    Column,
    Integer,
    Date,
    String,
    Text,
    ForeignKey,
    JSON,
    UniqueConstraint,
    DateTime,
    Index
)
from datetime import datetime

from app.database.connection import Base


class Business(Base):
    __tablename__ = "businesses"

    id = Column(Integer, primary_key=True, index=True)
    business_name = Column(String, nullable=False)
    industry = Column(String, nullable=False)
    location = Column(String, nullable=False)
    target_audience = Column(String, nullable=False)
    business_description = Column(Text, nullable=False)
    collaboration_goal = Column(String, nullable=False, default="")


class CampaignCache(Base):
    __tablename__ = "campaign_cache"

    id = Column(Integer, primary_key=True, index=True)

    business1_id = Column(
        Integer,
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False
    )

    business2_id = Column(
        Integer,
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False
    )

    fingerprint = Column(String, nullable=False)

    campaign = Column(JSON, nullable=False)

    __table_args__ = (
        UniqueConstraint(
            "business1_id",
            "business2_id",
            name="unique_business_pair"
        ),
    )


class SharedCampaign(Base):
    __tablename__ = "shared_campaigns"

    token = Column(String(32), primary_key=True)
    fingerprint = Column(String(64), nullable=False, unique=True)
    # Immutable snapshot containing only explicitly published card fields.
    card = Column(JSON, nullable=False)


class EngagementCount(Base):
    __tablename__ = "engagement_counts"

    day = Column(Date, primary_key=True)
    event = Column(String(40), primary_key=True)
    referral = Column(String(32), primary_key=True, default="")
    count = Column(Integer, nullable=False, default=0)


# ─── New models for Instagram Roast & Collab Flow ───

class RoastPost(Base):
    """Stores a single brand's personalized roast from an Instagram handle."""
    __tablename__ = "roast_posts"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(String(24), unique=True, index=True, nullable=False)  # Short public ID
    instagram_handle = Column(String(100), nullable=False)
    brand_name = Column(String(200), nullable=False)
    category = Column(String(100), nullable=False)
    roast_title = Column(String(200), nullable=False)
    roast_lines = Column(JSON, nullable=False)  # List of roast lines
    audience_vibe = Column(String(300), nullable=False)
    ref_code = Column(String(16), unique=True, index=True, nullable=False)  # Referral code for sharing
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class CollabPost(Base):
    """Stores the collaboration post between two brands."""
    __tablename__ = "collab_posts"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(String(24), unique=True, index=True, nullable=False)
    ref_code = Column(String(16), unique=True, index=True, nullable=False)

    # Company A
    brand_a_handle = Column(String(100), nullable=False)
    brand_a_name = Column(String(200), nullable=False)
    brand_a_category = Column(String(100), nullable=False)
    brand_a_roast_title = Column(String(200), nullable=False)
    brand_a_roast_lines = Column(JSON, nullable=False)
    brand_a_audience_vibe = Column(String(300), nullable=False)

    # Company B
    brand_b_handle = Column(String(100), nullable=False)
    brand_b_name = Column(String(200), nullable=False)
    brand_b_category = Column(String(100), nullable=False)
    brand_b_roast_title = Column(String(200), nullable=False)
    brand_b_roast_lines = Column(JSON, nullable=False)
    brand_b_audience_vibe = Column(String(300), nullable=False)

    # Collab content
    collab_title = Column(String(200), nullable=False)
    collab_tagline = Column(String(300), nullable=False)
    collab_caption = Column(Text, nullable=False)
    why_it_works = Column(Text, nullable=False)
    audience_match_reason = Column(Text, nullable=False)

    # Unlock tracking
    unlocked = Column(Integer, default=0)  # 0 = locked, 1 = unlocked
    unlock_method = Column(String(50), nullable=True)  # 'whatsapp' or 'manual'
    unlocked_at = Column(DateTime, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    __table_args__ = (
        Index("ix_collab_post_ref_code", "ref_code"),
    )
