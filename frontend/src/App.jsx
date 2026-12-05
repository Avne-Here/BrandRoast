import { useState, useEffect, useRef } from "react";
import { playCollabChaos } from "./api";
import { Download, Copy, Share2, Users } from "lucide-react";
import html2canvas from "html2canvas";

export default function App() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [brandInput, setBrandInput] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refBy = params.get("ref_by");
    if (refBy) console.log("Referred by:", refBy);
  }, []);

  const handleScan = async () => {
    setLoading(true);
    const data = await playCollabChaos(brandInput, new URLSearchParams(window.location.search).get("ref_by"));
    setResult(data);
    setLoading(false);
    setStep(2);
  };

  if (step === 1) {
    return (
      <div className="max-w-[560px] mx-auto p-6 min-h-screen flex flex-col justify-center gap-6">
        <h1 className="font-condensed text-5xl font-bold uppercase tracking-tighter">Collab Chaos</h1>
        <input
          type="text"
          placeholder="Paste your store URL or Brand Name + Product"
          className="w-full p-4 border-2 border-burntToast bg-transparent font-mono placeholder:text-burntToast/50 focus:outline-none"
          value={brandInput}
          onChange={(e) => setBrandInput(e.target.value)}
        />
        <button
          onClick={handleScan}
          disabled={loading || !brandInput}
          className="w-full p-4 bg-strawberryRed text-white font-bold uppercase border-2 border-burntToast hover:translate-x-1 hover:translate-y-1 transition-transform"
        >
          {loading ? "Reading your brand... Detecting audience tier..." : "See Who Jammie Pairs You With"}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[560px] mx-auto p-6 flex flex-col gap-8 pb-12">
      {/* Result Card */}
      <div className="p-6 border-2 border-burntToast bg-white shadow-[8px_8px_0_0_#1E1412]">
        <h2 className="font-condensed text-2xl font-bold uppercase mb-4">{result.brand_name} × {result.partner_brand}</h2>
        <div className="space-y-2 mb-6 font-mono text-sm">
          <p><strong>Chaos Score:</strong> {result.chaos_score}/100</p>
          <p><strong>Headline:</strong> {result.campaign_headline}</p>
          <p className="italic">"{result.collab_concept}"</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              const element = document.querySelector('.collab-card');
              if (element) {
                html2canvas(element, {
                  scale: 2,
                  backgroundColor: '#fff',
                  logging: false
                }).then((canvas) => {
                  const link = document.createElement('a');
                  link.download = 'collab-card.png';
                  link.href = canvas.toDataURL();
                  link.click();
                });
              }
            }}
            className="flex-1 p-2 bg-marmalade border-2 border-burntToast flex items-center justify-center gap-2 font-bold uppercase hover:bg-strawberryRed transition-colors"
          >
            <Download size={16} /> PNG
          </button>
          <button
            onClick={() => { navigator.clipboard.writeText(result.instagram_caption); setCopied(true); }}
            className="flex-1 p-2 bg-blackcurrant text-white border-2 border-burntToast flex items-center justify-center gap-2"
          >
            <Copy size={16} /> {copied ? "Copied!" : "Caption"}
          </button>
        </div>
      </div>

      {/* Robinhood Card */}
      <div className="p-6 border-2 border-burntToast bg-warmCream">
        <h3 className="font-condensed text-xl font-bold uppercase mb-2">Robinhood Priority Waitlist</h3>
        <p className="text-sm mb-4">Queue Position: <span className="font-bold">#{result.queue_position}</span></p>
        <div className="h-4 w-full border-2 border-burntToast bg-white mb-2 overflow-hidden">
          <div className="h-full bg-strawberryRed w-[60%]"></div>
        </div>
        <p className="text-xs mb-6 uppercase font-bold text-burntToast/70">Refer 1 peer brand founder → Jump +50 spots</p>
        <div className="space-y-3">
          <button className="w-full p-3 bg-white border-2 border-burntToast flex items-center justify-center gap-2 font-bold uppercase hover:bg-marmalade">
            <Share2 size={16} /> Challenge a Peer on WhatsApp
          </button>
          <button className="w-full p-3 bg-blackcurrant text-white border-2 border-burntToast font-bold uppercase">
            Join Jammie's Waitlist
          </button>
        </div>
      </div>
    </div>
  );
}
