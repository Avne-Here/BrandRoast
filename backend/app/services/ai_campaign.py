
import os

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field


load_dotenv()


class CampaignOutput(BaseModel):
    campaign_name: str = Field(
        description="A short, memorable campaign name"
    )

    campaign_idea: str = Field(
        description="A concise and creative campaign concept"
    )

    execution_plan: list[str] = Field(
        description="Three or four practical execution steps"
    )

    business1_benefit: str = Field(
        description="A specific benefit for business 1"
    )

    business2_benefit: str = Field(
        description="A specific benefit for business 2"
    )


def get_business_details(business):
    return {
        "name": business.business_name,
        "industry": business.industry,
        "location": business.location,
        "target_audience": business.target_audience,
        "description": business.business_description,
        "collaboration_goal": business.collaboration_goal
    }


def generate_ai_campaign(business1, business2, score, reasons):

    api_key = os.getenv("GEMINI_API_KEY")
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    if not api_key:
        raise ValueError("Gemini API key is missing")

    client = genai.Client(api_key=api_key)

    details1 = get_business_details(business1)
    details2 = get_business_details(business2)

    prompt = f"""
You are BrandRoast, a business collaboration strategist.

Create one creative, realistic campaign for these businesses.

BUSINESS 1:
{details1}

BUSINESS 2:
{details2}

MATCH SCORE: {score}/100
MATCH REASONS: {reasons}

RULES:
- Make the campaign useful to both businesses.
- Consider their industries, audiences and locations.
- Do not assume their audiences are identical.
- Do not invent existing products, services or offers.
- Any suggested discounts, vouchers or new offers must be
  clearly presented as proposals requiring business approval.
- Keep the campaign practical and concise.
- Give three or four actionable execution steps.
- Explain the individual benefit to each business.
"""

    try:
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=CampaignOutput,
                max_output_tokens=700,
                thinking_config=types.ThinkingConfig(
                    thinking_level="LOW"
                )
            )
        )

        campaign = response.parsed

        if campaign is None:
            raise RuntimeError(
                "Gemini returned no structured campaign"
            )

        return campaign.model_dump()

    except Exception as error:
        print(
            f"GEMINI API ERROR for "
            f"{business1.business_name} + "
            f"{business2.business_name}: "
            f"{type(error).__name__}: {error}"
        )
        raise
