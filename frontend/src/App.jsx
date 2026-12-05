import { useEffect, useRef, useState } from "react";
import { api, referral, track, waitlistUrl } from "./api";
import { Invitation, InviteButton } from "./Invitation";
import { Campaign, Card } from "./Campaign";

const fields = [
  ["business_name", "Business name", 2, 100], ["industry", "Industry", 2, 100],
  ["location", "City and country", 2, 150], ["target_audience", "Target audience", 2, 200],
  ["business_description", "What does your business offer?", 10, 1000],
  ["collaboration_goal", "What would a collaboration help you achieve?", 5, 500],
];

function Waitlist() {
  const ref = referral(), href = waitlistUrl(ref);
  return <aside className="waitlist"><div><p className="eyebrow">From the makers of BrandRoast</p>
    <h2>Meet Jammie.</h2><p>Your AI teammate for growing your brand.</p></div>
    {href ? <a className="btn" href={href} target="_blank" rel="noopener noreferrer" onClick={() => track("waitlist_clicked", ref)}>Visit the Jammie waitlist ↗</a>
      : <p>The waitlist link is unavailable.</p>}</aside>;
}

function Registration({ onSave }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const started = useRef(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries([...new FormData(form)].map(([k,v]) => [k, v.trim()]));
    for (const [k,,min] of fields) {
      if (body[k].length < min) { setError("Please complete " + fields.find(f => f[0] === k)[1] + "."); form.elements[k].focus(); return; }
    }
    setBusy(true); setError("");
    try {
      const { data } = await api("/register-business" + (referral() ? "?ref=" + referral() : ""), { method: "POST", body });
      onSave(data); form.reset(); started.current = false;
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <details className="panel" id="register"><summary>Register your business</summary>
    <p className="mt-3">Use public business information. Registered profiles are listed in BrandRoast and used to generate partner proposals.</p>
    <form className="field-grid" onSubmit={submit} onChange={() => { if (!started.current) { track("registration_started", referral()); started.current = true; } }}>
      {fields.map(([name, label, min, max], i) => <label key={name} className={i > 3 ? "wide" : ""}>{label}
        {i > 3 ? <textarea name={name} required minLength={min} maxLength={max} rows={2}/>
          : <input name={name} required minLength={min} maxLength={max} />}</label>)}
      {error && <p role="alert" className="wide notice">{error}</p>}
      <button className="btn primary wide" disabled={busy}>{busy ? "Registering…" : "Register business"}</button>
    </form></details>;
}

function Matches({ id, profiles }) {
  const [state, setState] = useState({ phase: "idle", items: [] });
  const [open, setOpen] = useState(null);
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);
  async function load() {
    if (active.current) return;
    const ctrl = new AbortController(); active.current = ctrl;
    setState(s => ({ ...s, phase: "loading", error: null }));
    track("matches_requested", referral());
    try {
      const { data } = await api("/matches?include_campaign=false&business_id=" + id + "&limit=2", { signal: ctrl.signal });
      if (!Array.isArray(data)) throw Error("The API returned an unexpected match list.");
      if (ctrl.signal.aborted) return;
      const items = data.slice(0, 2);
      setState({ phase: "done", items });
      setOpen(items.length ? items[0].business1_id + "-" + items[0].business2_id : null);
      if (data.length) track("matches_displayed", referral());
    } catch (e) {
      if (!ctrl.signal.aborted) setState(s => ({ ...s, phase: "error", error: e.message }));
    } finally { active.current = null; }
  }
  const loading = state.phase === "loading";
  return <div className="mt-4"><button className="btn primary" disabled={!id || loading} onClick={() => load()}>{loading ? "Finding matches…" : "Get matches"}</button>
    {state.error && <p className="notice" role="alert">{state.error}</p>}
    {state.phase === "done" && !state.items.length && <p className="notice" role="status">{profiles.length < 2 ?
      "A second registered business is needed before we can compare partners." :
      "We found too little shared evidence in these profiles. Partners need at least two compatibility signals, including audience, offerings or descriptions."}</p>}
    {!!state.items.length && <div className="mt-6 space-y-4"><p className="eyebrow" role="status">{state.items.length === 1 ? "1 collaboration opportunity" : "Top 2 collaboration opportunities"}</p>
      {state.items.map(m => {
        const key = m.business1_id + "-" + m.business2_id;
        return <article key={key} className="match"><div className="match-head"><h3>{m.business1} × {m.business2}</h3><strong>{m.score}/100</strong></div>
          <h4>Why you match</h4><ul className="list-disc pl-5">{m.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
          <InviteButton match={m} />
          <button className="text-action" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>{open === key ? "Close campaign" : "Open campaign"}</button>
          {open === key && <Campaign match={m} />}</article>;
      })}
      </div>}
  </div>;
}

const categories = [
  ["Finance", "🪙", /\b(finance|financial|fintech|accounting|banking|insurance)\b/i],
  ["Fashion", "🧵", /\b(fashion|clothing|apparel|boutique|textiles?)\b/i],
  ["Bakery", "🥐", /\b(bakery|bakeries|baking|pastry|patisserie|cakes?)\b/i],
  ["Fitness", "🏃", /\b(fitness|gym|yoga|pilates|sports?|coaching)\b/i],
  ["Food & drink", "☕", /\b(food|beverages?|café|cafe|coffee|restaurant|catering)\b/i],
  ["Beauty", "💄", /\b(beauty|salon|skincare|cosmetics)\b/i],
  ["Technology", "💻", /\b(tech|technology|software|saas|it)\b/i],
  ["Other", "🃏", null],
];

function categoryOf(profile) {
  return categories.find(([, , pattern]) => pattern?.test(profile.industry || ""))?.[0] || "Other";
}

function CategoryGame({ profiles, registeredId }) {
  const registered = profiles.find(b => b.id === registeredId);
  const [category, setCategory] = useState(registered ? categoryOf(registered) : "");
  const [deck, setDeck] = useState(registered ? [registered, ...profiles.filter(b =>
    b.id !== registered.id && categoryOf(b) === categoryOf(registered))] : []);
  const [position, setPosition] = useState(0);
  const card = deck[position];

  function pick(name) {
    const next = profiles.filter(b => categoryOf(b) === name);
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setCategory(name); setDeck(next); setPosition(0);
  }

  return <><h2>Pick a business type</h2>
    <p className="mt-2">Choose a deck to draw a registered business and reveal its potential partners.</p>
    <div className="type-grid" role="group" aria-label="Business types">
      {categories.map(([name, icon]) => <button type="button" key={name} className="type-card"
        aria-pressed={category === name} onClick={() => pick(name)}>
        <span aria-hidden="true">{icon}</span>{name}</button>)}
    </div>
    {category && <div className="drawn-card" aria-live="polite">
      {card ? <><p className="eyebrow">{category} · Card {position + 1} of {deck.length}</p>
        <h3>{card.business_name}</h3><p>{[card.industry, card.location].filter(Boolean).join(" · ")}</p>
        {deck.length > 1 && <button className="text-action" onClick={() => setPosition((position + 1) % deck.length)}>Draw another card</button>}
      </> : <><p>The {category} deck is empty.</p>
        <button className="text-action" onClick={() => {
          const register = document.getElementById("register");
          register.open = true;
          register.querySelector("input").focus();
        }}>Register a business for this deck</button></>}
    </div>}
    {card && <Matches key={card.id} id={card.id} profiles={profiles} />}
  </>;
}

function Directory() {
  const [profiles, setProfiles] = useState([]), [registeredId, setRegisteredId] = useState(null);
  const [state, setState] = useState("loading"), [saved, setSaved] = useState(""), [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    api("/businesses", { signal: ctrl.signal }).then(({ data }) => {
      if (ctrl.signal.aborted) return;
      if (!Array.isArray(data)) throw Error("Unexpected business directory response.");
      setProfiles(data); setState("ready");
    }).catch(e => { if (!ctrl.signal.aborted) setState(e.message); });
    return () => ctrl.abort();
  }, [refresh]);
  function onSave(data) {
    setRegisteredId(data.id); setSaved(data.business_name + " is registered.");
    setState("loading"); setRefresh(v => v + 1);
    document.getElementById("register").open = false;
  }
  return <><header className="intro"><p className="eyebrow">The collaboration studio</p><h1>Find your next<br/><em>brand partner.</em></h1>
    <p>Discover businesses that fit yours and give both partners a campaign they can put into action.</p></header>
    <Registration onSave={onSave}/>{saved && <p className="notice" role="status">{saved}</p>}
    <section className="panel">
      {state === "loading" ? <p role="status">Loading businesses…</p> : state !== "ready" ?
        <div role="alert" className="notice">{state} <button className="text-action" onClick={() => { setState("loading"); setRefresh(v => v + 1); }}>Retry directory</button></div> :
        <CategoryGame profiles={profiles} registeredId={registeredId} />}
    </section></>;
}

function Shared({ token }) {
  const [state, setState] = useState({}), [retry, setRetry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    api("/shared/" + encodeURIComponent(token), { signal: ctrl.signal }).then(({ data }) => {
      if (!ctrl.signal.aborted) setState({ data });
    }).catch(e => { if (!ctrl.signal.aborted) setState({ error: e.message }); });
    return () => ctrl.abort();
  }, [token, retry]);
  const ref = referral();
  return <section className="my-6 space-y-5"><h1 className="text-4xl">{state.data?.kind === "invitation" ? "Collaboration invitation" : "Shared campaign"}</h1>
    {state.data ? (state.data.kind === "invitation" ? <Invitation card={state.data} token={token}/> : <Card card={state.data}/>) : state.error ? <p className="notice" role="alert">{state.error} <button className="text-action" onClick={() => { setState({}); setRetry(v => v + 1); }}>Retry</button></p> : <p role="status">Loading the campaign…</p>}
    <a className="btn primary" href={window.location.pathname + (ref ? "?ref=" + ref : "")}>Find your own collaboration</a></section>;
}

export default function App() {
  const tracked = useRef(false);
  const params = new URLSearchParams(window.location.search);
  useEffect(() => {
    if (!tracked.current) {
      track("page_viewed", referral());
      if (referral() && new URLSearchParams(window.location.search).has("campaign")) track("referral_opened", referral());
      tracked.current = true;
    }
  }, []);
  return <div className="shell"><header className="mast"><a href={window.location.pathname}>Brand<span>Roast</span></a><span>by Jammie AI</span></header>
    <main>{params.has("campaign") ? <Shared token={params.get("campaign")}/> : <Directory/>}<Waitlist/></main></div>;
}
