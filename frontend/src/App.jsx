import { useState, useEffect, useRef } from "react";
import { playCollabChaos, trackEvent, getStats } from "./api";
import { Download, Share2, Link2, ArrowLeft, Sparkles, Search, Zap } from "lucide-react";
import html2canvas from "html2canvas";

// Fallback brands for Live Arena Feed
const ARENA_FALLBACK_BRANDS = [
  {
    id: "celenor",
    name: "Celénor Skincare",
    category: "Skincare",
    roast: "You promise glass skin but your customers sleep with makeup on after wine.",
    accent: "accent-mint"
  },
  {
    id: "beancraft",
    name: "BeanCraft Coffee",
    category: "Coffee",
    roast: "You charge ₹500 for coffee that fuels 3am doom-scrolling, not productivity.",
    accent: "accent-marmalade"
  },
  {
    id: "scrubsy",
    name: "Scrubsy",
    category: "Body Care",
    roast: "You sell ₹800 body scrubs to people who rinse off in 30 seconds flat.",
    accent: "accent-lavender"
  }
];

const ACCENT_CLASSES = ["accent-marmalade", "accent-mint", "accent-lavender"];

export default function App() {
  const [step, setStep] = useState(1); // 1: Enter Arena, 2: Roasted + Live Feed, 3: Match Reveal
  const [loading, setLoading] = useState(false);
  const [brandInput, setBrandInput] = useState("");
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(null);
  const [refBy, setRefBy] = useState("");
  const [userBrand, setUserBrand] = useState(null);
  const [arenaFeed, setArenaFeed] = useState([]);
  const [arenaFeedIndex, setArenaFeedIndex] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [showMatch, setShowMatch] = useState(false);
  const collabCardRef = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const referral = params.get("ref_by");
    if (referral) setRefBy(referral);
  }, []);

  useEffect(() => {
    getStats().then(setStats);
  }, []);

  // Step 1: User joins arena, gets roasted immediately
  const handleJoinArena = async () => {
    const brand = brandInput.trim() || "BeanCraft Coffee";
    setLoading(true);
    const data = await playCollabChaos({ brand_input: brand, ref_by: refBy });
    setLoading(false);

    // Store user's brand data (roast_a is their roast)
    setUserBrand({
      name: data.brand_a,
      roast: data.roast_a,
      category: "Your Brand"
    });

    // Store full result for later match reveal
    setResult(data);

    // Start live arena feed animation using backend arena_feed or fallback
    const feedData = data.arena_feed && data.arena_feed.length > 0 ? data.arena_feed : ARENA_FALLBACK_BRANDS;
    setArenaFeed([]);
    setArenaFeedIndex(0);
    setStep(2);

    // Animate other brands joining one by one
    const revealNext = () => {
      if (arenaFeedIndex < feedData.length) {
        const brand = feedData[arenaFeedIndex];
        setArenaFeed(prev => [...prev, {
          ...brand,
          accent: ACCENT_CLASSES[arenaFeedIndex % ACCENT_CLASSES.length],
          timestamp: "JUST JOINED"
        }]);
        setArenaFeedIndex(prev => prev + 1);
        setTimeout(revealNext, 2000);
      }
    };
    setTimeout(revealNext, 800);
  };

  // Step 2: User clicks "Find My Unexpected Collab Match"
  const handleFindMatch = async () => {
    setScanning(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setScanning(false);
    setShowMatch(true);
    if (result?.ref_code) {
      trackEvent(result.ref_code, 'match_reveal');
    }
  };

  // Step 2: Optional - Roast another brand in arena
  const handleRoastAnother = () => {
    setStep(1);
    setBrandInput("");
    setUserBrand(null);
    setArenaFeed([]);
    setArenaFeedIndex(0);
    setShowMatch(false);
  };

  const resetGame = () => {
    setStep(1);
    setBrandInput("");
    setResult(null);
    setUserBrand(null);
    setArenaFeed([]);
    setArenaFeedIndex(0);
    setShowMatch(false);
    setScanning(false);
  };

  const handleDownload = () => {
    const element = collabCardRef.current;
    if (element && result) {
      html2canvas(element, { scale: 2, backgroundColor: '#FFF4E2', logging: false })
        .then((canvas) => {
          const link = document.createElement('a');
          link.download = `collab-chaos-${result.brand_a.split(' ')[0].toLowerCase()}.png`;
          link.href = canvas.toDataURL();
          link.click();
          trackEvent(result.ref_code, 'download');
        });
    }
  };

  const handleWhatsAppShare = () => {
    if (result) {
      const shareText = encodeURIComponent(
        `I just cooked a collab between ${result.brand_a} and ${result.brand_b}! 🍓\n\n"${result.collab_title}"\n\nSee it here: ${window.location.origin}/?ref_by=${result.ref_code}`
      );
      window.open(`https://wa.me/?text=${shareText}`, '_blank');
      trackEvent(result.ref_code, 'share_whatsapp');
    }
  };

  const handleLinkedInShare = () => {
    if (result) {
      const shareUrl = `${window.location.origin}/?ref_by=${result.ref_code}`;
      window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`, '_blank');
      trackEvent(result.ref_code, 'share_linkedin');
    }
  };

  const handleWaitlistClick = () => {
    if (result) {
      trackEvent(result.ref_code, 'waitlist_click');
      window.open(
        `https://jammie.ai/?utm_source=collab_chaos&utm_medium=hackathon&utm_campaign=team_brandroast&ref=${result.ref_code}`,
        '_blank'
      );
    }
  };

  const handleCopyLink = () => {
    if (result) {
      navigator.clipboard.writeText(`${window.location.origin}/?ref_by=${result.ref_code}`);
      alert("Link copied!");
    }
  };

  return (
    <div className="min-h-screen max-w-[520px] mx-auto">
      {/* === TOP MARQUEE TICKER === */}
      <div className="w-full bg-[#1E1412] py-2 border-b-[3px] border-[#1E1412] overflow-hidden">
        <div className="marquee-track font-jetbrains text-[#FDE047] text-[11px] font-extrabold uppercase tracking-widest">
          <span className="whitespace-nowrap px-4 flex items-center gap-4">
            🍓 JAMMIE AI · FRESH D2C IDEAS DAILY  ✦  ZERO SIGN-UP  ✦  LIVE ROAST ARENA  ✦  PEER-TIER BRAND COLLABS  ✦
          </span>
          <span className="whitespace-nowrap px-4 flex items-center gap-4">
            🍓 JAMMIE AI · FRESH D2C IDEAS DAILY  ✦  ZERO SIGN-UP  ✦  LIVE ROAST ARENA  ✦  PEER-TIER BRAND COLLABS  ✦
          </span>
        </div>
      </div>

      {/* === MAIN CONTENT === */}
      <main className="px-4 pb-12 pt-4">
        {/* === HEADER === */}
        <header className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2 bg-[#D7192F] text-[#FFF4E2] border-[2.5px] border-[#1E1412] rounded-full px-3.5 py-1.5 shadow-[3px_3px_0px_#1E1412]">
            <span className="font-sofia text-xl tracking-wide uppercase">🍓 JAMMIE</span>
            <span className="font-jetbrains text-[10px] font-extrabold opacity-90">COLLAB CHAOS</span>
          </div>
          {stats && (
            <div className="bg-[#FDE047] text-[#1E1412] border-[2.5px] border-[#1E1412] rounded-full px-3 py-1.5 shadow-[3px_3px_0px_#1E1412] font-jetbrains text-xs font-extrabold whitespace-nowrap">
              🔥 {stats.total_plays || 47} ROASTED
            </div>
          )}
        </header>

        {/* Referral notice */}
        {refBy && (
          <div className="mb-6 p-3 bg-[#F28C1B] text-[#1E1412] font-sofia text-sm uppercase border-2 border-[#1E1412] rounded-xl shadow-[4px_4px_0px_#1E1412] text-center font-extrabold jammie-card-sm">
            Challenged by a fellow founder — drop your brand below
          </div>
        )}

        {/* === SCREEN 1: ENTER THE ARENA === */}
        {step === 1 && (
          <div className="jammie-card p-6 sm:p-7 animate-fade-in">
            {/* Tilted sticker pill */}
            <div className="bg-[#86EFAC] text-[#1E1412] border-2 border-[#1E1412] rounded-full px-3 py-0.5 font-jetbrains text-[11px] font-extrabold uppercase -rotate-2 inline-block shadow-[2px_2px_0px_#1E1412] mb-4">
              ✦ D2C FOUNDER PARTY GAME ✦
            </div>

            {/* Oversized stacked headline */}
            <h1 className="font-sofia font-black uppercase text-[52px] sm:text-[62px] leading-[0.92] text-[#1E1412] mb-3">
              <div>ENTER THE</div>
              <div>
                <span className="bg-[#FDE047] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block -rotate-1 shadow-[3px_3px_0px_#1E1412] mr-2">ROAST</span> ARENA.
              </div>
              <div>
                DROP A{" "}
                <span className="bg-[#D7192F] text-[#FFF4E2] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block rotate-1 shadow-[3px_3px_0px_#1E1412]">COLLAB.</span>
              </div>
            </h1>

            {/* Crisp 2-line subhead */}
            <p className="font-hanken text-[15px] font-semibold text-[#1E1412]/85 mt-3.5 leading-snug">
              Drop your brand in. Watch Jammie roast your customer habits, see rival brands join the Arena live, and unlock an unexpected collab poster.
            </p>

            {/* Chunky Input Field */}
            <input
              type="text"
              placeholder="Enter your brand name or store URL..."
              className="jammie-input mt-6 mb-4"
              value={brandInput}
              onChange={(e) => setBrandInput(e.target.value)}
            />

            {/* 1-Tap Sample Brand Stickers */}
            <div className="mb-4">
              <p className="font-jetbrains text-[11px] font-extrabold uppercase text-[#1E1412]/60 mb-2">OR TAP A SAMPLE BRAND:</p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setBrandInput("Mazo (Indo-Western)")}
                  className="bg-[#FFE4E6] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill"
                >
                  👗 Mazo
                </button>
                <button
                  onClick={() => setBrandInput("Celénor (Skincare)")}
                  className="bg-[#FEF08A] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill"
                >
                  ✨ Celénor
                </button>
                <button
                  onClick={() => setBrandInput("BeanCraft Coffee")}
                  className="bg-[#E0E7FF] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill"
                >
                  ☕ BeanCraft
                </button>
              </div>
            </div>

            {/* Giant Primary CTA Button */}
            <button
              onClick={handleJoinArena}
              disabled={loading}
              className="w-full jammie-btn bg-[#D7192F] text-[#FFF4E2] font-sofia text-3xl font-black tracking-wider uppercase py-4 mt-2"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-3">
                  <span className="font-jetbrains text-sm animate-pulse">ENTERING ARENA...</span>
                  <span className="animate-spin w-5 h-5 border-3 border-[#FFF4E2] rounded-full border-t-transparent"></span>
                </div>
              ) : (
                <>
                  🔥 JOIN ARENA & GET ROASTED →
                </>
              )}
            </button>
          </div>
        )}

        {/* === SCREEN 2: LIVE ROAST ARENA === */}
        {step === 2 && userBrand && (
          <div className="space-y-6">
            {/* === YOUR BRAND ROAST TICKET === */}
            <div className="jammie-card p-5 relative">
              {/* Yellow top banner */}
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#FDE047] text-[#1E1412] border-3 border-[#1E1412] px-4 py-1.5 font-jetbrains text-[11px] font-extrabold uppercase rotate-[-1deg] shadow-[3px_3px_0px_#1E1412]">
                🎤 ROUND 1 · YOUR BRAND ROASTED
              </div>

              <div className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 bg-[#D7192F] rounded-xl flex items-center justify-center font-bold text-3xl text-[#FFF4E2] flex-shrink-0 shadow-[4px_4px_0px_#1E1412]">
                    {userBrand.name.charAt(0)}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-sofia text-3xl font-black uppercase text-[#1E1412] mb-3">
                      {userBrand.name}
                    </h3>
                    {/* Speech bubble roast */}
                    <div className="roast-bubble font-hanken text-base font-medium leading-relaxed text-[#1E1412]">
                      "{userBrand.roast}"
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* === LIVE ARENA FEED === */}
            <div className="jammie-card p-5">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-sofia text-2xl font-black uppercase text-[#1E1412] flex items-center gap-2">
                  🏟️ LIVE ARENA — OTHER BRANDS JOINING
                </h2>
                <span className="font-jetbrains text-[10px] text-[#1E1412]/60 uppercase">REAL-TIME ROASTS</span>
              </div>

              <div className="space-y-3" role="feed" aria-live="polite">
                {arenaFeed.map((brand, index) => (
                  <div
                    key={brand.id || brand.ref_code || index}
                    className={`arena-card animate-slide-in-up ${brand.accent || ACCENT_CLASSES[index % ACCENT_CLASSES.length]}`}
                    style={{ animationDelay: `${index * 150}ms` }}
                  >
                    <div className="flex items-start gap-3">
                      {/* Brand initial with accent background */}
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-[#FFF4E2] flex-shrink-0 shadow-[2px_2px_0px_#1E1412] ${brand.accent || ACCENT_CLASSES[index % ACCENT_CLASSES.length]}`}>
                        {brand.name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <h4 className="font-sofia text-lg font-black uppercase text-[#1E1412] truncate">
                            {brand.name}
                          </h4>
                          {/* JUST JOINED blinking badge */}
                          <span className={`flex items-center gap-1 font-jetbrains text-[9px] font-extrabold uppercase animate-blink ${brand.accent || ACCENT_CLASSES[index % ACCENT_CLASSES.length]} px-2 py-0.5 rounded-full`}>
                            <span className="w-1.5 h-1.5 bg-[#D7192F] rounded-full"></span>
                            JUST JOINED
                          </span>
                        </div>
                        <p className="text-[#1E1412]/85 text-sm leading-snug font-medium">
                          "{brand.roast}"
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                {arenaFeed.length === 0 && (
                  <div className="text-center py-6 text-[#1E1412]/50 font-jetbrains text-sm">
                    Waiting for brands to enter the Arena...
                  </div>
                )}
                {arenaFeed.length > 0 && arenaFeed.length < (ARENA_FALLBACK_BRANDS.length + 2) && (
                  <div className="text-center py-3">
                    <div className="inline-flex items-center gap-2 text-[#1E1412]/60 font-jetbrains text-xs">
                      <span className="w-3 h-3 border-2 border-[#1E1412] rounded-full border-t-transparent animate-spin"></span>
                      More brands joining the Arena...
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-5 space-y-3">
                {/* Secondary: Throw Another Brand In */}
                <button
                  onClick={handleRoastAnother}
                  className="w-full jammie-btn bg-white text-[#1E1412] border-2 border-[#1E1412] py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider hover:bg-[#FDE047] transition-colors"
                >
                  + Throw Another Brand In
                </button>

                {/* Primary: Lock In My Collab Match - Pulsing */}
                <button
                  onClick={handleFindMatch}
                  disabled={scanning}
                  className="w-full jammie-btn bg-gradient-to-r from-[#F28C1B] to-[#D7192F] text-white py-4 font-sofia text-xl tracking-wider uppercase relative overflow-hidden animate-pulse-glow"
                >
                  {scanning ? (
                    <div className="flex items-center justify-center gap-3">
                      <Search size={20} className="animate-spin" />
                      <span className="font-jetbrains text-sm">SCANNING ARENA ROASTS...</span>
                    </div>
                  ) : (
                    <>
                      <span className="relative z-10">⚡ LOCK IN MY COLLAB MATCH →</span>
                      <Zap size={20} className="relative z-10 animate-bounce" />
                      <span
                        className="absolute inset-0 bg-white/20 animate-ping"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === SCREEN 3: MATCH REVEAL & COLLAB POSTER === */}
        {step === 2 && showMatch && result && (
          <div className="space-y-6 animate-fade-in">
            {/* === MATCH LOCKUP === */}
            <div className="jammie-card p-5">
              <h2 className="font-sofia text-2xl font-black uppercase text-center text-[#1E1412] mb-5 tracking-tight">
                THE MATCH LOCKUP
              </h2>

              <div className="flex flex-col sm:flex-row gap-3 mb-5">
                {/* Brand 1 Roast */}
                <div className="flex-1 p-4 border-2 border-[#1E1412] bg-[#FFFDF8] rounded-xl shadow-[4px_4px_0px_#1E1412] relative">
                  <div className="absolute -top-2 left-4 bg-[#D7192F] text-[#FFF4E2] border-2 border-[#1E1412] px-3 py-0.5 font-jetbrains text-[9px] font-extrabold uppercase rotate-[-2deg]">
                    ARENA ROAST
                  </div>
                  <p className="font-sofia text-lg font-black uppercase text-[#1E1412] mb-2 pt-3">{result.brand_a}</p>
                  <p className="text-[#1E1412] font-medium leading-relaxed">"{result.roast_a}"</p>
                </div>

                {/* VS Divider */}
                <div className="flex items-center justify-center px-2 sm:px-4">
                  <div className="bg-[#1E1412] text-[#FDE047] jammie-pill px-4 py-2 font-jetbrains text-xs font-extrabold uppercase rotate-6 shadow-[3px_3px_0px_#1E1412]">
                    ×
                  </div>
                </div>

                {/* Brand 2 Roast */}
                <div className="flex-1 p-4 border-2 border-[#1E1412] bg-[#FFFDF8] rounded-xl shadow-[4px_4px_0px_#1E1412] relative">
                  <div className="absolute -top-2 left-4 bg-[#F28C1B] text-[#1E1412] border-2 border-[#1E1412] px-3 py-0.5 font-jetbrains text-[9px] font-extrabold uppercase rotate-[2deg]">
                    MATCHED ROAST
                  </div>
                  <p className="font-sofia text-lg font-black uppercase text-[#1E1412] mb-2 pt-3">{result.brand_b}</p>
                  <p className="text-[#1E1412] font-medium leading-relaxed">"{result.roast_b}"</p>
                </div>
              </div>
            </div>

            {/* === FINAL COLLAB MAGAZINE POSTER === */}
            <div
              id="collab-share-card"
              ref={collabCardRef}
              className="collab-poster"
            >
              {/* Header Bar */}
              <div className="bg-[#1E1412] text-[#FDE047] py-3 px-6 flex justify-between items-center border-b-2 border-dashed border-[#1E1412]/30">
                <span className="font-jetbrains text-xs font-extrabold uppercase tracking-widest">JAMMIE COLLAB DROP · ISSUE #01</span>
                <span className="font-jetbrains text-[10px] font-extrabold opacity-80">EDITORIAL</span>
              </div>

              <div className="p-7 text-center">
                {/* Brand Lockup */}
                <h3 className="font-sofia text-4xl sm:text-5xl font-black uppercase leading-none text-[#1E1412] mb-5 tracking-tight break-words">
                  {result.brand_a}<br/>
                  <span className="text-[#D7192F] text-3xl">×</span><br/>
                  {result.brand_b}
                </h3>

                {/* Peer Tier Badge */}
                <div className="inline-block bg-[#D7192F] text-[#FFF4E2] jammie-pill px-4 py-1.5 font-jetbrains text-xs font-extrabold uppercase mb-6">
                  Peer Tier Match · ₹0 CAC
                </div>

                {/* Campaign Headline Box */}
                <div className="bg-[#FDE047] border-2 border-[#1E1412] p-5 rounded-xl shadow-[4px_4px_0px_#1E1412] mb-6">
                  <h4 className="font-sofia text-3xl font-black uppercase text-[#1E1412] mb-2 leading-none tracking-tight">
                    {result.collab_title}
                  </h4>
                  <p className="text-[#1E1412] italic font-bold text-sm sm:text-base opacity-90">
                    "{result.collab_tagline}"
                  </p>
                </div>

                {/* Campaign Concept */}
                <p className="text-base leading-snug text-[#1E1412] font-medium mb-7 px-2 font-hanken">
                  {result.collab_concept}
                </p>

                {/* Why It Works Box */}
                <div className="bg-white border-2 border-[#1E1412] p-4 rounded-xl text-left relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-[#1E1412] text-[#FDE047] px-3 py-0.5 font-jetbrains text-[9px] font-extrabold uppercase">
                    WHY THIS PAIRING SLAPS
                  </div>
                  <p className="text-sm leading-relaxed text-[#1E1412] mt-2 font-medium italic font-hanken">
                    {result.why_it_works}
                  </p>
                </div>
              </div>

              {/* Footer Watermark */}
              <div className="bg-[#1E1412]/5 py-4 border-t-2 border-[#1E1412] border-dashed text-center">
                <p className="font-jetbrains text-[10px] font-extrabold text-[#FDE047] uppercase tracking-tighter">
                  🍓 Cooked up on Jammie AI · collabchaos.jammie.ai
                </p>
              </div>
            </div>

            {/* === SHARE & WAITLIST ACTIONS === */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={handleDownload}
                className="jammie-btn bg-[#1E1412] text-[#FDE047] py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider"
              >
                <Download size={16} /> Save Story PNG
              </button>

              <button
                onClick={handleWhatsAppShare}
                className="jammie-btn bg-[#25D366] text-white py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider"
              >
                <Share2 size={16} /> WhatsApp
              </button>

              <button
                onClick={handleLinkedInShare}
                className="jammie-btn bg-[#0A66C2] text-white py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider"
              >
                <Share2 size={16} /> LinkedIn
              </button>
            </div>

            {/* Jammie Priority Waitlist */}
            <div className="jammie-card bg-[#FFFDF8] p-5 border-3 border-[#3A1B4A]">
              <h3 className="font-sofia text-2xl font-black uppercase mb-4 tracking-tight text-[#3A1B4A]">JAMMIE PRIORITY WAITLIST</h3>

              <div className="flex items-center justify-between mb-4 bg-[#FFFDF8] p-3 border-2 border-[#1E1412] rounded-xl">
                <p className="font-jetbrains text-sm text-[#1E1412] font-extrabold">
                  Queue Position: <span className="text-[#D7192F]">#{result.queue_position}</span>
                </p>
                <button
                  onClick={handleCopyLink}
                  className="bg-white border-2 border-[#1E1412] px-3 py-1 rounded-lg font-sofia text-xs font-extrabold uppercase hover:bg-[#FDE047] transition-colors flex items-center gap-1 shadow-[2px_2px_0px_#1E1412]"
                >
                  <Link2 size={12} /> Copy Link
                </button>
              </div>

              <p className="text-xs font-extrabold uppercase text-[#1E1412]/70 mb-4 flex items-center gap-2 justify-center">
                <Sparkles size={14} className="text-[#D7192F]" /> Refer 1 peer founder → Jump +50 spots
              </p>

              <div className="h-6 w-full border-[3px] border-[#1E1412] bg-white mb-5 overflow-hidden rounded-full p-1 shadow-[inset_2px_2px_4px_rgba(0,0,0,0.1)]">
                <div className="h-full bg-gradient-to-r from-[#3A1B4A] to-[#D7192F] rounded-full border-r-2 border-[#1E1412] shadow-[2px_0px_0px_rgba(0,0,0,0.2)]" style={{ width: '65%' }}></div>
              </div>

              <button
                onClick={handleWaitlistClick}
                className="w-full jammie-btn bg-gradient-to-r from-[#3A1B4A] to-[#D7192F] text-[#FDE047] font-sofia text-2xl tracking-wide uppercase py-4"
              >
                Join Jammie's Waitlist
              </button>
            </div>

            <button
              onClick={resetGame}
              className="w-full py-4 font-jetbrains text-xs font-extrabold uppercase tracking-widest text-[#1E1412]/60 hover:text-[#1E1412] transition-colors flex items-center justify-center gap-2"
            >
              <ArrowLeft size={16} /> Play Another Brand
            </button>
          </div>
        )}
      </main>
    </div>
  );
}