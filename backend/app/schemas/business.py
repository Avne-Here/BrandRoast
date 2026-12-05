from pydantic import BaseModel, ConfigDict, Field


class Business(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    business_name: str = Field(min_length=2, max_length=100)
    industry: str = Field(min_length=2, max_length=100)
    location: str = Field(min_length=2, max_length=150)
    target_audience: str = Field(min_length=2, max_length=200)
    business_description: str = Field(min_length=10, max_length=1000)
    collaboration_goal: str = Field(min_length=5, max_length=500)


class BusinessResponse(BaseModel):
    # Legacy rows may predate current form validation. Let visitors inspect them
    # and let the matcher use only fields that actually contain evidence.
    model_config = ConfigDict(from_attributes=True)
    id: int
    business_name: str | None
    industry: str | None
    location: str | None
    target_audience: str | None
    business_description: str | None
    collaboration_goal: str | None
