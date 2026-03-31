"use client";

import { StoreMetrics, ComparisonResult } from "@/lib/analysis/types";

interface Props {
  techStack: ComparisonResult["techStack"];
  stores: StoreMetrics[];
  colors: string[];
}

const CATEGORY_ORDER = [
  "Email / SMS",
  "Reviews",
  "Subscriptions",
  "Loyalty",
  "Support",
  "Upsell",
  "Search",
  "Localization",
];

export default function TechStackSection({ techStack, stores, colors }: Props) {
  const allCategories = Array.from(
    new Set(stores.flatMap((s) => s.techStack.categories))
  ).sort((a, b) => {
    const ai = CATEGORY_ORDER.indexOf(a);
    const bi = CATEGORY_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  if (allCategories.length === 0) {
    return (
      <section>
        <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Apps &amp; Integrations</h2>
        <p className="text-base text-gray-500 dark:text-gray-400">
          No third-party apps detected in any store&apos;s storefront.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Apps &amp; Extensions</h2>

      <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-3">
        Third-Party Apps
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-base border-collapse table-fixed">
          <thead>
            <tr>
              <th className="w-44" />
              {stores.map((store, i) => (
                <th key={store.domain} className="text-left py-2 px-3 font-semibold">
                  <span className="flex items-center gap-2">
                    <span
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
            {allCategories.map((category) => {
              return (
                <tr key={category} className="border-t border-gray-100 dark:border-gray-800">
                  <td className="py-2 px-3 text-gray-700 dark:text-gray-300 font-medium">
                    {category}
                  </td>
                  {stores.map((store) => {
                    const storeApps = store.techStack.apps.filter(
                      (a) => a.category === category
                    );
                    return (
                      <td
                        key={store.domain}
                        className="py-2 px-3"
                      >
                        {storeApps.length > 0 ? (
                          <span className="text-gray-800 dark:text-gray-200">
                            {storeApps.map((a) => a.name).join(", ")}
                          </span>
                        ) : (
                          <span className="text-gray-400 dark:text-gray-600">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {stores.some((s) => s.techStack.shopifyExtensions.length > 0) && (
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-3">
            Shopify App Extensions
          </h3>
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
                  <td className="py-2 px-3 text-gray-700 dark:text-gray-300 font-medium">
                    Detected
                  </td>
                  {stores.map((store) => (
                    <td key={store.domain} className="py-2 px-3">
                      {store.techStack.shopifyExtensions.length > 0 ? (
                        <ul className="space-y-0.5">
                          {store.techStack.shopifyExtensions.map((name) => (
                            <li key={name} className="text-gray-800 dark:text-gray-200">
                              {name}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-gray-400 dark:text-gray-600">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
