"use client";

import { StoreMetrics, ComparisonResult } from "@/lib/analysis/types";

interface Props {
  markets: ComparisonResult["markets"];
  stores: StoreMetrics[];
  colors: string[];
}

export default function MarketsSection({ markets, stores, colors }: Props) {
  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Markets &amp; Languages</h2>

      <div className="overflow-x-auto">
        <table className="w-full text-base border-collapse table-fixed">
          <thead>
            <tr>
              <th className="w-44" />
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
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">Primary language</td>
              {markets.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3 font-mono">
                  {entry.markets.primaryLanguage ?? "—"}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">Locales targeted</td>
              {markets.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3">
                  {entry.markets.hreflangLocales.length > 0 ? (
                    <span className="font-mono">
                      {entry.markets.hreflangLocales.join(", ")}
                    </span>
                  ) : (
                    <span className="text-gray-400 dark:text-gray-600">—</span>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">Multi-currency</td>
              {markets.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3">
                  {entry.markets.hasMultiCurrency ? (
                    <span className="text-green-700 dark:text-green-400 font-medium">Yes</span>
                  ) : (
                    <span className="text-gray-400 dark:text-gray-600">No</span>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">Localized by</td>
              {markets.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3 font-mono">
                  {entry.markets.localizedBy ?? "—"}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
