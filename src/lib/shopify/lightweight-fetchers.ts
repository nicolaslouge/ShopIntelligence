import { SitemapMetrics, RobotsMetrics, PagesMetrics, FeaturedProductsMetrics } from "@/lib/analysis/types";
import { validateUrlFormat } from "./validators";

const TIMEOUT_MS = 8000;
const MAX_CHILD_SITEMAPS = 10;
const MAX_SITEMAP_URLS = 50_000;

// ─── Sitemap ──────────────────────────────────────────────────────────────────

const UNAVAILABLE_SITEMAP: SitemapMetrics = {
  sitemapAvailable: false,
  totalUrls: null,
  contentSections: [],
  hasProductSitemap: false,
  hasPagesSitemap: false,
  hasBlogSitemap: false,
};

function extractLocs(xml: string): string[] {
  const re = /<loc>\s*(https?:\/\/[^<]+?)\s*<\/loc>/gi;
  const locs: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    locs.push(m[1].trim());
  }
  return locs;
}

function detectContentSections(urls: string[]): string[] {
  const PATTERNS: [string, string][] = [
    ["products",    "/products"],
    ["collections", "/collections"],
    ["pages",       "/pages"],
    ["blogs",       "/blogs"],
    ["articles",    "/articles"],
  ];
  const found = new Set<string>();
  for (const url of urls) {
    for (const [section, pat] of PATTERNS) {
      if (url.includes(pat)) found.add(section);
    }
  }
  return [...found].sort();
}

function sitemapFromSections(
  contentSections: string[],
  totalUrls: number
): SitemapMetrics {
  return {
    sitemapAvailable: true,
    totalUrls,
    contentSections,
    hasProductSitemap: contentSections.includes("products"),
    hasPagesSitemap:   contentSections.includes("pages"),
    hasBlogSitemap:    contentSections.includes("blogs") || contentSections.includes("articles"),
  };
}

export async function fetchSitemapMetrics(normalizedUrl: string): Promise<SitemapMetrics> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${normalizedUrl}/sitemap.xml`, { signal: controller.signal });
    if (!response.ok) return UNAVAILABLE_SITEMAP;
    const xml = await response.text();

    if (xml.includes("<sitemapindex")) {
      // Sitemap index — fetch child sitemaps within the shared time budget.
      // Detect sections from the actual content URLs inside child sitemaps, not the index URLs.
      const childUrls = extractLocs(xml)
        .filter((url) => validateUrlFormat(url) === null) // SSRF guard
        .slice(0, MAX_CHILD_SITEMAPS);                    // cap parallel fetches

      const childResults = await Promise.allSettled(
        childUrls.map(async (url) => {
          // redirect: "manual" prevents auto-following redirects to private IPs
          // that could bypass the validateUrlFormat check above.
          const r = await fetch(url, { signal: controller.signal, redirect: "manual" });
          if (!r.ok) return [] as string[];
          return extractLocs(await r.text());
        })
      );
      const allContentUrls = childResults
        .flatMap((r) => r.status === "fulfilled" ? r.value : [])
        .slice(0, MAX_SITEMAP_URLS);
      return sitemapFromSections(detectContentSections(allContentUrls), allContentUrls.length);
    } else {
      // Flat sitemap
      const locs = extractLocs(xml).slice(0, MAX_SITEMAP_URLS);
      return sitemapFromSections(detectContentSections(locs), locs.length);
    }
  } catch {
    return UNAVAILABLE_SITEMAP;
  } finally {
    clearTimeout(timeout);
  }
}

// ─── Robots ───────────────────────────────────────────────────────────────────

const UNAVAILABLE_ROBOTS: RobotsMetrics = {
  robotsAvailable: false,
  disallowedPaths: [],
  blocksAiCrawlers: false,
  allowsGooglebot: true,
  crawlDelay: null,
};

const AI_CRAWLERS = [
  "GPTBot", "ClaudeBot", "anthropic-ai", "CCBot", "Googlebot-Extended", "PerplexityBot",
];

function parseRobots(text: string): RobotsMetrics {
  const disallowedPaths: string[] = [];
  let blocksAiCrawlers = false;
  let allowsGooglebot = true;
  let crawlDelay: number | null = null;
  let currentAgent: string | null = null;

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();

    if (!line) { currentAgent = null; continue; } // blank line ends record
    if (line.startsWith("#")) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const field = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (field === "user-agent") { currentAgent = value; continue; }
    if (currentAgent === null) continue;

    if (field === "disallow") {
      if (currentAgent === "*" && value) {
        disallowedPaths.push(value);
      }
      if (value === "/") {
        const agentLower = currentAgent.toLowerCase();
        if (AI_CRAWLERS.some((b) => b.toLowerCase() === agentLower)) blocksAiCrawlers = true;
        if (agentLower === "googlebot") allowsGooglebot = false;
      }
    }

    if (field === "crawl-delay" && currentAgent === "*") {
      const val = parseFloat(value);
      if (!isNaN(val)) crawlDelay = val;
    }
  }

  return { robotsAvailable: true, disallowedPaths, blocksAiCrawlers, allowsGooglebot, crawlDelay };
}

export async function fetchRobotsMetrics(normalizedUrl: string): Promise<RobotsMetrics> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${normalizedUrl}/robots.txt`, { signal: controller.signal });
    if (!response.ok) return UNAVAILABLE_ROBOTS;
    return parseRobots(await response.text());
  } catch {
    return UNAVAILABLE_ROBOTS;
  } finally {
    clearTimeout(timeout);
  }
}

// ─── Pages ────────────────────────────────────────────────────────────────────

const UNAVAILABLE_PAGES: PagesMetrics = {
  pagesAvailable: false,
  totalPages: 0,
  pageTitles: [],
  contentSignals: {
    hasSustainability: false,
    hasWarranty: false,
    hasAboutUs: false,
    hasFAQ: false,
    hasShipping: false,
    hasAffiliates: false,
    hasWholesale: false,
  },
  avgBodyWordCount: null,
};

const PAGE_SIGNALS: [keyof PagesMetrics["contentSignals"], string[]][] = [
  ["hasSustainability", ["sustainab", "environment", "eco", "carbon", "ethical"]],
  ["hasWarranty",       ["warrant", "guarantee", "repair"]],
  ["hasAboutUs",        ["about", "our story", "who we are"]],
  ["hasFAQ",            ["faq", "frequently asked", "questions"]],
  ["hasShipping",       ["shipping", "delivery", "returns", "exchange"]],
  ["hasAffiliates",     ["affiliate", "ambassador", "referral", "partner"]],
  ["hasWholesale",      ["wholesale", "trade", "b2b", "reseller"]],
];

export async function fetchPagesMetrics(normalizedUrl: string): Promise<PagesMetrics> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${normalizedUrl}/pages.json?limit=250`, { signal: controller.signal });
    if (!response.ok) return UNAVAILABLE_PAGES;
    const data: unknown = await response.json();
    if (!data || !Array.isArray((data as { pages?: unknown }).pages)) return UNAVAILABLE_PAGES;

    const pages = (data as { pages: { title: string; body_html: string | null }[] }).pages;
    const pageTitles = pages.map((p) => p.title);

    const contentSignals: PagesMetrics["contentSignals"] = {
      hasSustainability: false, hasWarranty: false, hasAboutUs: false,
      hasFAQ: false, hasShipping: false, hasAffiliates: false, hasWholesale: false,
    };
    for (const title of pageTitles) {
      const lower = title.toLowerCase();
      for (const [key, keywords] of PAGE_SIGNALS) {
        if (!contentSignals[key]) contentSignals[key] = keywords.some((kw) => lower.includes(kw));
      }
    }

    let totalWords = 0;
    let pageCount = 0;
    for (const page of pages) {
      const html = page.body_html ?? "";
      if (!html.trim()) continue;
      const text = html.replace(/<[^>]*>/g, " ").trim();
      totalWords += text.split(/\s+/).filter((w) => w.length > 0).length;
      pageCount++;
    }

    return {
      pagesAvailable: true,
      totalPages: pages.length,
      pageTitles,
      contentSignals,
      avgBodyWordCount: pageCount > 0 ? Math.round(totalWords / pageCount) : null,
    };
  } catch {
    return UNAVAILABLE_PAGES;
  } finally {
    clearTimeout(timeout);
  }
}

// ─── Featured Products ────────────────────────────────────────────────────────

const UNAVAILABLE_FEATURED: FeaturedProductsMetrics = {
  suggestAvailable: false,
  featuredProducts: [],
  featuredProductTypes: [],
  featuredVendors: [],
  featuredPriceRange: null,
};

export async function fetchFeaturedProductsMetrics(normalizedUrl: string): Promise<FeaturedProductsMetrics> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(
      `${normalizedUrl}/search/suggest.json?q=&resources[type]=product&resources[limit]=10`,
      { signal: controller.signal }
    );
    if (!response.ok) return UNAVAILABLE_FEATURED;

    const data: unknown = await response.json();
    // Validate response shape — varies by Shopify version
    const products = (data as { resources?: { results?: { products?: unknown[] } } })
      ?.resources?.results?.products;
    if (!Array.isArray(products)) return UNAVAILABLE_FEATURED;

    const featuredProducts = products.map((p) => {
      const raw = p as Record<string, unknown>;
      return {
        title:       String(raw.title       ?? ""),
        productType: String(raw.product_type ?? ""),
        vendor:      String(raw.vendor      ?? ""),
        price:       parseFloat(String(raw.price ?? "0")) || 0,
      };
    });

    const featuredProductTypes = [...new Set(featuredProducts.map((p) => p.productType).filter(Boolean))];
    const featuredVendors      = [...new Set(featuredProducts.map((p) => p.vendor).filter(Boolean))];

    const prices = featuredProducts.map((p) => p.price).filter(isFinite);
    const featuredPriceRange = prices.length > 0
      ? {
          min: Math.min(...prices),
          max: Math.max(...prices),
          avg: Math.round((prices.reduce((a, b) => a + b, 0) / prices.length) * 100) / 100,
        }
      : null;

    return { suggestAvailable: true, featuredProducts, featuredProductTypes, featuredVendors, featuredPriceRange };
  } catch {
    return UNAVAILABLE_FEATURED;
  } finally {
    clearTimeout(timeout);
  }
}
