"use client";

import { StoreMetrics } from "@/lib/analysis/types";

interface Props {
  stores: StoreMetrics[];
  colors: string[];
}

const SIGNAL_LABELS: Record<string, string> = {
  "promotion":    "Sale / Promo",
  "new-arrivals": "New Arrivals",
  "demand":       "Best Sellers",
  "bundle":       "Bundles / Kits",
  "gift":         "Gift",
  "seasonal":     "Seasonal",
};

function SignalBadge({ signal }: { signal: string }) {
  return (
    <span className="inline-block px-2 py-0.5 rounded text-sm font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700">
      {SIGNAL_LABELS[signal] ?? signal}
    </span>
  );
}

function SizeBar({ micro, small, medium, large }: { micro: number; small: number; medium: number; large: number }) {
  const total = micro + small + medium + large;
  if (total === 0) return null;
  const pct = (n: number) => `${Math.round((n / total) * 100)}%`;
  return (
    <div aria-hidden="true" className="flex w-full h-2 rounded-full overflow-hidden gap-px">
      {micro  > 0 && <div style={{ width: pct(micro),  backgroundColor: "#94a3b8" }} />}
      {small  > 0 && <div style={{ width: pct(small),  backgroundColor: "#60a5fa" }} />}
      {medium > 0 && <div style={{ width: pct(medium), backgroundColor: "#34d399" }} />}
      {large  > 0 && <div style={{ width: pct(large),  backgroundColor: "#f59e0b" }} />}
    </div>
  );
}

export default function CollectionStrategySection({ stores, colors }: Props) {
  // Collect all signals seen across all stores for cross-store comparison
  const allSignals = Array.from(
    new Set(
      stores.flatMap(
        (s) => s.collectionStrategy?.merchandisingCollections.flatMap((c) => c.signals) ?? []
      )
    )
  ).sort();

  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Collection Strategy</h2>

      {/* Size distribution legend — shown once */}
      <div className="flex flex-wrap gap-4 mb-3 text-sm text-gray-500 dark:text-gray-400">
        {[
          { color: "#94a3b8", label: "Micro", range: "<10" },
          { color: "#60a5fa", label: "Small", range: "10–49" },
          { color: "#34d399", label: "Medium", range: "50–149" },
          { color: "#f59e0b", label: "Large", range: "≥150" },
        ].map(({ color, label, range }) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm flex-shrink-0" style={{ backgroundColor: color }} />
            {label} <span className="text-gray-400 dark:text-gray-500">({range})</span>
          </span>
        ))}
      </div>

      {/* Per-store overview cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stores.map((store, i) => {
          const cs = store.collectionStrategy;
          if (!cs) {
            return (
              <div key={store.domain} className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span aria-hidden="true" className="inline-block w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: colors[i] }} />
                  <span className="font-medium text-base truncate">{store.domain}</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Collections unavailable</p>
              </div>
            );
          }

          const { collectionSizeDistribution: d, editorialRatio, breadthRatio, merchandisingCollections } = cs;
          const activeSignals = Array.from(new Set(merchandisingCollections.flatMap((c) => c.signals)));

          return (
            <div key={store.domain} className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="inline-block w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: colors[i] }} />
                <span className="font-medium text-base truncate">{store.domain}</span>
              </div>

              <dl className="space-y-3 text-base">
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <dt className="text-gray-500 dark:text-gray-400">Size distribution</dt>
                  </div>
                  <SizeBar {...d} />
                  <div className="flex gap-3 flex-wrap text-sm text-gray-600 dark:text-gray-400">
                    {d.micro  > 0 && <span style={{ color: "#94a3b8" }}>Micro {d.micro}</span>}
                    {d.small  > 0 && <span style={{ color: "#60a5fa" }}>Small {d.small}</span>}
                    {d.medium > 0 && <span style={{ color: "#34d399" }}>Med {d.medium}</span>}
                    {d.large  > 0 && <span style={{ color: "#f59e0b" }}>Large {d.large}</span>}
                  </div>
                </div>

                <div className="flex justify-between">
                  <dt className="text-gray-500 dark:text-gray-400">Editorial</dt>
                  <dd className="font-mono font-medium">{editorialRatio.toFixed(1)}%</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500 dark:text-gray-400">Breadth</dt>
                  <dd className="font-mono font-medium">{breadthRatio.toFixed(1)}%</dd>
                </div>

                {activeSignals.length > 0 && (
                  <div className="pt-1 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex flex-wrap gap-1 mt-1">
                      {activeSignals.map((s) => <SignalBadge key={s} signal={s} />)}
                    </div>
                  </div>
                )}
              </dl>
            </div>
          );
        })}
      </div>

      {/* Cross-store merchandising signal matrix */}
      {allSignals.length > 0 && (
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
          <table className="w-full text-base">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800/50">
                <th scope="col" className="text-left px-4 py-2 font-medium text-gray-600 dark:text-gray-400 w-40">Signal</th>
                {stores.map((s, i) => (
                  <th key={s.domain} scope="col" className="px-4 py-2 text-center font-medium">
                    <span className="flex items-center justify-center gap-1.5">
                      <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: colors[i] }} />
                      <span className="truncate max-w-[120px] text-sm">{s.domain}</span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {allSignals.map((signal) => (
                <tr key={signal} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                  <th scope="row" className="px-4 py-2 font-normal text-left">
                    <SignalBadge signal={signal} />
                  </th>
                  {stores.map((store) => {
                    const cs = store.collectionStrategy;
                    const matches = cs?.merchandisingCollections.filter((c) => c.signals.includes(signal)) ?? [];
                    return (
                      <td key={store.domain} className="px-4 py-2 text-center">
                        {matches.length > 0 ? (
                          <span className="text-green-600 dark:text-green-400 font-medium">
                            ✓{matches.length > 1 && (
                              <span className="ml-1 text-sm font-normal text-gray-500 dark:text-gray-400">
                                ({matches.length})
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-600">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
