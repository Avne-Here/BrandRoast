
from pydantic import BaseModel, ConfigDict, Field, field_validator


class Business(BaseModel):
    business_name: str = Field(min_length=2, max_length=100)
    industry: str = Field(min_length=2, max_length=100)
    location: str = Field(min_length=2, max_length=150)
    target_audience: str = Field(min_length=2, max_length=200)
    business_description: str = Field(min_length=10, max_length=1000)
    collaboration_goal: str = Field(min_length=5, max_length=500)

    @field_validator(
        "business_name",
        "industry",
        "location",
        "target_audience",
        "business_description",
        "collaboration_goal"
    )
    @classmethod
    def reject_blank_values(cls, value):
        if not value.strip():
            raise ValueError("This field cannot contain only spaces")

        return value.strip()


class BusinessResponse(Business):
    id: int

    model_config = ConfigDict(from_attributes=True)
