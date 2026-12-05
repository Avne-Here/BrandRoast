
def clean_text(value):
    return str(value or "").strip()


def get_goal_categories(goal):

    goal = clean_text(goal).lower()

    categories = []

    if (
        "new customer" in goal
        or "more customer" in goal
        or "customer acquisition" in goal
        or "client" in goal
    ):
        categories.append("customer_acquisition")

    if (
        "marketing" in goal
        or "cross-promotion" in goal
        or "cross promotion" in goal
    ):
        categories.append("marketing")

    if (
        "brand exposure" in goal
        or "brand visibility" in goal
        or "brand awareness" in goal
    ):
        categories.append("brand_awareness")

    if (
        "collaboration" in goal
        or "partnership" in goal
    ):
        categories.append("collaboration")

    return categories


def get_industry_type(industry):

    industry = clean_text(industry).lower()

    if "food" in industry or "beverage" in industry:
        return "food"

    if "fitness" in industry or "gym" in industry:
        return "fitness"

    if "photography" in industry or "photo" in industry:
        return "photography"

    if "fashion" in industry or "clothing" in industry or "apparel" in industry:
        return "fashion"

    return industry


def get_industry_label(industry):

    labels = {
        "food": "food and beverage",
        "fitness": "fitness",
        "photography": "photography",
        "fashion": "fashion"
    }

    return labels.get(industry, industry.title())


def get_campaign_template(industry1, industry2):

    pair = frozenset([industry1, industry2])

    # FOOD + FITNESS
    if pair == {"food", "fitness"}:

        return {
            "campaign_name": "Fit & Fuel",

            "campaign_idea": (
                "A food and fitness discovery campaign introducing "
                "both businesses to customers interested in local "
                "food and fitness offerings."
            ),

            "execution_plan": [
                "Select suitable offerings from both businesses for the campaign.",
                "Create joint content introducing their food and fitness services.",
                "Share the campaign with both customer audiences.",
                "Track customer enquiries, visits and interest generated."
            ]
        }

    # FOOD + PHOTOGRAPHY
    if pair == {"food", "photography"}:

        return {
            "campaign_name": "Product in Focus",

            "campaign_idea": (
                "A food photography collaboration where the photography "
                "studio creates visual content showcasing selected food "
                "and beverage offerings."
            ),

            "execution_plan": [
                "Select food and beverage items for the photography project.",
                "Plan a photography session with both businesses.",
                "Agree on how the photographs can be used and credited.",
                "Publish the approved photographs to promote both businesses."
            ]
        }

    # FASHION + PHOTOGRAPHY
    if pair == {"fashion", "photography"}:

        return {
            "campaign_name": "Style in Focus",

            "campaign_idea": (
                "A fashion photography collaboration showcasing selected "
                "clothing products while demonstrating the photography "
                "studio's creative work."
            ),

            "execution_plan": [
                "Select clothing products for the photoshoot.",
                "Plan a photoshoot featuring the selected collection.",
                "Create photographs suitable for promotional use.",
                "Publish the approved content across both businesses' platforms."
            ]
        }

    # FOOD + FASHION
    if pair == {"food", "fashion"}:

        return {
            "campaign_name": "Style & Sip",

            "campaign_idea": (
                "A local lifestyle campaign combining selected food "
                "and beverage offerings with a fashion collection "
                "through joint promotional content."
            ),

            "execution_plan": [
                "Select food offerings and fashion products to feature.",
                "Create joint lifestyle photographs or promotional content.",
                "Introduce each business to the other's customer audience.",
                "Explore an in-person showcase if both businesses agree."
            ]
        }

    # FITNESS + PHOTOGRAPHY
    if pair == {"fitness", "photography"}:

        return {
            "campaign_name": "Training in Focus",

            "campaign_idea": (
                "A fitness photography campaign showcasing the gym's "
                "facilities and training environment while helping "
                "the photography studio demonstrate its work."
            ),

            "execution_plan": [
                "Identify facilities, activities or trainers suitable for the shoot.",
                "Arrange an approved photography session.",
                "Create promotional photographs and videos.",
                "Share the approved content across both businesses' platforms."
            ]
        }

    # FITNESS + FASHION
    if pair == {"fitness", "fashion"}:

        return {
            "campaign_name": "Move & Style",

            "campaign_idea": (
                "A lifestyle campaign connecting the fitness community "
                "with a fashion brand through selected clothing and "
                "fitness-related promotional content."
            ),

            "execution_plan": [
                "Select clothing products relevant to the intended audience.",
                "Plan a joint lifestyle photoshoot or promotional campaign.",
                "Introduce the fashion collection to the gym's audience.",
                "Promote the collaboration through both businesses."
            ]
        }

    # FOOD + FOOD
    if industry1 == "food" and industry2 == "food":

        return {
            "campaign_name": "Local Flavours",

            "campaign_idea": (
                "A local food discovery campaign featuring selected "
                "offerings from both businesses and introducing "
                "each business to the other's customers."
            ),

            "execution_plan": [
                "Select suitable food and beverage offerings from both businesses.",
                "Create content introducing the selected offerings.",
                "Cross-promote both businesses to their customer audiences.",
                "Measure customer interest and referrals."
            ]
        }

    # FITNESS + FITNESS
    if industry1 == "fitness" and industry2 == "fitness":

        return {
            "campaign_name": "Fitness Together",

            "campaign_idea": (
                "A fitness collaboration where both businesses "
                "promote their facilities, programmes and fitness "
                "activities to a wider local audience."
            ),

            "execution_plan": [
                "Identify activities that both businesses can promote together.",
                "Plan a joint fitness challenge or content series.",
                "Invite interested customers to participate.",
                "Measure participation and new customer enquiries."
            ]
        }

    # FASHION + FASHION
    if industry1 == "fashion" and industry2 == "fashion":

        return {
            "campaign_name": "Fashion Forward",

            "campaign_idea": (
                "A joint fashion showcase featuring selected products "
                "from both brands and introducing their collections "
                "to a wider customer audience."
            ),

            "execution_plan": [
                "Select collections or products from both businesses.",
                "Create joint promotional photographs or videos.",
                "Introduce each collection to the other's audience.",
                "Measure engagement and customer enquiries."
            ]
        }

    # PHOTOGRAPHY + PHOTOGRAPHY
    if industry1 == "photography" and industry2 == "photography":

        return {
            "campaign_name": "Behind the Lens",

            "campaign_idea": (
                "A photography showcase highlighting the creative work "
                "and services of both studios, with an opportunity "
                "to connect with potential clients."
            ),

            "execution_plan": [
                "Identify complementary photography specialities or projects.",
                "Select work for a joint portfolio showcase.",
                "Promote each studio's services through the showcase.",
                "Explore client referrals where both businesses agree."
            ]
        }

    # GENERAL FALLBACK FOR OTHER INDUSTRIES

    label1 = get_industry_label(industry1)
    label2 = get_industry_label(industry2)

    return {
        "campaign_name": f"{label1} x {label2} Spotlight",

        "campaign_idea": (
            "A cross-promotion campaign highlighting relevant "
            "products or services from both businesses and "
            "introducing them to new potential customers."
        ),

        "execution_plan": [
            "Identify a genuine connection between both businesses' offerings.",
            "Agree on what each business will contribute.",
            "Create joint promotional content.",
            "Share the campaign and measure customer interest."
        ]
    }


def get_audience_note(audience1, audience2):

    audience1 = clean_text(audience1)
    audience2 = clean_text(audience2)

    if not audience1 or not audience2:

        return (
            "The target audience information is incomplete. "
            "Both businesses should confirm their intended audiences "
            "before launching the campaign."
        )

    if audience1.lower() == audience2.lower():

        return (
            f"Both businesses identify {audience1} as their target audience. "
            "A shared-audience campaign is a natural starting point."
        )

    return (
        f"{business_audience_text(audience1, audience2)} "
        "The audiences are different, so this should begin as a "
        "small audience-expansion pilot. Measure the response "
        "before investing in a larger campaign."
    )


def business_audience_text(audience1, audience2):

    return (
        f"The first business targets {audience1}, "
        f"while the second targets {audience2}."
    )


def build_business_benefit(business, partner, industry, partner_audience):

    name = clean_text(business.business_name)
    partner_name = clean_text(partner.business_name)

    actions = {
        "food": "highlight selected food and beverage offerings",
        "fitness": "introduce its fitness programmes and facilities",
        "photography": "showcase its photography portfolio and services",
        "fashion": "showcase selected clothing and collections"
    }

    action = actions.get(
        industry,
        "introduce its products or services"
    )

    if partner_audience:

        benefit = (
            f"{name} can {action} to {partner_audience} "
            f"through a mutually agreed promotion with {partner_name}."
        )

    else:

        benefit = (
            f"{name} can {action} to a wider relevant audience "
            f"through a mutually agreed promotion with {partner_name}."
        )

    return benefit


def add_goal_benefit(benefit, goal_categories):

    goal_descriptions = {
        "customer_acquisition": "attracting new customers",
        "marketing": "finding marketing partners",
        "brand_awareness": "increasing brand visibility",
        "collaboration": "building business partnerships"
    }

    goals = []

    for category in goal_categories:

        description = goal_descriptions.get(category)

        if description and description not in goals:
            goals.append(description)

    if len(goals) == 1:

        benefit += (
            f" This can support its goal of {goals[0]}."
        )

    elif len(goals) > 1:

        goal_text = ", ".join(goals[:-1])
        goal_text += f" and {goals[-1]}"

        benefit += (
            f" This can support its goals of {goal_text}."
        )

    return benefit


def generate_campaign(business1, business2):

    name1 = clean_text(business1.business_name)
    name2 = clean_text(business2.business_name)

    industry1 = get_industry_type(business1.industry)
    industry2 = get_industry_type(business2.industry)

    description1 = clean_text(business1.business_description)
    description2 = clean_text(business2.business_description)

    audience1 = clean_text(business1.target_audience)
    audience2 = clean_text(business2.target_audience)

    goals1 = get_goal_categories(business1.collaboration_goal)
    goals2 = get_goal_categories(business2.collaboration_goal)

    # Get a campaign based on the two industries

    template = get_campaign_template(industry1, industry2)

    campaign_name = template["campaign_name"]
    campaign_idea = template["campaign_idea"]
    execution_plan = template["execution_plan"].copy()

    # Include actual business descriptions as context

    business_context = (
        f"{name1}: {description1 or 'Business description not provided.'} "
        f"{name2}: {description2 or 'Business description not provided.'}"
    )

    # Explain whether the stated audiences overlap

    audience_note = get_audience_note(audience1, audience2)

    campaign_idea += (
        f" Business context: {business_context} "
        f"Audience fit: {audience_note}"
    )

    # Benefits for both businesses

    benefit1 = build_business_benefit(
        business1,
        business2,
        industry1,
        audience2
    )

    benefit2 = build_business_benefit(
        business2,
        business1,
        industry2,
        audience1
    )

    benefit1 = add_goal_benefit(benefit1, goals1)
    benefit2 = add_goal_benefit(benefit2, goals2)

    campaign = {
        "campaign_name": campaign_name,
        "campaign_idea": campaign_idea,
        "execution_plan": execution_plan,
        "business1_benefit": benefit1,
        "business2_benefit": benefit2
    }

    return campaign
