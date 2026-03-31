"use client";

import { StoreMetrics, PagesMetrics } from "@/lib/analysis/types";

interface Props {
  stores: StoreMetrics[];
  colors: string[];
}

function Check({ ok }: { ok: boolean }) {
  return ok
    ? <span role="img" aria-label="Yes" className="text-green-600 dark:text-green-400">✓</span>
    : <span role="img" aria-label="No" className="text-gray-300 dark:text-gray-600">—</span>;
}

function Badge({ children, variant = "neutral" }: { children: React.ReactNode; variant?: "red" | "green" | "neutral" }) {
  const cls = {
    red:     "bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-700",
    green:   "bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-700",
    neutral: "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700",
  }[variant];
  return (
    <span className={`inline-block px-1.5 py-0.5 rounded text-sm font-medium border ${cls}`}>
      {children}
    </span>
  );
}

const MAX_DISPLAYED_VENDORS = 4;

const CONTENT_SIGNAL_LABELS: [keyof PagesMetrics["contentSignals"], string][] = [
  ["hasSustainability", "Sustainability"],
  ["hasWarranty",       "Warranty"],
  ["hasAboutUs",        "About Us"],
  ["hasFAQ",            "FAQ"],
  ["hasShipping",       "Shipping"],
  ["hasAffiliates",     "Affiliates"],
  ["hasWholesale",      "Wholesale"],
];

function StoreHeader({ store, color }: { store: StoreMetrics; color: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span aria-hidden="true" className="inline-block w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
      <span className="font-medium text-base truncate">{store.domain}</span>
    </div>
  );
}

export default function PublicSignalsSection({ stores, colors }: Props) {
  return (
    <section className="space-y-8">
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">SEO & Public Signals</h2>

      {/* Sitemap */}
      <div>
        <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-3">
          Sitemap
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stores.map((store, i) => {
            const sm = store.sitemap;
            return (
              <div key={store.domain} className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                <StoreHeader store={store} color={colors[i]} />
                {!sm.sitemapAvailable ? (
                  <p className="text-sm text-gray-600 dark:text-gray-400">Sitemap unavailable</p>
                ) : (
                  <dl className="space-y-2 text-base">
                    <div className="flex justify-between">
                      <dt className="text-gray-500 dark:text-gray-400">Total URLs</dt>
                      <dd className="font-mono font-medium">{sm.totalUrls?.toLocaleString() ?? "—"}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500 dark:text-gray-400">Products</dt>
                      <dd><Check ok={sm.hasProductSitemap} /></dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500 dark:text-gray-400">Pages</dt>
                      <dd><Check ok={sm.hasPagesSitemap} /></dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500 dark:text-gray-400">Blog</dt>
                      <dd><Check ok={sm.hasBlogSitemap} /></dd>
                    </div>
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Robots */}
      <div>
        <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-3">
          Robots.txt
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stores.map((store, i) => {
            const rb = store.robots;
            return (
              <div key={store.domain} className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                <StoreHeader store={store} color={colors[i]} />
                {!rb.robotsAvailable ? (
                  <p className="text-sm text-gray-600 dark:text-gray-400">robots.txt unavailable</p>
                ) : (
                  <dl className="space-y-2 text-base">
                    <div className="flex justify-between items-center">
                      <dt className="text-gray-500 dark:text-gray-400">Blocks AI crawlers</dt>
                      <dd>
                        {rb.blocksAiCrawlers
                          ? <Badge variant="red">Yes</Badge>
                          : <Badge variant="green">No</Badge>}
                      </dd>
                    </div>
                    <div className="flex justify-between items-center">
                      <dt className="text-gray-500 dark:text-gray-400">Allows Googlebot</dt>
                      <dd><Check ok={rb.allowsGooglebot} /></dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500 dark:text-gray-400">Crawl delay</dt>
                      <dd className="font-mono font-medium">
                        {rb.crawlDelay != null ? `${rb.crawlDelay}s` : "—"}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500 dark:text-gray-400">Disallowed paths</dt>
                      <dd className="font-mono font-medium">{rb.disallowedPaths.length}</dd>
                    </div>
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Pages */}
      <div>
        <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-3">
          Static Pages
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stores.map((store, i) => {
            const pg = store.pages;
            return (
              <div key={store.domain} className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                <StoreHeader store={store} color={colors[i]} />
                {!pg.pagesAvailable ? (
                  <p className="text-sm text-gray-600 dark:text-gray-400">Pages unavailable</p>
                ) : (
                  <dl className="space-y-2 text-base">
                    <div className="flex justify-between">
                      <dt className="text-gray-500 dark:text-gray-400">Total pages</dt>
                      <dd className="font-mono font-medium">{pg.totalPages}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500 dark:text-gray-400">Avg word count</dt>
                      <dd className="font-mono font-medium">
                        {pg.avgBodyWordCount != null ? pg.avgBodyWordCount.toLocaleString() : "—"}
                      </dd>
                    </div>
                    {CONTENT_SIGNAL_LABELS.some(([key]) => pg.contentSignals[key]) && (
                      <div className="pt-1 border-t border-gray-100 dark:border-gray-800">
                        <div className="flex flex-wrap gap-1 mt-1">
                          {CONTENT_SIGNAL_LABELS
                            .filter(([key]) => pg.contentSignals[key])
                            .map(([key, label]) => (
                              <Badge key={key} variant="neutral">{label}</Badge>
                            ))}
                        </div>
                      </div>
                    )}
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Featured Products */}
      {stores.every((s) => !s.featuredProducts.suggestAvailable) ? (
        <p className="text-base text-gray-400 dark:text-gray-500">
          Featured Products — Suggest API unavailable in all stores.
        </p>
      ) : (
        <div>
          <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-3">
            Featured Products
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stores.map((store, i) => {
              const fp = store.featuredProducts;
              return (
                <div key={store.domain} className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                  <StoreHeader store={store} color={colors[i]} />
                  {!fp.suggestAvailable ? (
                    <p className="text-sm text-gray-600 dark:text-gray-400">Suggest API unavailable</p>
                  ) : (
                    <dl className="space-y-2 text-base">
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Featured</dt>
                        <dd className="font-mono font-medium">{fp.featuredProducts.length} products</dd>
                      </div>
                      {fp.featuredPriceRange && (
                        <div className="flex justify-between">
                          <dt className="text-gray-500 dark:text-gray-400">Price range</dt>
                          <dd className="font-mono font-medium text-sm">
                            ${fp.featuredPriceRange.min} – ${fp.featuredPriceRange.max}
                          </dd>
                        </div>
                      )}
                      {fp.featuredProductTypes.length > 0 && (
                        <div>
                          <dt className="text-gray-500 dark:text-gray-400 mb-1">Types</dt>
                          <dd className="flex flex-wrap gap-1">
                            {fp.featuredProductTypes.map((t) => (
                              <Badge key={t} variant="neutral">{t}</Badge>
                            ))}
                          </dd>
                        </div>
                      )}
                      {fp.featuredVendors.length > 0 && (
                        <div>
                          <dt className="text-gray-500 dark:text-gray-400 mb-1">Vendors</dt>
                          <dd className="flex flex-wrap gap-1">
                            {fp.featuredVendors.slice(0, MAX_DISPLAYED_VENDORS).map((v) => (
                              <Badge key={v} variant="neutral">{v}</Badge>
                            ))}
                            {fp.featuredVendors.length > MAX_DISPLAYED_VENDORS && (
                              <Badge variant="neutral">+{fp.featuredVendors.length - MAX_DISPLAYED_VENDORS}</Badge>
                            )}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
