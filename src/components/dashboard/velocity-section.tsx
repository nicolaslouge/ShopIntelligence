"use client";

import { StoreMetrics } from "@/lib/analysis/types";

interface Props {
  stores: StoreMetrics[];
  colors: string[];
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
      <div
        className="h-2 rounded-full transition-all"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short" });
}

export default function VelocitySection({ stores, colors }: Props) {
  const maxRate = Math.max(...stores.map((s) => s.velocity.newProductRatePerMonth), 1);

  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Catalog Velocity</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stores.map((store, i) => {
          const v = store.velocity;
          return (
            <div
              key={store.domain}
              className="rounded-lg border border-gray-200 dark:border-gray-700 p-4"
            >
              <div className="flex items-center gap-2 mb-3">
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: colors[i] }}
                />
                <span className="font-medium text-base truncate">{store.domain}</span>
              </div>

              <dl className="space-y-3 text-base">
                <div>
                  <div className="flex justify-between mb-1">
                    <dt className="text-gray-500 dark:text-gray-400">New / month</dt>
                    <dd className="font-mono font-medium">{v.newProductRatePerMonth.toFixed(1)}</dd>
                  </div>
                  <Bar value={v.newProductRatePerMonth} max={maxRate} color={colors[i]} />
                </div>

                <div className="flex justify-between">
                  <dt className="text-gray-500 dark:text-gray-400">Last 30 days</dt>
                  <dd className="font-mono font-medium">{v.productsLast30Days}</dd>
                </div>

                <div className="flex justify-between">
                  <dt className="text-gray-500 dark:text-gray-400">Last 90 days</dt>
                  <dd className="font-mono font-medium">{v.productsLast90Days}</dd>
                </div>

                <div className="flex justify-between">
                  <dt className="text-gray-500 dark:text-gray-400">Freshness (6 mo)</dt>
                  <dd className="font-mono font-medium">
                    {v.catalogFreshnessRatio.toFixed(1)}%
                  </dd>
                </div>

                <div className="pt-1 border-t border-gray-100 dark:border-gray-800 space-y-1 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex justify-between">
                    <dt>Oldest</dt>
                    <dd className="font-mono">{formatDate(v.oldestProductDate)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Newest</dt>
                    <dd className="font-mono">{formatDate(v.newestProductDate)}</dd>
                  </div>
                </div>
              </dl>
            </div>
          );
        })}
      </div>
    </section>
  );
}
