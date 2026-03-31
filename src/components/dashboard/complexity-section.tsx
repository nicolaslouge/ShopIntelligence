"use client";

import { ComparisonResult, StoreMetrics } from "@/lib/analysis/types";

interface Props {
  complexity: ComparisonResult["complexity"];
  stores: StoreMetrics[];
  colors: string[];
}

export default function ComplexitySection({ complexity, stores, colors }: Props) {
  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Catalog Complexity</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-base border-collapse">
          <thead>
            <tr>
              <td className="w-40" />
              {complexity.comparison.map((entry, i) => (
                <th
                  key={entry.domain}
                  scope="col"
                  className="text-left py-2 px-3 font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-block w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: colors[i] }}
                    />
                    {entry.domain}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <th scope="row" className="py-2 px-3 text-gray-600 dark:text-gray-400 font-normal text-left">
                Avg Variants
              </th>
              {complexity.comparison.map((entry) => (
                <td key={entry.domain} className="py-2 px-3 font-mono">
                  {entry.avgVariants}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <th scope="row" className="py-2 px-3 text-gray-600 dark:text-gray-400 font-normal text-left">
                Avg Images
              </th>
              {complexity.comparison.map((entry) => (
                <td key={entry.domain} className="py-2 px-3 font-mono">
                  {entry.avgImages}
                </td>
              ))}
            </tr>
            <tr className="border-t border-gray-100 dark:border-gray-800">
              <th scope="row" className="py-2 px-3 text-gray-600 dark:text-gray-400 font-normal text-left">
                Total Products
              </th>
              {complexity.comparison.map((entry) => (
                <td key={entry.domain} className="py-2 px-3 font-mono">
                  {entry.totalProducts}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
