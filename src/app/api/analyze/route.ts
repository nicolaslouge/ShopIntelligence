import { NextResponse } from "next/server";
import { z } from "zod";
import { validateUrlFormat, normalizeUrl } from "@/lib/shopify/validators";
import { fetchStoreCatalog } from "@/lib/shopify/fetcher";
import { fetchStorefront, detectApps, detectShopifyExtensions } from "@/lib/shopify/app-detector";
import { detectMarkets } from "@/lib/shopify/market-detector";
import { detectTheme } from "@/lib/shopify/theme-detector";
import { fetchBlogActivity } from "@/lib/shopify/blog-fetcher";
import { fetchSitemapMetrics, fetchRobotsMetrics, fetchPagesMetrics, fetchFeaturedProductsMetrics } from "@/lib/shopify/lightweight-fetchers";
import { computeStoreMetrics } from "@/lib/analysis/metrics";
import { compareStores } from "@/lib/analysis/comparison";
import { AnalysisResponse, CatalogFetchResult, TechStackMetrics, BlogMetrics, MarketSignals, ThemeSignals, SitemapMetrics, RobotsMetrics, PagesMetrics, FeaturedProductsMetrics } from "@/lib/analysis/types";

const storeSchema = z.object({
  url: z.string().max(2048),
  label: z.string().max(100).optional(),
});

const bodySchema = z.object({
  stores: z.array(storeSchema).min(2).max(4),
});

export async function POST(request: Request) {
  const startTime = Date.now();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { stores } = parsed.data;

  // Validate format before normalization (CLAUDE.md: format check first)
  for (const store of stores) {
    const formatError = validateUrlFormat(store.url);
    if (formatError) {
      return NextResponse.json(
        { error: `Invalid URL "${store.url}": ${formatError}` },
        { status: 400 }
      );
    }
  }

  const normalizedUrls = stores.map((s) => normalizeUrl(s.url));

  // Fetch catalogs, storefronts, blog activity, and lightweight signals in parallel.
  // All non-catalog fetches fail gracefully — URLs already validated above.
  const [
    catalogResults, storefrontResults, blogResults,
    sitemapResults, robotsResults, pagesResults, featuredResults,
  ] = await Promise.all([
    Promise.allSettled(normalizedUrls.map((url) => fetchStoreCatalog(url))),
    Promise.allSettled(normalizedUrls.map((url) => fetchStorefront(url))),
    Promise.allSettled(normalizedUrls.map((url) => fetchBlogActivity(url))),
    Promise.allSettled(normalizedUrls.map((url) => fetchSitemapMetrics(url))),
    Promise.allSettled(normalizedUrls.map((url) => fetchRobotsMetrics(url))),
    Promise.allSettled(normalizedUrls.map((url) => fetchPagesMetrics(url))),
    Promise.allSettled(normalizedUrls.map((url) => fetchFeaturedProductsMetrics(url))),
  ]);

  const htmlPerStore = storefrontResults.map((result) =>
    result.status === "fulfilled" ? result.value : ""
  );

  const techStacks: TechStackMetrics[] = htmlPerStore.map((html) => {
    const apps = detectApps(html);
    const categories = [...new Set(apps.map((a) => a.category))].sort();
    const shopifyExtensions = detectShopifyExtensions(html);
    return { apps, categories, shopifyExtensions };
  });

  const marketSignals: MarketSignals[] = htmlPerStore.map(detectMarkets);
  const themeSignals: ThemeSignals[] = htmlPerStore.map(detectTheme);

  const blogMetrics: (BlogMetrics | null)[] = blogResults.map((result) =>
    result.status === "fulfilled" ? result.value : null
  );

  // Lightweight fetchers always return a defined value (never reject), but allSettled
  // ensures any unexpected rejection still falls back to undefined (metrics.ts defaults apply).
  const sitemapMetrics: (SitemapMetrics | undefined)[] = sitemapResults.map((r) =>
    r.status === "fulfilled" ? r.value : undefined
  );
  const robotsMetrics: (RobotsMetrics | undefined)[] = robotsResults.map((r) =>
    r.status === "fulfilled" ? r.value : undefined
  );
  const pagesMetrics: (PagesMetrics | undefined)[] = pagesResults.map((r) =>
    r.status === "fulfilled" ? r.value : undefined
  );
  const featuredMetrics: (FeaturedProductsMetrics | undefined)[] = featuredResults.map((r) =>
    r.status === "fulfilled" ? r.value : undefined
  );

  type Entry = { catalog: CatalogFetchResult; storeIndex: number };
  const successful: Entry[] = [];
  for (let i = 0; i < catalogResults.length; i++) {
    const result = catalogResults[i];
    if (result.status === "fulfilled") {
      successful.push({ catalog: result.value, storeIndex: i });
    }
  }

  if (successful.length < 2) {
    return NextResponse.json(
      { error: "At least 2 valid Shopify stores are needed to run a comparison." },
      { status: 400 }
    );
  }

  // Guard: ensure the user's own store (stores[0]) was among the successes.
  // If it failed, gap analysis perspective would silently invert — return a clear
  // error rather than proceeding with a competitor as the reference store.
  if (successful[0].storeIndex !== 0) {
    return NextResponse.json(
      {
        error:
          "The first store URL could not be fetched. Please check the URL and try again.",
      },
      { status: 400 }
    );
  }

  // First store = user's store (invariant: stores[0] is always the user's store if it succeeded;
  // if it failed, the first entry in successful[] becomes the reference — callers should ensure
  // the user's store URL is submitted first)
  const storeMetrics = successful.map(({ catalog, storeIndex }) =>
    computeStoreMetrics(
      catalog.domain,
      catalog.products,
      catalog.collections,
      stores[storeIndex].label,
      catalog.warnings,
      techStacks[storeIndex],
      blogMetrics[storeIndex],
      marketSignals[storeIndex],
      themeSignals[storeIndex],
      new Date(),
      sitemapMetrics[storeIndex],
      robotsMetrics[storeIndex],
      pagesMetrics[storeIndex],
      featuredMetrics[storeIndex]
    )
  );

  const comparison = compareStores(storeMetrics);

  const totalTimeMs = Date.now() - startTime;

  const response: AnalysisResponse = {
    comparison,
    aiInsights: null,
    totalTimeMs,
  };

  return NextResponse.json(response);
}
