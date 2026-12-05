import { useState } from "react";
import { api, track } from "./api";

function InviteLink({ token, card }) {
  const [feedback, setFeedback] = useState("");
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set("campaign", token);
  url.searchParams.set("ref", token);

  async function send(native) {
    try {
      if (native) {
        await navigator.share({ title: "BrandRoast collaboration invitation",
          text: card.business1 + " × " + card.business2, url: url.href });
      } else {
        await navigator.clipboard.writeText(url.href);
      }
      setFeedback(native ? "Invitation shared." : "Invitation link copied.");
      track("invitation_shared", token);
    } catch (error) {
      if (error.name !== "AbortError") setFeedback("Select the invitation link and copy it manually.");
    }
  }
  return <section className="mt-3 space-y-2">
    <label>Invitation link<input readOnly value={url.href} onFocus={e => e.target.select()}/></label>
    <div className="flex flex-wrap gap-2">
      <button className="btn" onClick={() => send(false)}>Copy invitation</button>
      {navigator.share && <button className="btn" onClick={() => send(true)}>Share with friends</button>}
    </div>
    {["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      <p>This link opens on this computer. For friends to open it, create it on your hosted BrandRoast site.</p>}
    {feedback && <p role="status">{feedback}</p>}
  </section>;
}

export function InviteButton({ match }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    setBusy(true); setError("");
    try {
      const { data } = await api("/campaigns/" + match.business1_id + "/" + match.business2_id + "/invite", { method: "POST" });
      setResult(data);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <div className="mt-4">
    {result ? <InviteLink {...result}/> : <button className="btn primary" disabled={busy} onClick={create}>
      {busy ? "Creating invitation…" : "Collaborate"}</button>}
    {error && <p className="notice" role="alert">{error}</p>}
  </div>;
}

export function Invitation({ card, token }) {
  return <div className="panel">
    <h2>{card.business1} × {card.business2}</h2>
    <p className="my-3">Know someone at either business? Share this introduction so the partners can explore working together.</p>
    <InviteLink token={token} card={card}/>
  </div>;
}
