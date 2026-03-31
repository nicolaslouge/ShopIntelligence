"use client";

import { StoreMetrics } from "@/lib/analysis/types";

interface Props {
  stores: StoreMetrics[];
  colors: string[];
}

const ROWS: { label: string; getValue: (s: StoreMetrics) => string }[] = [
  {
    label: "Total Products",
    getValue: (s) => String(s.catalogSize.totalProducts),
  },
  {
    label: "Total Collections",
    getValue: (s) =>
      s.catalogSize.totalCollections != null
        ? String(s.catalogSize.totalCollections)
        : "—",
  },
  {
    label: "Unique Vendors",
    getValue: (s) => String(s.assortment.uniqueVendors),
  },
  {
    label: "Unique Product Types",
    getValue: (s) => String(s.assortment.uniqueProductTypes),
  },
  {
    label: "Avg Price",
    getValue: (s) => `$${s.pricing.averagePrice.toFixed(2)}`,
  },
  {
    label: "Avg Variants per Product",
    getValue: (s) => String(s.complexity.avgVariantsPerProduct),
  },
];

export default function CatalogOverview({ stores, colors }: Props) {
  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Catalog Overview</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-base border-collapse">
          <thead>
            <tr>
              <td className="w-40" />
              {stores.map((store, i) => (
                <th
                  key={store.domain}
                  scope="col"
                  className="text-left py-2 px-3 font-semibold"
                >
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
            {ROWS.map((row) => (
              <tr
                key={row.label}
                className="border-t border-gray-100 dark:border-gray-800"
              >
                <th scope="row" className="py-2 px-3 text-gray-600 dark:text-gray-400 font-normal text-left">
                  {row.label}
                </th>
                {stores.map((store) => (
                  <td key={store.domain} className="py-2 px-3 font-mono">
                    {row.getValue(store)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
