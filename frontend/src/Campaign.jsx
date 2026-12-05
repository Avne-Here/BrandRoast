import { useEffect, useRef, useState } from "react";
import { api, referral, track } from "./api";

export function Card({ card, cardRef }) {
  return <article ref={cardRef} className="share-card">
    <div className="card-mast">BrandRoast <span>× JAMMIE AI</span></div>
    <div className="p-5 sm:p-7">
      <p className="eyebrow">{card.business1} × {card.business2}</p>
      <h3 className="campaign-title">{card.campaign_name}</h3>
      <p>{card.description}</p>
      <dl className="benefits">{["business1", "business2"].map(key =>
        <div key={key}><dt>{card[key]} gains</dt><dd>{card[key + "_benefit"]}</dd></div>)}</dl>
    </div>
    <a className="block border-t border-burntToast px-5 py-2 text-sm" href={window.location.origin + window.location.pathname}>Find partners at {window.location.host}</a>
  </article>;
}

function ShareTools({ result }) {
  const [expanded, setExpanded] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const cardRef = useRef(null);
  const c = result.campaign;
  const card = result.share_card;
  const shareRef = () => new URL(url).searchParams.get("ref");
  async function publish() {
    setBusy(true); setMessage("");
    try {
      const { data } = await api("/campaigns/" + result.business1_id + "/" + result.business2_id + "/share",
        { method: "POST", body: { revision: result.share_revision } });
      const link = new URL(window.location.pathname, window.location.origin);
      link.searchParams.set("campaign", data.token);
      link.searchParams.set("ref", data.token);
      setUrl(link.href);
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied."); track("campaign_shared", shareRef());
    } catch { setMessage("Select the link below and copy it manually."); }
  }
  async function share() {
    try {
      await navigator.share({ title: c.campaign_name, text: card.business1 + " × " + card.business2, url });
      track("campaign_shared", shareRef()); setMessage("Share completed.");
    } catch (e) { if (e.name !== "AbortError") setMessage("Use Copy link or select the link below."); }
  }
  async function download() {
    setBusy(true);
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(cardRef.current, { scale: 2, logging: false, backgroundColor: "#FFF4E2",
        onclone: doc => { doc.documentElement.style.scrollBehavior = "auto"; } });
      const link = document.createElement("a");
      link.href = canvas.toDataURL(); link.download = "brandroast-campaign.png"; link.click();
      setMessage("Campaign card downloaded.");
    } catch { setMessage("The image could not be downloaded. You can still copy the link."); }
    finally { setBusy(false); }
  }
  return <section className="mt-5">
    <button className="btn primary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Share campaign</button>
    {expanded && <div className="mt-4 space-y-4"><h4>Public card preview</h4>
      <p>Anyone with the link can read the details shown below.</p><Card card={card} cardRef={cardRef} />
      {!url ? <button className="btn" disabled={busy} onClick={publish}>{busy ? "Creating link…" : "Create public link"}</button>
        : <><div className="flex flex-wrap gap-3"><button className="btn" onClick={copy}>Copy link</button>
          {navigator.share && <button className="btn" onClick={share}>Share via device</button>}
          <button className="btn" disabled={busy} onClick={download}>Download PNG</button></div>
          <label>Campaign link<input readOnly value={url} onFocus={e => e.target.select()} /></label></>}
      {message && <p role="status">{message}</p>}</div>}
  </section>;
}

export function Campaign({ match }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    const controller = new AbortController();
    api("/campaigns/" + match.business1_id + "/" + match.business2_id, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) { setState({ data }); track("campaign_opened", referral()); } })
      .catch(e => { if (!controller.signal.aborted) setState({ error: e }); });
    return () => controller.abort();
  }, [match.business1_id, match.business2_id, attempt]);
  if (state.loading) return <p role="status" className="notice">Preparing the campaign…</p>;
  if (state.error) return <div role="alert" className="notice"><strong>{state.error.status === 502 ? "AI campaign unavailable" : "Campaign unavailable"}</strong>
    <p>{state.error.message}</p><button className="text-action" onClick={() => { setState({ loading: true }); setAttempt(attempt + 1); }}>Retry campaign</button></div>;
  const r = state.data, c = r.campaign, check = r.reality_check;
  return <div className="campaign">
    <p className="eyebrow">Campaign proposal</p><h3 className="campaign-title">{c.campaign_name}</h3><p>{c.campaign_idea}</p>
    <h4>Execution plan</h4><ol className="list-decimal pl-6 space-y-2">{c.execution_plan.map((s, i) => <li key={i}>{s}</li>)}</ol>
    <dl className="benefits">{["business1", "business2"].map(key =>
      <div key={key}><dt>{r[key]} gains</dt><dd>{c[key + "_benefit"]}</dd></div>)}</dl>
    <details className="reality"><summary>Campaign Reality Check</summary>
      <p><strong>{check.rating}</strong> · {check.difficulty} difficulty</p><p>{check.execution_scope}</p>
      {[["Resources", check.resources], ["Potential obstacles", check.obstacles], ["Simpler pilot", check.suggestions]].map(([title, items]) =>
        <div key={title}><h4>{title}</h4><ul className="list-disc pl-5">{items.map(item => <li key={item}>{item}</li>)}</ul></div>)}</details>
    <ShareTools result={r} />
  </div>;
}
