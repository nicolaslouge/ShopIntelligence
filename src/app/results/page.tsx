"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AnalysisResponse, GeminiInsightResult } from "@/lib/analysis/types";
import { STORE_COLORS } from "@/components/dashboard/store-colors";
import CatalogOverview from "@/components/dashboard/catalog-overview";
import PricingSection from "@/components/dashboard/pricing-section";
import DiscountSection from "@/components/dashboard/discount-section";
import AssortmentSection from "@/components/dashboard/assortment-section";
import ComplexitySection from "@/components/dashboard/complexity-section";
import AIInsightsSection from "@/components/dashboard/ai-insights-section";
import TechStackSection from "@/components/dashboard/tech-stack-section";
import ContentSection from "@/components/dashboard/content-section";
import BlogSection from "@/components/dashboard/blog-section";
import MarketsSection from "@/components/dashboard/markets-section";
import ThemeSection from "@/components/dashboard/theme-section";
import AvailabilitySection from "@/components/dashboard/availability-section";
import VelocitySection from "@/components/dashboard/velocity-section";
import CollectionStrategySection from "@/components/dashboard/collection-strategy-section";
import PublicSignalsSection from "@/components/dashboard/public-signals-section";
import SummaryScorecard from "@/components/dashboard/summary-scorecard";

type TabKey = "overview" | "catalog" | "pricing" | "storefront";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "catalog", label: "Catalog" },
  { key: "pricing", label: "Pricing" },
  { key: "storefront", label: "Storefront" },
];

function ResultsDashboard() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [data, setData] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiInsights, setAiInsights] = useState<GeminiInsightResult | null>(null);

  // Collect url/label pairs from search params
  const stores: { url: string; label?: string }[] = [];
  const urlParams = searchParams.getAll("url").slice(0, 4);
  const labelParams = searchParams.getAll("label");
  for (let i = 0; i < urlParams.length; i++) {
    const entry: { url: string; label?: string } = { url: urlParams[i] };
    const rawLabel = labelParams[i]?.trim().slice(0, 100);
    if (rawLabel) entry.label = rawLabel;
    stores.push(entry);
  }

  const domains = stores.map((s) => {
    try {
      return new URL(s.url.includes("://") ? s.url : `https://${s.url}`).hostname;
    } catch {
      return s.url;
    }
  });

  const rawTab = searchParams.get("tab");
  const activeTab: TabKey =
    rawTab === "catalog" || rawTab === "pricing" || rawTab === "storefront"
      ? rawTab
      : "overview";

  const tabBarRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);

  function setTab(tab: TabKey) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    tabBarRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [activeTab]);

  useEffect(() => {
    if (stores.length < 2) {
      setError("At least 2 store URLs are required.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function run() {
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stores }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(
            (body as { error?: string }).error ?? `HTTP ${res.status}`
          );
        }

        const json: AnalysisResponse = await res.json();
        if (!cancelled) {
          setData(json);

          // Trigger separate AI insights fetch
          setAiLoading(true);
          try {
            const aiRes = await fetch("/api/ai-insights", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ comparison: json.comparison }),
              signal: controller.signal,
            });
            if (!cancelled) {
              if (aiRes.ok) {
                const aiBody = await aiRes.json();
                setAiInsights(aiBody.insights);
              } else {
                setAiInsights({
                  recommendations: "",
                  model: "",
                  generationTimeMs: 0,
                  error: "AI insights temporarily unavailable.",
                });
              }
            }
          } catch {
            if (!cancelled) {
              setAiInsights({
                recommendations: "",
                model: "",
                generationTimeMs: 0,
                error: "AI insights temporarily unavailable.",
              });
            }
          } finally {
            if (!cancelled) setAiLoading(false);
          }
        }
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div role="status" aria-label="Analyzing stores" className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div aria-hidden="true" className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin motion-reduce:animate-none" />
        <p className="text-lg font-medium">Analyzing stores...</p>
        <ul className="text-sm text-gray-600 dark:text-gray-400 text-center space-y-1">
          {domains.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="rounded-lg border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20 p-6 max-w-md w-full text-center">
          <p className="text-red-700 dark:text-red-300 font-medium mb-4">{error}</p>
          <Link
            href="/"
            className="text-sm text-blue-600 dark:text-blue-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500 rounded"
          >
            <span aria-hidden="true">← </span>Back
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { comparison } = data;
  const comparisonStores = comparison.stores;
  const colors = STORE_COLORS;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Scroll anchor — sits above the sticky tab bar in normal document flow */}
      <div ref={tabBarRef} aria-hidden />
      {/* Sticky tab bar */}
      <div className="sticky top-0 z-10 bg-white dark:bg-gray-950 -mx-4 px-4 mb-8 py-3 flex justify-center">
        <nav role="tablist" aria-label="Analysis sections" className="inline-flex gap-1 p-1 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              type="button"
              id={`tab-${tab.key}`}
              aria-selected={activeTab === tab.key}
              aria-controls={`panel-${tab.key}`}
              onClick={() => setTab(tab.key)}
              className={`px-5 py-2.5 rounded-lg text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500 ${
                activeTab === tab.key
                  ? "bg-blue-600 text-white font-semibold"
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab panels — all rendered upfront, toggled via CSS to avoid remount lag */}
      <div
        role="tabpanel"
        id="panel-overview"
        aria-labelledby="tab-overview"
        tabIndex={0}
        className={activeTab === "overview" ? "space-y-12 focus-visible:outline-none" : "hidden"}
      >
        <AIInsightsSection insights={aiInsights} loading={aiLoading} />
        <SummaryScorecard stores={comparisonStores} colors={colors} />
      </div>

      <div
        role="tabpanel"
        id="panel-catalog"
        aria-labelledby="tab-catalog"
        tabIndex={0}
        className={activeTab === "catalog" ? "space-y-12 focus-visible:outline-none" : "hidden"}
      >
        <CatalogOverview stores={comparisonStores} colors={colors} />
        <AvailabilitySection stores={comparisonStores} colors={colors} />
        <VelocitySection stores={comparisonStores} colors={colors} />
        <CollectionStrategySection stores={comparisonStores} colors={colors} />
        <ComplexitySection
          complexity={comparison.complexity}
          stores={comparisonStores}
          colors={colors}
        />
        <AssortmentSection
          assortment={comparison.assortment}
          stores={comparisonStores}
          colors={colors}
        />
      </div>

      <div
        role="tabpanel"
        id="panel-pricing"
        aria-labelledby="tab-pricing"
        tabIndex={0}
        className={activeTab === "pricing" ? "space-y-12 focus-visible:outline-none" : "hidden"}
      >
        <PricingSection
          stores={comparisonStores}
          pricing={comparison.pricing}
          colors={colors}
        />
        <DiscountSection
          stores={comparisonStores}
          discounts={comparison.discounts}
          colors={colors}
        />
      </div>

      <div
        role="tabpanel"
        id="panel-storefront"
        aria-labelledby="tab-storefront"
        tabIndex={0}
        className={activeTab === "storefront" ? "space-y-12 focus-visible:outline-none" : "hidden"}
      >
        <TechStackSection
          techStack={comparison.techStack}
          stores={comparisonStores}
          colors={colors}
        />
          <ThemeSection
            theme={comparison.theme}
            stores={comparisonStores}
            colors={colors}
          />
          <MarketsSection
            markets={comparison.markets}
            stores={comparisonStores}
            colors={colors}
          />
          <PublicSignalsSection stores={comparisonStores} colors={colors} />
          <ContentSection
            content={comparison.content}
            stores={comparisonStores}
            colors={colors}
          />
          <BlogSection
            blog={comparison.blog}
            stores={comparisonStores}
            colors={colors}
          />
      </div>
    </div>
  );
}

export default function Results() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Loading...</div>}>
      <ResultsDashboard />
    </Suspense>
  );
}
