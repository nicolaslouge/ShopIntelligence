// Normalized internal types (after parsing raw Shopify data)

export interface DetectedApp {
  name: string;
  category: string;
}

export interface TechStackMetrics {
  apps: DetectedApp[];
  categories: string[];      // distinct app categories present, sorted alphabetically
  shopifyExtensions: string[]; // display names extracted from cdn.shopify.com/extensions/ URLs
}

export interface MarketSignals {
  primaryLanguage: string | null;   // from <html lang="...">
  hreflangLocales: string[];        // all hreflang values except x-default
  hasMultiCurrency: boolean;
  localizedBy: string | null;       // "Weglot" | "Langify" | "Shopify Markets" | null
}

export interface ThemeSignals {
  themeName: string | null;         // from Shopify.theme.name inline script
  themeId: number | null;
  isHeadless: boolean;
  headlessFramework: string | null; // "Next.js" | "Hydrogen" | "Remix" | null
  pageSpeedSignals: {
    usesLazyLoad: boolean;
    usesWebP: boolean;
    hasCriticalCssInlined: boolean;
  };
}

export interface BlogMetrics {
  totalPosts: number;
  blogs: { title: string; postCount: number }[];
  firstPostDate: string | null;
  lastPostDate: string | null;
  postsLast90Days: number;
  avgPostsPerMonth: number;
}

export interface ContentMetrics {
  // Description quality (based on body_html field)
  avgDescriptionWordCount: number;
  pctProductsNoDescription: number; // % with empty or missing description
  pctProductsRichHtml: number;       // % using block-level HTML tags (<ul>, <table>, <h1–h6>, <strong>)

  // Image coverage
  avgImagesPerProduct: number;
  pctProductsWithAltText: number;    // % where ≥1 image has alt text set

  // SEO / tagging
  avgTagsPerProduct: number;
  pctProductsNoTags: number;         // % with zero tags
}

export interface NormalizedVariant {
  id: number;
  price: number;
  compareAtPrice: number | null;
  available: boolean;
  option1: string | null;
  option2: string | null;
  option3: string | null;
}

export interface NormalizedProduct {
  id: number;
  title: string;
  handle: string;
  vendor: string;
  productType: string; // empty string mapped to "Uncategorized"
  tags: string[];
  imageCount: number;
  createdAt: string;
  variants: NormalizedVariant[];
  options: { name: string; values: string[] }[];
}

// Per-store metrics

export interface PricingMetrics {
  averagePrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  priceDistribution: Record<string, number>; // tier label → count (all products)
  priceDistributionByType: Record<string, Record<string, number>>; // productType → tier → count
  pricingPatterns: {
    ending99: number; // percentage
    ending95: number;
    ending00: number;
    other: number;
  };
  uniquePricePoints: number;
}

export interface DiscountMetrics {
  discountBreadth: number; // % of products with compare_at_price
  averageDiscountDepth: number; // avg markdown %
  maxDiscount: number; // largest single discount %
  permanentSaleFlag: boolean; // true if 80%+ products discounted
  discountsByProductType: Record<string, number>; // type → breadth %
}

export interface AssortmentMetrics {
  totalProducts: number;
  productTypes: Record<string, number>; // type → count, sorted desc
  vendors: Record<string, number>; // vendor → count, sorted desc
  uniqueProductTypes: number;
  uniqueVendors: number;
  topVendorConcentration: number; // % of catalog from #1 vendor
  tagFrequency: Record<string, number>; // tag → count, top 20
}

export interface ComplexityMetrics {
  avgVariantsPerProduct: number;
  avgImagesPerProduct: number;
  avgOptionsPerProduct: number;
  productsWithVariants: number; // percentage
  productsWithNoImages: { count: number; percentage: number };
  maxVariants: number;
}

export interface CollectionMetrics {
  totalCollections: number;
  avgProductsPerCollection: number;
  largestCollection: { title: string; count: number };
  smallestCollection: { title: string; count: number };
  collectionConcentration: number; // % of products in top 2 collections
}

export interface SitemapMetrics {
  sitemapAvailable: boolean;
  totalUrls: number | null;
  contentSections: string[];       // which of: products, collections, pages, blogs, articles
  hasProductSitemap: boolean;
  hasPagesSitemap: boolean;
  hasBlogSitemap: boolean;
}

export interface RobotsMetrics {
  robotsAvailable: boolean;
  disallowedPaths: string[];       // Disallow: values from User-agent: * block
  blocksAiCrawlers: boolean;
  allowsGooglebot: boolean;
  crawlDelay: number | null;
}

export interface PagesMetrics {
  pagesAvailable: boolean;
  totalPages: number;
  pageTitles: string[];
  contentSignals: {
    hasSustainability: boolean;
    hasWarranty: boolean;
    hasAboutUs: boolean;
    hasFAQ: boolean;
    hasShipping: boolean;
    hasAffiliates: boolean;
    hasWholesale: boolean;
  };
  avgBodyWordCount: number | null;
}

export interface FeaturedProductsMetrics {
  suggestAvailable: boolean;
  featuredProducts: { title: string; productType: string; vendor: string; price: number }[];
  featuredProductTypes: string[];
  featuredVendors: string[];
  featuredPriceRange: { min: number; max: number; avg: number } | null;
}

export interface CollectionStrategyMetrics {
  merchandisingCollections: { handle: string; title: string; signals: string[] }[];
  collectionSizeDistribution: { micro: number; small: number; medium: number; large: number };
  editorialRatio: number;   // % of collections with productsCount < 20
  breadthRatio: number;     // % of collections with productsCount >= 100
}

export interface VelocityMetrics {
  productsLast30Days: number;
  productsLast90Days: number;
  newProductRatePerMonth: number;   // productsLast90Days / 3, rounded to 1 decimal
  catalogFreshnessRatio: number;    // % of catalog created in last 6 months
  oldestProductDate: string | null;
  newestProductDate: string | null;
}

export interface AvailabilityMetrics {
  outOfStockRate: number;              // % of products where every variant has available: false
  partiallyOutOfStockRate: number;     // % of products where ≥1 variant unavailable but ≥1 available
  availableSkuCount: number;           // count of individually available variants across full catalog
  outOfStockSkuCount: number;          // count of individually unavailable variants across full catalog
  outOfStockByProductType: Record<string, { total: number; outOfStock: number; rate: number }>;
}

export interface StoreMetrics {
  domain: string;
  label?: string;
  catalogSize: {
    totalProducts: number;
    totalCollections: number | null;
  };
  pricing: PricingMetrics;
  discounts: DiscountMetrics;
  assortment: AssortmentMetrics;
  availability: AvailabilityMetrics;
  velocity: VelocityMetrics;
  complexity: ComplexityMetrics;
  collections: CollectionMetrics | null;
  collectionStrategy: CollectionStrategyMetrics | null; // null if collections unavailable
  techStack: TechStackMetrics;
  content: ContentMetrics;
  blog: BlogMetrics | null; // null if /blogs.json unavailable
  sitemap: SitemapMetrics;
  robots: RobotsMetrics;
  pages: PagesMetrics;
  featuredProducts: FeaturedProductsMetrics;
  markets: MarketSignals;
  theme: ThemeSignals;
  warnings: string[];
}

// Cross-store comparison types

export interface ComparisonResult {
  stores: StoreMetrics[];
  pricing: {
    positioning: { domain: string; label: string; medianPrice: number }[];
    priceGaps: {
      tier: string;
      storesPresent: string[];
      storesAbsent: string[];
    }[];
    priceSpread: { tier: string; counts: Record<string, number> }[];
  };
  discounts: {
    comparison: {
      domain: string;
      breadth: number;
      depth: number;
      permanentSale: boolean;
    }[];
    mostAggressive: string;
  };
  assortment: {
    shared: string[];
    exclusive: Record<string, string[]>; // domain → exclusive product types
    gaps: string[]; // types competitors have, user doesn't
    categoryDepth: Record<string, Record<string, number>>; // type → domain → count
    vendorOverlap: {
      shared: string[];
      exclusive: Record<string, string[]>;
    };
    vendorGaps: string[]; // vendors competitors carry that stores[0] doesn't
  };
  complexity: {
    comparison: {
      domain: string;
      avgVariants: number;
      avgImages: number;
      totalProducts: number;
    }[];
  };
  techStack: {
    perStore: { domain: string; apps: DetectedApp[] }[];
    sharedApps: DetectedApp[];
  };
  content: {
    comparison: { domain: string; metrics: ContentMetrics }[];
    contentLeader: string; // domain with highest composite content score
  };
  blog: {
    perStore: { domain: string; metrics: BlogMetrics | null }[];
    mostActiveStore: string | null;  // domain with most postsLast90Days; null if no store has any
    inactiveStores: string[];        // domains with 0 posts in last 90 days (and blog present)
  };
  markets: {
    perStore: { domain: string; markets: MarketSignals }[];
    localeGaps: string[];            // hreflang locales competitors target that stores[0] doesn't
  };
  theme: {
    perStore: { domain: string; theme: ThemeSignals }[];
    headlessStores: string[];        // domains running a headless framework
  };
}

// Catalog fetch result (raw Shopify data — normalized in metrics step)

export interface CatalogFetchResult {
  domain: string;
  products: import("@/lib/shopify/types").ShopifyProduct[];
  collections: { title: string; handle: string; productsCount: number }[] | null;
  productCount: number;
  pagesFetched: number;
  fetchTimeMs: number;
  warnings: string[];
}

// Store validation

export interface StoreValidationResult {
  url: string;
  domain: string;
  valid: boolean;
  error?: string;
  code?: string; // typed error code for programmatic branching (e.g. "BOT_BLOCKED")
}

// Gemini AI result

export interface GeminiInsightResult {
  recommendations: string; // markdown text
  model: string;
  generationTimeMs: number;
  error?: string;
}

// Full analysis response (API → frontend)

export interface AnalysisResponse {
  comparison: ComparisonResult;
  aiInsights: GeminiInsightResult | null;
  totalTimeMs: number;
}
