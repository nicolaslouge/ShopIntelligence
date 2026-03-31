import StoreUrlForm from "@/components/url-input/store-url-form";

const FEATURES = [
  {
    icon: "$",
    title: "Pricing Intelligence",
    body: "Compare price positioning, median prices, discount depth, and permanent sale detection across all stores side-by-side.",
    wide: true,
  },
  {
    icon: "↗",
    title: "Inventory & Velocity",
    body: "Track out-of-stock rates, new product cadence, and catalog freshness ratios.",
    wide: false,
  },
  {
    icon: "⊕",
    title: "Assortment Gaps",
    body: "Find product types competitors carry that are missing from any store. Expansion opportunities made visible.",
    wide: false,
  },
  {
    icon: "✦",
    title: "AI Insights",
    body: "Get strategic insights powered by AI. Complex data, clear competitive brief you can act on.",
    wide: false,
  },
  {
    icon: "⊞",
    title: "Tech & Storefront",
    body: "Detect installed apps, theme stack, headless frameworks, SEO posture, and public signals.",
    wide: false,
  },
];

const STEPS = [
  {
    n: "1",
    title: "Enter URLs",
    body: "Paste up to 4 Shopify store URLs. Any publicly accessible storefront works.",
  },
  {
    n: "2",
    title: "Instant Analysis",
    body: "We fetch public catalog data and compute 30+ signals across pricing, inventory, and strategy.",
  },
  {
    n: "3",
    title: "Act on Insights",
    body: "Review the side-by-side breakdown and AI insights to inform your next move.",
  },
];

export default function Home() {
  return (
    <div className="relative bg-[#0f0f14] text-[#f0f0f0] min-h-screen overflow-hidden">

      {/* ── Hero ── */}
      <div className="relative max-w-2xl mx-auto px-4 pt-32 pb-16 text-center">
        {/* Eyebrow badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#2a2a2a] bg-[#161616] text-base text-[#aaa] mb-8 tracking-wide">
          <span aria-hidden="true">🔓</span>
          No login required · Public data only
        </div>

        <h2 className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.1] mb-5">
          Compare any Shopify
          <br />
          store in seconds.
        </h2>

        <p className="text-[#888] text-lg mb-10 leading-relaxed max-w-xl mx-auto">
          Stop guessing what competitors are doing. Pricing, inventory, and
          strategy for any Shopify store, instantly.
        </p>

        <div className="text-left">
          <StoreUrlForm />
        </div>

        <p className="mt-5 text-base text-[#aaa] tracking-wide">
          30+ signals &nbsp;·&nbsp;{" "}
          <span className="inline-flex items-center gap-1 text-purple-400">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <defs>
                <linearGradient id="gemini-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#c084fc" />
                  <stop offset="100%" stopColor="#818cf8" />
                </linearGradient>
              </defs>
              <path d="M12 2C12 7.523 7.523 12 2 12C7.523 12 12 16.477 12 22C12 16.477 16.477 12 22 12C16.477 12 12 7.523 12 2Z" fill="url(#gemini-grad)" />
            </svg>
            AI Insights from Google Gemini
          </span>
        </p>
      </div>

      {/* ── Feature bento grid ── */}
      <div className="relative max-w-4xl mx-auto px-4 pb-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FEATURES.map(({ icon, title, body, wide }) => (
            <div
              key={title}
              className={`rounded-xl border border-[#333] bg-[#1c1c1c] p-6 hover:border-[#444] transition-colors ${wide ? "sm:col-span-2" : ""}`}
            >
              <div aria-hidden="true" className="text-indigo-400 text-xl mb-3 font-mono">
                {icon}
              </div>
              <h3 className="font-semibold text-[#e8e8e8] mb-1">{title}</h3>
              <p className="text-base text-[#aaa] leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── How it works ── */}
      <div className="relative max-w-4xl mx-auto px-4 pb-16 border-t border-[#333333] pt-16">
        <h3 className="text-center text-xl font-bold text-[#e8e8e8] mb-10">
          How it works
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 text-center">
          {STEPS.map(({ n, title, body }) => (
            <div key={n} className="flex flex-col items-center gap-3">
              <span className="w-8 h-8 rounded-full border border-white bg-[#161616] text-indigo-400 text-sm font-bold flex items-center justify-center">
                {n}
              </span>
              <p className="font-semibold text-[#e8e8e8]">{title}</p>
              <p className="text-base text-[#aaa] leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
