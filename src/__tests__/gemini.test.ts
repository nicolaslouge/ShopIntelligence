import { buildInsightsPrompt, trimComparisonForPrompt } from "@/lib/gemini/prompts";
import { ComparisonResult, GeminiInsightResult } from "@/lib/analysis/types";

// ─── Fixture ──────────────────────────────────────────────────────────────────

function makeComparison(): ComparisonResult {
  return {
    stores: [
      {
        domain: "mystore.myshopify.com",
        label: "My Store",
        catalogSize: { totalProducts: 50, totalCollections: 5 },
        pricing: {
          averagePrice: 49.99,
          medianPrice: 39.99,
          minPrice: 9.99,
          maxPrice: 199.99,
          priceDistribution: { "Under $25": 10, "$25–$50": 25, "$50–$100": 15 },
          priceDistributionByType: {},
          pricingPatterns: { ending99: 60, ending95: 10, ending00: 20, other: 10 },
          uniquePricePoints: 30,
        },
        discounts: {
          discountBreadth: 20,
          averageDiscountDepth: 15,
          maxDiscount: 50,
          permanentSaleFlag: false,
          discountsByProductType: { Shoes: 25 },
        },
        availability: {
          outOfStockRate: 0,
          partiallyOutOfStockRate: 0,
          availableSkuCount: 100,
          outOfStockSkuCount: 0,
          outOfStockByProductType: {},
        },
        assortment: {
          totalProducts: 50,
          productTypes: { Shoes: 30, Bags: 20 },
          vendors: { Nike: 25, Adidas: 25 },
          uniqueProductTypes: 2,
          uniqueVendors: 2,
          topVendorConcentration: 50,
          tagFrequency: { sale: 10, new: 5 },
        },
        complexity: {
          avgVariantsPerProduct: 3,
          avgImagesPerProduct: 4,
          avgOptionsPerProduct: 2,
          productsWithVariants: 80,
          productsWithNoImages: { count: 2, percentage: 4 },
          maxVariants: 10,
        },
        velocity: { productsLast30Days: 2, productsLast90Days: 6, newProductRatePerMonth: 2.0, catalogFreshnessRatio: 12, oldestProductDate: "2022-01-01T00:00:00Z", newestProductDate: "2024-06-01T00:00:00Z" },
        collections: null,
        collectionStrategy: null,
        techStack: { apps: [], categories: [], shopifyExtensions: [] },
        content: { avgDescriptionWordCount: 0, pctProductsNoDescription: 100, pctProductsRichHtml: 0, avgImagesPerProduct: 0, pctProductsWithAltText: 0, avgTagsPerProduct: 0, pctProductsNoTags: 100 },
        blog: null,
        sitemap: { sitemapAvailable: false, totalUrls: null, contentSections: [], hasProductSitemap: false, hasPagesSitemap: false, hasBlogSitemap: false },
        robots: { robotsAvailable: false, disallowedPaths: [], blocksAiCrawlers: false, allowsGooglebot: true, crawlDelay: null },
        pages: { pagesAvailable: false, totalPages: 0, pageTitles: [], contentSignals: { hasSustainability: false, hasWarranty: false, hasAboutUs: false, hasFAQ: false, hasShipping: false, hasAffiliates: false, hasWholesale: false }, avgBodyWordCount: null },
        featuredProducts: { suggestAvailable: false, featuredProducts: [], featuredProductTypes: [], featuredVendors: [], featuredPriceRange: null },
        markets: { primaryLanguage: "en", hreflangLocales: [], hasMultiCurrency: false, localizedBy: null },
        theme: { themeName: null, themeId: null, isHeadless: false, headlessFramework: null, pageSpeedSignals: { usesLazyLoad: false, usesWebP: false, hasCriticalCssInlined: false } },
        warnings: [],
      },
      {
        domain: "competitor.myshopify.com",
        label: "Competitor",
        catalogSize: { totalProducts: 80, totalCollections: 8 },
        pricing: {
          averagePrice: 59.99,
          medianPrice: 49.99,
          minPrice: 14.99,
          maxPrice: 299.99,
          priceDistribution: { "Under $25": 5, "$25–$50": 30, "$50–$100": 45 },
          priceDistributionByType: {},
          pricingPatterns: { ending99: 70, ending95: 5, ending00: 15, other: 10 },
          uniquePricePoints: 45,
        },
        discounts: {
          discountBreadth: 85,
          averageDiscountDepth: 30,
          maxDiscount: 70,
          permanentSaleFlag: true,
          discountsByProductType: { Shoes: 90 },
        },
        availability: {
          outOfStockRate: 0,
          partiallyOutOfStockRate: 0,
          availableSkuCount: 160,
          outOfStockSkuCount: 0,
          outOfStockByProductType: {},
        },
        assortment: {
          totalProducts: 80,
          productTypes: { Shoes: 50, Accessories: 30 },
          vendors: { Nike: 40, Puma: 40 },
          uniqueProductTypes: 2,
          uniqueVendors: 2,
          topVendorConcentration: 50,
          tagFrequency: { sale: 80, clearance: 20 },
        },
        complexity: {
          avgVariantsPerProduct: 5,
          avgImagesPerProduct: 6,
          avgOptionsPerProduct: 3,
          productsWithVariants: 90,
          productsWithNoImages: { count: 1, percentage: 1.25 },
          maxVariants: 20,
        },
        velocity: { productsLast30Days: 5, productsLast90Days: 15, newProductRatePerMonth: 5.0, catalogFreshnessRatio: 25, oldestProductDate: "2021-01-01T00:00:00Z", newestProductDate: "2024-06-01T00:00:00Z" },
        collections: null,
        collectionStrategy: null,
        techStack: { apps: [], categories: [], shopifyExtensions: [] },
        content: { avgDescriptionWordCount: 0, pctProductsNoDescription: 100, pctProductsRichHtml: 0, avgImagesPerProduct: 0, pctProductsWithAltText: 0, avgTagsPerProduct: 0, pctProductsNoTags: 100 },
        blog: null,
        sitemap: { sitemapAvailable: false, totalUrls: null, contentSections: [], hasProductSitemap: false, hasPagesSitemap: false, hasBlogSitemap: false },
        robots: { robotsAvailable: false, disallowedPaths: [], blocksAiCrawlers: false, allowsGooglebot: true, crawlDelay: null },
        pages: { pagesAvailable: false, totalPages: 0, pageTitles: [], contentSignals: { hasSustainability: false, hasWarranty: false, hasAboutUs: false, hasFAQ: false, hasShipping: false, hasAffiliates: false, hasWholesale: false }, avgBodyWordCount: null },
        featuredProducts: { suggestAvailable: false, featuredProducts: [], featuredProductTypes: [], featuredVendors: [], featuredPriceRange: null },
        markets: { primaryLanguage: "en", hreflangLocales: [], hasMultiCurrency: false, localizedBy: null },
        theme: { themeName: null, themeId: null, isHeadless: false, headlessFramework: null, pageSpeedSignals: { usesLazyLoad: false, usesWebP: false, hasCriticalCssInlined: false } },
        warnings: [],
      },
    ],
    pricing: {
      positioning: [
        { domain: "mystore.myshopify.com", label: "Value", medianPrice: 39.99 },
        { domain: "competitor.myshopify.com", label: "Mid-Range", medianPrice: 49.99 },
      ],
      priceGaps: [
        { tier: "Premium", storesPresent: ["competitor.myshopify.com"], storesAbsent: ["mystore.myshopify.com"] },
      ],
      priceSpread: [
        { tier: "$25–$50", counts: { "mystore.myshopify.com": 25, "competitor.myshopify.com": 30 } },
      ],
    },
    discounts: {
      comparison: [
        { domain: "mystore.myshopify.com", breadth: 20, depth: 15, permanentSale: false },
        { domain: "competitor.myshopify.com", breadth: 85, depth: 30, permanentSale: true },
      ],
      mostAggressive: "competitor.myshopify.com",
    },
    assortment: {
      shared: ["Shoes"],
      exclusive: {
        "mystore.myshopify.com": ["Bags"],
        "competitor.myshopify.com": ["Accessories"],
      },
      gaps: ["Accessories"],
      categoryDepth: {
        Shoes: { "mystore.myshopify.com": 30, "competitor.myshopify.com": 50 },
      },
      vendorOverlap: {
        shared: ["Nike"],
        exclusive: {
          "mystore.myshopify.com": ["Adidas"],
          "competitor.myshopify.com": ["Puma"],
        },
      },
    },
    complexity: {
      comparison: [
        { domain: "mystore.myshopify.com", avgVariants: 3, avgImages: 4, totalProducts: 50 },
        { domain: "competitor.myshopify.com", avgVariants: 5, avgImages: 6, totalProducts: 80 },
      ],
    },
    techStack: {
      perStore: [
        { domain: "mystore.myshopify.com", apps: [] },
        { domain: "competitor.myshopify.com", apps: [] },
      ],
      sharedApps: [],
    },
    content: {
      comparison: [
        { domain: "mystore.myshopify.com", metrics: { avgDescriptionWordCount: 0, pctProductsNoDescription: 100, pctProductsRichHtml: 0, avgImagesPerProduct: 0, pctProductsWithAltText: 0, avgTagsPerProduct: 0, pctProductsNoTags: 100 } },
        { domain: "competitor.myshopify.com", metrics: { avgDescriptionWordCount: 0, pctProductsNoDescription: 100, pctProductsRichHtml: 0, avgImagesPerProduct: 0, pctProductsWithAltText: 0, avgTagsPerProduct: 0, pctProductsNoTags: 100 } },
      ],
      contentLeader: "mystore.myshopify.com",
    },
    blog: {
      perStore: [
        { domain: "mystore.myshopify.com", metrics: null },
        { domain: "competitor.myshopify.com", metrics: null },
      ],
      mostActiveStore: null,
      inactiveStores: [],
    },
    markets: {
      perStore: [
        { domain: "mystore.myshopify.com", markets: { primaryLanguage: "en", hreflangLocales: [], hasMultiCurrency: false, localizedBy: null } },
        { domain: "competitor.myshopify.com", markets: { primaryLanguage: "en", hreflangLocales: [], hasMultiCurrency: false, localizedBy: null } },
      ],
      localeGaps: [],
    },
    theme: {
      perStore: [
        { domain: "mystore.myshopify.com", theme: { themeName: null, themeId: null, isHeadless: false, headlessFramework: null, pageSpeedSignals: { usesLazyLoad: false, usesWebP: false, hasCriticalCssInlined: false } } },
        { domain: "competitor.myshopify.com", theme: { themeName: null, themeId: null, isHeadless: false, headlessFramework: null, pageSpeedSignals: { usesLazyLoad: false, usesWebP: false, hasCriticalCssInlined: false } } },
      ],
      headlessStores: [],
    },
  };
}

// ─── prompts.ts tests ─────────────────────────────────────────────────────────

describe("buildInsightsPrompt", () => {
  it("prompt-includes-user-store: prompt contains the user store domain", () => {
    const comparison = makeComparison();
    const prompt = buildInsightsPrompt(comparison);
    expect(prompt).toContain("mystore.myshopify.com");
  });

  it("prompt-includes-competitors: prompt contains competitor domains", () => {
    const comparison = makeComparison();
    const prompt = buildInsightsPrompt(comparison);
    expect(prompt).toContain("competitor.myshopify.com");
  });

  it("prompt-includes-metrics: trimmed JSON in prompt contains pricing, discounts, assortment keys", () => {
    const comparison = makeComparison();
    const prompt = buildInsightsPrompt(comparison);
    expect(prompt).toContain('"pricing"');
    expect(prompt).toContain('"discounts"');
    expect(prompt).toContain('"assortment"');
  });
});

describe("trimComparisonForPrompt", () => {
  it("prompt-excludes-raw-products: trimmed data does not contain raw product fields", () => {
    const comparison = makeComparison();
    const trimmed = trimComparisonForPrompt(comparison);
    const json = JSON.stringify(trimmed);
    expect(json).not.toContain("variants");
    expect(json).not.toContain("imageCount");
    expect(json).not.toContain('"tags"');
    expect(json).not.toContain('"options"');
  });

  it("input-trimming: output has stores + crossStoreComparison shape; per-store summaries are trimmed", () => {
    const comparison = makeComparison();
    const trimmed = trimComparisonForPrompt(comparison) as {
      stores: Record<string, unknown>[];
      crossStoreComparison: Record<string, unknown>;
    };

    // Top-level shape
    expect(trimmed.stores).toHaveLength(2);
    expect(trimmed.crossStoreComparison).toBeDefined();

    const storeKeys0 = Object.keys(trimmed.stores[0]);
    // Per-store summary fields that SHOULD be present
    expect(storeKeys0).toContain("domain");
    expect(storeKeys0).toContain("label");
    expect(storeKeys0).toContain("catalog");
    expect(storeKeys0).toContain("pricing");
    expect(storeKeys0).toContain("discounts");
    expect(storeKeys0).toContain("velocity");
    expect(storeKeys0).toContain("availability");
    expect(storeKeys0).toContain("content");
    expect(storeKeys0).toContain("techStack");
    expect(storeKeys0).toContain("theme");
    expect(storeKeys0).toContain("markets");
    expect(storeKeys0).toContain("robots");
    // Raw / noise fields that must NOT be present in per-store summaries
    expect(storeKeys0).not.toContain("catalogSize");
    expect(storeKeys0).not.toContain("collections");
    expect(storeKeys0).not.toContain("warnings");
    expect(storeKeys0).not.toContain("assortment");
    expect(storeKeys0).not.toContain("complexity");
    // Cross-store aggregations must be in crossStoreComparison, not per-store
    const crossKeys = Object.keys(trimmed.crossStoreComparison);
    expect(crossKeys).toContain("pricing");
    expect(crossKeys).toContain("discounts");
    expect(crossKeys).toContain("assortment");
    expect(crossKeys).toContain("techStack");
    expect(crossKeys).toContain("content");
    expect(crossKeys).toContain("blog");
    expect(crossKeys).toContain("markets");
    expect(crossKeys).toContain("theme");
  });
});

// ─── client.ts tests ──────────────────────────────────────────────────────────

// We need to mock the module before importing generateInsights so that
// jest.mock hoisting takes effect.
const mockGenerateContent = jest.fn();

jest.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: jest.fn(),
}));

// Import after mock is set up
import { generateInsights } from "@/lib/gemini/client";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { GoogleGenerativeAI } = require("@google/generative-ai") as {
  GoogleGenerativeAI: jest.Mock;
};

describe("generateInsights", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    mockGenerateContent.mockReset();
    GoogleGenerativeAI.mockReset();
    // Set up the constructor to return an object with getGenerativeModel
    GoogleGenerativeAI.mockImplementation(() => ({
      getGenerativeModel: jest.fn(() => ({
        generateContent: mockGenerateContent,
      })),
    }));
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("missing-api-key: returns error result without calling Gemini when GEMINI_API_KEY is not set", async () => {
    delete process.env.GEMINI_API_KEY;
    const comparison = makeComparison();
    const result: GeminiInsightResult = await generateInsights(comparison);

    expect(result.error).toBeDefined();
    expect(result.recommendations).toBe("");
    expect(mockGenerateContent).not.toHaveBeenCalled();
    expect(GoogleGenerativeAI).not.toHaveBeenCalled();
  });

  it("gemini-api-error: returns error result with error field when SDK throws", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    mockGenerateContent.mockRejectedValueOnce(new Error("API quota exceeded"));

    const result: GeminiInsightResult = await generateInsights(makeComparison());

    expect(result.error).toContain("API quota exceeded");
    expect(result.recommendations).toBe("");
    expect(result.model).toBe("gemini-2.5-flash");
  });

  it("gemini-timeout: resolves with error result when SDK takes longer than timeout", async () => {
    jest.useFakeTimers();
    process.env.GEMINI_API_KEY = "test-key";

    // SDK never resolves
    mockGenerateContent.mockImplementation(
      () => new Promise<never>(() => {/* never resolves */})
    );

    const resultPromise = generateInsights(makeComparison());

    // Advance past the 60s timeout
    jest.advanceTimersByTime(61_000);

    const result = await resultPromise;

    expect(result.error).toBeDefined();
    expect(result.error).toContain("timed out");
    expect(result.recommendations).toBe("");

    jest.useRealTimers();
  }, 10_000);

  it("gemini-returns-recommendations: result has recommendations field with SDK text", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const fakeText = "**1. Lower Prices**\nYour median price is lower. Consider...";
    mockGenerateContent.mockResolvedValueOnce({
      response: { text: () => fakeText },
    });

    const result: GeminiInsightResult = await generateInsights(makeComparison());

    expect(result.recommendations).toBe(fakeText);
    expect(result.error).toBeUndefined();
    expect(result.model).toBe("gemini-2.5-flash");
    expect(result.generationTimeMs).toBeGreaterThanOrEqual(0);
  });
});
