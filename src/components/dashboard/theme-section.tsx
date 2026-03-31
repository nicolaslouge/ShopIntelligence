"use client";

import { StoreMetrics, ComparisonResult } from "@/lib/analysis/types";

interface Props {
  theme: ComparisonResult["theme"];
  stores: StoreMetrics[];
  colors: string[];
}

export default function ThemeSection({ theme, stores, colors }: Props) {
  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Theme &amp; Storefront</h2>

      {theme.headlessStores.length > 0 && (
        <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
          <p className="text-base font-medium text-blue-800 dark:text-blue-300">
            Running headless:{" "}
            <span className="font-normal">{theme.headlessStores.join(", ")}</span>
          </p>
        </div>
      )}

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
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">Theme</td>
              {theme.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3 font-mono">
                  {entry.theme.themeName ?? "—"}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">Headless</td>
              {theme.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3">
                  {entry.theme.isHeadless ? (
                    <span className="text-blue-700 dark:text-blue-400 font-medium">
                      {entry.theme.headlessFramework ?? "Yes"}
                    </span>
                  ) : (
                    <span className="text-gray-500 dark:text-gray-400">No</span>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">Lazy load images</td>
              {theme.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3">
                  {entry.theme.pageSpeedSignals.usesLazyLoad ? (
                    <span className="text-green-700 dark:text-green-400 font-medium">Yes</span>
                  ) : (
                    <span className="text-gray-500 dark:text-gray-400">No</span>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">WebP images</td>
              {theme.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3">
                  {entry.theme.pageSpeedSignals.usesWebP ? (
                    <span className="text-green-700 dark:text-green-400 font-medium">Yes</span>
                  ) : (
                    <span className="text-gray-500 dark:text-gray-400">No</span>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <td className="py-2 px-3 text-gray-700 dark:text-gray-300">Critical CSS inlined</td>
              {theme.perStore.map((entry) => (
                <td key={entry.domain} className="py-2 px-3">
                  {entry.theme.pageSpeedSignals.hasCriticalCssInlined ? (
                    <span className="text-green-700 dark:text-green-400 font-medium">Yes</span>
                  ) : (
                    <span className="text-gray-500 dark:text-gray-400">No</span>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
