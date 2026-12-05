import { useState, useEffect, useRef } from "react";
import { playCollabChaos, trackEvent, getStats } from "./api";
import { Download, Share2, Link2, ArrowLeft, Sparkles } from "lucide-react";
import html2canvas from "html2canvas";

export default function App() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [brandInput, setBrandInput] = useState("");
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(null);
  const [refBy, setRefBy] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const referral = params.get("ref_by");
    if (referral) setRefBy(referral);
  }, []);

  useEffect(() => {
    getStats().then(setStats);
  }, []);

  const handleRoast = async () => {
    setLoading(true);
    const data = await playCollabChaos({ brand_input: brandInput, ref_by: refBy });
    setResult(data);
    setLoading(false);
    setStep(2);
  };

  const resetGame = () => {
    setStep(1);
    setBrandInput("");
    setResult(null);
  };

  return (
    <div className="min-h-screen">
      {/* Top Scrolling Ticker */}
      <div className="w-full bg-burntToast text-warmCream py-1.5 overflow-hidden border-b-2 border-burntToast">
        <div className="marquee-container font-mono text-[10px] sm:text-xs uppercase font-bold flex">
          <div className="whitespace-nowrap animate-[marquee_20s_linear_infinite]">
            🍓 FRESH IDEAS SPREAD DAILY · ZERO SIGN-UP · ROAST + MATCH IN 20 SECONDS · BUILT FOR D2C FOUNDERS · 🍓 FRESH IDEAS SPREAD DAILY · ZERO SIGN-UP · ROAST + MATCH IN 20 SECONDS · BUILT FOR D2C FOUNDERS ·
          </div>
          <div className="whitespace-nowrap animate-[marquee_20s_linear_infinite]">
            🍓 FRESH IDEAS SPREAD DAILY · ZERO SIGN-UP · ROAST + MATCH IN 20 SECONDS · BUILT FOR D2C FOUNDERS · 🍓 FRESH IDEAS SPREAD DAILY · ZERO SIGN-UP · ROAST + MATCH IN 20 SECONDS · BUILT FOR D2C FOUNDERS ·
          </div>
        </div>
      </div>

      <div className="max-w-[540px] mx-auto px-4 pb-12">
        <header className="flex items-center justify-between py-6 mb-4">
          <div className="bg-strawberryRed text-warmCream brutal-pill px-3.5 py-1.5 font-bold font-condensed text-sm sm:text-base">
            🍓 JAMMIE · COLLAB CHAOS
          </div>
          {stats && (
            <div className="bg-[#FDE047] text-burntToast brutal-pill px-3 py-1.5 font-mono text-[10px] sm:text-xs font-bold whitespace-nowrap">
              🔥 {stats.total_plays || 47} COLLABS COOKED
            </div>
          )}
        </header>

        {refBy && (
          <div className="mb-6 p-3 bg-marmalade text-burntToast font-condensed text-sm uppercase border-2 border-burntToast rounded-xl shadow-[4px_4px_0px_#1E1412] text-center font-bold">
            Challenged by a fellow founder — drop your brand below
          </div>
        )}

        {step === 1 && (
          <div className="brutal-card p-6 sm:p-8">
            <div className="bg-marmalade text-burntToast brutal-pill px-3 py-1 text-xs font-mono font-bold -rotate-2 inline-block mb-4">
              ⚡ THE D2C BRAND ROAST & MASHUP TOY
            </div>

            <h1 className="font-condensed text-5xl sm:text-6xl font-black uppercase leading-[0.95] tracking-normal text-burntToast mb-4">
              TWO BRANDS.<br/>
              ONE <span className="bg-[#FDE047] px-2 border-2 border-burntToast inline-block -rotate-1">ROAST.</span><br/>
              ONE <span className="bg-strawberryRed text-warmCream px-2 border-2 border-burntToast inline-block rotate-1 mt-1">UNEXPECTED COLLAB.</span>
            </h1>

            <p className="font-sans text-sm sm:text-base text-burntToast/80 mb-6 leading-tight">
              Type your brand. Watch Jammie roast your customer habits and pair you with a peer brand nobody saw coming.
            </p>

            <input
              type="text"
              placeholder="Enter your brand name or store URL..."
              className="w-full bg-white border-[2.5px] border-burntToast rounded-xl px-4 py-4 text-base font-medium shadow-[4px_4px_0px_#1E1412] focus:outline-none focus:ring-2 focus:ring-marmalade mb-6"
              value={brandInput}
              onChange={(e) => setBrandInput(e.target.value)}
            />

            <div className="flex flex-wrap gap-2 mb-8">
              <button
                onClick={() => setBrandInput("Mazo (Indo-Western)")}
                className="px-4 py-2 bg-[#FFE4E6] text-burntToast brutal-pill text-xs font-mono font-bold hover:-translate-y-0.5 transition flex items-center gap-1"
              >
                👗 Mazo
              </button>
              <button
                onClick={() => setBrandInput("Celénor (Skincare)")}
                className="px-4 py-2 bg-[#FEF3C7] text-burntToast brutal-pill text-xs font-mono font-bold hover:-translate-y-0.5 transition flex items-center gap-1"
              >
                ✨ Celénor
              </button>
              <button
                onClick={() => setBrandInput("BeanCraft Coffee")}
                className="px-4 py-2 bg-[#F3E8FF] text-burntToast brutal-pill text-xs font-mono font-bold hover:-translate-y-0.5 transition flex items-center gap-1"
              >
                ☕ BeanCraft
              </button>
            </div>

            <button
              onClick={() => {
                if (!brandInput) {
                  setBrandInput("BeanCraft Coffee");
                  return;
                }
                handleRoast();
              }}
              disabled={loading}
              className="w-full brutal-btn bg-strawberryRed text-warmCream font-condensed text-2xl sm:text-3xl tracking-wide uppercase py-4"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-3">
                  <span className="font-mono text-sm animate-pulse">COOKING YOUR ROAST...</span>
                  <span className="animate-spin w-5 h-5 border-3 border-warmCream rounded-full border-t-transparent"></span>
                </div>
              ) : "Roast & Match My Brand"}
            </button>
          </div>
        )}

        {step === 2 && result && (
          <div className="space-y-8">
            <div>
              <h2 className="font-condensed text-3xl font-black uppercase text-center tracking-tight mb-6">THE ROAST BATTLE</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 border-[2.5px] border-burntToast bg-[#FFFDF9] rounded-2xl shadow-[6px_6px_0px_#1E1412] relative">
                  <div className="absolute -top-3 left-4 bg-[#FDE047] text-burntToast border-2 border-burntToast px-3 py-0.5 text-[10px] font-mono font-bold uppercase rotate-[-2deg]">
                    ROAST #1
                  </div>
                  <p className="text-sm sm:text-base leading-relaxed pt-2 font-medium">"{result.roast_a}"</p>
                </div>
                <div className="p-5 border-[2.5px] border-burntToast bg-[#FFFDF9] rounded-2xl shadow-[6px_6px_0px_#1E1412] relative">
                  <div className="absolute -top-3 left-4 bg-marmalade text-burntToast border-2 border-burntToast px-3 py-0.5 text-[10px] font-mono font-bold uppercase rotate-[2deg]">
                    ROAST #2
                  </div>
                  <p className="text-sm sm:text-base leading-relaxed pt-2 font-medium">"{result.roast_b}"</p>
                </div>
              </div>
            </div>

            <div id="collab-share-card" className="bg-warmCream border-[3px] border-burntToast rounded-2xl shadow-[8px_8px_0px_#1E1412] overflow-hidden">
              <div className="bg-burntToast text-[#FDE047] py-3 px-6 flex justify-between items-center">
                <span className="font-mono text-xs font-bold uppercase tracking-widest">WHO SAW THIS COMING? 👀</span>
                <span className="font-mono text-[10px] font-bold opacity-80">JAMMIE EDITORIAL</span>
              </div>

              <div className="p-8 text-center">
                <h3 className="font-condensed text-4xl sm:text-5xl font-black uppercase leading-none text-burntToast mb-6 tracking-tight break-words">
                  {result.brand_a}<br/>
                  <span className="text-strawberryRed text-3xl">×</span><br/>
                  {result.brand_b}
                </h3>

                <div className="inline-block bg-strawberryRed text-warmCream brutal-pill px-4 py-1.5 font-mono text-xs font-bold uppercase mb-8">
                  Peer Tier Match · ₹0 CAC
                </div>

                <div className="bg-[#FDE047] border-2 border-burntToast p-5 rounded-xl shadow-[4px_4px_0px_#1E1412] mb-6">
                  <h4 className="font-condensed text-3xl font-black uppercase text-burntToast mb-2 leading-none tracking-tight">
                    {result.collab_title}
                  </h4>
                  <p className="text-burntToast italic font-bold text-sm sm:text-base opacity-90">
                    "{result.collab_tagline}"
                  </p>
                </div>

                <p className="text-base leading-snug text-burntToast font-medium mb-8 px-2">
                  {result.collab_concept}
                </p>

                <div className="bg-white border-2 border-burntToast p-4 rounded-xl text-left relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-burntToast text-warmCream px-3 py-0.5 font-mono text-[10px] font-bold uppercase">
                    WHY IT WORKS
                  </div>
                  <p className="text-sm leading-relaxed text-burntToast mt-2 font-medium italic">
                    {result.why_it_works}
                  </p>
                </div>
              </div>

              <div className="bg-burntToast/5 py-4 border-t-2 border-burntToast border-dashed text-center">
                <p className="font-mono text-[11px] font-bold text-burntToast/60 uppercase tracking-tighter">
                  🍓 Cooked up by Jammie · collabchaos.jammie.ai
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={() => {
                  const element = document.getElementById('collab-share-card');
                  if (element) {
                    html2canvas(element, { scale: 2, backgroundColor: '#FFF4E2', logging: false })
                      .then((canvas) => {
                        const link = document.createElement('a');
                        link.download = `collab-chaos-${result.brand_a.split(' ')[0].toLowerCase()}.png`;
                        link.href = canvas.toDataURL();
                        link.click();
                        trackEvent(result.ref_code, 'download');
                      });
                  }
                }}
                className="brutal-btn bg-burntToast text-warmCream py-3 font-bold uppercase text-xs tracking-wider"
              >
                <Download size={16} /> Download PNG
              </button>

              <button
                onClick={() => {
                  const shareText = encodeURIComponent(
                    `I just cooked a collab between ${result.brand_a} and ${result.brand_b}! 🍓\n\n"${result.collab_title}"\n\nSee it here: ${window.location.origin}/?ref_by=${result.ref_code}`
                  );
                  window.open(`https://wa.me/?text=${shareText}`, '_blank');
                  trackEvent(result.ref_code, 'share_whatsapp');
                }}
                className="brutal-btn bg-[#25D366] text-white py-3 font-bold uppercase text-xs tracking-wider"
              >
                <Share2 size={16} /> WhatsApp
              </button>

              <button
                onClick={() => {
                  const shareUrl = `${window.location.origin}/?ref_by=${result.ref_code}`;
                  window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`, '_blank');
                  trackEvent(result.ref_code, 'share_linkedin');
                }}
                className="brutal-btn bg-[#0A66C2] text-white py-3 font-bold uppercase text-xs tracking-wider"
              >
                <Share2 size={16} /> LinkedIn
              </button>
            </div>

            <div className="brutal-card bg-[#FFFDF9] p-6 border-burntToast">
              <h3 className="font-condensed text-2xl font-black uppercase mb-4 tracking-tight">JAMMIE PRIORITY WAITLIST</h3>

              <div className="flex items-center justify-between mb-4 bg-warmCream p-3 border-2 border-burntToast rounded-xl">
                <p className="font-mono text-sm text-burntToast font-bold">
                  Queue Position: <span className="text-strawberryRed">#{result.queue_position}</span>
                </p>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/?ref_by=${result.ref_code}`);
                    alert("Link copied!");
                  }}
                  className="bg-white border-2 border-burntToast px-3 py-1 rounded-lg font-condensed text-xs font-bold uppercase hover:bg-marmalade transition-colors flex items-center gap-1 shadow-[2px_2px_0px_#1E1412]"
                >
                  <Link2 size={12} /> Copy Link
                </button>
              </div>

              <p className="text-xs font-bold uppercase text-burntToast/70 mb-4 flex items-center gap-2">
                <Sparkles size={14} className="text-strawberryRed" /> Refer 1 peer founder → Jump +50 spots
              </p>

              <div className="h-6 w-full border-[2.5px] border-burntToast bg-white mb-6 overflow-hidden rounded-full p-1 shadow-[inset_2px_2px_4px_rgba(0,0,0,0.1)]">
                <div className="h-full bg-strawberryRed rounded-full border-r-2 border-burntToast shadow-[2px_0px_0px_rgba(0,0,0,0.2)]" style={{ width: '65%' }}></div>
              </div>

              <button
                onClick={() => {
                  trackEvent(result.ref_code, 'waitlist_click');
                  window.open(
                    `https://jammie.ai/?utm_source=collab_chaos&utm_medium=hackathon&utm_campaign=team_brandroast&ref=${result.ref_code}`,
                    '_blank'
                  );
                }}
                className="w-full brutal-btn bg-marmalade text-burntToast font-condensed text-2xl tracking-wide uppercase py-4"
              >
                Join Jammie's Waitlist
              </button>
            </div>

            <button
              onClick={resetGame}
              className="w-full py-4 font-bold uppercase text-sm tracking-widest text-burntToast/60 hover:text-burntToast transition-colors flex items-center justify-center gap-2"
            >
              <ArrowLeft size={16} /> Play Another Brand
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
