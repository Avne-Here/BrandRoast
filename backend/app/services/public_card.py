import hashlib
import json


def make_card(a, b, campaign):
    return {"business1": a.business_name, "business2": b.business_name,
            "campaign_name": campaign["campaign_name"], "description": campaign["campaign_idea"][:320],
            "business1_benefit": campaign["business1_benefit"][:240],
            "business2_benefit": campaign["business2_benefit"][:240]}


def card_revision(fingerprint, card):
    payload = json.dumps([fingerprint, card], ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(payload.encode()).hexdigest()
