const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", body, signal } = {}) {
  const deadline = AbortSignal.timeout(65000);
  let response;
  try {
    response = await fetch(base + path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(
      deadline.aborted
        ? "The request timed out. Please try again."
        : "Couldn't reach BrandRoast. Check your connection and try again.",
      0
    );
  }
  if (response.status === 204) return null;
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      "The API returned an unreadable response. Check the API address.",
      response.status
    );
  }
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail
          .map((e) => (e.loc?.at(-1) || "Profile") + " — " + e.msg)
          .join(". ")
      : data.detail;
    throw new ApiError(
      typeof detail === "string" ? detail : "The request failed. Please try again.",
      response.status
    );
  }
  return { data, total: Number(response.headers.get("X-Total-Count") || 0) };
}

export function track(event, ref = "") {
  if (import.meta.env.VITE_ANALYTICS_ENABLED === "false" || navigator.doNotTrack === "1")
    return;
  fetch(base + "/events", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, ref }),
  }).catch(() => {}); // Optional telemetry must never interrupt the user action.
}

// ─── Instagram Roast & Collab Flow Endpoints ───

export async function getPost(postId) {
  return api(`/post/${postId}`).then((r) => r.data);
}

export async function roastHandle(handle) {
  return api("/roast-handle", { method: "POST", body: { handle } }).then(
    (r) => r.data
  );
}

export async function createCollabPost(brandAHandle, brandBHandle) {
  return api("/collab-post", {
    method: "POST",
    body: { brand_a_handle: brandAHandle, brand_b_handle: brandBHandle },
  }).then((r) => r.data);
}

export async function unlockCollabPost(postId) {
  return api(`/collab-post/${postId}/unlock`, { method: "POST" }).then(
    (r) => r.data
  );
}

// ─── Legacy Collab Chaos Endpoints (preserved) ───

export async function playCollabChaos({ brand_input, ref_by }) {
  return api("/play", { method: "POST", body: { brand_input, ref_by } }).then(
    (r) => r.data
  );
}

export async function trackEvent(ref_code, event_type) {
  return api("/event", {
    method: "POST",
    body: { ref_code, event_type },
  }).then((r) => r.data);
}

export async function getStats() {
  return api("/stats").then((r) => r.data);
}

export const referral = () => {
  const ref = new URLSearchParams(window.location.search).get("ref");
  return /^[a-f0-9]{32}$/.test(ref || "") ? ref : "";
};

export function waitlistUrl(ref) {
  try {
    const url = new URL(import.meta.env.VITE_WAITLIST_URL || "https://jammie.ai/");
    if (url.protocol !== "https:" || url.username || url.password) return null;
    url.searchParams.set("utm_source", "collab_chaos");
    url.searchParams.set("utm_medium", "hackathon");
    url.searchParams.set("utm_campaign", "team_brandroast");
    if (ref) url.searchParams.set("ref", ref);
    return url.href;
  } catch {
    return null;
  }
}