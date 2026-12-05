import { useState, useEffect, useRef } from "react";
import { getPost, roastHandle, createCollabPost, unlockCollabPost } from "./api";
import { Download, Share2, Link2, ArrowLeft, Sparkles, Zap, Send, Check } from "lucide-react";
import html2canvas from "html2canvas";

// ─── Utility: Deep link helpers ───
const getPostIdFromUrl = () => {
  const params = new URLSearchParams(window.location.search);
  return params.get("post");
};

const getRefCodeFromUrl = () => {
  const params = new URLSearchParams(window.location.search);
  return params.get("ref");
};

const updateUrlWithPost = (postId, refCode) => {
  const url = new URL(window.location.href);
  url.searchParams.set("post", postId);
  if (refCode) url.searchParams.set("ref", refCode);
  window.history.replaceState({}, "", url);
};

const clearUrl = () => {
  window.history.replaceState({}, "", window.location.pathname);
};

// ─── Step 0: Viral Referral Landing Data ───
const VIRAL_FALLBACK = {
  post_id: "viral123",
  ref_code: "viral123",
  kind: "collab",
  brand_a_name: "Mazo",
  brand_b_name: "Celénor",
  collab_title: "Glow & Garment",
  collab_tagline: "Dress the skin. Wear the glow.",
  collab_caption: "When your kurta matches your skincare routine ✨ Mazo's breathable linens meet Celénor's barrier-boosting serum. Because what touches your skin matters as much as what you put on it.",
  why_it_works: "Both audiences ritualize self-expression — one through fabric, one through routine. Same customer, adjacent moments.",
  audience_match_reason: "Mazo (Indo-Western) and Celénor (Skincare) operate in completely different categories — zero customer overlap. Yet they share the exact same buyer: cultural fusion lovers who want tradition with a modern twist, who also are ingredient-conscious routine builders who treat skincare as self-care ritual.",
  unlocked: 1,
};

// ─── Curated Instagram Handles for Sample Pills ───
const SAMPLE_HANDLES = [
  { handle: "@mazo.in", label: "👗 Mazo", className: "bg-[#FFE4E6] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill" },
  { handle: "@celenor.skin", label: "✨ Celénor", className: "bg-[#FEF08A] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill" },
  { handle: "@beancraft.coffee", label: "☕ BeanCraft", className: "bg-[#E0E7FF] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill" },
  { handle: "@scrubsy.body", label: "🛁 Scrubsy", className: "bg-[#F3E8FF] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill" },
  { handle: "@thedailyplanner.co", label: "📓 Daily Planner", className: "bg-[#FFF7ED] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill" },
  { handle: "@paperink.stationery", label: "✍️ Paper & Ink", className: "bg-[#F0FDF4] border-2 border-[#1E1412] rounded-full px-3.5 py-1.5 font-jetbrains text-xs font-extrabold shadow-[2px_2px_0px_#1E1412] jammie-pill" },
];

const ACCENT_CLASSES = ["accent-marmalade", "accent-mint", "accent-lavender", "accent-strawberry", "accent-yellow", "accent-blackcurrant"];

function getRandomAccent(exclude = []) {
  const available = ACCENT_CLASSES.filter(c => !exclude.includes(c));
  return available[Math.floor(Math.random() * available.length)] || ACCENT_CLASSES[0];
}

// ─── Main App Component ───
export default function App() {
  const [step, setStep] = useState(0); // 0=landing, 1=brand A handle, 2=brand B handle, 3=match check, 4=locked collab, 5=unlocked collab
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [brandA, setBrandA] = useState(null);
  const [brandB, setBrandB] = useState(null);
  const [collabPost, setCollabPost] = useState(null);
  const [unlocked, setUnlocked] = useState(false);
  const [handleInput, setHandleInput] = useState("");
  const [refBy, setRefBy] = useState("");
  const [referralCount, setReferralCount] = useState(0);
  const [showShareSheet, setShowShareSheet] = useState(false);

  const collabCardRef = useRef(null);
  const landingLoaded = useRef(false);

  // ─── Step 0: Check for shared post on load ───
  useEffect(() => {
    const postId = getPostIdFromUrl();
    const refCode = getRefCodeFromUrl();

    if (postId && !landingLoaded.current) {
      landingLoaded.current = true;
      loadSharedPost(postId, refCode);
    } else if (!postId) {
      // No shared post - start at Step 1
      setStep(1);
    }

    if (refCode) setRefBy(refCode);
  }, []);

  // ─── Load Shared Post (Step 0) ───
  const loadSharedPost = async (postId, refCode) => {
    setLoading(true);
    try {
      const data = await getPost(postId);
      if (data && data.kind === "collab" && data.unlocked === 1) {
        // Fully unlocked collab - show full poster
        setCollabPost(data);
        setUnlocked(true);
        setStep(5);
      } else if (data && data.kind === "collab" && data.unlocked === 0) {
        // Locked collab - show Step 4 (referral gate)
        setCollabPost(data);
        setUnlocked(false);
        setStep(4);
      } else if (data && data.kind === "roast") {
        // Single roast - show it as Step 1 entry point
        setBrandA(data);
        setStep(1);
      } else {
        // Fallback to viral demo
        setCollabPost(VIRAL_FALLBACK);
        setUnlocked(true);
        setStep(5);
      }
    } catch (e) {
      console.error("Failed to load shared post:", e);
      setCollabPost(VIRAL_FALLBACK);
      setUnlocked(true);
      setStep(5);
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 1: Company A enters Instagram handle ───
  const handleBrandARoast = async () => {
    const handle = handleInput.trim();
    if (!handle) { setError("Enter an Instagram handle"); return; }
    setLoading(true); setError("");

    try {
      const data = await roastHandle(handle);
      setBrandA(data);
      setHandleInput("");
      setStep(2);
      // Store ref_code for referral tracking
      updateUrlWithPost(data.post_id, data.ref_code);
    } catch (e) {
      setError(e.message || "Failed to roast. Try another handle.");
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 2: Company B enters Instagram handle ───
  const handleBrandBRoast = async () => {
    const handle = handleInput.trim();
    if (!handle) { setError("Enter an Instagram handle"); return; }
    setLoading(true); setError("");

    try {
      const data = await roastHandle(handle);
      setBrandB(data);
      setHandleInput("");
      setStep(3);
    } catch (e) {
      setError(e.message || "Failed to roast. Try another handle.");
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 3: Check Audience Match & Create Collab ───
  const handleCheckMatch = async () => {
    if (!brandA || !brandB) return;
    setLoading(true);

    try {
      const data = await createCollabPost(brandA.instagram_handle, brandB.instagram_handle);
      setCollabPost(data);
      setUnlocked(false);
      setStep(4);
      updateUrlWithPost(data.post_id, data.ref_code);
    } catch (e) {
      setError(e.message || "Failed to create collab. Try again.");
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 4: Unlock via WhatsApp Share ───
  const handleUnlock = async () => {
    if (!collabPost) return;
    setLoading(true);

    // Mark as unlocked in backend
    try {
      await unlockCollabPost(collabPost.post_id);
    } catch (e) {
      console.warn("Unlock tracking failed:", e);
    }

    // Also share to WhatsApp
    const shareText = encodeURIComponent(
      `I just cooked a collab between ${brandA.brand_name} and ${brandB.brand_name}! 🍓\n\n"${collabPost.collab_title}"\n\nSee it here: ${window.location.origin}/?post=${collabPost.post_id}&ref=${collabPost.ref_code}`
    );
    window.open(`https://wa.me/?text=${shareText}`, "_blank");

    // Update local state
    setCollabPost({ ...collabPost, unlocked: 1 });
    setUnlocked(true);
    setStep(5);
    setLoading(false);
  };

  // ─── Handle Manual Unlock (for testing) ───
  const handleManualUnlock = async () => {
    if (!collabPost) return;
    setLoading(true);
    try {
      await unlockCollabPost(collabPost.post_id);
      setCollabPost({ ...collabPost, unlocked: 1 });
      setUnlocked(true);
      setStep(5);
    } catch (e) {
      setError("Failed to unlock. Try again.");
    } finally {
      setLoading(false);
    }
  };

  // ─── Reset Flow ───
  const resetFlow = () => {
    setStep(1);
    setBrandA(null);
    setBrandB(null);
    setCollabPost(null);
    setUnlocked(false);
    setHandleInput("");
    setError("");
    setReferralCount(0);
    clearUrl();
  };

  // ─── Share Actions ───
  const handleDownload = async () => {
    if (!collabCardRef.current || !collabPost) return;
    try {
      const canvas = await html2canvas(collabCardRef.current, {
        scale: 2,
        backgroundColor: "#FFF4E2",
        logging: false,
        useCORS: true,
      });
      const link = document.createElement("a");
      const brandName = collabPost.brand_a_name || collabPost.brand_name || "collab";
      link.download = `jammie-collab-${brandName.toLowerCase().replace(/\s+/g, "-")}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (e) {
      console.error("Download failed:", e);
    }
  };

  const handleWhatsAppShare = () => {
    if (!collabPost) return;
    const shareText = encodeURIComponent(
      `I just cooked a collab between ${brandA?.brand_name || "Brand A"} and ${brandB?.brand_name || "Brand B"}! 🍓\n\n"${collabPost.collab_title}"\n\nSee it here: ${window.location.origin}/?post=${collabPost.post_id}&ref=${collabPost.ref_code}`
    );
    window.open(`https://wa.me/?text=${shareText}`, "_blank");
  };

  const handleLinkedInShare = () => {
    if (!collabPost) return;
    const shareUrl = `${window.location.origin}/?post=${collabPost.post_id}&ref=${collabPost.ref_code}`;
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`, "_blank");
  };

  const handleCopyLink = () => {
    if (!collabPost) return;
    const shareUrl = `${window.location.origin}/?post=${collabPost.post_id}&ref=${collabPost.ref_code}`;
    navigator.clipboard.writeText(shareUrl);
    alert("Link copied!");
  };

  // ─── Render Step 0: Viral Referral Landing ───
  const renderLanding = () => (
    <div className="min-h-screen max-w-[520px] mx-auto animate-fade-in">
      <div className="w-full bg-[#1E1412] py-2 border-b-[3px] border-[#1E1412] overflow-hidden">
        <div className="marquee-track font-jetbrains text-[#FDE047] text-[11px] font-extrabold uppercase tracking-widest">
          <span className="whitespace-nowrap px-4 flex items-center gap-4">
            🍓 JAMMIE AI · FRESH D2C COLLABS DAILY ✦ ZERO SIGN-UP ✦ PEER-TIER MATCHES ✦
          </span>
          <span className="whitespace-nowrap px-4 flex items-center gap-4">
            🍓 JAMMIE AI · FRESH D2C COLLABS DAILY ✦ ZERO SIGN-UP ✦ PEER-TIER MATCHES ✦
          </span>
        </div>
      </div>

      <main className="px-4 pb-12 pt-6">
        {/* Shared Collab Card Preview */}
        {collabPost && collabPost.kind === "collab" && (
          <div className="collab-poster mb-6 animate-slide-in-up">
            <div className="bg-[#1E1412] text-[#FDE047] py-3 px-6 flex justify-between items-center border-b-2 border-dashed border-[#1E1412]/30">
              <span className="font-jetbrains text-xs font-extrabold uppercase tracking-widest">JAMMIE COLLAB DROP · ISSUE #01</span>
              <span className="font-jetbrains text-[10px] font-extrabold opacity-80">SHARED</span>
            </div>

            <div className="p-7 text-center">
              <h3 className="font-sofia text-4xl sm:text-5xl font-black uppercase leading-none text-[#1E1412] mb-5 tracking-tight break-words">
                {collabPost.brand_a_name}<br/>
                <span className="text-[#D7192F] text-3xl">×</span><br/>
                {collabPost.brand_b_name}
              </h3>

              <div className="inline-block bg-[#D7192F] text-[#FFF4E2] jammie-pill px-4 py-1.5 font-jetbrains text-xs font-extrabold uppercase mb-6">
                Peer Tier Match · ₹0 CAC
              </div>

              <div className="bg-[#FDE047] border-2 border-[#1E1412] p-5 rounded-xl shadow-[4px_4px_0px_#1E1412] mb-6">
                <h4 className="font-sofia text-3xl font-black uppercase text-[#1E1412] mb-2 leading-none tracking-tight">
                  {collabPost.collab_title}
                </h4>
                <p className="text-[#1E1412] italic font-bold text-sm sm:text-base opacity-90">
                  "{collabPost.collab_tagline}"
                </p>
              </div>

              {unlocked && (
                <>
                  <p className="text-base leading-snug text-[#1E1412] font-medium mb-7 px-2 font-hanken">
                    {collabPost.collab_caption}
                  </p>
                  <div className="bg-white border-2 border-[#1E1412] p-4 rounded-xl text-left relative overflow-hidden">
                    <div className="absolute top-0 right-0 bg-[#1E1412] text-[#FDE047] px-3 py-0.5 font-jetbrains text-[9px] font-extrabold uppercase">
                      WHY THIS PAIRING SLAPS
                    </div>
                    <p className="text-sm leading-relaxed text-[#1E1412] mt-2 font-medium italic font-hanken">
                      {collabPost.why_it_works}
                    </p>
                  </div>
                </>
              )}

              {!unlocked && (
                <div className="text-center py-8">
                  <div className="w-16 h-16 mx-auto mb-4 bg-[#1E1412]/10 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-[#1E1412]/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <p className="font-sofia text-2xl font-black uppercase text-[#1E1412] mb-2">COLLAB LOCKED</p>
                  <p className="text-[#1E1412]/70 mb-6 max-w-xs mx-auto">
                    This peer-tier collab is locked. Share to WhatsApp to unlock the full poster.
                  </p>
                </div>
              )}
            </div>

            <div className="bg-[#1E1412]/5 py-4 border-t-2 border-[#1E1412] border-dashed text-center">
              <p className="font-jetbrains text-[10px] font-extrabold text-[#FDE047] uppercase tracking-tighter">
                🍓 Cooked up on Jammie AI · collabchaos.jammie.ai
              </p>
            </div>
          </div>
        )}

        {/* Shared Roast Card Preview */}
        {collabPost && collabPost.kind === "roast" && (
          <div className="jammie-card p-6 mb-6 animate-slide-in-up">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#FDE047] text-[#1E1412] border-3 border-[#1E1412] px-4 py-1.5 font-jetbrains text-[11px] font-extrabold uppercase rotate-[-1deg] shadow-[3px_3px_0px_#1E1412]">
              🎤 SHARED ROAST
            </div>
            <div className="pt-6">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 bg-[#D7192F] rounded-xl flex items-center justify-center font-bold text-3xl text-[#FFF4E2] flex-shrink-0 shadow-[4px_4px_0px_#1E1412]">
                  {collabPost.brand_name?.charAt(0)}
                </div>
                <div className="flex-1">
                  <h3 className="font-sofia text-3xl font-black uppercase text-[#1E1412] mb-3">
                    {collabPost.brand_name}
                  </h3>
                  <div className="roast-bubble font-hanken text-base font-medium leading-relaxed text-[#1E1412]">
                    "{collabPost.roast_title}"
                  </div>
                  {(collabPost.roast_lines || []).map((line, i) => (
                    <div key={i} className="roast-bubble font-hanken text-base font-medium leading-relaxed text-[#1E1412] mt-2">
                      {line}
                    </div>
                  ))}
                  <p className="text-sm text-[#1E1412]/60 italic mt-3 font-hanken">
                    Audience: {collabPost.audience_vibe}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CTA to Start Own Flow */}
        <div className="jammie-card p-6 text-center animate-fade-in" style={{ animationDelay: "200ms" }}>
          <div className="bg-[#86EFAC] text-[#1E1412] border-2 border-[#1E1412] rounded-full px-4 py-1 font-jetbrains text-[11px] font-extrabold uppercase -rotate-2 inline-block shadow-[2px_2px_0px_#1E1412] mb-4">
            ✦ D2C FOUNDER PARTY GAME ✦
          </div>

          <h1 className="font-sofia font-black uppercase text-[48px] sm:text-[58px] leading-[0.92] text-[#1E1412] mb-4">
            <div>WANT YOUR</div>
            <div>
              <span className="bg-[#FDE047] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block -rotate-1 shadow-[3px_3px_0px_#1E1412] mr-2">OWN</span> ROAST?
            </div>
            <div>DROP A{" "}
              <span className="bg-[#D7192F] text-[#FFF4E2] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block rotate-1 shadow-[3px_3px_0px_#1E1412]">COLLAB.</span>
            </div>
          </h1>

          <p className="font-hanken text-[15px] font-semibold text-[#1E1412]/85 mt-4 leading-snug max-w-lg mx-auto">
            Enter your Instagram handle. Get roasted. Invite a peer brand. Unlock an unexpected collab poster.
          </p>

          <button
            onClick={() => { setStep(1); clearUrl(); }}
            className="w-full jammie-btn bg-[#D7192F] text-[#FFF4E2] font-sofia text-2xl font-black tracking-wider uppercase py-4 mt-6"
          >
            🔥 START MY ROAST →
          </button>
        </div>
      </main>
    </div>
  );

  // ─── Render Step 1: Company A Handle Input ───
  const renderStep1 = () => (
    <div className="min-h-screen max-w-[520px] mx-auto">
      <div className="w-full bg-[#1E1412] py-2 border-b-[3px] border-[#1E1412] overflow-hidden">
        <div className="marquee-track font-jetbrains text-[#FDE047] text-[11px] font-extrabold uppercase tracking-widest">
          <span className="whitespace-nowrap px-4 flex items-center gap-4">
            🍓 JAMMIE AI · ENTER INSTAGRAM HANDLE ✦ INSTANT ROAST ✦ PEER-TIER COLLABS ✦
          </span>
          <span className="whitespace-nowrap px-4 flex items-center gap-4">
            🍓 JAMMIE AI · ENTER INSTAGRAM HANDLE ✦ INSTANT ROAST ✦ PEER-TIER COLLABS ✦
          </span>
        </div>
      </div>

      <main className="px-4 pb-12 pt-4">
        <header className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2 bg-[#D7192F] text-[#FFF4E2] border-[2.5px] border-[#1E1412] rounded-full px-3.5 py-1.5 shadow-[3px_3px_0px_#1E1412]">
            <span className="font-sofia text-xl tracking-wide uppercase">🍓 JAMMIE</span>
            <span className="font-jetbrains text-[10px] font-extrabold opacity-90">COLLAB CHAOS</span>
          </div>
          <div className="bg-[#FDE047] text-[#1E1412] border-[2.5px] border-[#1E1412] rounded-full px-3 py-1.5 shadow-[3px_3px_0px_#1E1412] font-jetbrains text-xs font-extrabold whitespace-nowrap">
            STEP 1 OF 4
          </div>
        </header>

        {refBy && (
          <div className="mb-6 p-3 bg-[#F28C1B] text-[#1E1412] font-sofia text-sm uppercase border-2 border-[#1E1412] rounded-xl shadow-[4px_4px_0px_#1E1412] text-center font-extrabold jammie-card-sm">
            Challenged by a fellow founder — drop your Instagram handle below
          </div>
        )}

        <div className="jammie-card p-6 sm:p-7 animate-fade-in">
          <div className="bg-[#86EFAC] text-[#1E1412] border-2 border-[#1E1412] rounded-full px-3 py-0.5 font-jetbrains text-[11px] font-extrabold uppercase -rotate-2 inline-block shadow-[2px_2px_0px_#1E1412] mb-4">
            ✦ COMPANY A ENTERS ARENA ✦
          </div>

          <h1 className="font-sofia font-black uppercase text-[48px] sm:text-[58px] leading-[0.92] text-[#1E1412] mb-4">
            <div>DROP YOUR</div>
            <div>
              <span className="bg-[#FDE047] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block -rotate-1 shadow-[3px_3px_0px_#1E1412] mr-2">INSTA</span> HANDLE
            </div>
            <div>GET{" "}
              <span className="bg-[#D7192F] text-[#FFF4E2] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block rotate-1 shadow-[3px_3px_0px_#1E1412]">ROASTED.</span>
            </div>
          </h1>

          <p className="font-hanken text-[15px] font-semibold text-[#1E1412]/85 mt-4 leading-snug">
            We'll analyze your audience vibe and serve a brutally honest roast of your customer habits.
          </p>

          <input
            type="text"
            placeholder="@yourbrand"
            className="jammie-input mt-6 mb-4 text-center text-lg"
            value={handleInput}
            onChange={(e) => setHandleInput(e.target.value.replace(/[^a-zA-Z0-9_.@]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && handleBrandARoast()}
            autoFocus
          />

          <p className="font-jetbrains text-[11px] font-extrabold uppercase text-[#1E1412]/60 mb-2 text-center">OR TAP A SAMPLE BRAND:</p>
          <div className="flex flex-wrap gap-2 justify-center mb-6">
            {SAMPLE_HANDLES.map(({ handle, label, className }) => (
              <button
                key={handle}
                onClick={() => { setHandleInput(handle); handleBrandARoast(); }}
                className={className}
              >
                {label}
              </button>
            ))}
          </div>

          {error && (
            <p className="text-center text-[#D7192F] font-jetbrains text-sm mb-4 animate-blink" role="alert">
              {error}
            </p>
          )}

          <button
            onClick={handleBrandARoast}
            disabled={loading || !handleInput.trim()}
            className="w-full jammie-btn bg-[#D7192F] text-[#FFF4E2] font-sofia text-2xl font-black tracking-wider uppercase py-4"
          >
            {loading ? (
              <div className="flex items-center justify-center gap-3">
                <span className="font-jetbrains text-sm animate-pulse">ROASTING...</span>
                <span className="animate-spin w-5 h-5 border-3 border-[#FFF4E2] rounded-full border-t-transparent"></span>
              </div>
            ) : (
              "🔥 GET ROASTED →"
            )}
          </button>
        </div>
      </main>
    </div>
  );

  // ─── Render Step 2: Show Brand A Roast + Company B Input ───
  const renderStep2 = () => {
    if (!brandA) return null;
    const accent = getRandomAccent();

    return (
      <div className="min-h-screen max-w-[520px] mx-auto">
        <div className="w-full bg-[#1E1412] py-2 border-b-[3px] border-[#1E1412] overflow-hidden">
          <div className="marquee-track font-jetbrains text-[#FDE047] text-[11px] font-extrabold uppercase tracking-widest">
            <span className="whitespace-nowrap px-4 flex items-center gap-4">
              🍓 JAMMIE AI · BRAND A ROASTED ✦ NOW INVITE A PEER BRAND ✦
            </span>
            <span className="whitespace-nowrap px-4 flex items-center gap-4">
              🍓 JAMMIE AI · BRAND A ROASTED ✦ NOW INVITE A PEER BRAND ✦
            </span>
          </div>
        </div>

        <main className="px-4 pb-12 pt-4">
          <header className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 bg-[#D7192F] text-[#FFF4E2] border-[2.5px] border-[#1E1412] rounded-full px-3.5 py-1.5 shadow-[3px_3px_0px_#1E1412]">
              <span className="font-sofia text-xl tracking-wide uppercase">🍓 JAMMIE</span>
              <span className="font-jetbrains text-[10px] font-extrabold opacity-90">COLLAB CHAOS</span>
            </div>
            <div className="bg-[#FDE047] text-[#1E1412] border-[2.5px] border-[#1E1412] rounded-full px-3 py-1.5 shadow-[3px_3px_0px_#1E1412] font-jetbrains text-xs font-extrabold whitespace-nowrap">
              STEP 2 OF 4
            </div>
          </header>

          {/* Brand A Roast Ticket */}
          <div className="jammie-card p-5 relative mb-6 animate-slide-in-up">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#FDE047] text-[#1E1412] border-3 border-[#1E1412] px-4 py-1.5 font-jetbrains text-[11px] font-extrabold uppercase rotate-[-1deg] shadow-[3px_3px_0px_#1E1412]">
              🎤 ROUND 1 · BRAND A ROASTED
            </div>

            <div className="pt-6">
              <div className="flex items-start gap-4">
                <div className={`w-16 h-16 rounded-xl flex items-center justify-center font-bold text-3xl text-[#FFF4E2] flex-shrink-0 shadow-[4px_4px_0px_#1E1412] ${accent}`}>
                  {brandA.brand_name.charAt(0)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <h3 className="font-sofia text-3xl font-black uppercase text-[#1E1412]">
                      {brandA.brand_name}
                    </h3>
                    <span className="jammie-pill bg-[#F28C1B] text-[#1E1412] font-jetbrains text-[9px] font-extrabold uppercase">
                      {brandA.category}
                    </span>
                  </div>
                  <div className="roast-bubble font-hanken text-base font-medium leading-relaxed text-[#1E1412]">
                    "{brandA.roast_title}"
                  </div>
                  {brandA.roast_lines.map((line, i) => (
                    <div key={i} className="roast-bubble font-hanken text-base font-medium leading-relaxed text-[#1E1412] mt-2">
                      {line}
                    </div>
                  ))}
                  <p className="text-sm text-[#1E1412]/60 italic mt-3 font-hanken">
                    Audience: {brandA.audience_vibe}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Company B Input */}
          <div className="jammie-card p-6 animate-fade-in" style={{ animationDelay: "150ms" }}>
            <div className="bg-[#86EFAC] text-[#1E1412] border-2 border-[#1E1412] rounded-full px-3 py-0.5 font-jetbrains text-[11px] font-extrabold uppercase -rotate-2 inline-block shadow-[2px_2px_0px_#1E1412] mb-4">
              ✦ COMPANY B ENTERS ARENA ✦
            </div>

            <h2 className="font-sofia font-black uppercase text-[40px] sm:text-[48px] leading-[0.95] text-[#1E1412] mb-4">
              <div>INVITE A</div>
              <div>
                <span className="bg-[#FDE047] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block -rotate-1 shadow-[3px_3px_0px_#1E1412] mr-2">PEER</span> BRAND
              </div>
              <div>TO{" "}
                <span className="bg-[#D7192F] text-[#FFF4E2] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block rotate-1 shadow-[3px_3px_0px_#1E1412]">JOIN.</span>
              </div>
            </h2>

            <p className="font-hanken text-[15px] font-semibold text-[#1E1412]/85 mt-3 leading-snug">
              Drop their Instagram handle. We'll roast them too and check if your audiences secretly match.
            </p>

            <input
              type="text"
              placeholder="@peerbrand"
              className="jammie-input mt-6 mb-4 text-center text-lg"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value.replace(/[^a-zA-Z0-9_.@]/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && handleBrandBRoast()}
              autoFocus
            />

            <p className="font-jetbrains text-[11px] font-extrabold uppercase text-[#1E1412]/60 mb-2 text-center">OR TAP A SAMPLE BRAND:</p>
            <div className="flex flex-wrap gap-2 justify-center mb-6">
              {SAMPLE_HANDLES.filter(h => h.handle !== brandA.instagram_handle).map(({ handle, label, className }) => (
                <button
                  key={handle}
                  onClick={() => { setHandleInput(handle); handleBrandBRoast(); }}
                  className={className}
                >
                  {label}
                </button>
              ))}
            </div>

            {error && (
              <p className="text-center text-[#D7192F] font-jetbrains text-sm mb-4 animate-blink" role="alert">
                {error}
              </p>
            )}

            <button
              onClick={handleBrandBRoast}
              disabled={loading || !handleInput.trim()}
              className="w-full jammie-btn bg-[#D7192F] text-[#FFF4E2] font-sofia text-2xl font-black tracking-wider uppercase py-4"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-3">
                  <span className="font-jetbrains text-sm animate-pulse">ROASTING...</span>
                  <span className="animate-spin w-5 h-5 border-3 border-[#FFF4E2] rounded-full border-t-transparent"></span>
                </div>
              ) : (
                "🔥 ROAST THEM TOO →"
              )}
            </button>
          </div>
        </main>
      </div>
    );
  };

  // ─── Render Step 3: Both Brands Roasted + Check Match ───
  const renderStep3 = () => {
    if (!brandA || !brandB) return null;

    return (
      <div className="min-h-screen max-w-[520px] mx-auto">
        <div className="w-full bg-[#1E1412] py-2 border-b-[3px] border-[#1E1412] overflow-hidden">
          <div className="marquee-track font-jetbrains text-[#FDE047] text-[11px] font-extrabold uppercase tracking-widest">
            <span className="whitespace-nowrap px-4 flex items-center gap-4">
              🍓 JAMMIE AI · BOTH BRANDS ROASTED ✦ CHECK AUDIENCE MATCH ✦
            </span>
            <span className="whitespace-nowrap px-4 flex items-center gap-4">
              🍓 JAMMIE AI · BOTH BRANDS ROASTED ✦ CHECK AUDIENCE MATCH ✦
            </span>
          </div>
        </div>

        <main className="px-4 pb-12 pt-4">
          <header className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 bg-[#D7192F] text-[#FFF4E2] border-[2.5px] border-[#1E1412] rounded-full px-3.5 py-1.5 shadow-[3px_3px_0px_#1E1412]">
              <span className="font-sofia text-xl tracking-wide uppercase">🍓 JAMMIE</span>
              <span className="font-jetbrains text-[10px] font-extrabold opacity-90">COLLAB CHAOS</span>
            </div>
            <div className="bg-[#FDE047] text-[#1E1412] border-[2.5px] border-[#1E1412] rounded-full px-3 py-1.5 shadow-[3px_3px_0px_#1E1412] font-jetbrains text-xs font-extrabold whitespace-nowrap">
              STEP 3 OF 4
            </div>
          </header>

          {/* Match Lockup */}
          <div className="jammie-card p-5 mb-6 animate-slide-in-up">
            <h2 className="font-sofia text-2xl font-black uppercase text-center text-[#1E1412] mb-5 tracking-tight">
              THE MATCH LOCKUP
            </h2>

            <div className="flex flex-col sm:flex-row gap-3 mb-5">
              {/* Brand A Roast */}
              <div className="flex-1 p-4 border-2 border-[#1E1412] bg-[#FFFDF8] rounded-xl shadow-[4px_4px_0px_#1E1412] relative">
                <div className="absolute -top-2 left-4 bg-[#D7192F] text-[#FFF4E2] border-2 border-[#1E1412] px-3 py-0.5 font-jetbrains text-[9px] font-extrabold uppercase rotate-[-2deg]">
                  BRAND A ROAST
                </div>
                <p className="font-sofia text-lg font-black uppercase text-[#1E1412] mb-2 pt-3">{brandA.brand_name}</p>
                <p className="text-[#1E1412] font-medium leading-relaxed">"{brandA.roast_title}"</p>
                {brandA.roast_lines.map((line, i) => (
                  <p key={i} className="text-[#1E1412] font-medium leading-relaxed mt-1 text-sm">"{line}"</p>
                ))}
              </div>

              {/* VS Divider */}
              <div className="flex items-center justify-center px-2 sm:px-4">
                <div className="bg-[#1E1412] text-[#FDE047] jammie-pill px-4 py-2 font-jetbrains text-xs font-extrabold uppercase rotate-6 shadow-[3px_3px_0px_#1E1412]">
                  ×
                </div>
              </div>

              {/* Brand B Roast */}
              <div className="flex-1 p-4 border-2 border-[#1E1412] bg-[#FFFDF8] rounded-xl shadow-[4px_4px_0px_#1E1412] relative">
                <div className="absolute -top-2 left-4 bg-[#F28C1B] text-[#1E1412] border-2 border-[#1E1412] px-3 py-0.5 font-jetbrains text-[9px] font-extrabold uppercase rotate-[2deg]">
                  BRAND B ROAST
                </div>
                <p className="font-sofia text-lg font-black uppercase text-[#1E1412] mb-2 pt-3">{brandB.brand_name}</p>
                <p className="text-[#1E1412] font-medium leading-relaxed">"{brandB.roast_title}"</p>
                {brandB.roast_lines.map((line, i) => (
                  <p key={i} className="text-[#1E1412] font-medium leading-relaxed mt-1 text-sm">"{line}"</p>
                ))}
              </div>
            </div>

            {/* Audience Match Preview */}
            <div className="bg-[#FDE047] border-2 border-[#1E1412] p-4 rounded-xl shadow-[4px_4px_0px_#1E1412]">
              <div className="flex items-center gap-2 mb-2">
                <Zap size={18} className="text-[#D7192F]" />
                <span className="font-sofia text-xl font-black uppercase text-[#1E1412]">AUDIENCE OVERLAP DETECTED</span>
              </div>
              <p className="text-sm text-[#1E1412]/80 font-hanken leading-relaxed">
                {brandA.brand_name} ({brandA.category}) and {brandB.brand_name} ({brandB.category}) operate in different categories.
                But their buyers? The same person. Different aisles, same cart.
              </p>
            </div>
          </div>

          {/* Check Match Button */}
          <div className="jammie-card p-6 animate-fade-in" style={{ animationDelay: "200ms" }}>
            <div className="bg-[#86EFAC] text-[#1E1412] border-2 border-[#1E1412] rounded-full px-3 py-0.5 font-jetbrains text-[11px] font-extrabold uppercase -rotate-2 inline-block shadow-[2px_2px_0px_#1E1412] mb-4">
              ✦ CHECK AUDIENCE MATCH ✦
            </div>

            <h2 className="font-sofia font-black uppercase text-[40px] sm:text-[48px] leading-[0.95] text-[#1E1412] mb-4 text-center">
              <div>SEE IF YOUR</div>
              <div>
                <span className="bg-[#FDE047] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block -rotate-1 shadow-[3px_3px_0px_#1E1412] mr-2">AUDIENCES</span> MATCH
              </div>
              <div>UNLOCK A{" "}
                <span className="bg-[#D7192F] text-[#FFF4E2] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block rotate-1 shadow-[3px_3px_0px_#1E1412]">COLLAB.</span>
              </div>
            </h2>

            <p className="font-hanken text-[15px] font-semibold text-[#1E1412]/85 mt-3 leading-snug text-center">
              We'll generate a custom peer-tier collab: title, tagline, caption, concept — and the strategic reason it works.
            </p>

            {error && (
              <p className="text-center text-[#D7192F] font-jetbrains text-sm mb-4 animate-blink" role="alert">
                {error}
              </p>
            )}

            <button
              onClick={handleCheckMatch}
              disabled={loading}
              className="w-full jammie-btn bg-gradient-to-r from-[#F28C1B] to-[#D7192F] text-white py-5 font-sofia text-2xl tracking-wider uppercase relative overflow-hidden animate-pulse-glow mt-4"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-3">
                  <Zap size={20} className="animate-spin" />
                  <span className="font-jetbrains text-sm">ANALYZING AUDIENCE OVERLAP...</span>
                </div>
              ) : (
                <>
                  <span className="relative z-10">⚡ CHECK MATCH & UNLOCK COLAB →</span>
                  <Zap size={24} className="relative z-10 animate-bounce" />
                  <span className="absolute inset-0 bg-white/20 animate-ping" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </main>
      </div>
    );
  };

  // ─── Render Step 4: Locked Collab + WhatsApp Gate ───
  const renderStep4 = () => {
    if (!collabPost || !brandA || !brandB) return null;

    return (
      <div className="min-h-screen max-w-[520px] mx-auto">
        <div className="w-full bg-[#1E1412] py-2 border-b-[3px] border-[#1E1412] overflow-hidden">
          <div className="marquee-track font-jetbrains text-[#FDE047] text-[11px] font-extrabold uppercase tracking-widest">
            <span className="whitespace-nowrap px-4 flex items-center gap-4">
              🍓 JAMMIE AI · COLAB GENERATED ✦ SHARE TO UNLOCK ✦
            </span>
            <span className="whitespace-nowrap px-4 flex items-center gap-4">
              🍓 JAMMIE AI · COLAB GENERATED ✦ SHARE TO UNLOCK ✦
            </span>
          </div>
        </div>

        <main className="px-4 pb-12 pt-4">
          <header className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 bg-[#D7192F] text-[#FFF4E2] border-[2.5px] border-[#1E1412] rounded-full px-3.5 py-1.5 shadow-[3px_3px_0px_#1E1412]">
              <span className="font-sofia text-xl tracking-wide uppercase">🍓 JAMMIE</span>
              <span className="font-jetbrains text-[10px] font-extrabold opacity-90">COLLAB CHAOS</span>
            </div>
            <div className="bg-[#FDE047] text-[#1E1412] border-[2.5px] border-[#1E1412] rounded-full px-3 py-1.5 shadow-[3px_3px_0px_#1E1412] font-jetbrains text-xs font-extrabold whitespace-nowrap">
              STEP 4 OF 4
            </div>
          </header>

          {/* Locked Collab Preview */}
          <div className="collab-poster mb-6 animate-slide-in-up relative">
            <div className="absolute inset-0 bg-white/60 backdrop-blur-sm rounded-xl flex items-center justify-center pointer-events-none">
              <div className="text-center p-4">
                <div className="w-20 h-20 mx-auto mb-4 bg-[#1E1412]/10 rounded-full flex items-center justify-center">
                  <svg className="w-10 h-10 text-[#1E1412]/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <p className="font-sofia text-3xl font-black uppercase text-[#1E1412] mb-2">LOCKED</p>
                <p className="text-[#1E1412]/70 mb-1">Share to WhatsApp to unlock</p>
                <p className="text-[#1E1412]/50 text-sm">the full collab poster</p>
              </div>
            </div>

            {/* Blurred collab content behind lock */}
            <div className="p-7 text-center" style={{ filter: "blur(8px)" }}>
              <h3 className="font-sofia text-4xl sm:text-5xl font-black uppercase leading-none text-[#1E1412] mb-5 tracking-tight break-words">
                {brandA.brand_name}<br/>
                <span className="text-[#D7192F] text-3xl">×</span><br/>
                {brandB.brand_name}
              </h3>
              <div className="inline-block bg-[#D7192F] text-[#FFF4E2] jammie-pill px-4 py-1.5 font-jetbrains text-xs font-extrabold uppercase mb-6">
                Peer Tier Match · ₹0 CAC
              </div>
              <div className="bg-[#FDE047] border-2 border-[#1E1412] p-5 rounded-xl shadow-[4px_4px_0px_#1E1412] mb-6">
                <h4 className="font-sofia text-3xl font-black uppercase text-[#1E1412] mb-2 leading-none tracking-tight">
                  {collabPost.collab_title}
                </h4>
                <p className="text-[#1E1412] italic font-bold text-sm sm:text-base opacity-90">
                  "{collabPost.collab_tagline}"
                </p>
              </div>
            </div>
          </div>

          {/* WhatsApp Share Gate */}
          <div className="jammie-card p-6 animate-fade-in" style={{ animationDelay: "200ms" }}>
            <div className="bg-[#25D366] text-white border-2 border-[#1E1412] rounded-full px-4 py-1 font-jetbrains text-[11px] font-extrabold uppercase -rotate-2 inline-block shadow-[2px_2px_0px_#1E1412] mb-4">
              ✦ SHARE TO UNLOCK ✦
            </div>

            <h2 className="font-sofia font-black uppercase text-[40px] sm:text-[48px] leading-[0.95] text-[#1E1412] mb-4 text-center">
              <div>SHARE ON</div>
              <div>
                <span className="bg-[#25D366] text-white px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block -rotate-1 shadow-[3px_3px_0px_#1E1412] mr-2">WHATSAPP</span>
              </div>
              <div>TO{" "}
                <span className="bg-[#D7192F] text-[#FFF4E2] px-2.5 py-0.5 border-[2.5px] border-[#1E1412] rounded-lg inline-block rotate-1 shadow-[3px_3px_0px_#1E1412]">UNLOCK.</span>
              </div>
            </h2>

            <p className="font-hanken text-[15px] font-semibold text-[#1E1412]/85 mt-3 leading-snug text-center">
              Tap below to share your collab on WhatsApp. The poster unlocks instantly after sharing.
            </p>

            <div className="mt-6 space-y-3">
              <button
                onClick={handleUnlock}
                disabled={loading}
                className="w-full jammie-btn bg-[#25D366] text-white py-5 font-sofia text-2xl tracking-wider uppercase flex items-center justify-center gap-3 animate-pulse-glow"
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-3">
                    <Send size={20} className="animate-spin" />
                    <span className="font-jetbrains text-sm">OPENING WHATSAPP...</span>
                  </div>
                ) : (
                  <>
                    <Send size={24} /> SHARE ON WHATSAPP & UNLOCK →
                  </>
                )}
              </button>

              <button
                onClick={handleManualUnlock}
                className="w-full jammie-btn bg-white text-[#1E1412] border-2 border-[#1E1412] py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider hover:bg-[#FDE047] transition-colors"
              >
                Skip (Unlock for Testing)
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  };

  // ─── Render Step 5: Unlocked Collab Poster ───
  const renderStep5 = () => {
    if (!collabPost || !brandA || !brandB) return null;

    return (
      <div className="min-h-screen max-w-[520px] mx-auto">
        <div className="w-full bg-[#1E1412] py-2 border-b-[3px] border-[#1E1412] overflow-hidden">
          <div className="marquee-track font-jetbrains text-[#FDE047] text-[11px] font-extrabold uppercase tracking-widest">
            <span className="whitespace-nowrap px-4 flex items-center gap-4">
              🍓 JAMMIE AI · COLAB UNLOCKED ✦ PEER-TIER MAGIC ✦ SHARE & DOWNLOAD ✦
            </span>
            <span className="whitespace-nowrap px-4 flex items-center gap-4">
              🍓 JAMMIE AI · COLAB UNLOCKED ✦ PEER-TIER MAGIC ✦ SHARE & DOWNLOAD ✦
            </span>
          </div>
        </div>

        <main className="px-4 pb-12 pt-4">
          <header className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 bg-[#D7192F] text-[#FFF4E2] border-[2.5px] border-[#1E1412] rounded-full px-3.5 py-1.5 shadow-[3px_3px_0px_#1E1412]">
              <span className="font-sofia text-xl tracking-wide uppercase">🍓 JAMMIE</span>
              <span className="font-jetbrains text-[10px] font-extrabold opacity-90">COLLAB CHAOS</span>
            </div>
            <div className="bg-[#86EFAC] text-[#1E1412] border-[2.5px] border-[#1E1412] rounded-full px-3 py-1.5 shadow-[3px_3px_0px_#1E1412] font-jetbrains text-xs font-extrabold whitespace-nowrap">
              ✓ UNLOCKED
            </div>
          </header>

          {/* Full Collab Magazine Poster */}
          <div
            id="collab-share-card"
            ref={collabCardRef}
            className="collab-poster mb-6 animate-slide-in-up"
          >
            {/* Header Bar */}
            <div className="bg-[#1E1412] text-[#FDE047] py-3 px-6 flex justify-between items-center border-b-2 border-dashed border-[#1E1412]/30">
              <span className="font-jetbrains text-xs font-extrabold uppercase tracking-widest">JAMMIE COLLAB DROP · ISSUE #01</span>
              <span className="font-jetbrains text-[10px] font-extrabold opacity-80">EDITORIAL</span>
            </div>

            <div className="p-7 text-center">
              {/* Brand Lockup */}
              <h3 className="font-sofia text-4xl sm:text-5xl font-black uppercase leading-none text-[#1E1412] mb-5 tracking-tight break-words">
                {brandA.brand_name}<br/>
                <span className="text-[#D7192F] text-3xl">×</span><br/>
                {brandB.brand_name}
              </h3>

              {/* Peer Tier Badge */}
              <div className="inline-block bg-[#D7192F] text-[#FFF4E2] jammie-pill px-4 py-1.5 font-jetbrains text-xs font-extrabold uppercase mb-6">
                Peer Tier Match · ₹0 CAC
              </div>

              {/* Campaign Headline Box */}
              <div className="bg-[#FDE047] border-2 border-[#1E1412] p-5 rounded-xl shadow-[4px_4px_0px_#1E1412] mb-6">
                <h4 className="font-sofia text-3xl font-black uppercase text-[#1E1412] mb-2 leading-none tracking-tight">
                  {collabPost.collab_title}
                </h4>
                <p className="text-[#1E1412] italic font-bold text-sm sm:text-base opacity-90">
                  "{collabPost.collab_tagline}"
                </p>
              </div>

              {/* Campaign Concept */}
              <p className="text-base leading-snug text-[#1E1412] font-medium mb-7 px-2 font-hanken">
                {collabPost.collab_caption}
              </p>

              {/* Why It Works Box */}
              <div className="bg-white border-2 border-[#1E1412] p-4 rounded-xl text-left relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-[#1E1412] text-[#FDE047] px-3 py-0.5 font-jetbrains text-[9px] font-extrabold uppercase">
                  WHY THIS PAIRING SLAPS
                </div>
                <p className="text-sm leading-relaxed text-[#1E1412] mt-2 font-medium italic font-hanken">
                  {collabPost.why_it_works}
                </p>
              </div>

              {/* Audience Match Reason */}
              <div className="bg-[#FDE047]/50 border-2 border-[#1E1412] p-4 rounded-xl text-left relative overflow-hidden mt-5">
                <div className="absolute top-0 right-0 bg-[#1E1412] text-[#FDE047] px-3 py-0.5 font-jetbrains text-[9px] font-extrabold uppercase">
                  AUDIENCE MATCH REASON
                </div>
                <p className="text-sm leading-relaxed text-[#1E1412] mt-2 font-medium italic font-hanken">
                  {collabPost.audience_match_reason}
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

          {/* Share & Download Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <button
              onClick={handleDownload}
              className="jammie-btn bg-[#1E1412] text-[#FDE047] py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <Download size={16} /> Save Story PNG
            </button>

            <button
              onClick={handleWhatsAppShare}
              className="jammie-btn bg-[#25D366] text-white py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <Share2 size={16} /> WhatsApp
            </button>

            <button
              onClick={handleLinkedInShare}
              className="jammie-btn bg-[#0A66C2] text-white py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <Share2 size={16} /> LinkedIn
            </button>
          </div>

          {/* Copy Link */}
          <button
            onClick={handleCopyLink}
            className="w-full jammie-btn bg-white text-[#1E1412] border-2 border-[#1E1412] py-3 font-jetbrains text-xs font-extrabold uppercase tracking-wider hover:bg-[#FDE047] transition-colors flex items-center justify-center gap-2 mb-6 shadow-[2px_2px_0px_#1E1412]"
          >
            <Link2 size={16} /> Copy Share Link
          </button>

          {/* Jammie Priority Waitlist */}
          <div className="jammie-card bg-[#FFFDF8] p-5 border-3 border-[#3A1B4A] mb-6">
            <h3 className="font-sofia text-2xl font-black uppercase mb-4 tracking-tight text-[#3A1B4A]">JAMMIE PRIORITY WAITLIST</h3>

            <div className="flex items-center justify-between mb-4 bg-[#FFFDF8] p-3 border-2 border-[#1E1412] rounded-xl">
              <p className="font-jetbrains text-sm text-[#1E1412] font-extrabold">
                Queue Position: <span className="text-[#D7192F]">#{Math.floor(Math.random() * 500) + 1}</span>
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

            <a
              href={waitlistUrl(refBy)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full jammie-btn bg-gradient-to-r from-[#3A1B4A] to-[#D7192F] text-[#FDE047] font-sofia text-2xl tracking-wide uppercase py-4"
            >
              Join Jammie's Waitlist
            </a>
          </div>

          {/* Play Again */}
          <button
            onClick={resetFlow}
            className="w-full py-4 font-jetbrains text-xs font-extrabold uppercase tracking-widest text-[#1E1412]/60 hover:text-[#1E1412] transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft size={16} /> Roast Another Brand
          </button>
        </main>
      </div>
    );
  };

  // ─── Waitlist URL helper ───
  const waitlistUrl = (ref) => {
    try {
      const url = new URL("https://jammie.ai/");
      url.searchParams.set("utm_source", "collab_chaos");
      url.searchParams.set("utm_medium", "hackathon");
      url.searchParams.set("utm_campaign", "team_brandroast");
      if (ref) url.searchParams.set("ref", ref);
      return url.href;
    } catch { return null; }
  };

  // ─── Main Render Switch ───
  if (loading && step === 0) {
    return (
      <div className="min-h-screen max-w-[520px] mx-auto flex items-center justify-center bg-[#FFF4E2]">
        <div className="animate-spin w-12 h-12 border-4 border-[#1E1412] border-t-transparent rounded-full"></div>
      </div>
    );
  }

  switch (step) {
    case 0:
      return renderLanding();
    case 1:
      return renderStep1();
    case 2:
      return renderStep2();
    case 3:
      return renderStep3();
    case 4:
      return renderStep4();
    case 5:
      return renderStep5();
    default:
      return renderStep1();
  }
}