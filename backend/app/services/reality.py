import re
from app.services.matchmaking import shared_market


def reality_check(campaign, a, b):
    local = shared_market(a, b)
    plan = " ".join([campaign["campaign_idea"], *campaign["execution_plan"]]).lower()
    resources = ["One coordinator at each business", "Partner approval for public copy and terms"]
    obstacles = []
    easier = ["Start with one offer and one customer touchpoint per partner."]
    if re.search(r"discount|voucher|coupon|reward|code|redemption", plan):
        resources.append("A written offer and a way for each partner to record redemptions")
        obstacles.append("Both partners must agree on eligibility, expiry and fulfilment.")
    if re.search(r"event|booth|pop.up|tasting|workshop|in.person", plan):
        resources.append("A confirmed venue, date and staffing coverage")
        obstacles.append("Availability and capacity need confirmation with both businesses.")
        easier.append("Pilot with a small, pre-booked group.")
    if re.search(r"ship|deliver|sample|stock|bundle", plan):
        resources.append("Confirmed stock and a fulfilment owner")
        obstacles.append("Stock and distribution capacity have not been independently verified.")
    if re.search(r"post|email|newsletter|social|online|digital|video", plan):
        resources.append("Access to both agreed communication channels")
    if not local:
        obstacles.append("The businesses have not confirmed a common local market.")
        easier.append("Use an opt-in digital introduction each partner can send independently.")
    count = len(obstacles)
    return {"rating": "Needs confirmation" if count else "Ready to pilot after partner approval",
            "difficulty": "High" if count >= 3 else "Medium" if count else "Low",
            "resources": resources, "obstacles": obstacles or ["Both partners still need to agree on timing."],
            "suggestions": easier, "execution_scope": (
                "A shared market is listed. Confirm local logistics with both partners." if local else
                "Remote only unless both partners confirm additional capabilities.")}
