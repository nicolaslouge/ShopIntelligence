"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { StoreMetrics, ComparisonResult } from "@/lib/analysis/types";

interface Props {
  stores: StoreMetrics[];
  pricing: ComparisonResult["pricing"];
  colors: string[];
}

const PRICE_TIERS = ["$0-10", "$10-25", "$25-50", "$50-100", "$100-200", "$200+"];

export default function PricingSection({ stores, pricing, colors }: Props) {
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const [selectedType, setSelectedType] = useState("");

  // Union of product types available across all stores
  const allProductTypes = useMemo(() => {
    const types = new Set<string>();
    for (const store of stores) {
      for (const type of Object.keys(store.pricing.priceDistributionByType)) {
        types.add(type);
      }
    }
    return Array.from(types).sort();
  }, [stores]);

  const tooltipStyle = isDark
    ? { backgroundColor: "#1f2937", border: "1px solid #374151", color: "#f9fafb", borderRadius: "8px" }
    : { backgroundColor: "#ffffff", border: "1px solid #e5e7eb", color: "#111827", borderRadius: "8px" };

  const positioningByDomain = Object.fromEntries(
    pricing.positioning.map((p) => [p.domain, p])
  );

  const chartData = PRICE_TIERS.map((tier) => {
    const entry: Record<string, string | number> = { tier };
    for (const store of stores) {
      const dist = selectedType
        ? (store.pricing.priceDistributionByType[selectedType] ?? {})
        : store.pricing.priceDistribution;
      entry[store.domain] = dist[tier] ?? 0;
    }
    return entry;
  });

  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Pricing</h2>

      <div className="mb-8">
        <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-2">Positioning</h3>
        <p className="text-base text-gray-500 dark:text-gray-400 mb-3">
          Each store is ranked by the median price of its full catalog. The median is the middle price point when all products are sorted from cheapest to most expensive.
          <br />
          <strong>Value</strong> = the most affordable store overall, <strong>Premium</strong> = the most expensive, <strong>Mid-Range</strong> = positioned in between.
        </p>
        <div className="flex flex-wrap gap-3">
          {stores.map((store, i) => {
            const pos = positioningByDomain[store.domain];
            return (
              <div
                key={store.domain}
                className="flex items-center gap-2 rounded-full px-3 py-1 text-base font-medium text-white"
                style={{ backgroundColor: colors[i] }}
              >
                <span>{store.domain}</span>
                <span className="opacity-80">·</span>
                <span>{pos?.label ?? "—"}</span>
                <span className="opacity-80">·</span>
                <span>median ${pos?.medianPrice?.toFixed(2) ?? "—"}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400">Price Distribution</h3>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label="Filter price distribution by product type"
            className="text-base border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 outline-none focus:border-blue-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500"
          >
            <option value="">All product types</option>
            {allProductTypes.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </div>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={chartData} data-testid="bar-chart">
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="tier" />
          <YAxis />
          <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: isDark ? "#f9fafb" : "#111827" }} />
          <Legend
            content={() => (
              <div className="flex flex-wrap justify-center gap-4 text-base mt-2">
                {stores.map((store, i) => (
                  <span key={store.domain} className="flex items-center gap-1.5">
                    <span
                      className="inline-block w-3 h-3 rounded-sm"
                      style={{ backgroundColor: colors[i] }}
                    />
                    {store.domain}
                  </span>
                ))}
              </div>
            )}
          />
          {stores.map((store, i) => (
            <Bar
              key={store.domain}
              dataKey={store.domain}
              name={store.domain}
              fill={colors[i]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      </div>
    </section>
  );
}
