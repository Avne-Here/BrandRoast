import re
import unicodedata
from itertools import combinations

from app.services.campaign import get_goal_categories, get_industry_type

STOP = set("""a an and are at be by for from in it local more new of on or our people
providing services products business businesses that the their to we who with customers
customer clients consumers interested offering offers sell selling increase reach grow
quality community company offers offer sell looking audience adults""".split())
COMPLEMENTS = {
    frozenset(pair) for pair in [
        ("food", "fitness"), ("food", "photography"), ("fitness", "fashion"),
        ("fashion", "photography"), ("fitness", "photography"), ("food", "fashion")
    ]
}
BROAD_LOCATIONS = {"online", "remote", "global", "nationwide", "worldwide", "international",
                   "usa", "us", "uk", "united states", "united kingdom", "india", "canada",
                   "australia", "germany", "france", "unknown", "n/a"}


def normalize(value):
    return " ".join(unicodedata.normalize("NFKC", value or "").casefold().split())


def identity(business):
    return normalize(business.business_name), normalize(business.location)


def words(value):
    return {w for w in re.findall(r"[^\W_]+", normalize(value))
            if len(w) > 2 and w not in STOP and not w.isdigit()}


def industry(value):
    value = normalize(value)
    if any(word in words(value) for word in ("bakery", "cafe", "coffee", "restaurant")):
        return "food"
    if words(value) & {"yoga", "pilates"}:
        return "fitness"
    return get_industry_type(value)


def same_reported_market(a, b):
    place = normalize(a.location)
    return bool(place and place == normalize(b.location) and place not in BROAD_LOCATIONS)


def shared_market(a, b):
    # Broad or ambiguous single place names are insufficient for physical plans.
    parts = [part.strip() for part in normalize(a.location).split(",")]
    return (same_reported_market(a, b) and len(parts) >= 2 and all(parts)
            and parts[0] not in BROAD_LOCATIONS)


def calculate_match_score(a, b):
    evidence = {}
    audience = sorted(words(a.target_audience) & words(b.target_audience))
    if audience:
        evidence["audience"] = (30, "Both name this audience interest or group: " + ", ".join(audience[:4]))
    first, second = industry(a.industry), industry(b.industry)
    if first and frozenset((first, second)) in COMPLEMENTS:
        evidence["industry"] = (20, f"Complementary offerings: {a.industry} and {b.industry}.")
    elif first and first == second:
        evidence["industry"] = (10, f"Both operate in {first}.")
    if same_reported_market(a, b):
        evidence["location"] = (15, f"Both list {a.location.strip()} as their market.")
    overlap = sorted(words(a.business_description) & words(b.business_description))
    if len(overlap) >= 2:
        evidence["description"] = (15, "Both descriptions mention " + ", ".join(overlap[:4]) + ".")
    goals_a = set(get_goal_categories(a.collaboration_goal))
    goals_b = set(get_goal_categories(b.collaboration_goal))
    if goals_a & goals_b or (
        "customer_acquisition" in goals_a and goals_b & {"brand_awareness", "marketing"}
        or "customer_acquisition" in goals_b and goals_a & {"brand_awareness", "marketing"}
    ):
        evidence["goals"] = (20, f"Related objectives: “{a.collaboration_goal}” and “{b.collaboration_goal}”.")
    return {"score": sum(points for points, _ in evidence.values()),
            "reasons": [reason for _, reason in evidence.values()],
            "breakdown": {key: points for key, (points, _) in evidence.items()}}


def eligible_pair(a, b):
    result = calculate_match_score(a, b)
    signals = result["breakdown"]
    # Common geography and a broad marketing objective alone do not establish fit.
    if len(signals) < 2 or not (signals.keys() & {"audience", "industry", "description"}):
        return None
    return {"business1_id": a.id, "business2_id": b.id, "business1": a.business_name,
            "business2": b.business_name, **result}


def generate_business_pairs(businesses, business_id=None):
    unique = {}
    selected = None
    for business in sorted(businesses, key=lambda b: b.id):
        key = identity(business)
        if all(key):
            unique.setdefault(key, business)
        if business.id == business_id:
            selected = key
    if business_id is None:
        pairs = combinations(unique.values(), 2)
    elif selected in unique:
        anchor = unique[selected]
        pairs = (sorted((anchor, other), key=lambda b: b.id) for key, other in unique.items() if key != selected)
    else:
        return []
    matches = [match for a, b in pairs if (match := eligible_pair(a, b))]
    return sorted(matches, key=lambda m: (-m["score"], m["business1_id"], m["business2_id"]))
