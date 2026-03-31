import { compareStores } from "@/lib/analysis/comparison";
import { StoreMetrics } from "@/lib/analysis/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeStoreMetrics(
  domain: string,
  overrides: {
    medianPrice?: number;
    priceDistribution?: Record<string, number>;
    discountBreadth?: number;
    discountDepth?: number;
    permanentSale?: boolean;
    productTypes?: Record<string, number>;
    vendors?: Record<string, number>;
    avgVariants?: number;
    avgImages?: number;
    totalProducts?: number;
  } = {}
): StoreMetrics {
  const tiers: Record<string, number> = {
    "$0-10": 0, "$10-25": 0, "$25-50": 0, "$50-100": 0, "$100-200": 0, "$200+": 0,
    ...(overrides.priceDistribution ?? {}),
  };

  return {
    domain,
    catalogSize: { totalProducts: overrides.totalProducts ?? 10, totalCollections: null },
    pricing: {
      averagePrice: overrides.medianPrice ?? 30,
      medianPrice: overrides.medianPrice ?? 30,
      minPrice: 10,
      maxPrice: 100,
      priceDistribution: tiers,
      priceDistributionByType: {},
      pricingPatterns: { ending99: 50, ending95: 0, ending00: 30, other: 20 },
      uniquePricePoints: 5,
    },
    discounts: {
      discountBreadth: overrides.discountBreadth ?? 0,
      averageDiscountDepth: overrides.discountDepth ?? 0,
      maxDiscount: 0,
      permanentSaleFlag: overrides.permanentSale ?? false,
      discountsByProductType: {},
    },
    availability: {
      outOfStockRate: 0,
      partiallyOutOfStockRate: 0,
      availableSkuCount: (overrides.totalProducts ?? 10) * 2,
      outOfStockSkuCount: 0,
      outOfStockByProductType: {},
    },
    assortment: {
      totalProducts: overrides.totalProducts ?? 10,
      productTypes: overrides.productTypes ?? { Shoes: 5, Shirts: 5 },
      vendors: overrides.vendors ?? { BrandA: 10 },
      uniqueProductTypes: Object.keys(overrides.productTypes ?? { Shoes: 5, Shirts: 5 }).length,
      uniqueVendors: 1,
      topVendorConcentration: 100,
      tagFrequency: {},
    },
    complexity: {
      avgVariantsPerProduct: overrides.avgVariants ?? 2,
      avgImagesPerProduct: overrides.avgImages ?? 3,
      avgOptionsPerProduct: 1,
      productsWithVariants: 50,
      productsWithNoImages: { count: 0, percentage: 0 },
      maxVariants: 5,
    },
    collections: null,
    techStack: { apps: [], categories: [], shopifyExtensions: [] },
    content: {
      avgDescriptionWordCount: 0,
      pctProductsNoDescription: 100,
      pctProductsRichHtml: 0,
      avgImagesPerProduct: 0,
      pctProductsWithAltText: 0,
      avgTagsPerProduct: 0,
      pctProductsNoTags: 100,
    },
    blog: null,
    markets: { primaryLanguage: "en", hreflangLocales: [], hasMultiCurrency: false, localizedBy: null },
    theme: { themeName: null, themeId: null, isHeadless: false, headlessFramework: null, pageSpeedSignals: { usesLazyLoad: false, usesWebP: false, hasCriticalCssInlined: false } },
    warnings: [],
  };
}

// ─── Pricing Comparison ───────────────────────────────────────────────────────

describe("pricing comparison", () => {
  test("positioning-two-stores: median $30 → Value, median $60 → Premium", () => {
    const stores = [
      makeStoreMetrics("a.com", { medianPrice: 30 }),
      makeStoreMetrics("b.com", { medianPrice: 60 }),
    ];
    const result = compareStores(stores);
    const pos = result.pricing.positioning;
    expect(pos.find((p) => p.domain === "a.com")!.label).toBe("Value");
    expect(pos.find((p) => p.domain === "b.com")!.label).toBe("Premium");
  });

  test("positioning-three-stores: $20, $50, $80 → Value, Mid-Range, Premium", () => {
    const stores = [
      makeStoreMetrics("a.com", { medianPrice: 20 }),
      makeStoreMetrics("b.com", { medianPrice: 50 }),
      makeStoreMetrics("c.com", { medianPrice: 80 }),
    ];
    const result = compareStores(stores);
    const pos = result.pricing.positioning;
    expect(pos.find((p) => p.domain === "a.com")!.label).toBe("Value");
    expect(pos.find((p) => p.domain === "b.com")!.label).toBe("Mid-Range");
    expect(pos.find((p) => p.domain === "c.com")!.label).toBe("Premium");
  });

  test("positioning-equal-medians: both $40 → both Mid-Range", () => {
    const stores = [
      makeStoreMetrics("a.com", { medianPrice: 40 }),
      makeStoreMetrics("b.com", { medianPrice: 40 }),
    ];
    const result = compareStores(stores);
    for (const p of result.pricing.positioning) {
      expect(p.label).toBe("Mid-Range");
    }
  });

  test("price-gap-detection: store A in $50-100, store B not → gap for B", () => {
    const stores = [
      makeStoreMetrics("a.com", { priceDistribution: { "$50-100": 5 } }),
      makeStoreMetrics("b.com", { priceDistribution: { "$50-100": 0 } }),
    ];
    const result = compareStores(stores);
    const gap = result.pricing.priceGaps.find((g) => g.tier === "$50-100");
    expect(gap).toBeDefined();
    expect(gap!.storesPresent).toContain("a.com");
    expect(gap!.storesAbsent).toContain("b.com");
  });

  test("price-overlap: both stores in $25-50 → no gap for that tier", () => {
    const stores = [
      makeStoreMetrics("a.com", { priceDistribution: { "$25-50": 5 } }),
      makeStoreMetrics("b.com", { priceDistribution: { "$25-50": 3 } }),
    ];
    const result = compareStores(stores);
    const gap = result.pricing.priceGaps.find((g) => g.tier === "$25-50");
    expect(gap).toBeUndefined();
  });

  test("price-spread: correct count per store per tier", () => {
    const stores = [
      makeStoreMetrics("a.com", { priceDistribution: { "$0-10": 3, "$10-25": 7 } }),
      makeStoreMetrics("b.com", { priceDistribution: { "$0-10": 1, "$10-25": 4 } }),
    ];
    const result = compareStores(stores);
    const tier010 = result.pricing.priceSpread.find((s) => s.tier === "$0-10")!;
    expect(tier010.counts["a.com"]).toBe(3);
    expect(tier010.counts["b.com"]).toBe(1);
    const tier1025 = result.pricing.priceSpread.find((s) => s.tier === "$10-25")!;
    expect(tier1025.counts["a.com"]).toBe(7);
    expect(tier1025.counts["b.com"]).toBe(4);
  });
});

// ─── Discount Comparison ──────────────────────────────────────────────────────

describe("discount comparison", () => {
  test("most-aggressive: A 45% breadth, B 12% → A is most aggressive", () => {
    const stores = [
      makeStoreMetrics("a.com", { discountBreadth: 45 }),
      makeStoreMetrics("b.com", { discountBreadth: 12 }),
    ];
    const result = compareStores(stores);
    expect(result.discounts.mostAggressive).toBe("a.com");
  });

  test("permanent-sale-flagging: 85% breadth → flagged", () => {
    const store = makeStoreMetrics("a.com", { discountBreadth: 85, permanentSale: true });
    const result = compareStores([store, makeStoreMetrics("b.com")]);
    const comp = result.discounts.comparison.find((c) => c.domain === "a.com")!;
    expect(comp.permanentSale).toBe(true);
  });

  test("strategy-delta: 45% vs 12% → delta 33pp in comparison", () => {
    const stores = [
      makeStoreMetrics("a.com", { discountBreadth: 45 }),
      makeStoreMetrics("b.com", { discountBreadth: 12 }),
    ];
    const result = compareStores(stores);
    const breadths = result.discounts.comparison.map((c) => c.breadth);
    const delta = Math.max(...breadths) - Math.min(...breadths);
    expect(delta).toBe(33);
  });

  test("discount comparison includes all stores", () => {
    const stores = [
      makeStoreMetrics("a.com"),
      makeStoreMetrics("b.com"),
      makeStoreMetrics("c.com"),
    ];
    const result = compareStores(stores);
    expect(result.discounts.comparison).toHaveLength(3);
  });
});

// ─── Assortment Gaps ──────────────────────────────────────────────────────────

describe("assortment gap analysis", () => {
  test("shared-types: both have Shoes and Shirts → both in shared", () => {
    const stores = [
      makeStoreMetrics("a.com", { productTypes: { Shoes: 5, Shirts: 3 } }),
      makeStoreMetrics("b.com", { productTypes: { Shoes: 4, Shirts: 2 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.shared).toContain("Shoes");
    expect(result.assortment.shared).toContain("Shirts");
  });

  test("exclusive-types: A has 'Outdoor Gear', B doesn't → exclusive to A", () => {
    const stores = [
      makeStoreMetrics("a.com", { productTypes: { Shoes: 5, "Outdoor Gear": 3 } }),
      makeStoreMetrics("b.com", { productTypes: { Shoes: 4 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.exclusive["a.com"]).toContain("Outdoor Gear");
    expect(result.assortment.exclusive["b.com"]).not.toContain("Outdoor Gear");
  });

  test("gap-opportunities: user missing 'Accessories' that competitor has", () => {
    const stores = [
      makeStoreMetrics("user.com", { productTypes: { Shoes: 5 } }),
      makeStoreMetrics("competitor.com", { productTypes: { Shoes: 4, Accessories: 6 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.gaps).toContain("Accessories");
    expect(result.assortment.gaps).not.toContain("Shoes");
  });

  test("case-insensitive-vendors: 'Nike' and 'nike' treated as same", () => {
    const stores = [
      makeStoreMetrics("a.com", { vendors: { Nike: 5 } }),
      makeStoreMetrics("b.com", { vendors: { nike: 4 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.vendorOverlap.shared).toHaveLength(1);
  });

  test("empty-product-type-excluded: Uncategorized not in gaps", () => {
    const stores = [
      makeStoreMetrics("user.com", { productTypes: { Shoes: 5 } }),
      makeStoreMetrics("comp.com", { productTypes: { Shoes: 4, Uncategorized: 3 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.gaps).not.toContain("Uncategorized");
  });

  test("categoryDepth: shared type shows count per store", () => {
    const stores = [
      makeStoreMetrics("a.com", { productTypes: { Shoes: 10, Shirts: 5 } }),
      makeStoreMetrics("b.com", { productTypes: { Shoes: 7, Shirts: 3 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.categoryDepth["Shoes"]["a.com"]).toBe(10);
    expect(result.assortment.categoryDepth["Shoes"]["b.com"]).toBe(7);
  });
});

// ─── Vendor Gap Analysis ──────────────────────────────────────────────────────

describe("vendor gap analysis", () => {
  test("basic-gap: competitor has BrandX that user doesn't", () => {
    const stores = [
      makeStoreMetrics("user.com", { vendors: { BrandA: 10 } }),
      makeStoreMetrics("comp.com", { vendors: { BrandA: 8, BrandX: 5 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.vendorGaps).toContain("BrandX");
    expect(result.assortment.vendorGaps).not.toContain("BrandA");
  });

  test("no-gaps: user has all competitor vendors", () => {
    const stores = [
      makeStoreMetrics("user.com", { vendors: { BrandA: 10, BrandB: 5 } }),
      makeStoreMetrics("comp.com", { vendors: { BrandA: 8 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.vendorGaps).toHaveLength(0);
  });

  test("case-insensitive: 'Nike' in user and 'nike' in competitor → no gap", () => {
    const stores = [
      makeStoreMetrics("user.com", { vendors: { Nike: 10 } }),
      makeStoreMetrics("comp.com", { vendors: { nike: 8 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.vendorGaps).toHaveLength(0);
  });

  test("unknown-vendor-excluded: 'Unknown Vendor' not reported as a gap", () => {
    const stores = [
      makeStoreMetrics("user.com", { vendors: { BrandA: 10 } }),
      makeStoreMetrics("comp.com", { vendors: { BrandA: 8, "Unknown Vendor": 3 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.vendorGaps).not.toContain("Unknown Vendor");
  });

  test("multi-competitor: gaps from any competitor surface", () => {
    const stores = [
      makeStoreMetrics("user.com", { vendors: { BrandA: 10 } }),
      makeStoreMetrics("comp1.com", { vendors: { BrandA: 5, BrandX: 3 } }),
      makeStoreMetrics("comp2.com", { vendors: { BrandA: 4, BrandY: 6 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.vendorGaps).toContain("BrandX");
    expect(result.assortment.vendorGaps).toContain("BrandY");
  });
});

// ─── Edge Cases ───────────────────────────────────────────────────────────────

describe("edge cases", () => {
  test("two-store-minimum: works correctly", () => {
    const stores = [
      makeStoreMetrics("a.com", { medianPrice: 30 }),
      makeStoreMetrics("b.com", { medianPrice: 60 }),
    ];
    const result = compareStores(stores);
    expect(result.pricing.positioning).toHaveLength(2);
    expect(result.discounts.comparison).toHaveLength(2);
    expect(result.complexity.comparison).toHaveLength(2);
  });

  test("four-store-maximum: works correctly with correct positioning labels", () => {
    const stores = [
      makeStoreMetrics("a.com", { medianPrice: 10 }),
      makeStoreMetrics("b.com", { medianPrice: 30 }),
      makeStoreMetrics("c.com", { medianPrice: 60 }),
      makeStoreMetrics("d.com", { medianPrice: 90 }),
    ];
    const result = compareStores(stores);
    expect(result.pricing.positioning).toHaveLength(4);
    expect(result.discounts.comparison).toHaveLength(4);
    expect(result.complexity.comparison).toHaveLength(4);
    // With 4 stores: cheapest → Value, most expensive → Premium, middle two → Mid-Range
    const pos = result.pricing.positioning;
    expect(pos.find((p) => p.domain === "a.com")!.label).toBe("Value");
    expect(pos.find((p) => p.domain === "b.com")!.label).toBe("Mid-Range");
    expect(pos.find((p) => p.domain === "c.com")!.label).toBe("Mid-Range");
    expect(pos.find((p) => p.domain === "d.com")!.label).toBe("Premium");
  });

  test("fewer-than-two-stores: throws", () => {
    expect(() => compareStores([])).toThrow();
    expect(() => compareStores([makeStoreMetrics("a.com")])).toThrow();
  });

  test("one-store-no-collections: null collections don't break comparison", () => {
    const stores = [
      makeStoreMetrics("a.com"),
      makeStoreMetrics("b.com"),
    ];
    // Both have null collections by default in makeStoreMetrics
    expect(() => compareStores(stores)).not.toThrow();
  });

  test("identical-stores: no gaps, full overlap", () => {
    const stores = [
      makeStoreMetrics("a.com", { productTypes: { Shoes: 5, Shirts: 3 } }),
      makeStoreMetrics("b.com", { productTypes: { Shoes: 5, Shirts: 3 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.gaps).toHaveLength(0);
    expect(result.assortment.shared).toContain("Shoes");
    expect(result.assortment.shared).toContain("Shirts");
    expect(result.assortment.exclusive["a.com"]).toHaveLength(0);
    expect(result.assortment.exclusive["b.com"]).toHaveLength(0);
  });

  test("completely-different-stores: empty shared arrays, all types exclusive", () => {
    const stores = [
      makeStoreMetrics("a.com", { productTypes: { Shoes: 5 }, vendors: { BrandA: 5 } }),
      makeStoreMetrics("b.com", { productTypes: { Electronics: 4 }, vendors: { BrandB: 4 } }),
    ];
    const result = compareStores(stores);
    expect(result.assortment.shared).toHaveLength(0);
    expect(result.assortment.exclusive["a.com"]).toContain("Shoes");
    expect(result.assortment.exclusive["b.com"]).toContain("Electronics");
    expect(result.assortment.vendorOverlap.shared).toHaveLength(0);
  });

  test("complexity comparison includes all stores with correct values", () => {
    const stores = [
      makeStoreMetrics("a.com", { avgVariants: 3, avgImages: 4, totalProducts: 50 }),
      makeStoreMetrics("b.com", { avgVariants: 1.5, avgImages: 2, totalProducts: 30 }),
    ];
    const result = compareStores(stores);
    const a = result.complexity.comparison.find((c) => c.domain === "a.com")!;
    expect(a.avgVariants).toBe(3);
    expect(a.avgImages).toBe(4);
    expect(a.totalProducts).toBe(50);
  });
});
