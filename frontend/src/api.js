// Default to localhost:8000 in development if not explicitly set
const DEFAULT_API_URL = import.meta.env.DEV ? "http://localhost:8000" : import.meta.env.VITE_API_URL;
const API_URL = import.meta.env.VITE_API_URL || DEFAULT_API_URL;
const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true" || (!import.meta.env.VITE_API_URL && !import.meta.env.DEV);

const MOCK_RESPONSES = {
  mazo: {
    ref_code: "mazo123",
    brand_a: "Mazo (Indo-Western)",
    brand_b: "BeanCraft Coffee",
    roast_a: "You sell ₹3,000 kurtas to people who wear sweatpants by noon.",
    roast_b: "You charge ₹500 for coffee that fuels 3am doom-scrolling, not productivity.",
    collab_title: "Midnight Chai & Kurtas",
    collab_tagline: "Comfort that converts.",
    collab_concept: "A limited capsule of oversized linen kurtas with hidden espresso-stain-resistant pockets, co-branded with BeanCraft's \"Night Owl\" dark roast.",
    why_it_works: "Both audiences romanticize late-night creativity — Mazo wears it, BeanCraft fuels it.",
    queue_position: 384,
    arena_feed: []
  },
  celenor: {
    ref_code: "celenor456",
    brand_a: "Celénor (Skincare)",
    brand_b: "The Daily Planner Co.",
    roast_a: "You promise glass skin but your customers sleep with makeup on after wine.",
    roast_b: "You sell ₹2,000 planners to people who wing it on Notion.",
    collab_title: "Glow & Goals",
    collab_tagline: "Routine that sticks.",
    collab_concept: "A 30-day \"Skin + Schedule\" kit: Celénor's niacinamide serum + The Daily Planner's habit-tracking journal with QR-linked AM/PM routine videos.",
    why_it_works: "Skincare addicts and planner nerds share the same dopamine loop — ritual, tracking, visible progress.",
    queue_position: 412,
    arena_feed: []
  },
  default: {
    ref_code: "coffee789",
    brand_a: "BeanCraft Coffee",
    brand_b: "Paper & Ink Stationery",
    roast_a: "You sell \"artisan\" beans to people who drink it cold in a travel mug.",
    roast_b: "You sell ₹800 notebooks to people who take notes on their phone.",
    collab_title: "Brew & Blueprint",
    collab_tagline: "Fuel your brain. Plan your chaos.",
    collab_concept: "A monthly subscription: BeanCraft's rotating single-origin + Paper & Ink's undated planner with coffee-ring-proof pages and a \"Tasting Notes\" section.",
    why_it_works: "Coffee rituals and analog planning both sell the same fantasy — control over your morning.",
    queue_position: 298,
    arena_feed: []
  }
};

export const playCollabChaos = async ({ brand_input, ref_by }) => {
  if (USE_MOCK) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const input = brand_input.toLowerCase();
        let mock = MOCK_RESPONSES.default;
        if (input.includes("mazo") || input.includes("indo-western")) mock = MOCK_RESPONSES.mazo;
        else if (input.includes("celenor") || input.includes("skincare")) mock = MOCK_RESPONSES.celenor;
        else if (input.includes("coffee") || input.includes("beancraft")) mock = MOCK_RESPONSES.default;

        resolve({
          ...mock,
          brand_a: input.includes("mazo") ? "Mazo (Indo-Western)" :
                   input.includes("celenor") ? "Celénor (Skincare)" :
                   input.includes("coffee") ? "BeanCraft Coffee" : brand_input,
        });
      }, 1500);
    });
  }

  const response = await fetch(`${API_URL}/api/play`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ brand_input, ref_by }),
  });
  return response.json();
};

export const trackEvent = async (ref_code, event_type) => {
  if (USE_MOCK) return;

  fetch(`${API_URL}/api/event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ref_code, event_type }),
  }).catch(() => {});
};

export const getStats = async () => {
  if (USE_MOCK) {
    return { total_plays: 47, total_shares: 19, waitlist_clicks: 12 };
  }

  const response = await fetch(`${API_URL}/api/stats`);
  return response.json();
};
