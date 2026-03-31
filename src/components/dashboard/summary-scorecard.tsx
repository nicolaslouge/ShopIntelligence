"use client";

import { StoreMetrics } from "@/lib/analysis/types";

interface Props {
  stores: StoreMetrics[];
  colors: string[];
}

function computeContentScore(store: StoreMetrics): number {
  const { content } = store;
  // Composite of: description coverage, rich HTML usage, alt text coverage
  const descScore = (1 - content.pctProductsNoDescription / 100) * 100;
  const richScore = content.pctProductsRichHtml;
  const altScore = content.pctProductsWithAltText;
  return Math.round((descScore + richScore + altScore) / 3);
}

export default function SummaryScorecard({ stores, colors }: Props) {
  return (
    <div>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Summary Scorecard</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stores.map((store, i) => {
          const contentScore = computeContentScore(store);
          return (
            <div
              key={store.domain}
              className="rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: colors[i] }}
                />
                <span className="font-medium text-base truncate">{store.domain}</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <div>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">Products</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {store.catalogSize.totalProducts.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">Median price</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    ${store.pricing.medianPrice.toFixed(0)}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">OOS rate</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {store.availability.outOfStockRate.toFixed(1)}%
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">Content score</dt>
                  <dd className="text-xl font-semibold tabular-nums">{contentScore}/100</dd>
                </div>
              </dl>
            </div>
          );
        })}
      </div>
    </div>
  );
}
