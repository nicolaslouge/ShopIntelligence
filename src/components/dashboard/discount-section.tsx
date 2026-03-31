"use client";

import { StoreMetrics, ComparisonResult } from "@/lib/analysis/types";

interface Props {
  stores: StoreMetrics[];
  discounts: ComparisonResult["discounts"];
  colors: string[];
}

export default function DiscountSection({ stores, discounts, colors }: Props) {
  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Discounts</h2>

      <p className="text-base text-gray-500 dark:text-gray-400 mb-4">
        Most aggressive discounter:{" "}
        <span className="font-semibold text-gray-700 dark:text-gray-200">
          {discounts.mostAggressive}
        </span>
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stores.map((store, i) => (
          <div
            key={store.domain}
            className="rounded-lg border border-gray-200 dark:border-gray-700 p-4"
          >
            <div className="flex items-center gap-2 mb-3">
              <span
                aria-hidden="true"
                className="inline-block w-3 h-3 rounded-full"
                style={{ backgroundColor: colors[i] }}
              />
              <span className="font-medium text-base truncate">
                {store.domain}
              </span>
            </div>

            <dl className="space-y-1 text-base">
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Breadth</dt>
                <dd className="font-mono font-medium">
                  {store.discounts.discountBreadth.toFixed(1)}%
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Avg depth</dt>
                <dd className="font-mono font-medium">
                  {store.discounts.averageDiscountDepth.toFixed(1)}%
                </dd>
              </div>
            </dl>

            {store.discounts.permanentSaleFlag && (
              <div className="mt-3 rounded px-2 py-1 bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 text-sm font-medium">
                Permanent Sale
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
