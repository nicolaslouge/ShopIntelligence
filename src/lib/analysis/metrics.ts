import { ShopifyProduct } from "@/lib/shopify/types";
import {
  NormalizedProduct,
  NormalizedVariant,
  StoreMetrics,
  PricingMetrics,
  DiscountMetrics,
  AssortmentMetrics,
  AvailabilityMetrics,
  VelocityMetrics,
  CollectionStrategyMetrics,
  ComplexityMetrics,
  CollectionMetrics,
  ContentMetrics,
  TechStackMetrics,
  BlogMetrics,
  MarketSignals,
  ThemeSignals,
  SitemapMetrics,
  RobotsMetrics,
  PagesMetrics,
  FeaturedProductsMetrics,
} from "./types";

// ─── Thresholds ───────────────────────────────────────────────────────────────

// Stores where ≥80% of products are discounted are considered to run a
// permanent sale pricing strategy (e.g. SSENSE, Overstock-style stores).
const PERMANENT_SALE_THRESHOLD = 0.8;

// ─── Normalization ────────────────────────────────────────────────────────────

export function normalizeProduct(raw: ShopifyProduct): NormalizedProduct {
  const variants: NormalizedVariant[] = (raw.variants ?? []).map((v) => ({
    id: v.id,
    price: parseFloat(v.price),
    compareAtPrice:
      v.compare_at_price != null ? parseFloat(v.compare_at_price) : null,
    available: v.available,
    option1: v.option1,
    option2: v.option2,
    option3: v.option3,
  }));

  return {
    id: raw.id,
    title: raw.title,
    handle: raw.handle,
    vendor: raw.vendor || "Unknown Vendor",
    productType: raw.product_type || "Uncategorized",
    tags: raw.tags ?? [],
    imageCount: raw.images?.length ?? 0,
    createdAt: raw.created_at,
    variants: variants.length > 0 ? variants : [],
    options: (raw.options ?? []).map((o) => ({ name: o.name, values: o.values })),
  };
}

export function normalizeProducts(raw: ShopifyProduct[]): NormalizedProduct[] {
  return raw.map(normalizeProduct);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function median(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function bucketPrices(prices: number[]): Record<string, number> {
  const dist: Record<string, number> = {
    "$0-10": 0, "$10-25": 0, "$25-50": 0, "$50-100": 0, "$100-200": 0, "$200+": 0,
  };
  for (const price of prices) {
    if (price < 10) dist["$0-10"]++;
    else if (price < 25) dist["$10-25"]++;
    else if (price < 50) dist["$25-50"]++;
    else if (price < 100) dist["$50-100"]++;
    else if (price < 200) dist["$100-200"]++;
    else dist["$200+"]++;
  }
  return dist;
}

function sortedDesc(map: Record<string, number>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(map).sort(([, a], [, b]) => b - a)
  );
}

// ─── Pricing ──────────────────────────────────────────────────────────────────

export function computePricingMetrics(products: NormalizedProduct[]): PricingMetrics {
  if (products.length === 0) {
    return {
      averagePrice: 0,
      medianPrice: 0,
      minPrice: 0,
      maxPrice: 0,
      priceDistribution: {
        "$0-10": 0, "$10-25": 0, "$25-50": 0, "$50-100": 0, "$100-200": 0, "$200+": 0,
      },
      priceDistributionByType: {},
      pricingPatterns: { ending99: 0, ending95: 0, ending00: 0, other: 0 },
      uniquePricePoints: 0,
    };
  }

  // Population A — one price per product (minimum variant price).
  // Used for: averagePrice, medianPrice, minPrice, maxPrice.
  // Note: a product with variants at $10 and $500 contributes only $10 here.
  // Products with no variants are excluded (Math.min(...[]) = Infinity).
  const productPrices = products
    .map((p) =>
      p.variants.reduce((min, v) => Math.min(min, v.price), Infinity)
    )
    .filter((price) => isFinite(price));

  if (productPrices.length === 0) {
    // All products had empty variants — fall back to zero rather than NaN/Infinity
    return {
      averagePrice: 0,
      medianPrice: 0,
      minPrice: 0,
      maxPrice: 0,
      priceDistribution: {
        "$0-10": 0, "$10-25": 0, "$25-50": 0, "$50-100": 0, "$100-200": 0, "$200+": 0,
      },
      priceDistributionByType: {},
      pricingPatterns: { ending99: 0, ending95: 0, ending00: 0, other: 0 },
      uniquePricePoints: 0,
    };
  }

  const sortedProductPrices = [...productPrices].sort((a, b) => a - b);

  // Population B — every variant price across all products.
  // Used for: priceDistribution, pricingPatterns, uniquePricePoints.
  // The same product with variants at $10 and $500 contributes BOTH values here,
  // so distribution buckets and pattern percentages reflect the full variant catalogue.
  const allVariantPrices = products.flatMap((p) => p.variants.map((v) => v.price));

  const distribution = bucketPrices(allVariantPrices);

  // Per product-type distribution (Population B per type)
  const typeVariantPrices: Record<string, number[]> = {};
  for (const product of products) {
    const prices = product.variants.map((v) => v.price);
    if (!typeVariantPrices[product.productType]) {
      typeVariantPrices[product.productType] = [];
    }
    typeVariantPrices[product.productType].push(...prices);
  }
  const priceDistributionByType: Record<string, Record<string, number>> = {};
  for (const [type, prices] of Object.entries(typeVariantPrices)) {
    priceDistributionByType[type] = bucketPrices(prices);
  }

  let ending99 = 0, ending95 = 0, ending00 = 0, other = 0;
  for (const price of allVariantPrices) {
    // Use integer arithmetic to avoid IEEE 754 rounding errors.
    // e.g. 19.99 % 1 can produce 0.989999... → Math.round gives 99, but
    // Math.round(19.99 * 100) % 100 reliably gives 99.
    const cents = Math.round(price * 100) % 100;
    if (cents === 99) ending99++;
    else if (cents === 95) ending95++;
    else if (cents === 0) ending00++;
    else other++;
  }

  const total = allVariantPrices.length;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);

  const uniquePricePoints = new Set(allVariantPrices).size;

  const sum = productPrices.reduce((a, b) => a + b, 0);

  return {
    averagePrice: Math.round((sum / productPrices.length) * 100) / 100,
    medianPrice: median(sortedProductPrices),
    minPrice: sortedProductPrices[0],
    maxPrice: sortedProductPrices[sortedProductPrices.length - 1],
    priceDistribution: distribution,
    priceDistributionByType,
    pricingPatterns: {
      ending99: pct(ending99),
      ending95: pct(ending95),
      ending00: pct(ending00),
      other: pct(other),
    },
    uniquePricePoints,
  };
}

// ─── Discounts ────────────────────────────────────────────────────────────────

export function computeDiscountMetrics(products: NormalizedProduct[]): DiscountMetrics {
  if (products.length === 0) {
    return {
      discountBreadth: 0,
      averageDiscountDepth: 0,
      maxDiscount: 0,
      permanentSaleFlag: false,
      discountsByProductType: {},
    };
  }

  let discountedProductCount = 0;
  const discountDepths: number[] = [];
  let maxDiscount = 0;

  // Per-product-type tracking: { type → [discounted, total] }
  const typeStats: Record<string, [number, number]> = {};

  for (const product of products) {
    const type = product.productType;
    if (!typeStats[type]) typeStats[type] = [0, 0];
    typeStats[type][1]++;

    let productHasDiscount = false;

    for (const variant of product.variants) {
      const { price, compareAtPrice } = variant;
      if (compareAtPrice == null) continue;
      if (compareAtPrice <= price) continue; // merchant error — ignore

      const depth = ((compareAtPrice - price) / compareAtPrice) * 100;
      discountDepths.push(depth);
      if (depth > maxDiscount) maxDiscount = depth;
      productHasDiscount = true;
    }

    if (productHasDiscount) {
      discountedProductCount++;
      typeStats[type][0]++;
    }
  }

  const discountBreadth =
    Math.round((discountedProductCount / products.length) * 1000) / 10;

  const averageDiscountDepth =
    discountDepths.length > 0
      ? Math.round(
          (discountDepths.reduce((a, b) => a + b, 0) / discountDepths.length) * 100
        ) / 100
      : 0;

  const permanentSaleFlag = discountedProductCount / products.length >= PERMANENT_SALE_THRESHOLD;

  const discountsByProductType: Record<string, number> = {};
  for (const [type, [disc, total]] of Object.entries(typeStats)) {
    discountsByProductType[type] =
      Math.round((disc / total) * 1000) / 10;
  }

  return {
    discountBreadth,
    averageDiscountDepth,
    maxDiscount: Math.round(maxDiscount * 100) / 100,
    permanentSaleFlag,
    discountsByProductType,
  };
}

// ─── Assortment ───────────────────────────────────────────────────────────────

export function computeAssortmentMetrics(products: NormalizedProduct[]): AssortmentMetrics {
  const productTypes: Record<string, number> = {};
  const vendors: Record<string, number> = {};
  const tagCounts: Record<string, number> = {};

  for (const product of products) {
    productTypes[product.productType] = (productTypes[product.productType] ?? 0) + 1;
    vendors[product.vendor] = (vendors[product.vendor] ?? 0) + 1;
    for (const tag of product.tags) {
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
    }
  }

  const sortedTypes = sortedDesc(productTypes);
  const sortedVendors = sortedDesc(vendors);

  // Exclude "Unknown Vendor" (fallback for empty vendor fields) from concentration —
  // it represents missing data, not a real brand, and inflates the metric misleadingly.
  const knownVendorCounts = Object.entries(sortedVendors)
    .filter(([v]) => v !== "Unknown Vendor")
    .map(([, count]) => count);
  const topVendorCount = knownVendorCounts[0] ?? 0;
  const topVendorConcentration =
    products.length > 0
      ? Math.round((topVendorCount / products.length) * 1000) / 10
      : 0;

  // Top 20 tags by frequency
  const top20Tags = Object.fromEntries(
    Object.entries(tagCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20)
  );

  return {
    totalProducts: products.length,
    productTypes: sortedTypes,
    vendors: sortedVendors,
    uniqueProductTypes: Object.keys(productTypes).length,
    uniqueVendors: Object.keys(vendors).length,
    topVendorConcentration,
    tagFrequency: top20Tags,
  };
}

// ─── Availability ─────────────────────────────────────────────────────────────

export function computeAvailabilityMetrics(products: NormalizedProduct[]): AvailabilityMetrics {
  if (products.length === 0) {
    return {
      outOfStockRate: 0,
      partiallyOutOfStockRate: 0,
      availableSkuCount: 0,
      outOfStockSkuCount: 0,
      outOfStockByProductType: {},
    };
  }

  let fullyOutOfStockCount = 0;
  let partiallyOutOfStockCount = 0;
  let availableSkuCount = 0;
  let outOfStockSkuCount = 0;

  // Per-type: [fullyOOS, total]
  const typeStats: Record<string, [number, number]> = {};

  for (const product of products) {
    const type = product.productType;
    if (!typeStats[type]) typeStats[type] = [0, 0];
    typeStats[type][1]++;

    const variants = product.variants;
    if (variants.length === 0) continue; // no variants — skip OOS classification

    let availableInProduct = 0;
    for (const variant of variants) {
      if (variant.available) availableInProduct++;
    }
    availableSkuCount += availableInProduct;
    outOfStockSkuCount += variants.length - availableInProduct;

    if (availableInProduct === 0) {
      fullyOutOfStockCount++;
      typeStats[type][0]++;
    } else if (availableInProduct < variants.length) {
      partiallyOutOfStockCount++;
    }
  }

  const n = products.length;
  const pct = (count: number) => Math.round((count / n) * 1000) / 10;

  const outOfStockByProductType: Record<string, { total: number; outOfStock: number; rate: number }> = {};
  for (const [type, [oos, total]] of Object.entries(typeStats)) {
    outOfStockByProductType[type] = {
      total,
      outOfStock: oos,
      rate: total > 0 ? Math.round((oos / total) * 1000) / 10 : 0,
    };
  }

  return {
    outOfStockRate: pct(fullyOutOfStockCount),
    partiallyOutOfStockRate: pct(partiallyOutOfStockCount),
    availableSkuCount,
    outOfStockSkuCount,
    outOfStockByProductType,
  };
}

// ─── Catalog Velocity ─────────────────────────────────────────────────────────

export function computeVelocityMetrics(
  products: NormalizedProduct[],
  referenceDate: Date
): VelocityMetrics {
  if (products.length === 0) {
    return {
      productsLast30Days: 0,
      productsLast90Days: 0,
      newProductRatePerMonth: 0,
      catalogFreshnessRatio: 0,
      oldestProductDate: null,
      newestProductDate: null,
    };
  }

  const refMs  = referenceDate.getTime();
  const ms30   = 30  * 24 * 60 * 60 * 1000;
  const ms90   = 90  * 24 * 60 * 60 * 1000;
  const ms180  = 180 * 24 * 60 * 60 * 1000;

  let productsLast30Days  = 0;
  let productsLast90Days  = 0;
  let productsLast180Days = 0;
  let oldestMs = Infinity;
  let newestMs = -Infinity;
  let oldestProductDate: string | null = null;
  let newestProductDate: string | null = null;

  for (const product of products) {
    const ts = new Date(product.createdAt).getTime();
    if (!isFinite(ts)) continue;

    const age = refMs - ts;
    if (age >= 0 && age <= ms30)  productsLast30Days++;
    if (age >= 0 && age <= ms90)  productsLast90Days++;
    if (age >= 0 && age <= ms180) productsLast180Days++;

    // Only track oldest/newest for products with a non-future date,
    // so clock skew on the store's end doesn't surface a future date in the UI.
    if (age >= 0) {
      if (ts < oldestMs) { oldestMs = ts; oldestProductDate = product.createdAt; }
      if (ts > newestMs) { newestMs = ts; newestProductDate = product.createdAt; }
    }
  }

  const newProductRatePerMonth = Math.round((productsLast90Days / 3) * 10) / 10;
  const catalogFreshnessRatio  = Math.round((productsLast180Days / products.length) * 1000) / 10;

  return {
    productsLast30Days,
    productsLast90Days,
    newProductRatePerMonth,
    catalogFreshnessRatio,
    oldestProductDate,
    newestProductDate,
  };
}

// ─── Complexity ───────────────────────────────────────────────────────────────

export function computeComplexityMetrics(products: NormalizedProduct[]): ComplexityMetrics {
  if (products.length === 0) {
    return {
      avgVariantsPerProduct: 0,
      avgImagesPerProduct: 0,
      avgOptionsPerProduct: 0,
      productsWithVariants: 0,
      productsWithNoImages: { count: 0, percentage: 0 },
      maxVariants: 0,
    };
  }

  let totalVariants = 0;
  let totalImages = 0;
  let totalOptions = 0;
  let productsMultiVariant = 0;
  let noImageCount = 0;
  let maxVariants = 0;

  for (const product of products) {
    const variantCount = product.variants.length;
    totalVariants += variantCount;
    totalImages += product.imageCount;
    totalOptions += product.options.length;

    if (variantCount > 1) productsMultiVariant++;
    if (product.imageCount === 0) noImageCount++;
    if (variantCount > maxVariants) maxVariants = variantCount;
  }

  const n = products.length;
  const round2 = (x: number) => Math.round(x * 100) / 100;

  return {
    avgVariantsPerProduct: round2(totalVariants / n),
    avgImagesPerProduct: round2(totalImages / n),
    avgOptionsPerProduct: round2(totalOptions / n),
    productsWithVariants: Math.round((productsMultiVariant / n) * 1000) / 10,
    productsWithNoImages: {
      count: noImageCount,
      percentage: Math.round((noImageCount / n) * 1000) / 10,
    },
    maxVariants,
  };
}

// ─── Collections ──────────────────────────────────────────────────────────────

export function computeCollectionMetrics(
  collections: { title: string; handle: string; productsCount: number }[] | null
): CollectionMetrics | null {
  if (!collections || collections.length === 0) return null;

  const counts = collections.map((c) => c.productsCount);
  const total = counts.reduce((a, b) => a + b, 0);
  const avg = Math.round((total / collections.length) * 100) / 100;

  const sorted = [...collections].sort(
    (a, b) => b.productsCount - a.productsCount
  );
  const largest = sorted[0];
  const smallest = sorted[sorted.length - 1];

  const top2Sum = sorted.slice(0, 2).reduce((s, c) => s + c.productsCount, 0);
  const collectionConcentration =
    total > 0 ? Math.round((top2Sum / total) * 1000) / 10 : 0;

  return {
    totalCollections: collections.length,
    avgProductsPerCollection: avg,
    largestCollection: { title: largest.title, count: largest.productsCount },
    smallestCollection: { title: smallest.title, count: smallest.productsCount },
    collectionConcentration,
  };
}

// ─── Collection Strategy ──────────────────────────────────────────────────────

// Each entry: signal name → keywords to substring-match (case-insensitive) in the handle
const MERCHANDISING_PATTERNS: { signal: string; keywords: string[] }[] = [
  { signal: "promotion",    keywords: ["sale", "discount", "clearance", "promo"] },
  { signal: "new-arrivals", keywords: ["new-arrivals", "just-in", "latest", "new"] },
  { signal: "demand",       keywords: ["best-seller", "bestseller", "top-rated", "popular"] },
  { signal: "bundle",       keywords: ["bundle", "kit", "set"] },
  { signal: "gift",         keywords: ["gift"] },
  { signal: "seasonal",     keywords: ["seasonal", "summer", "winter", "spring", "fall", "autumn", "holiday", "christmas", "xmas", "halloween", "thanksgiving", "easter", "valentine"] },
];

export function computeCollectionStrategyMetrics(
  collections: { title: string; handle: string; productsCount: number }[] | null
): CollectionStrategyMetrics | null {
  if (!collections || collections.length === 0) return null;

  const n = collections.length;

  // Merchandising signal detection — case-insensitive substring match per handle;
  // a collection can carry multiple signals.
  const merchandisingCollections: CollectionStrategyMetrics["merchandisingCollections"] = [];
  for (const collection of collections) {
    const lower = collection.handle.toLowerCase();
    const signals: string[] = [];
    for (const { signal, keywords } of MERCHANDISING_PATTERNS) {
      if (keywords.some((kw) => lower.includes(kw))) {
        signals.push(signal);
      }
    }
    if (signals.length > 0) {
      merchandisingCollections.push({ handle: collection.handle, title: collection.title, signals });
    }
  }

  // Size distribution buckets
  const dist = { micro: 0, small: 0, medium: 0, large: 0 };
  for (const { productsCount: c } of collections) {
    if (c < 10) dist.micro++;
    else if (c < 50) dist.small++;
    else if (c < 150) dist.medium++;
    else dist.large++;
  }

  const editorialRatio = Math.round(
    (collections.filter((c) => c.productsCount < 20).length / n) * 1000
  ) / 10;

  const breadthRatio = Math.round(
    (collections.filter((c) => c.productsCount >= 100).length / n) * 1000
  ) / 10;

  return { merchandisingCollections, collectionSizeDistribution: dist, editorialRatio, breadthRatio };
}

// ─── Content Quality ──────────────────────────────────────────────────────────

// Block-level tags that indicate rich HTML formatting in a description.
const RICH_HTML_RE = /<(ul|ol|table|h[1-6]|strong|em|blockquote)\b/i;

export function computeContentMetrics(rawProducts: ShopifyProduct[]): ContentMetrics {
  if (rawProducts.length === 0) {
    return {
      avgDescriptionWordCount: 0,
      pctProductsNoDescription: 0,
      pctProductsRichHtml: 0,
      avgImagesPerProduct: 0,
      pctProductsWithAltText: 0,
      avgTagsPerProduct: 0,
      pctProductsNoTags: 0,
    };
  }

  const n = rawProducts.length;
  let totalWords = 0;
  let noDescriptionCount = 0;
  let richHtmlCount = 0;
  let totalImages = 0;
  let altTextCount = 0;
  let totalTags = 0;
  let noTagsCount = 0;

  for (const product of rawProducts) {
    const html = product.body_html ?? "";

    if (!html.trim()) {
      noDescriptionCount++;
    } else {
      // Strip tags to count words
      const text = html.replace(/<[^>]*>/g, " ").trim();
      const words = text.split(/\s+/).filter((w) => w.length > 0);
      totalWords += words.length;

      if (RICH_HTML_RE.test(html)) richHtmlCount++;
    }

    const images = product.images ?? [];
    totalImages += images.length;
    if (images.some((img) => img.alt && img.alt.trim().length > 0)) {
      altTextCount++;
    }

    const tags = product.tags ?? [];
    totalTags += tags.length;
    if (tags.length === 0) noTagsCount++;
  }

  const round1 = (x: number) => Math.round(x * 10) / 10;
  const pct = (count: number) => Math.round((count / n) * 1000) / 10;

  return {
    avgDescriptionWordCount: round1(totalWords / n),
    pctProductsNoDescription: pct(noDescriptionCount),
    pctProductsRichHtml: pct(richHtmlCount),
    avgImagesPerProduct: round1(totalImages / n),
    pctProductsWithAltText: pct(altTextCount),
    avgTagsPerProduct: round1(totalTags / n),
    pctProductsNoTags: pct(noTagsCount),
  };
}

// ─── Entry point ─────────────────────────────────────────────────────────────

const DEFAULT_SITEMAP: SitemapMetrics = {
  sitemapAvailable: false, totalUrls: null, contentSections: [],
  hasProductSitemap: false, hasPagesSitemap: false, hasBlogSitemap: false,
};
const DEFAULT_ROBOTS: RobotsMetrics = {
  robotsAvailable: false, disallowedPaths: [], blocksAiCrawlers: false,
  allowsGooglebot: true, crawlDelay: null,
};
const DEFAULT_PAGES: PagesMetrics = {
  pagesAvailable: false, totalPages: 0, pageTitles: [],
  contentSignals: {
    hasSustainability: false, hasWarranty: false, hasAboutUs: false,
    hasFAQ: false, hasShipping: false, hasAffiliates: false, hasWholesale: false,
  },
  avgBodyWordCount: null,
};
const DEFAULT_FEATURED: FeaturedProductsMetrics = {
  suggestAvailable: false, featuredProducts: [], featuredProductTypes: [],
  featuredVendors: [], featuredPriceRange: null,
};

export function computeStoreMetrics(
  domain: string,
  rawProducts: ShopifyProduct[],
  collections: { title: string; handle: string; productsCount: number }[] | null,
  label?: string,
  warnings: string[] = [],
  techStack?: TechStackMetrics,
  blog?: BlogMetrics | null,
  markets?: MarketSignals,
  theme?: ThemeSignals,
  referenceDate: Date = new Date(),
  sitemap?: SitemapMetrics,
  robots?: RobotsMetrics,
  pages?: PagesMetrics,
  featuredProducts?: FeaturedProductsMetrics
): StoreMetrics {
  const products = normalizeProducts(rawProducts);

  return {
    domain,
    ...(label ? { label } : {}),
    catalogSize: {
      totalProducts: products.length,
      totalCollections: collections ? collections.length : null,
    },
    pricing: computePricingMetrics(products),
    discounts: computeDiscountMetrics(products),
    assortment: computeAssortmentMetrics(products),
    availability: computeAvailabilityMetrics(products),
    velocity: computeVelocityMetrics(products, referenceDate),
    complexity: computeComplexityMetrics(products),
    collections: computeCollectionMetrics(collections),
    collectionStrategy: computeCollectionStrategyMetrics(collections),
    techStack: techStack ?? { apps: [], categories: [], shopifyExtensions: [] },
    content: computeContentMetrics(rawProducts),
    blog: blog ?? null,
    markets: markets ?? { primaryLanguage: null, hreflangLocales: [], hasMultiCurrency: false, localizedBy: null },
    theme: theme ?? { themeName: null, themeId: null, isHeadless: false, headlessFramework: null, pageSpeedSignals: { usesLazyLoad: false, usesWebP: false, hasCriticalCssInlined: false } },
    sitemap: sitemap ?? DEFAULT_SITEMAP,
    robots: robots ?? DEFAULT_ROBOTS,
    pages: pages ?? DEFAULT_PAGES,
    featuredProducts: featuredProducts ?? DEFAULT_FEATURED,
    warnings: [...warnings],
  };
}
