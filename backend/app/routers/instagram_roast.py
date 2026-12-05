import hashlib
import json
import random
import time
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import Base, get_db
from app.database.models import RoastPost, CollabPost, Business as BusinessModel
from app.services.ai_campaign import generate_ai_campaign

router = APIRouter(prefix="/api", tags=["instagram-roast"])


# ─── Pydantic Schemas ───

class RoastHandleRequest(BaseModel):
    handle: str = Field(min_length=1, max_length=100)


class RoastHandleResponse(BaseModel):
    post_id: str
    ref_code: str
    brand_name: str
    category: str
    roast_title: str
    roast_lines: list[str]
    audience_vibe: str
    instagram_handle: str


class CollabPostRequest(BaseModel):
    brand_a_handle: str
    brand_b_handle: str


class CollabPostResponse(BaseModel):
    post_id: str
    ref_code: str
    brand_a_name: str
    brand_b_name: str
    collab_title: str
    collab_tagline: str
    collab_caption: str
    why_it_works: str
    audience_match_reason: str
    unlocked: int


class PostResponse(BaseModel):
    # For fetching a shared post
    post_id: str
    ref_code: str
    kind: str  # "roast" or "collab"
    brand_name: Optional[str] = None
    category: Optional[str] = None
    roast_title: Optional[str] = None
    roast_lines: Optional[list[str]] = None
    audience_vibe: Optional[str] = None
    brand_a_name: Optional[str] = None
    brand_b_name: Optional[str] = None
    collab_title: Optional[str] = None
    collab_tagline: Optional[str] = None
    collab_caption: Optional[str] = None
    why_it_works: Optional[str] = None
    audience_match_reason: Optional[str] = None
    unlocked: int


# ─── Curated Fallback Brands (D2C Instagram brands) ───

CURATED_INSTA_BRANDS = [
    {
        "handle": "@mazo.in",
        "name": "Mazo",
        "category": "Indo-Western Fashion",
        "audience_vibe": "Cultural fusion lovers who want tradition with a modern twist — sustainable fabrics, contemporary silhouettes",
        "roast_titles": [
            "You sell ₹3,000 kurtas to people who wear sweatpants by noon.",
            "Your 'versatile' pieces only see the light of day at weddings.",
            "They buy your co-ord set and wear the top with jeans, bottom with a tee.",
        ],
        "roast_lines": [
            ["Your customers say 'ethnic wear' and mean 'wedding guest once a year'.",
             "That ₹4,500 kurta? It's seen more closet time than coffee dates."],
            ["You design for 'modern Indian women' who actually live in oversized tees.",
             "The only 'fusion' happening is your inventory fusing with dust."],
            ["Your target audience treats your clothes like costume jewelry — occasional, decorative, never daily.",
             "They Instagram the fit, then change into pajamas before lunch."],
        ]
    },
    {
        "handle": "@celenor.skin",
        "name": "Celénor",
        "category": "Skincare",
        "audience_vibe": "Ingredient-conscious routine builders who treat skincare as self-care ritual — niacinamide, ceramides, zero fluff",
        "roast_titles": [
            "You promise glass skin but your customers sleep with makeup on after wine.",
            "Your ₹2,500 serum sits unused while they splash water and call it a routine.",
            "They buy your 10-step routine and quit at step 3 — cleansing.",
        ],
        "roast_lines": [
            ["Your customers have a 12-step routine and 3-step willpower.",
             "That niacinamide serum? It's expired before the dropper hits empty."],
            ["They buy 'glass skin' and wake up with 'wine face'.",
             "Your ceramides are crying in the cabinet — they've never met a consistent PM routine."],
            ["Your audience treats skincare like a religion — ceremonial, expensive, occasionally skipped.",
             "The only thing glowing is the screen they stare at until 2 AM."],
        ]
    },
    {
        "handle": "@beancraft.coffee",
        "name": "BeanCraft",
        "category": "Specialty Coffee",
        "audience_vibe": "Coffee enthusiasts, remote workers, specialty brew fans who ritualize their morning cup",
        "roast_titles": [
            "You charge ₹500 for coffee that fuels 3am doom-scrolling, not productivity.",
            "Your 'artisan' beans end up cold in a travel mug by 10am.",
            "They subscribe for 'fresh roast' and drink instant on busy mornings.",
        ],
        "roast_lines": [
            ["Your subscribers romanticize the pour-over and rush the sip.",
             "That single-origin? It's seen more Instagram stories than taste buds."],
            ["They buy 'morning ritual' and deliver '3 AM anxiety fuel'.",
             "Your tasting notes say 'chocolate, citrus' — they taste 'bitter, regret'."],
            ["Your beans are specialty. Your customers' sleep schedules? Not so much.",
             "The only thing they're brewing at midnight is bad decisions."],
        ]
    },
    {
        "handle": "@scrubsy.body",
        "name": "Scrubsy",
        "category": "Body Care",
        "audience_vibe": "Self-care enthusiasts, gift buyers, bath ritual lovers who want spa experience at home",
        "roast_titles": [
            "You sell ₹800 body scrubs to people who rinse off in 30 seconds flat.",
            "Your 'spa experience' bottle sits half-full since Diwali 2022.",
            "They buy your scrub for the aesthetic, not the exfoliation.",
        ],
        "roast_lines": [
            ["Your customers treat shower time like a speedrun.",
             "That coffee scrub? It's seen more shelfies than skin."],
            ["They buy 'ritual' and do 'rinse'.",
             "Your biodegradable beads are aging better than their consistency."],
            ["The only thing getting exfoliated is their wallet.",
             "Your scrub smells like a spa — their routine smells like 'I'll do it Sunday'."],
        ]
    },
    {
        "handle": "@thedailyplanner.co",
        "name": "The Daily Planner Co.",
        "category": "Stationery",
        "audience_vibe": "Goal-setters, journalers, stationery addicts who want analog productivity",
        "roast_titles": [
            "You sell ₹2,000 planners to people who wing it on Notion.",
            "Your 'premium' notebook collects dust while they type notes on their phone.",
            "They buy your dotted journal for #bujo aesthetic and never open it.",
        ],
        "roast_lines": [
            ["Your customers plan the plan but never plan the work.",
             "That habit tracker? It tracks one habit: buying planners."],
            ["They buy 'intentional living' and live 'reactive scrolling'.",
             "Your paper is premium. Their follow-through? Standard definition."],
            ["The only thing getting filled is the shelf space.",
             "Your prompts are deep — their entries are 'Monday: tired'."],
        ]
    },
    {
        "handle": "@paperink.stationery",
        "name": "Paper & Ink Stationery",
        "category": "Stationery",
        "audience_vibe": "Writers, students, analog note-takers who prefer fountain-pen-friendly paper",
        "roast_titles": [
            "You sell ₹800 notebooks to people who take notes on their phone.",
            "Your 'fountain-pen-friendly' paper meets more ballpoints than nibs.",
            "They buy your dot-grid for aesthetics, use it for grocery lists.",
        ],
        "roast_lines": [
            ["Your customers say 'I write by hand' and mean 'I type with thumbs'.",
             "That Tomoe River paper? It's never felt a fountain pen's kiss."],
            ["They buy 'analog focus' and digitize everything anyway.",
             "Your notebook is a prop. Their Notes app is the protagonist."],
            ["The only thing flowing is the ink — not their writing habit.",
             "Your paper handles wet ink beautifully. Their commitment? Not so much."],
        ]
    },
]


# ─── Helpers ───

def generate_post_id() -> str:
    """Generate a short public post ID."""
    base = hashlib.md5(str(time.time()).encode()).hexdigest()[:8]
    suffix = hashlib.md5(str(time.time() * 1000).encode()).hexdigest()[:4]
    return f"{base}{suffix}"


def generate_ref_code() -> str:
    """Generate a referral code."""
    return hashlib.md5(str(time.time()).encode()).hexdigest()[:8]


def normalize_handle(handle: str) -> str:
    """Normalize Instagram handle for comparison."""
    return handle.lower().replace("@", "").strip()


def find_curated_brand(handle: str) -> Optional[dict]:
    """Find a curated brand by handle."""
    normalized = normalize_handle(handle)
    for brand in CURATED_INSTA_BRANDS:
        if normalize_handle(brand["handle"]) == normalized:
            return brand
    return None


def generate_fallback_roast(handle: str) -> dict:
    """Generate a generic fallback roast for unknown handles."""
    brand_name = handle.replace("@", "").split(".")[0].title()
    return {
        "handle": handle,
        "name": brand_name,
        "category": "D2C Brand",
        "audience_vibe": "Discerning customers who appreciate quality and authenticity",
        "roast_title": f"You sell premium {brand_name.lower()} to people who don't actually use it.",
        "roast_lines": [
            [f"Your customers love the *idea* of {brand_name} more than the product itself.",
             "They buy for the aesthetic, use for the 'gram, forget by Tuesday."],
            [f"Your {brand_name.lower()} is aspirational. Their lifestyle? Operational.",
             "The only thing they're committed to is the unboxing video."],
        ]
    }


def get_curated_or_fallback(handle: str) -> dict:
    """Get curated brand data or generate fallback."""
    curated = find_curated_brand(handle)
    if curated:
        # Pick random roast variation
        idx = random.randint(0, len(curated["roast_titles"]) - 1)
        return {
            "handle": curated["handle"],
            "name": curated["name"],
            "category": curated["category"],
            "audience_vibe": curated["audience_vibe"],
            "roast_title": curated["roast_titles"][idx],
            "roast_lines": curated["roast_lines"][idx],
        }
    return generate_fallback_roast(handle)


def generate_audience_match_reason(brand_a: dict, brand_b: dict) -> str:
    """Generate the 'unrelated categories but same buyer' explanation."""
    reasons = [
        f"{brand_a['name']} ({brand_a['category']}) and {brand_b['name']} ({brand_b['category']}) operate in completely different categories — zero customer overlap, zero cannibalization. Yet they share the exact same buyer: {brand_a['audience_vibe'].lower()}, who also {brand_b['audience_vibe'].lower()}.",
        f"On paper, {brand_a['category']} and {brand_b['category']} have nothing in common. But the person buying {brand_a['name'].lower()} is the same person buying {brand_b['name'].lower()} — {brand_a['audience_vibe'].lower()}, who also {brand_b['audience_vibe'].lower()}. Different aisles, same cart.",
        f"{brand_a['name']} sells {brand_a['category'].lower()}. {brand_b['name']} sells {brand_b['category'].lower()}. No crossover. But their customer? Identical: {brand_a['audience_vibe'].lower()}, who also {brand_b['audience_vibe'].lower()}. That's not competition — that's collab gold.",
    ]
    return random.choice(reasons)


def generate_collab_content(brand_a: dict, brand_b: dict) -> dict:
    """Generate collab title, tagline, caption, why_it_works using AI or fallback."""

    # Try AI first
    try:
        class MockBusiness:
            def __init__(self, d):
                self.business_name = d["name"]
                self.industry = d["category"]
                self.location = "India"
                self.target_audience = d.get("audience_vibe", "D2C customers")
                self.business_description = d.get("name", "") + " - " + d.get("category", "")
                self.collaboration_goal = "peer collabs"

        b1 = MockBusiness(brand_a)
        b2 = MockBusiness(brand_b)

        ai_result = generate_ai_campaign(b1, b2, 75, ["Compatible audiences", "Complementary categories"])
        return {
            "collab_title": ai_result.get("campaign_name", f"{brand_a['name']} × {brand_b['name']}"),
            "collab_tagline": ai_result.get("campaign_idea", "Unexpected magic.")[:120],
            "collab_caption": f"🤝 {ai_result.get('campaign_idea', 'A creative collaboration between two peer brands.')}\n\n{ai_result.get('execution_plan', ['Step 1', 'Step 2', 'Step 3'])[0]}\n\n#CollabChaos #JammieAI #{brand_a['name'].replace(' ', '')} #{brand_b['name'].replace(' ', '')}",
            "why_it_works": f"{ai_result.get('business1_benefit', 'Shared audience')}. {ai_result.get('business2_benefit', 'Cross-pollination')}.",
        }
    except Exception as e:
        print(f"AI campaign generation failed: {e}, using fallback")

    # Fallback templates
    fallback_concepts = {
        ("indo-western fashion", "skincare"): {
            "title": "Glow & Garment",
            "tagline": "Dress the skin. Wear the glow.",
            "caption": "When your kurta matches your skincare routine ✨ Mazo's breathable linens meet Celénor's barrier-boosting serum. Because what touches your skin matters as much as what you put on it.",
            "why": "Both audiences ritualize self-expression — one through fabric, one through routine. Same customer, adjacent moments."
        },
        ("indo-western fashion", "specialty coffee"): {
            "title": "Midnight Chai & Kurtas",
            "tagline": "Comfort that converts.",
            "caption": "Late-night creativity fuelled by BeanCraft's Night Owl roast, wrapped in Mazo's stain-resistant linen kurtas. For the founders who build at 2 AM.",
            "why": "Both audiences romanticize late-night creativity — Mazo wears it, BeanCraft fuels it. Zero overlap, same human."
        },
        ("skincare", "specialty coffee"): {
            "title": "Glow & Grind",
            "tagline": "Morning ritual, elevated.",
            "caption": "Celénor's niacinamide serum + BeanCraft's Early Bird light roast. A 5-min AM ritual kit with QR-linked routine video. Because great skin and great coffee shouldn't be mutually exclusive.",
            "why": "Skincare and coffee both anchor the morning routine — same customer, same ritual moment, zero cannibalization."
        },
        ("body care", "indo-western fashion"): {
            "title": "Scrub & Style",
            "tagline": "Prep the canvas. Wear the art.",
            "caption": "Scrubsy's coffee scrub reveals fresh skin. Mazo's lightweight robe drapes it. A limited 'Sunday Reset' ritual kit for the self-care maximalist.",
            "why": "Body care preps the skin, fashion dresses it — same self-care Sunday energy, different categories."
        },
        ("stationery", "specialty coffee"): {
            "title": "Brew & Blueprint",
            "tagline": "Fuel your brain. Plan your chaos.",
            "caption": "BeanCraft's rotating single-origin + Paper & Ink's undated planner with coffee-ring-proof pages. Monthly subscription for the analog dreamer.",
            "why": "Coffee rituals and analog planning both sell the same fantasy — control over your morning. Same buyer, zero overlap."
        },
        ("skincare", "stationery"): {
            "title": "Glow & Goals",
            "tagline": "Routine that sticks.",
            "caption": "30-day Skin + Schedule kit: Celénor's serum + The Daily Planner's habit journal with QR-linked AM/PM routine videos. Track the glow. Build the habit.",
            "why": "Skincare addicts and planner nerds share the same dopamine loop — ritual, tracking, visible progress."
        },
    }

    cat_a = brand_a["category"].lower()
    cat_b = brand_b["category"].lower()

    # Normalize categories
    if "indo" in cat_a or "fashion" in cat_a: cat_a = "indo-western fashion"
    if "indo" in cat_b or "fashion" in cat_b: cat_b = "indo-western fashion"
    if "skin" in cat_a: cat_a = "skincare"
    if "skin" in cat_b: cat_b = "skincare"
    if "coffee" in cat_a: cat_a = "specialty coffee"
    if "coffee" in cat_b: cat_b = "specialty coffee"
    if "body" in cat_a or "scrub" in cat_a: cat_a = "body care"
    if "body" in cat_b or "scrub" in cat_b: cat_b = "body care"
    if "stationery" in cat_a or "planner" in cat_a or "paper" in cat_a: cat_a = "stationery"
    if "stationery" in cat_b or "planner" in cat_b or "paper" in cat_b: cat_b = "stationery"

    key = tuple(sorted([cat_a, cat_b]))
    fallback = fallback_concepts.get(key, {
        "title": f"{brand_a['name']} × {brand_b['name']}",
        "tagline": "Unexpected magic.",
        "caption": f"A creative peer-tier collaboration between {brand_a['name']} and {brand_b['name']}.",
        "why": "Both brands serve the same discerning D2C audience with complementary products."
    })

    return {
        "collab_title": fallback["title"],
        "collab_tagline": fallback["tagline"],
        "collab_caption": fallback["caption"] + f"\n\n#CollabChaos #JammieAI #{brand_a['name'].replace(' ', '')} #{brand_b['name'].replace(' ', '')}",
        "why_it_works": fallback["why"],
    }


# ─── Routes ───

@router.post("/roast-handle", response_model=RoastHandleResponse)
async def roast_handle(request: RoastHandleRequest, db: Session = Depends(get_db)):
    """Step 1 & 2: Generate a personalized brand roast from an Instagram handle."""
    handle = request.handle.strip()
    if not handle.startswith("@"):
        handle = "@" + handle

    brand_data = get_curated_or_fallback(handle)

    # Create post
    post_id = generate_post_id()
    ref_code = generate_ref_code()

    roast_post = RoastPost(
        post_id=post_id,
        instagram_handle=handle,
        brand_name=brand_data["name"],
        category=brand_data["category"],
        roast_title=brand_data["roast_title"],
        roast_lines=brand_data["roast_lines"],
        audience_vibe=brand_data["audience_vibe"],
        ref_code=ref_code
    )
    db.add(roast_post)
    db.commit()

    return RoastHandleResponse(
        post_id=post_id,
        ref_code=ref_code,
        brand_name=brand_data["name"],
        category=brand_data["category"],
        roast_title=brand_data["roast_title"],
        roast_lines=brand_data["roast_lines"],
        audience_vibe=brand_data["audience_vibe"],
        instagram_handle=handle
    )


@router.post("/collab-post", response_model=CollabPostResponse)
async def create_collab_post(request: CollabPostRequest, db: Session = Depends(get_db)):
    """Step 4: Create the collab post from two roasted brands."""
    # Get both brands' roast posts from database
    brand_a_handle = request.brand_a_handle.strip()
    brand_b_handle = request.brand_b_handle.strip()

    if not brand_a_handle.startswith("@"): brand_a_handle = "@" + brand_a_handle
    if not brand_b_handle.startswith("@"): brand_b_handle = "@" + brand_b_handle

    # Find existing roast posts
    roast_a = db.scalar(select(RoastPost).where(RoastPost.instagram_handle == brand_a_handle).order_by(RoastPost.created_at.desc()))
    roast_b = db.scalar(select(RoastPost).where(RoastPost.instagram_handle == brand_b_handle).order_by(RoastPost.created_at.desc()))

    if not roast_a or not roast_b:
        # Fallback: generate from curated data
        brand_a_data = get_curated_or_fallback(brand_a_handle)
        brand_b_data = get_curated_or_fallback(brand_b_handle)
    else:
        brand_a_data = {
            "handle": roast_a.instagram_handle,
            "name": roast_a.brand_name,
            "category": roast_a.category,
            "audience_vibe": roast_a.audience_vibe,
            "roast_title": roast_a.roast_title,
            "roast_lines": roast_a.roast_lines,
        }
        brand_b_data = {
            "handle": roast_b.instagram_handle,
            "name": roast_b.brand_name,
            "category": roast_b.category,
            "audience_vibe": roast_b.audience_vibe,
            "roast_title": roast_b.roast_title,
            "roast_lines": roast_b.roast_lines,
        }

    # Generate collab content
    collab = generate_collab_content(brand_a_data, brand_b_data)
    audience_match = generate_audience_match_reason(brand_a_data, brand_b_data)

    # Create collab post
    post_id = generate_post_id()
    ref_code = generate_ref_code()

    collab_post = CollabPost(
        post_id=post_id,
        ref_code=ref_code,
        brand_a_handle=brand_a_handle,
        brand_a_name=brand_a_data["name"],
        brand_a_category=brand_a_data["category"],
        brand_a_roast_title=brand_a_data["roast_title"],
        brand_a_roast_lines=brand_a_data["roast_lines"],
        brand_a_audience_vibe=brand_a_data["audience_vibe"],
        brand_b_handle=brand_b_handle,
        brand_b_name=brand_b_data["name"],
        brand_b_category=brand_b_data["category"],
        brand_b_roast_title=brand_b_data["roast_title"],
        brand_b_roast_lines=brand_b_data["roast_lines"],
        brand_b_audience_vibe=brand_b_data["audience_vibe"],
        collab_title=collab["collab_title"],
        collab_tagline=collab["collab_tagline"],
        collab_caption=collab["collab_caption"],
        why_it_works=collab["why_it_works"],
        audience_match_reason=audience_match,
        unlocked=0
    )
    db.add(collab_post)
    db.commit()

    return CollabPostResponse(
        post_id=post_id,
        ref_code=ref_code,
        brand_a_name=brand_a_data["name"],
        brand_b_name=brand_b_data["name"],
        collab_title=collab["collab_title"],
        collab_tagline=collab["collab_tagline"],
        collab_caption=collab["collab_caption"],
        why_it_works=collab["why_it_works"],
        audience_match_reason=audience_match,
        unlocked=0
    )


@router.post("/collab-post/{post_id}/unlock")
async def unlock_collab_post(post_id: str, db: Session = Depends(get_db)):
    """Mark collab post as unlocked (after WhatsApp share or manual click)."""
    collab_post = db.scalar(select(CollabPost).where(CollabPost.post_id == post_id))
    if not collab_post:
        raise HTTPException(404, "Collab post not found")

    collab_post.unlocked = 1
    collab_post.unlock_method = "manual"
    collab_post.unlocked_at = datetime.utcnow()
    db.commit()

    return {"ok": True, "unlocked": 1}


@router.get("/post/{post_id}", response_model=PostResponse)
async def get_post(post_id: str, db: Session = Depends(get_db)):
    """Step 0: Fetch a shared post (roast or collab) for viral landing."""
    # Check roast posts first
    roast_post = db.scalar(select(RoastPost).where(RoastPost.post_id == post_id))
    if roast_post:
        return PostResponse(
            post_id=roast_post.post_id,
            ref_code=roast_post.ref_code,
            kind="roast",
            brand_name=roast_post.brand_name,
            category=roast_post.category,
            roast_title=roast_post.roast_title,
            roast_lines=roast_post.roast_lines,
            audience_vibe=roast_post.audience_vibe,
            instagram_handle=roast_post.instagram_handle,
            unlocked=1
        )

    # Check collab posts
    collab_post = db.scalar(select(CollabPost).where(CollabPost.post_id == post_id))
    if collab_post:
        return PostResponse(
            post_id=collab_post.post_id,
            ref_code=collab_post.ref_code,
            kind="collab",
            brand_a_name=collab_post.brand_a_name,
            brand_b_name=collab_post.brand_b_name,
            collab_title=collab_post.collab_title,
            collab_tagline=collab_post.collab_tagline,
            collab_caption=collab_post.collab_caption,
            why_it_works=collab_post.why_it_works,
            audience_match_reason=collab_post.audience_match_reason,
            unlocked=collab_post.unlocked
        )

    # Fallback data for offline/missing
    return PostResponse(
        post_id=post_id,
        ref_code="demo123",
        kind="collab",
        brand_a_name="Mazo",
        brand_b_name="Celénor",
        collab_title="Glow & Garment",
        collab_tagline="Dress the skin. Wear the glow.",
        collab_caption="When your kurta matches your skincare routine ✨",
        why_it_works="Both audiences ritualize self-expression — one through fabric, one through routine.",
        audience_match_reason="Mazo (Indo-Western) and Celénor (Skincare) operate in completely different categories — zero customer overlap. Yet they share the exact same buyer: cultural fusion lovers who want tradition with a modern twist, who also are ingredient-conscious routine builders who treat skincare as self-care ritual.",
        unlocked=1
    )