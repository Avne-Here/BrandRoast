export const playCollabChaos = async (brandInput, refBy) => {
  if (import.meta.env.VITE_USE_MOCK === "true") {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          brand_name: brandInput,
          detected_category: "D2C Snack",
          detected_tier: "Emerging",
          partner_brand: "Local Coffee Roaster",
          partner_product: "Morning Brew",
          chaos_score: 88,
          campaign_headline: "Your Morning, Upgraded.",
          tagline: "The snack-coffee power couple.",
          collab_concept: "A limited-run coffee-infused cookie box.",
          instagram_caption: "Ready for the ultimate morning boost? 🍪☕️ We’ve partnered with @LocalCoffeeRoaster to bring you the snack-coffee collab you didn't know you needed. Limited drops only!",
          ref_code: Math.random().toString(36).substring(2, 8),
          queue_position: 384,
          referrals_count: 0
        });
      }, 1500);
    });
  }

  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/play`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ brand_input: brandInput, ref_by: refBy }),
  });
  return response.json();
};

export const trackEvent = async (refCode, eventType) => {
  if (import.meta.env.VITE_USE_MOCK === "true") return;

  await fetch(`${import.meta.env.VITE_API_URL}/api/event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ref_code: refCode, event_type: eventType }),
  });
};
