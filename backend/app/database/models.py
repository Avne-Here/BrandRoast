
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    ForeignKey,
    JSON,
    UniqueConstraint
)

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
