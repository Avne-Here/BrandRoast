
from itertools import combinations


def compare_collaboration_goals(business1, business2):

    goal1 = business1.collaboration_goal.lower()
    goal2 = business2.collaboration_goal.lower()

    categories = {
        "customer_acquisition": [
            "new customers",
            "more customers",
            "small business clients"
        ],
        "marketing": [
            "marketing partners",
            "cross-promotions"
        ],
        "brand_awareness": [
            "brand exposure",
            "brand visibility"
        ],
        "collaboration": [
            "brand collaborations",
            "partnerships"
        ]
    }

    goals1 = []
    goals2 = []

    for category, keywords in categories.items():

        for keyword in keywords:
            if keyword in goal1:
                goals1.append(category)
                break

        for keyword in keywords:
            if keyword in goal2:
                goals2.append(category)
                break

    if "customer_acquisition" in goals1 and "brand_awareness" in goals2:
        return True

    if "brand_awareness" in goals1 and "customer_acquisition" in goals2:
        return True

    if "marketing" in goals1 and "customer_acquisition" in goals2:
        return True

    if "customer_acquisition" in goals1 and "marketing" in goals2:
        return True

    return False


def compare_industries(business1, business2):

    industry1 = business1.industry.lower().strip()
    industry2 = business2.industry.lower().strip()

    compatible_industries = {
        "food and beverage": [
            "fitness",
            "photography",
            "fashion"
        ],
        "fitness": [
            "food and beverage",
            "fashion",
            "photography"
        ],
        "photography": [
            "food and beverage",
            "fitness",
            "fashion"
        ],
        "fashion": [
            "photography",
            "food and beverage",
            "fitness"
        ]
    }

    return industry2 in compatible_industries.get(industry1, [])


def compare_descriptions(business1, business2):

    stop_words = {
        "a", "an", "the", "and", "or", "for",
        "to", "of", "in", "with", "on", "is",
        "are", "offering", "providing", "that",
        "their", "our", "from", "by"
    }

    description1 = business1.business_description.lower()
    description2 = business2.business_description.lower()

    words1 = set(description1.split()) - stop_words
    words2 = set(description2.split()) - stop_words

    common_words = words1.intersection(words2)

    return len(common_words) >= 2


def calculate_match_score(business1, business2):

    score = 0
    reasons = []

    if business1.target_audience.lower() == business2.target_audience.lower():
        score += 30
        reasons.append("Similar target audience")

    if compare_industries(business1, business2):
        score += 20
        reasons.append("Compatible industries")

    if business1.location.lower() == business2.location.lower():
        score += 15
        reasons.append("Same location")

    if compare_descriptions(business1, business2):
        score += 15
        reasons.append("Similar business descriptions")

    if compare_collaboration_goals(business1, business2):
        score += 20
        reasons.append("Complementary collaboration goals")

    return {
        "score": score,
        "reasons": reasons
    }


def generate_business_pairs(businesses):

    matches = []

    for business1, business2 in combinations(businesses, 2):

        if (
            business1.business_name.lower().strip()
            == business2.business_name.lower().strip()
            and business1.location.lower().strip()
            == business2.location.lower().strip()
        ):
            continue

        result = calculate_match_score(business1, business2)

        matches.append({
            "business1_id": business1.id,
            "business2_id": business2.id,
            "business1": business1.business_name,
            "business2": business2.business_name,
            "score": result["score"],
            "reasons": result["reasons"]
        })

    matches.sort(key=lambda match: match["score"], reverse=True)

    return matches
