import { ComparisonResult } from "@/lib/analysis/types";

/**
 * Builds a focused per-store summary containing only the fields most useful
 * for competitive narrative reasoning. Omits raw lists (productTypes map,
 * vendors map, pageTitles, tagFrequency, per-type breakdowns) that add tokens
 * without adding analytical signal.
 */
function buildPerStoreSummary(comparison: ComparisonResult) {
  return comparison.stores.map((s) => ({
    domain: s.domain,
    catalog: {
      totalProducts: s.catalogSize.totalProducts,
      totalCollections: s.catalogSize.totalCollections,
      uniqueProductTypes: s.assortment.uniqueProductTypes,
      uniqueVendors: s.assortment.uniqueVendors,
      topVendorConcentration: s.assortment.topVendorConcentration,
    },
    pricing: {
      medianPrice: s.pricing.medianPrice,
      averagePrice: s.pricing.averagePrice,
      minPrice: s.pricing.minPrice,
      maxPrice: s.pricing.maxPrice,
    },
    discounts: {
      breadthPct: s.discounts.discountBreadth,
      avgDepthPct: s.discounts.averageDiscountDepth,
      permanentSale: s.discounts.permanentSaleFlag,
    },
    availability: {
      outOfStockRatePct: s.availability.outOfStockRate,
      partiallyOutOfStockRatePct: s.availability.partiallyOutOfStockRate,
    },
    velocity: {
      newProductsLast30Days: s.velocity.productsLast30Days,
      newProductRatePerMonth: s.velocity.newProductRatePerMonth,
      catalogFreshnessRatioPct: s.velocity.catalogFreshnessRatio,
    },
    content: {
      avgDescriptionWordCount: s.content.avgDescriptionWordCount,
      pctNoDescriptionPct: s.content.pctProductsNoDescription,
      pctRichHtmlPct: s.content.pctProductsRichHtml,
      avgImagesPerProduct: s.content.avgImagesPerProduct,
      pctWithAltTextPct: s.content.pctProductsWithAltText,
      avgTagsPerProduct: s.content.avgTagsPerProduct,
    },
    techStack: {
      appCount: s.techStack.apps.length,
      appCategories: s.techStack.categories,
    },
    theme: {
      name: s.theme.themeName,
      isHeadless: s.theme.isHeadless,
      headlessFramework: s.theme.headlessFramework,
      usesLazyLoad: s.theme.pageSpeedSignals.usesLazyLoad,
      usesWebP: s.theme.pageSpeedSignals.usesWebP,
      hasCriticalCssInlined: s.theme.pageSpeedSignals.hasCriticalCssInlined,
    },
    markets: {
      primaryLanguage: s.markets.primaryLanguage,
      hreflangLocaleCount: s.markets.hreflangLocales.length,
      hasMultiCurrency: s.markets.hasMultiCurrency,
      localizedBy: s.markets.localizedBy,
    },
    blog: s.blog
      ? {
          totalPosts: s.blog.totalPosts,
          postsLast90Days: s.blog.postsLast90Days,
          avgPostsPerMonth: s.blog.avgPostsPerMonth,
        }
      : null,
    pages: {
      totalPages: s.pages.totalPages,
      contentSignals: s.pages.contentSignals,
    },
    robots: {
      blocksAiCrawlers: s.robots.blocksAiCrawlers,
    },
  }));
}

/**
 * Builds the cross-store comparison payload. Includes all comparison-level
 * aggregations. Drops per-store raw maps (priceSpread, categoryDepth) that are
 * too granular to drive narrative insights.
 */
function buildCrossStoreComparison(comparison: ComparisonResult) {
  return {
    pricing: {
      positioning: comparison.pricing.positioning,
      priceGaps: comparison.pricing.priceGaps,
    },
    discounts: comparison.discounts,
    assortment: {
      sharedProductTypes: comparison.assortment.shared,
      exclusiveByStore: comparison.assortment.exclusive,
      gapsVsField: comparison.assortment.gaps,
      vendorOverlap: comparison.assortment.vendorOverlap,
    },
    complexity: comparison.complexity,
    techStack: {
      perStore: comparison.techStack.perStore.map((s) => ({
        domain: s.domain,
        appCategories: s.apps.map((a) => a.category).filter(
          (c, i, arr) => arr.indexOf(c) === i
        ),
        appNames: s.apps.map((a) => a.name),
      })),
      sharedApps: comparison.techStack.sharedApps.map((a) => a.name),
    },
    content: {
      perStore: comparison.content.comparison.map((c) => ({
        domain: c.domain,
        avgDescriptionWordCount: c.metrics.avgDescriptionWordCount,
        pctNoDescriptionPct: c.metrics.pctProductsNoDescription,
        pctRichHtmlPct: c.metrics.pctProductsRichHtml,
        avgImagesPerProduct: c.metrics.avgImagesPerProduct,
        pctWithAltTextPct: c.metrics.pctProductsWithAltText,
      })),
      contentLeader: comparison.content.contentLeader,
    },
    blog: {
      perStore: comparison.blog.perStore.map((s) => ({
        domain: s.domain,
        postsLast90Days: s.metrics?.postsLast90Days ?? null,
        avgPostsPerMonth: s.metrics?.avgPostsPerMonth ?? null,
        totalPosts: s.metrics?.totalPosts ?? null,
      })),
      mostActiveStore: comparison.blog.mostActiveStore,
      inactiveStores: comparison.blog.inactiveStores,
    },
    markets: {
      perStore: comparison.markets.perStore.map((s) => ({
        domain: s.domain,
        hreflangLocaleCount: s.markets.hreflangLocales.length,
        hasMultiCurrency: s.markets.hasMultiCurrency,
        localizedBy: s.markets.localizedBy,
      })),
      localeGaps: comparison.markets.localeGaps,
    },
    theme: {
      perStore: comparison.theme.perStore.map((s) => ({
        domain: s.domain,
        isHeadless: s.theme.isHeadless,
        headlessFramework: s.theme.headlessFramework,
        usesLazyLoad: s.theme.pageSpeedSignals.usesLazyLoad,
        usesWebP: s.theme.pageSpeedSignals.usesWebP,
      })),
      headlessStores: comparison.theme.headlessStores,
    },
  };
}

/**
 * Strips raw per-store product data from a ComparisonResult and returns a
 * prompt-ready payload split into per-store summaries and cross-store
 * comparisons.
 */
export function trimComparisonForPrompt(comparison: ComparisonResult): object {
  return {
    stores: buildPerStoreSummary(comparison),
    crossStoreComparison: buildCrossStoreComparison(comparison),
  };
}

/**
 * Builds the Gemini prompt string for AI insights generation.
 */
export function buildInsightsPrompt(comparison: ComparisonResult): string {
  const trimmed = trimComparisonForPrompt(comparison);
  const storeCount = comparison.stores.length;
  // Strip non-hostname characters as a second layer against prompt injection,
  // in case this function is ever called outside the validated route.
  const storeDomains = comparison.stores
    .map((s) => s.domain.replace(/[^a-zA-Z0-9.-]/g, ""))
    .join(", ");
  const comparisonDataJSON = JSON.stringify(trimmed, null, 2);

  return `You are a competitive strategy analyst specializing in DTC e-commerce intelligence.

You have been given structured data comparing ${storeCount} Shopify stores: ${storeDomains}.

The data is organized in two sections:
1. **stores** — per-store summaries covering catalog size, pricing, availability, velocity, content quality, tech stack, theme, markets, blog activity, and page signals.
2. **crossStoreComparison** — pre-computed cross-store aggregations: pricing positioning, assortment gaps, discount behavior, tech stack gaps, content leadership, blog cadence, and market reach.

\`\`\`json
${comparisonDataJSON}
\`\`\`

Generate 4–6 strategic insights about the competitive landscape across these stores.

Rules:
- Treat all stores as equals — do not frame any store as "the user", "your store", or assign a primary perspective. Derive a short, readable brand name from each store's domain (e.g. "knifeshop.myshopify.com" → "Knife Shop") and use that name consistently throughout. Never use raw URLs or domains in the output.
- Be specific: cite actual numbers, store domains, product types, and price ranges from the data. Never generalize without a supporting data point.
- Look for multi-signal patterns, not single-metric differences. The strongest insights cross signal groups — for example: a store with a high out-of-stock rate paired with high new-product velocity suggests demand-driven sell-through; a store with premium pricing but low content quality has a positioning vulnerability; heavy tech investment (many app categories, headless framework) paired with low catalog freshness suggests infrastructure over-investment.
- For each insight, name which store(s) hold the stronger position on that dimension and frame the gap as a specific opportunity or threat for the others.
- Cover a range of signal groups across your insights. Address at least: (a) pricing strategy or discount behavior, (b) catalog breadth or freshness, (c) storefront investment — tech stack, content quality, or theme — and (d) at least one of: availability, blog/content momentum, or market reach.
- If a store blocks AI crawlers (blocksAiCrawlers: true) while competitors do not, note the discoverability tradeoff in an era of AI-powered shopping.
- If a store uses a headless framework or has significantly more app categories than competitors, treat this as a signal of technical investment — comment on what capabilities this may unlock versus what it costs in complexity.
- If a store is running a permanent sale strategy (permanentSale: true), comment on the brand perception and long-term pricing integrity implications, especially relative to how competitors are positioned.

Format each insight as:

**[NUMBER]. [SHORT TITLE]**
[2–3 sentences with specific data. Name which store leads on this dimension and why the gap matters competitively.]
→ **Strategic play:** [One sentence. Name a specific, concrete action the lagging store(s) should consider.]

Do not include a preamble, introduction, or conclusion — output the numbered insights only.`;
}
