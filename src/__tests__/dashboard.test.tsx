/** @jest-environment jsdom */
import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

// jsdom doesn't implement window.matchMedia — mock it for components that use it
beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
});

jest.mock("recharts", () => ({
  BarChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="bar-chart">{children}</div>
  ),
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

import CatalogOverview from "@/components/dashboard/catalog-overview";
import PricingSection from "@/components/dashboard/pricing-section";
import DiscountSection from "@/components/dashboard/discount-section";
import AssortmentSection from "@/components/dashboard/assortment-section";
import AIInsightsSection from "@/components/dashboard/ai-insights-section";
import { StoreMetrics, ComparisonResult } from "@/lib/analysis/types";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeStoreMetrics(
  domain: string,
  overrides: Partial<StoreMetrics> = {}
): StoreMetrics {
  return {
    domain,
    catalogSize: { totalProducts: 100, totalCollections: 10 },
    pricing: {
      averagePrice: 49.99,
      medianPrice: 39.99,
      minPrice: 9.99,
      maxPrice: 199.99,
      priceDistribution: {
        "$0-10": 5,
        "$10-25": 20,
        "$25-50": 40,
        "$50-100": 25,
        "$100-200": 8,
        "$200+": 2,
      },
      priceDistributionByType: {},
      pricingPatterns: { ending99: 60, ending95: 5, ending00: 10, other: 25 },
      uniquePricePoints: 50,
    },
    discounts: {
      discountBreadth: 25.0,
      averageDiscountDepth: 15.5,
      maxDiscount: 50.0,
      permanentSaleFlag: false,
      discountsByProductType: {},
    },
    assortment: {
      totalProducts: 100,
      productTypes: { Shirts: 40, Pants: 30, Shoes: 30 },
      vendors: { "Vendor A": 60, "Vendor B": 40 },
      uniqueProductTypes: 3,
      uniqueVendors: 2,
      topVendorConcentration: 60,
      tagFrequency: {},
    },
    complexity: {
      avgVariantsPerProduct: 3.5,
      avgImagesPerProduct: 4.2,
      avgOptionsPerProduct: 1.8,
      productsWithVariants: 80,
      productsWithNoImages: { count: 2, percentage: 2 },
      maxVariants: 12,
    },
    collections: null,
    techStack: { apps: [], categories: [], shopifyExtensions: [] },
    content: {
      avgDescriptionWordCount: 50,
      pctProductsNoDescription: 10,
      pctProductsRichHtml: 60,
      avgImagesPerProduct: 3,
      pctProductsWithAltText: 80,
      avgTagsPerProduct: 4,
      pctProductsNoTags: 5,
    },
    availability: {
      outOfStockRate: 0,
      partiallyOutOfStockRate: 0,
      availableSkuCount: 200,
      outOfStockSkuCount: 0,
      outOfStockByProductType: {},
    },
    velocity: {
      productsLast30Days: 5,
      productsLast90Days: 20,
      newProductRatePerMonth: 6.7,
      catalogFreshnessRatio: 40,
      oldestProductDate: "2022-01-01T00:00:00Z",
      newestProductDate: "2024-03-01T00:00:00Z",
    },
    collectionStrategy: null,
    sitemap: { sitemapAvailable: false, totalUrls: null, contentSections: [], hasProductSitemap: false, hasPagesSitemap: false, hasBlogSitemap: false },
    robots: { robotsAvailable: false, disallowedPaths: [], blocksAiCrawlers: false, allowsGooglebot: true, crawlDelay: null },
    pages: { pagesAvailable: false, totalPages: 0, pageTitles: [], contentSignals: { hasSustainability: false, hasWarranty: false, hasAboutUs: false, hasFAQ: false, hasShipping: false, hasAffiliates: false, hasWholesale: false }, avgBodyWordCount: null },
    featuredProducts: { suggestAvailable: false, featuredProducts: [], featuredProductTypes: [], featuredVendors: [], featuredPriceRange: null },
    blog: null,
    markets: { primaryLanguage: "en", hreflangLocales: [], hasMultiCurrency: false, localizedBy: null },
    theme: { themeName: null, themeId: null, isHeadless: false, headlessFramework: null, pageSpeedSignals: { usesLazyLoad: false, usesWebP: false, hasCriticalCssInlined: false } },
    warnings: [],
    ...overrides,
  };
}

function makeComparisonResult(stores: StoreMetrics[]): ComparisonResult {
  return {
    stores,
    pricing: {
      positioning: stores.map((s, i) => ({
        domain: s.domain,
        label: i === 0 ? "Value" : "Premium",
        medianPrice: s.pricing.medianPrice,
      })),
      priceGaps: [],
      priceSpread: [
        "$0-10",
        "$10-25",
        "$25-50",
        "$50-100",
        "$100-200",
        "$200+",
      ].map((tier) => ({
        tier,
        counts: Object.fromEntries(
          stores.map((s) => [s.domain, s.pricing.priceDistribution[tier] ?? 0])
        ),
      })),
    },
    discounts: {
      comparison: stores.map((s) => ({
        domain: s.domain,
        breadth: s.discounts.discountBreadth,
        depth: s.discounts.averageDiscountDepth,
        permanentSale: s.discounts.permanentSaleFlag,
      })),
      mostAggressive: stores[0].domain,
    },
    assortment: {
      shared: [],
      exclusive: Object.fromEntries(stores.map((s) => [s.domain, []])),
      gaps: [],
      categoryDepth: {},
      vendorOverlap: {
        shared: [],
        exclusive: Object.fromEntries(stores.map((s) => [s.domain, []])),
      },
      vendorGaps: [],
    },
    complexity: {
      comparison: stores.map((s) => ({
        domain: s.domain,
        avgVariants: s.complexity.avgVariantsPerProduct,
        avgImages: s.complexity.avgImagesPerProduct,
        totalProducts: s.assortment.totalProducts,
      })),
    },
    techStack: {
      perStore: stores.map((s) => ({ domain: s.domain, apps: [] })),
      sharedApps: [],
    },
    content: {
      comparison: stores.map((s) => ({ domain: s.domain, metrics: s.content })),
      contentLeader: stores[0].domain,
    },
    blog: {
      perStore: stores.map((s) => ({ domain: s.domain, metrics: s.blog })),
      mostActiveStore: null,
      inactiveStores: [],
    },
    markets: {
      perStore: stores.map((s) => ({ domain: s.domain, markets: s.markets })),
      localeGaps: [],
    },
    theme: {
      perStore: stores.map((s) => ({ domain: s.domain, theme: s.theme })),
      headlessStores: [],
    },
  };
}

// ─── CatalogOverview ──────────────────────────────────────────────────────────

describe("CatalogOverview", () => {
  it("overview-table-renders: renders product counts for 2 stores", () => {
    const stores = [
      makeStoreMetrics("store-a.myshopify.com"),
      makeStoreMetrics("store-b.myshopify.com"),
    ];
    render(<CatalogOverview stores={stores} colors={["#3b82f6", "#f97316"]} />);
    // Both stores have 100 products — verify the value appears
    const cells = screen.getAllByText("100");
    expect(cells.length).toBeGreaterThanOrEqual(2);
  });

  it("overview-table-null-collections: null totalCollections shows em dash", () => {
    const stores = [
      makeStoreMetrics("store-a.myshopify.com", {
        catalogSize: { totalProducts: 50, totalCollections: null },
      }),
      makeStoreMetrics("store-b.myshopify.com"),
    ];
    render(<CatalogOverview stores={stores} colors={["#3b82f6", "#f97316"]} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("overview-table-three-stores: 3 store headers visible", () => {
    const stores = [
      makeStoreMetrics("store-a.myshopify.com"),
      makeStoreMetrics("store-b.myshopify.com"),
      makeStoreMetrics("store-c.myshopify.com"),
    ];
    render(
      <CatalogOverview stores={stores} colors={["#3b82f6", "#f97316", "#22c55e"]} />
    );
    expect(screen.getByText("store-a.myshopify.com")).toBeInTheDocument();
    expect(screen.getByText("store-b.myshopify.com")).toBeInTheDocument();
    expect(screen.getByText("store-c.myshopify.com")).toBeInTheDocument();
  });
});

// ─── PricingSection ───────────────────────────────────────────────────────────

describe("PricingSection", () => {
  it("price-chart-renders: bar-chart testid present", () => {
    const stores = [
      makeStoreMetrics("store-a.myshopify.com"),
      makeStoreMetrics("store-b.myshopify.com"),
    ];
    const comparison = makeComparisonResult(stores);
    render(
      <PricingSection
        stores={stores}
        pricing={comparison.pricing}
        colors={["#3b82f6", "#f97316"]}
      />
    );
    expect(screen.getByTestId("bar-chart")).toBeInTheDocument();
  });

  it("price-chart-colors: store labels appear in the rendered output", () => {
    const stores = [
      makeStoreMetrics("store-a.myshopify.com"),
      makeStoreMetrics("store-b.myshopify.com"),
    ];
    const comparison = makeComparisonResult(stores);
    render(
      <PricingSection
        stores={stores}
        pricing={comparison.pricing}
        colors={["#3b82f6", "#f97316"]}
      />
    );
    // Store domains appear in the positioning badges
    expect(screen.getAllByText(/store-a\.myshopify\.com/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/store-b\.myshopify\.com/).length).toBeGreaterThanOrEqual(1);
  });
});

// ─── DiscountSection ──────────────────────────────────────────────────────────

describe("DiscountSection", () => {
  it("discount-permanent-sale-warning: permanentSaleFlag shows warning", () => {
    const stores = [
      makeStoreMetrics("store-a.myshopify.com", {
        discounts: {
          discountBreadth: 85.0,
          averageDiscountDepth: 30.0,
          maxDiscount: 60.0,
          permanentSaleFlag: true,
          discountsByProductType: {},
        },
      }),
      makeStoreMetrics("store-b.myshopify.com"),
    ];
    const comparison = makeComparisonResult(stores);
    render(
      <DiscountSection
        stores={stores}
        discounts={comparison.discounts}
        colors={["#3b82f6", "#f97316"]}
      />
    );
    expect(screen.getByText("Permanent Sale")).toBeInTheDocument();
  });
});

// ─── AssortmentSection ────────────────────────────────────────────────────────

describe("AssortmentSection", () => {
  it("assortment-gap-highlight: opportunity legend text appears", () => {
    // store-b has Jackets, store-a (user) does not
    const storeA = makeStoreMetrics("store-a.myshopify.com", {
      assortment: {
        totalProducts: 70,
        productTypes: { Shirts: 40, Pants: 30 },
        vendors: { "Vendor A": 70 },
        uniqueProductTypes: 2,
        uniqueVendors: 1,
        topVendorConcentration: 100,
        tagFrequency: {},
      },
    });
    const storeB = makeStoreMetrics("store-b.myshopify.com", {
      assortment: {
        totalProducts: 100,
        productTypes: { Shirts: 40, Pants: 30, Jackets: 30 },
        vendors: { "Vendor B": 100 },
        uniqueProductTypes: 3,
        uniqueVendors: 1,
        topVendorConcentration: 100,
        tagFrequency: {},
      },
    });
    const comparison = makeComparisonResult([storeA, storeB]);
    render(
      <AssortmentSection
        assortment={comparison.assortment}
        stores={[storeA, storeB]}
        colors={["#3b82f6", "#f97316"]}
      />
    );
    expect(
      screen.getByText(/potential expansion opportunity/i)
    ).toBeInTheDocument();
  });
});

// ─── AIInsightsSection ────────────────────────────────────────────────────────

describe("AIInsightsSection", () => {
  it("ai-insights-loading: loading=true shows generating message", () => {
    render(<AIInsightsSection insights={null} loading={true} />);
    expect(screen.getByText(/generating/i)).toBeInTheDocument();
  });

  it("ai-insights-unavailable: null insights shows unavailable message", () => {
    render(<AIInsightsSection insights={null} />);
    expect(screen.getByText(/unavailable/i)).toBeInTheDocument();
  });

  it("ai-insights-error: error field shows the error message", () => {
    render(
      <AIInsightsSection
        insights={{
          error: "API failure",
          recommendations: "",
          model: "gemini",
          generationTimeMs: 0,
        }}
      />
    );
    expect(screen.getByText("API failure")).toBeInTheDocument();
  });

  it("ai-insights-rendered: recommendations text shown", () => {
    render(
      <AIInsightsSection
        insights={{
          recommendations: "## Recommendation\nBuy low sell high",
          error: undefined,
          model: "gemini",
          generationTimeMs: 500,
        }}
      />
    );
    expect(
      screen.getByText(/Buy low sell high/)
    ).toBeInTheDocument();
  });
});
