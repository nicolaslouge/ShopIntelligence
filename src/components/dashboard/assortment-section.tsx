"use client";

import { useState } from "react";
import { StoreMetrics, ComparisonResult } from "@/lib/analysis/types";

const TRUNCATE_TYPES = 15;
const VENDOR_TOP_N = 10;
const OVERLAP_TOP_N = 10;

interface Props {
  assortment: ComparisonResult["assortment"];
  stores: StoreMetrics[];
  colors: string[];
}

export default function AssortmentSection({ assortment, stores, colors }: Props) {
  const [showAllTypes, setShowAllTypes] = useState(false);
  const [showAllVendors, setShowAllVendors] = useState<Record<string, boolean>>({});
  const [showAllShared, setShowAllShared] = useState(false);
  const [showAllExclusive, setShowAllExclusive] = useState<Record<string, boolean>>({});

  // Union of all product types, sorted by highest count across any store (descending).
  // Computed once outside the map to avoid O(n²) per-row recalculation.
  const allTypes = Array.from(
    new Set(stores.flatMap((s) => Object.keys(s.assortment.productTypes)))
  ).sort((a, b) => {
    const maxA = Math.max(...stores.map((s) => s.assortment.productTypes[a] ?? 0));
    const maxB = Math.max(...stores.map((s) => s.assortment.productTypes[b] ?? 0));
    return maxB - maxA;
  });

  const visibleTypes = showAllTypes ? allTypes : allTypes.slice(0, TRUNCATE_TYPES);

  // Shared vendors sorted by total product count across all stores, descending.
  // Computed once outside the render loop.
  const sharedVendorsSorted = assortment.vendorOverlap.shared
    .map((name) => {
      const lowerName = name.toLowerCase();
      const total = stores.reduce((sum, store) => {
        const count =
          Object.entries(store.assortment.vendors).find(
            ([k]) => k.toLowerCase() === lowerName
          )?.[1] ?? 0;
        return sum + count;
      }, 0);
      return { name, total };
    })
    .sort((a, b) => b.total - a.total);

  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Assortment</h2>

      {/* ── Product Type Gap Analysis ─────────────────────────────────────── */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-2">Product Type Gap Analysis</h3>
        <p className="text-base text-gray-500 dark:text-gray-400 mb-3">
          Highlighted cells indicate a product type carried by at least one competitor but missing
          from that store — a potential expansion opportunity.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-base border-collapse">
            <thead>
              <tr>
                <th className="text-left py-2 px-3 font-medium text-gray-500 dark:text-gray-400">
                  Product Type
                </th>
                {stores.map((store, i) => (
                  <th key={store.domain} className="text-left py-2 px-3 font-semibold">
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-block w-3 h-3 rounded-full"
                        style={{ backgroundColor: colors[i] }}
                      />
                      {store.domain}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleTypes.map((type) => {
                const storesWithType = stores.filter(
                  (s) => s.assortment.productTypes[type] != null
                );
                return (
                  <tr key={type} className="border-t border-gray-100 dark:border-gray-800">
                    <td className="py-2 px-3 text-gray-700 dark:text-gray-300">{type}</td>
                    {stores.map((store) => {
                      const count = store.assortment.productTypes[type];
                      const isMissing = count == null && storesWithType.length > 0;
                      return (
                        <td
                          key={store.domain}
                          className={`py-2 px-3 font-mono ${isMissing ? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400" : ""}`}
                        >
                          {count != null ? String(count) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {allTypes.length > TRUNCATE_TYPES && (
          <button
            type="button"
            onClick={() => setShowAllTypes((v) => !v)}
            className="mt-3 text-base text-blue-600 dark:text-blue-400 hover:underline"
          >
            {showAllTypes ? "Show fewer ↑" : `Show all ${allTypes.length} types ↓`}
          </button>
        )}
      </div>

      {/* ── Vendor Market Share ───────────────────────────────────────────── */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-4">Vendor Market Share</h3>
        <div className="space-y-6">
          {stores.map((store, si) => {
            const allVendorEntries = Object.entries(store.assortment.vendors);
            const known = allVendorEntries.filter(([v]) => v !== "Unknown Vendor");
            const unknownEntry = allVendorEntries.find(([v]) => v === "Unknown Vendor");
            const isExpanded = showAllVendors[store.domain] ?? false;
            const visible = isExpanded ? known : known.slice(0, VENDOR_TOP_N);

            return (
              <div key={store.domain}>
                <div className="flex items-center gap-2 mb-2">
                  <span
                    aria-hidden="true"
                    className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: colors[si] }}
                  />
                  <span className="text-base font-semibold">{store.domain}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-base border-collapse">
                    <thead>
                      <tr>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400 w-8">
                          #
                        </th>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400">
                          Vendor
                        </th>
                        <th className="text-right py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400">
                          Products
                        </th>
                        <th className="text-right py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400">
                          % of Catalog
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map(([vendor, count], rank) => (
                        <tr key={vendor} className="border-t border-gray-100 dark:border-gray-800">
                          <td className="py-1.5 px-3 font-mono text-gray-400 dark:text-gray-500">
                            {rank + 1}
                          </td>
                          <td className="py-1.5 px-3 text-gray-700 dark:text-gray-300">{vendor}</td>
                          <td className="py-1.5 px-3 font-mono text-right">{count}</td>
                          <td className="py-1.5 px-3 font-mono text-right">
                            {store.assortment.totalProducts > 0
                              ? `${((count / store.assortment.totalProducts) * 100).toFixed(1)}%`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                      {unknownEntry && (
                        <tr className="border-t border-gray-100 dark:border-gray-800">
                          <td className="py-1.5 px-3 font-mono text-gray-300 dark:text-gray-700">
                            —
                          </td>
                          <td className="py-1.5 px-3 text-gray-400 dark:text-gray-500 italic">
                            Unknown Vendor
                          </td>
                          <td className="py-1.5 px-3 font-mono text-right text-gray-400 dark:text-gray-500">
                            {unknownEntry[1]}
                          </td>
                          <td className="py-1.5 px-3 font-mono text-right text-gray-400 dark:text-gray-500">
                            {store.assortment.totalProducts > 0
                              ? `${((unknownEntry[1] / store.assortment.totalProducts) * 100).toFixed(1)}%`
                              : "—"}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {known.length > VENDOR_TOP_N && (
                  <button
                    type="button"
                    onClick={() =>
                      setShowAllVendors((prev) => ({
                        ...prev,
                        [store.domain]: !isExpanded,
                      }))
                    }
                    className="mt-2 text-base text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {isExpanded ? "Show fewer ↑" : `Show all ${known.length} vendors ↓`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Vendor Overlap ────────────────────────────────────────────────── */}
      <div>
        <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-4">Vendor Overlap</h3>
        <div className="space-y-6">

          {/* Shared vendors */}
          {sharedVendorsSorted.length > 0 && (() => {
            const visibleShared = showAllShared
              ? sharedVendorsSorted
              : sharedVendorsSorted.slice(0, OVERLAP_TOP_N);
            return (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base font-semibold">Shared vendors</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-base border-collapse">
                    <thead>
                      <tr>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400 w-8">#</th>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400">Vendor</th>
                        <th className="text-right py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400">Products</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleShared.map(({ name, total }, rank) => (
                        <tr key={name} className="border-t border-gray-100 dark:border-gray-800">
                          <td className="py-1.5 px-3 font-mono text-gray-400 dark:text-gray-500">{rank + 1}</td>
                          <td className="py-1.5 px-3 text-gray-700 dark:text-gray-300">{name}</td>
                          <td className="py-1.5 px-3 font-mono text-right">{total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {sharedVendorsSorted.length > OVERLAP_TOP_N && (
                  <button
                    type="button"
                    onClick={() => setShowAllShared((v) => !v)}
                    className="mt-2 text-base text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {showAllShared
                      ? "Show fewer ↑"
                      : `Show all ${sharedVendorsSorted.length} vendors ↓`}
                  </button>
                )}
              </div>
            );
          })()}

          {/* Exclusive vendors — one table per store under a single sub-section */}
          {stores.some((s) => (assortment.vendorOverlap.exclusive[s.domain] ?? []).length > 0) && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-base font-semibold">Exclusive vendors</span>
              </div>
              <div className="space-y-4">
                {stores.map((store, i) => {
                  const exclusiveNames = assortment.vendorOverlap.exclusive[store.domain] ?? [];
                  if (exclusiveNames.length === 0) return null;

                  // Join with product counts, sort descending.
                  // Case-insensitive lookup handles canonical casing differing from
                  // this store's vendor record key.
                  const sorted = exclusiveNames
                    .map((name) => {
                      const lowerName = name.toLowerCase();
                      const count =
                        Object.entries(store.assortment.vendors).find(
                          ([k]) => k.toLowerCase() === lowerName
                        )?.[1] ?? 0;
                      return { name, count };
                    })
                    .sort((a, b) => b.count - a.count);

                  const isExpanded = showAllExclusive[store.domain] ?? false;
                  const visible = isExpanded ? sorted : sorted.slice(0, OVERLAP_TOP_N);

                  return (
                    <div key={store.domain}>
                      <div className="flex items-center gap-2 mb-2">
                        <span aria-hidden="true" className="inline-block w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: colors[i] }} />
                        <span className="text-base font-semibold">{store.domain}</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-base border-collapse">
                          <thead>
                            <tr>
                              <th className="text-left py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400 w-8">#</th>
                              <th className="text-left py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400">Vendor</th>
                              <th className="text-right py-1.5 px-3 font-medium text-gray-500 dark:text-gray-400">Products</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visible.map(({ name, count }, rank) => (
                              <tr key={name} className="border-t border-gray-100 dark:border-gray-800">
                                <td className="py-1.5 px-3 font-mono text-gray-400 dark:text-gray-500">{rank + 1}</td>
                                <td className="py-1.5 px-3 text-gray-700 dark:text-gray-300">{name}</td>
                                <td className="py-1.5 px-3 font-mono text-right">{count}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {sorted.length > OVERLAP_TOP_N && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowAllExclusive((prev) => ({
                              ...prev,
                              [store.domain]: !isExpanded,
                            }))
                          }
                          className="mt-2 text-base text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {isExpanded ? "Show fewer ↑" : `Show all ${sorted.length} vendors ↓`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
