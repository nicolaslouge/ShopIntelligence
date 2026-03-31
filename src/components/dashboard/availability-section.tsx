"use client";

import { StoreMetrics } from "@/lib/analysis/types";

interface Props {
  stores: StoreMetrics[];
  colors: string[];
}

function Bar({ value, color }: { value: number; color: string }) {
  const pct = Math.min(value, 100);
  return (
    <div aria-hidden="true" className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
      <div
        className="h-2 rounded-full transition-all"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

export default function AvailabilitySection({ stores, colors }: Props) {
  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Availability</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stores.map((store, i) => {
          const av = store.availability;
          const totalProducts = store.assortment.totalProducts;

          const fullyOosCount = Object.values(av.outOfStockByProductType).reduce(
            (sum, t) => sum + t.outOfStock,
            0
          );
          const availableProducts = totalProducts - fullyOosCount;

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
                <span className="font-medium text-base truncate">
                  {store.domain}
                </span>
              </div>

              <dl className="space-y-3 text-base">
                <div>
                  <div className="flex justify-between mb-1">
                    <dt className="text-gray-500 dark:text-gray-400">Out of stock</dt>
                    <dd className="font-mono font-medium text-red-600 dark:text-red-400">
                      {av.outOfStockRate.toFixed(1)}%
                    </dd>
                  </div>
                  <Bar value={av.outOfStockRate} color="#ef4444" />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <dt className="text-gray-500 dark:text-gray-400">Partially OOS</dt>
                    <dd className="font-mono font-medium text-amber-600 dark:text-amber-400">
                      {av.partiallyOutOfStockRate.toFixed(1)}%
                    </dd>
                  </div>
                  <Bar value={av.partiallyOutOfStockRate} color="#f59e0b" />
                </div>

                <div className="pt-1 border-t border-gray-100 dark:border-gray-800 space-y-1">
                  <div className="flex justify-between">
                    <dt className="text-gray-500 dark:text-gray-400">Available SKUs</dt>
                    <dd className="font-mono font-medium">
                      {av.availableSkuCount.toLocaleString()}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-500 dark:text-gray-400">OOS SKUs</dt>
                    <dd className="font-mono font-medium text-red-600 dark:text-red-400">
                      {av.outOfStockSkuCount.toLocaleString()}
                    </dd>
                  </div>
                </div>

                <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
                  <dt>Products (active / total)</dt>
                  <dd className="font-mono">
                    {availableProducts.toLocaleString()} /{" "}
                    {totalProducts.toLocaleString()}
                  </dd>
                </div>
              </dl>
            </div>
          );
        })}
      </div>
    </section>
  );
}
