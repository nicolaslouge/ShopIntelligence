import {
  normalizeProduct,
  computePricingMetrics,
  computeDiscountMetrics,
  computeAssortmentMetrics,
  computeAvailabilityMetrics,
  computeVelocityMetrics,
  computeComplexityMetrics,
  computeCollectionMetrics,
  computeCollectionStrategyMetrics,
  computeStoreMetrics,
} from "@/lib/analysis/metrics";
import { ShopifyProduct } from "@/lib/shopify/types";
import { NormalizedProduct } from "@/lib/analysis/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeRawProduct(
  overrides: Partial<ShopifyProduct> & { variantPrices?: string[] } = {}
): ShopifyProduct {
  const { variantPrices, ...rest } = overrides;
  const prices = variantPrices ?? ["29.99"];
  return {
    id: 1,
    title: "Test Product",
    handle: "test-product",
    body_html: null,
    published_at: "2024-01-01T00:00:00Z",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    vendor: "TestVendor",
    product_type: "Shoes",
    tags: [],
    variants: prices.map((price, i) => ({
      id: i + 1,
      title: `Variant ${i + 1}`,
      option1: null,
      option2: null,
      option3: null,
      sku: "",
      requires_shipping: true,
      taxable: true,
      featured_image: null,
      available: true,
      price,
      grams: 100,
      compare_at_price: null,
      position: i + 1,
      product_id: 1,
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T00:00:00Z",
    })),
    images: [],
    options: [{ name: "Title", position: 1, values: ["Default Title"] }],
    ...rest,
  };
}

function makeProduct(
  overrides: Partial<NormalizedProduct> = {}
): NormalizedProduct {
  return {
    id: 1,
    title: "Test Product",
    handle: "test-product",
    vendor: "TestVendor",
    productType: "Shoes",
    tags: [],
    imageCount: 0,
    createdAt: "2024-01-01T00:00:00Z",
    variants: [{ id: 1, price: 29.99, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }],
    options: [{ name: "Title", values: ["Default Title"] }],
    ...overrides,
  };
}

// ─── Normalization ────────────────────────────────────────────────────────────

describe("normalizeProduct", () => {
  test("parse-price-string: variant price '95.00' → 95 (number)", () => {
    const raw = makeRawProduct({ variantPrices: ["95.00"] });
    const normalized = normalizeProduct(raw);
    expect(normalized.variants[0].price).toBe(95);
    expect(typeof normalized.variants[0].price).toBe("number");
  });

  test("parse-price-zero: variant price '0.00' → 0 (number)", () => {
    const raw = makeRawProduct({ variantPrices: ["0.00"] });
    const normalized = normalizeProduct(raw);
    expect(normalized.variants[0].price).toBe(0);
    expect(typeof normalized.variants[0].price).toBe("number");
  });

  test("parses compare_at_price string to number", () => {
    const raw = makeRawProduct({ variantPrices: ["75.00"] });
    raw.variants[0].compare_at_price = "100.00";
    const normalized = normalizeProduct(raw);
    expect(normalized.variants[0].compareAtPrice).toBe(100);
    expect(typeof normalized.variants[0].compareAtPrice).toBe("number");
  });

  test("compare_at_price null stays null", () => {
    const raw = makeRawProduct({ variantPrices: ["75.00"] });
    raw.variants[0].compare_at_price = null;
    const normalized = normalizeProduct(raw);
    expect(normalized.variants[0].compareAtPrice).toBeNull();
  });

  test("empty product_type mapped to 'Uncategorized'", () => {
    const raw = makeRawProduct({ product_type: "" });
    const normalized = normalizeProduct(raw);
    expect(normalized.productType).toBe("Uncategorized");
  });

  test("non-empty product_type preserved", () => {
    const raw = makeRawProduct({ product_type: "Shoes" });
    const normalized = normalizeProduct(raw);
    expect(normalized.productType).toBe("Shoes");
  });

  test("tags array preserved", () => {
    const raw = makeRawProduct({ tags: ["sale", "summer"] });
    const normalized = normalizeProduct(raw);
    expect(normalized.tags).toEqual(["sale", "summer"]);
  });

  test("imageCount from images array length", () => {
    const raw = makeRawProduct();
    raw.images = [
      { id: 1, created_at: "", position: 1, updated_at: "", product_id: 1, variant_ids: [], src: "", width: 100, height: 100, alt: null },
      { id: 2, created_at: "", position: 2, updated_at: "", product_id: 1, variant_ids: [], src: "", width: 100, height: 100, alt: null },
    ];
    const normalized = normalizeProduct(raw);
    expect(normalized.imageCount).toBe(2);
  });
});

// ─── Pricing ──────────────────────────────────────────────────────────────────

describe("computePricingMetrics — pricing", () => {
  test("average-price: products at $10, $20, $30 → average $20", () => {
    const products = [
      makeProduct({ id: 1, variants: [{ id: 1, price: 10, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
      makeProduct({ id: 2, variants: [{ id: 2, price: 20, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
      makeProduct({ id: 3, variants: [{ id: 3, price: 30, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
    ];
    const metrics = computePricingMetrics(products);
    expect(metrics.averagePrice).toBe(20);
  });

  test("median-price-odd: $10, $20, $30 → median $20", () => {
    const products = [
      makeProduct({ id: 1, variants: [{ id: 1, price: 10, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
      makeProduct({ id: 2, variants: [{ id: 2, price: 20, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
      makeProduct({ id: 3, variants: [{ id: 3, price: 30, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
    ];
    const metrics = computePricingMetrics(products);
    expect(metrics.medianPrice).toBe(20);
  });

  test("median-price-even: $10, $20, $30, $40 → median $25", () => {
    const products = [10, 20, 30, 40].map((price, i) =>
      makeProduct({ id: i + 1, variants: [{ id: i + 1, price, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] })
    );
    const metrics = computePricingMetrics(products);
    expect(metrics.medianPrice).toBe(25);
  });

  test("price-distribution-buckets: $5, $15, $35, $75, $150, $250 → correct", () => {
    const prices = [5, 15, 35, 75, 150, 250];
    const products = prices.map((price, i) =>
      makeProduct({ id: i + 1, variants: [{ id: i + 1, price, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] })
    );
    const metrics = computePricingMetrics(products);
    expect(metrics.priceDistribution["$0-10"]).toBe(1);
    expect(metrics.priceDistribution["$10-25"]).toBe(1);
    expect(metrics.priceDistribution["$25-50"]).toBe(1);
    expect(metrics.priceDistribution["$50-100"]).toBe(1);
    expect(metrics.priceDistribution["$100-200"]).toBe(1);
    expect(metrics.priceDistribution["$200+"]).toBe(1);
  });

  test("pricing-patterns-99: $9.99, $19.99, $29.00 → 66.7% ending in .99", () => {
    const products = [9.99, 19.99, 29.00].map((price, i) =>
      makeProduct({ id: i + 1, variants: [{ id: i + 1, price, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] })
    );
    const metrics = computePricingMetrics(products);
    expect(metrics.pricingPatterns.ending99).toBeCloseTo(66.7, 1);
  });

  test("min-variant-price-per-product: variants at $10, $15, $20 → product price $10", () => {
    const product = makeProduct({
      variants: [
        { id: 1, price: 10, compareAtPrice: null, available: true, option1: null, option2: null, option3: null },
        { id: 2, price: 15, compareAtPrice: null, available: true, option1: null, option2: null, option3: null },
        { id: 3, price: 20, compareAtPrice: null, available: true, option1: null, option2: null, option3: null },
      ],
    });
    const metrics = computePricingMetrics([product]);
    expect(metrics.minPrice).toBe(10);
    expect(metrics.averagePrice).toBe(10); // single product, min variant = 10
  });

  test("free product (price 0) included in metrics", () => {
    const products = [
      makeProduct({ id: 1, variants: [{ id: 1, price: 0, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
      makeProduct({ id: 2, variants: [{ id: 2, price: 20, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
    ];
    const metrics = computePricingMetrics(products);
    expect(metrics.minPrice).toBe(0);
    expect(metrics.averagePrice).toBe(10);
  });

  test("uniquePricePoints counts distinct prices", () => {
    const products = [10, 10, 20].map((price, i) =>
      makeProduct({ id: i + 1, variants: [{ id: i + 1, price, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] })
    );
    const metrics = computePricingMetrics(products);
    expect(metrics.uniquePricePoints).toBe(2);
  });

  test("empty-variants guard: product with no variants excluded — no Infinity in output", () => {
    // A product whose variants array is empty should be filtered out by the
    // isFinite() guard (Math.min(...[]) = Infinity). Remaining products drive metrics.
    const products = [
      makeProduct({ id: 1, variants: [] }), // empty variants — filtered out
      makeProduct({ id: 2, variants: [{ id: 2, price: 50, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }] }),
    ];
    const metrics = computePricingMetrics(products);
    expect(isFinite(metrics.averagePrice)).toBe(true);
    expect(isFinite(metrics.minPrice)).toBe(true);
    expect(isFinite(metrics.maxPrice)).toBe(true);
    expect(metrics.averagePrice).toBe(50);
    expect(metrics.minPrice).toBe(50);
    expect(metrics.maxPrice).toBe(50);
  });

  test("all-empty-variants: all products have no variants → zero metrics, no crash", () => {
    const products = [
      makeProduct({ id: 1, variants: [] }),
      makeProduct({ id: 2, variants: [] }),
    ];
    const metrics = computePricingMetrics(products);
    expect(metrics.averagePrice).toBe(0);
    expect(metrics.medianPrice).toBe(0);
    expect(metrics.minPrice).toBe(0);
    expect(metrics.maxPrice).toBe(0);
  });
});

// ─── Discounts ────────────────────────────────────────────────────────────────

describe("computeDiscountMetrics", () => {
  test("discount-breadth: 3 of 10 products discounted → 30%", () => {
    const products = Array.from({ length: 10 }, (_, i) =>
      makeProduct({
        id: i + 1,
        variants: [{
          id: i + 1,
          price: 75,
          compareAtPrice: i < 3 ? 100 : null,
          available: true,
          option1: null, option2: null, option3: null,
        }],
      })
    );
    const metrics = computeDiscountMetrics(products);
    expect(metrics.discountBreadth).toBe(30);
  });

  test("discount-depth: compare_at $100, price $75 → 25%", () => {
    const product = makeProduct({
      variants: [{ id: 1, price: 75, compareAtPrice: 100, available: true, option1: null, option2: null, option3: null }],
    });
    const metrics = computeDiscountMetrics([product]);
    expect(metrics.averageDiscountDepth).toBe(25);
  });

  test("ignore-invalid-discount: compare_at $50, price $75 → not discounted", () => {
    const product = makeProduct({
      variants: [{ id: 1, price: 75, compareAtPrice: 50, available: true, option1: null, option2: null, option3: null }],
    });
    const metrics = computeDiscountMetrics([product]);
    expect(metrics.discountBreadth).toBe(0);
    expect(metrics.averageDiscountDepth).toBe(0);
  });

  test("compare-at-null: not counted as discounted", () => {
    const product = makeProduct({
      variants: [{ id: 1, price: 75, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }],
    });
    const metrics = computeDiscountMetrics([product]);
    expect(metrics.discountBreadth).toBe(0);
  });

  test("permanent-sale-flag: 9 of 10 discounted → true", () => {
    const products = Array.from({ length: 10 }, (_, i) =>
      makeProduct({
        id: i + 1,
        variants: [{
          id: i + 1,
          price: 75,
          compareAtPrice: i < 9 ? 100 : null,
          available: true,
          option1: null, option2: null, option3: null,
        }],
      })
    );
    const metrics = computeDiscountMetrics(products);
    expect(metrics.permanentSaleFlag).toBe(true);
  });

  test("permanent-sale-below-threshold: 7 of 10 → false", () => {
    const products = Array.from({ length: 10 }, (_, i) =>
      makeProduct({
        id: i + 1,
        variants: [{
          id: i + 1,
          price: 75,
          compareAtPrice: i < 7 ? 100 : null,
          available: true,
          option1: null, option2: null, option3: null,
        }],
      })
    );
    const metrics = computeDiscountMetrics(products);
    expect(metrics.permanentSaleFlag).toBe(false);
  });

  test("compare_at equal to price is ignored", () => {
    const product = makeProduct({
      variants: [{ id: 1, price: 75, compareAtPrice: 75, available: true, option1: null, option2: null, option3: null }],
    });
    const metrics = computeDiscountMetrics([product]);
    expect(metrics.discountBreadth).toBe(0);
  });
});

// ─── Assortment ───────────────────────────────────────────────────────────────

describe("computeAssortmentMetrics", () => {
  test("product-type-count: 3 Shoes, 2 Shirts", () => {
    const products = [
      ...Array.from({ length: 3 }, (_, i) => makeProduct({ id: i + 1, productType: "Shoes" })),
      ...Array.from({ length: 2 }, (_, i) => makeProduct({ id: i + 4, productType: "Shirts" })),
    ];
    const metrics = computeAssortmentMetrics(products);
    expect(metrics.productTypes["Shoes"]).toBe(3);
    expect(metrics.productTypes["Shirts"]).toBe(2);
  });

  test("empty product_type grouped as 'Uncategorized'", () => {
    // normalizeProduct maps "" → "Uncategorized", so we pass it already normalized
    const product = makeProduct({ productType: "Uncategorized" });
    const metrics = computeAssortmentMetrics([product]);
    expect(metrics.productTypes["Uncategorized"]).toBe(1);
  });

  test("vendor-concentration: 8 of 10 products from BrandX → 80%", () => {
    const products = [
      ...Array.from({ length: 8 }, (_, i) => makeProduct({ id: i + 1, vendor: "BrandX" })),
      ...Array.from({ length: 2 }, (_, i) => makeProduct({ id: i + 9, vendor: "BrandY" })),
    ];
    const metrics = computeAssortmentMetrics(products);
    expect(metrics.topVendorConcentration).toBe(80);
  });

  test("tag-frequency: correct frequency map", () => {
    const products = [
      makeProduct({ id: 1, tags: ["sale", "summer"] }),
      makeProduct({ id: 2, tags: ["sale", "winter"] }),
      makeProduct({ id: 3, tags: ["summer"] }),
    ];
    const metrics = computeAssortmentMetrics(products);
    expect(metrics.tagFrequency["sale"]).toBe(2);
    expect(metrics.tagFrequency["summer"]).toBe(2);
    expect(metrics.tagFrequency["winter"]).toBe(1);
  });

  test("productTypes sorted by count desc", () => {
    const products = [
      makeProduct({ id: 1, productType: "Shoes" }),
      makeProduct({ id: 2, productType: "Shirts" }),
      makeProduct({ id: 3, productType: "Shirts" }),
    ];
    const metrics = computeAssortmentMetrics(products);
    const keys = Object.keys(metrics.productTypes);
    expect(keys[0]).toBe("Shirts");
    expect(keys[1]).toBe("Shoes");
  });

  test("tagFrequency limited to top 20", () => {
    const tags = Array.from({ length: 25 }, (_, i) => `tag${i}`);
    const product = makeProduct({ tags });
    const metrics = computeAssortmentMetrics([product]);
    expect(Object.keys(metrics.tagFrequency).length).toBeLessThanOrEqual(20);
  });
});

// ─── Complexity ───────────────────────────────────────────────────────────────

describe("computeComplexityMetrics", () => {
  test("avg-variants: products with 1, 3, 5 variants → average 3.0", () => {
    const makeVariants = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: i + 1, price: 10, compareAtPrice: null, available: true,
        option1: null, option2: null, option3: null,
      }));
    const products = [1, 3, 5].map((count, i) =>
      makeProduct({ id: i + 1, variants: makeVariants(count) })
    );
    const metrics = computeComplexityMetrics(products);
    expect(metrics.avgVariantsPerProduct).toBe(3);
  });

  test("products-with-variants-pct: 2 of 3 products have >1 variant → 66.7%", () => {
    const makeVariants = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: i + 1, price: 10, compareAtPrice: null, available: true,
        option1: null, option2: null, option3: null,
      }));
    const products = [
      makeProduct({ id: 1, variants: makeVariants(1) }),
      makeProduct({ id: 2, variants: makeVariants(3) }),
      makeProduct({ id: 3, variants: makeVariants(2) }),
    ];
    const metrics = computeComplexityMetrics(products);
    expect(metrics.productsWithVariants).toBeCloseTo(66.7, 0);
  });

  test("products-with-no-images: 1 of 5 has 0 images → count 1, pct 20%", () => {
    const products = Array.from({ length: 5 }, (_, i) =>
      makeProduct({ id: i + 1, imageCount: i === 0 ? 0 : 2 })
    );
    const metrics = computeComplexityMetrics(products);
    expect(metrics.productsWithNoImages.count).toBe(1);
    expect(metrics.productsWithNoImages.percentage).toBe(20);
  });

  test("single-default-variant: product with 1 variant → not counted in productsWithVariants %", () => {
    const product = makeProduct({
      variants: [{ id: 1, price: 10, compareAtPrice: null, available: true, option1: null, option2: null, option3: null }],
    });
    const metrics = computeComplexityMetrics([product]);
    expect(metrics.productsWithVariants).toBe(0);
  });

  test("maxVariants: highest variant count on a single product", () => {
    const makeVariants = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: i + 1, price: 10, compareAtPrice: null, available: true,
        option1: null, option2: null, option3: null,
      }));
    const products = [2, 5, 3].map((count, i) =>
      makeProduct({ id: i + 1, variants: makeVariants(count) })
    );
    const metrics = computeComplexityMetrics(products);
    expect(metrics.maxVariants).toBe(5);
  });
});

// ─── Collections ──────────────────────────────────────────────────────────────

describe("computeCollectionMetrics", () => {
  test("collection-metrics: 3 collections with 10, 20, 30 → avg 20, largest 30, smallest 10", () => {
    const collections = [
      { title: "A", handle: "a", productsCount: 10 },
      { title: "B", handle: "b", productsCount: 20 },
      { title: "C", handle: "c", productsCount: 30 },
    ];
    const metrics = computeCollectionMetrics(collections);
    expect(metrics).not.toBeNull();
    expect(metrics!.avgProductsPerCollection).toBe(20);
    expect(metrics!.largestCollection).toEqual({ title: "C", count: 30 });
    expect(metrics!.smallestCollection).toEqual({ title: "A", count: 10 });
  });

  test("collection-null: null input → returns null", () => {
    expect(computeCollectionMetrics(null)).toBeNull();
  });

  test("empty collections array → returns null", () => {
    expect(computeCollectionMetrics([])).toBeNull();
  });

  test("collection-concentration: top 2 of 4 hold 80 of 100 → 80%", () => {
    const collections = [
      { title: "A", handle: "a", productsCount: 50 },
      { title: "B", handle: "b", productsCount: 30 },
      { title: "C", handle: "c", productsCount: 10 },
      { title: "D", handle: "d", productsCount: 10 },
    ];
    const metrics = computeCollectionMetrics(collections);
    expect(metrics!.collectionConcentration).toBe(80);
  });

  test("totalCollections count", () => {
    const collections = [
      { title: "A", handle: "a", productsCount: 5 },
      { title: "B", handle: "b", productsCount: 10 },
    ];
    const metrics = computeCollectionMetrics(collections);
    expect(metrics!.totalCollections).toBe(2);
  });
});

// ─── Availability ─────────────────────────────────────────────────────────────

describe("computeAvailabilityMetrics", () => {
  function makeVariants(
    availabilities: boolean[]
  ): NormalizedProduct["variants"] {
    return availabilities.map((available, i) => ({
      id: i + 1,
      price: 10,
      compareAtPrice: null,
      available,
      option1: null,
      option2: null,
      option3: null,
    }));
  }

  test("empty products → all zeros", () => {
    const result = computeAvailabilityMetrics([]);
    expect(result.outOfStockRate).toBe(0);
    expect(result.partiallyOutOfStockRate).toBe(0);
    expect(result.availableSkuCount).toBe(0);
    expect(result.outOfStockByProductType).toEqual({});
  });

  test("all products fully in stock → outOfStockRate 0%, availableSkuCount correct", () => {
    const products = [
      makeProduct({ id: 1, variants: makeVariants([true, true]) }),
      makeProduct({ id: 2, variants: makeVariants([true]) }),
    ];
    const result = computeAvailabilityMetrics(products);
    expect(result.outOfStockRate).toBe(0);
    expect(result.partiallyOutOfStockRate).toBe(0);
    expect(result.availableSkuCount).toBe(3);
  });

  test("fully OOS: all variants unavailable → counted in outOfStockRate", () => {
    const products = [
      makeProduct({ id: 1, variants: makeVariants([false, false]) }),
      makeProduct({ id: 2, variants: makeVariants([true]) }),
    ];
    const result = computeAvailabilityMetrics(products);
    expect(result.outOfStockRate).toBe(50);
    expect(result.availableSkuCount).toBe(1);
  });

  test("partial OOS: some variants unavailable → counted in partiallyOutOfStockRate, not outOfStockRate", () => {
    const products = [
      makeProduct({ id: 1, variants: makeVariants([true, false]) }),
      makeProduct({ id: 2, variants: makeVariants([true, true]) }),
    ];
    const result = computeAvailabilityMetrics(products);
    expect(result.outOfStockRate).toBe(0);
    expect(result.partiallyOutOfStockRate).toBe(50);
    expect(result.availableSkuCount).toBe(3); // 1 from product 1 + 2 from product 2
  });

  test("fully OOS and partially OOS are distinct states, not merged", () => {
    const products = [
      makeProduct({ id: 1, variants: makeVariants([false, false]) }), // fully OOS
      makeProduct({ id: 2, variants: makeVariants([true, false]) }),  // partial OOS
      makeProduct({ id: 3, variants: makeVariants([true]) }),          // in stock
    ];
    const result = computeAvailabilityMetrics(products);
    expect(result.outOfStockRate).toBeCloseTo(33.3, 1);
    expect(result.partiallyOutOfStockRate).toBeCloseTo(33.3, 1);
    expect(result.availableSkuCount).toBe(2); // 0 + 1 + 1
  });

  test("outOfStockRate: 2 of 4 fully OOS → 50%", () => {
    const products = Array.from({ length: 4 }, (_, i) =>
      makeProduct({ id: i + 1, variants: makeVariants(i < 2 ? [false] : [true]) })
    );
    const result = computeAvailabilityMetrics(products);
    expect(result.outOfStockRate).toBe(50);
  });

  test("availableSkuCount: counts individual available variants across catalog", () => {
    const products = [
      makeProduct({ id: 1, variants: makeVariants([true, true, false]) }),
      makeProduct({ id: 2, variants: makeVariants([false]) }),
      makeProduct({ id: 3, variants: makeVariants([true]) }),
    ];
    const result = computeAvailabilityMetrics(products);
    expect(result.availableSkuCount).toBe(3); // 2 + 0 + 1
  });

  test("outOfStockByProductType: tracks per-type totals and OOS counts", () => {
    const products = [
      makeProduct({ id: 1, productType: "Shoes", variants: makeVariants([false]) }),
      makeProduct({ id: 2, productType: "Shoes", variants: makeVariants([true]) }),
      makeProduct({ id: 3, productType: "Shirts", variants: makeVariants([false]) }),
    ];
    const result = computeAvailabilityMetrics(products);

    expect(result.outOfStockByProductType["Shoes"]).toEqual({ total: 2, outOfStock: 1, rate: 50 });
    expect(result.outOfStockByProductType["Shirts"]).toEqual({ total: 1, outOfStock: 1, rate: 100 });
  });

  test("outOfStockByProductType rate: 1 of 3 OOS → 33.3%", () => {
    const products = Array.from({ length: 3 }, (_, i) =>
      makeProduct({ id: i + 1, productType: "Hats", variants: makeVariants([i === 0 ? false : true]) })
    );
    const result = computeAvailabilityMetrics(products);
    expect(result.outOfStockByProductType["Hats"].rate).toBeCloseTo(33.3, 1);
    expect(result.outOfStockByProductType["Hats"].total).toBe(3);
    expect(result.outOfStockByProductType["Hats"].outOfStock).toBe(1);
  });

  test("product with no variants excluded from OOS classification, not counted in availableSkuCount", () => {
    const products = [
      makeProduct({ id: 1, variants: [] }),           // no variants — excluded
      makeProduct({ id: 2, variants: makeVariants([false]) }), // fully OOS
    ];
    const result = computeAvailabilityMetrics(products);
    // 1 of 2 total products is fully OOS (the no-variant product doesn't get classified)
    expect(result.outOfStockRate).toBe(50);
    expect(result.availableSkuCount).toBe(0);
  });

  test("all products fully OOS → outOfStockRate 100%", () => {
    const products = [
      makeProduct({ id: 1, variants: makeVariants([false]) }),
      makeProduct({ id: 2, variants: makeVariants([false, false]) }),
    ];
    const result = computeAvailabilityMetrics(products);
    expect(result.outOfStockRate).toBe(100);
    expect(result.partiallyOutOfStockRate).toBe(0);
    expect(result.availableSkuCount).toBe(0);
  });
});

// ─── Collection Strategy ──────────────────────────────────────────────────────

describe("computeCollectionStrategyMetrics", () => {
  function makeCol(handle: string, productsCount: number, title = handle) {
    return { handle, title, productsCount };
  }

  test("null input → null", () => {
    expect(computeCollectionStrategyMetrics(null)).toBeNull();
  });

  test("empty array → null", () => {
    expect(computeCollectionStrategyMetrics([])).toBeNull();
  });

  // Signal detection — one test per category
  test("promotion signal: handle containing 'sale'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("summer-sale", 10)]);
    expect(result!.merchandisingCollections[0].signals).toContain("promotion");
  });

  test("promotion signal: handle containing 'discount'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("discount-rack", 5)]);
    expect(result!.merchandisingCollections[0].signals).toContain("promotion");
  });

  test("promotion signal: handle containing 'clearance'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("clearance-items", 8)]);
    expect(result!.merchandisingCollections[0].signals).toContain("promotion");
  });

  test("new-arrivals signal: handle containing 'new-arrivals'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("new-arrivals", 20)]);
    expect(result!.merchandisingCollections[0].signals).toContain("new-arrivals");
  });

  test("new-arrivals signal: handle containing 'just-in'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("just-in-2024", 15)]);
    expect(result!.merchandisingCollections[0].signals).toContain("new-arrivals");
  });

  test("demand signal: handle containing 'bestseller'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("bestsellers", 50)]);
    expect(result!.merchandisingCollections[0].signals).toContain("demand");
  });

  test("demand signal: handle containing 'popular'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("most-popular", 40)]);
    expect(result!.merchandisingCollections[0].signals).toContain("demand");
  });

  test("bundle signal: handle containing 'bundle'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("starter-bundle", 12)]);
    expect(result!.merchandisingCollections[0].signals).toContain("bundle");
  });

  test("gift signal: handle containing 'gift'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("gift-guide", 30)]);
    expect(result!.merchandisingCollections[0].signals).toContain("gift");
  });

  test("seasonal signal: handle containing 'seasonal'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("seasonal-picks", 25)]);
    expect(result!.merchandisingCollections[0].signals).toContain("seasonal");
  });

  test("seasonal signal: handle containing 'christmas'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("christmas-gifts", 60)]);
    expect(result!.merchandisingCollections[0].signals).toContain("seasonal");
  });

  test("seasonal signal: handle containing 'summer'", () => {
    const result = computeCollectionStrategyMetrics([makeCol("summer-essentials", 45)]);
    expect(result!.merchandisingCollections[0].signals).toContain("seasonal");
  });

  // Case-insensitive matching
  test("signal matching is case-insensitive", () => {
    const result = computeCollectionStrategyMetrics([makeCol("SALE-items", 10)]);
    expect(result!.merchandisingCollections[0].signals).toContain("promotion");
  });

  // Multiple signals on one collection
  test("collection can carry multiple signals", () => {
    const result = computeCollectionStrategyMetrics([makeCol("new-gift-ideas", 15)]);
    const signals = result!.merchandisingCollections[0].signals;
    expect(signals).toContain("new-arrivals");
    expect(signals).toContain("gift");
  });

  // Collections with no match are not included
  test("collections with no signal match are excluded from merchandisingCollections", () => {
    const result = computeCollectionStrategyMetrics([
      makeCol("mens-shoes", 30),
      makeCol("summer-sale", 10),
    ]);
    expect(result!.merchandisingCollections).toHaveLength(1);
    expect(result!.merchandisingCollections[0].handle).toBe("summer-sale");
  });

  // Size distribution buckets
  test("collectionSizeDistribution: correct bucket assignment", () => {
    const collections = [
      makeCol("a", 5),   // micro (<10)
      makeCol("b", 20),  // small (10–49)
      makeCol("c", 80),  // medium (50–149)
      makeCol("d", 200), // large (≥150)
    ];
    const result = computeCollectionStrategyMetrics(collections);
    expect(result!.collectionSizeDistribution).toEqual({ micro: 1, small: 1, medium: 1, large: 1 });
  });

  test("size bucket boundary: productsCount=10 → small, not micro", () => {
    const result = computeCollectionStrategyMetrics([makeCol("a", 10)]);
    expect(result!.collectionSizeDistribution.micro).toBe(0);
    expect(result!.collectionSizeDistribution.small).toBe(1);
  });

  test("size bucket boundary: productsCount=150 → large, not medium", () => {
    const result = computeCollectionStrategyMetrics([makeCol("a", 150)]);
    expect(result!.collectionSizeDistribution.medium).toBe(0);
    expect(result!.collectionSizeDistribution.large).toBe(1);
  });

  // editorialRatio and breadthRatio
  test("editorialRatio: % of collections with productsCount < 20", () => {
    const collections = [
      makeCol("a", 5),   // editorial
      makeCol("b", 15),  // editorial
      makeCol("c", 50),  // not editorial
      makeCol("d", 100), // not editorial
    ];
    const result = computeCollectionStrategyMetrics(collections);
    expect(result!.editorialRatio).toBe(50);
  });

  test("breadthRatio: % of collections with productsCount >= 100", () => {
    const collections = [
      makeCol("a", 50),
      makeCol("b", 100), // breadth
      makeCol("c", 200), // breadth
      makeCol("d", 99),
    ];
    const result = computeCollectionStrategyMetrics(collections);
    expect(result!.breadthRatio).toBe(50);
  });
});

// ─── Catalog Velocity ─────────────────────────────────────────────────────────

describe("computeVelocityMetrics", () => {
  // Fixed reference date for reproducible tests — no Date.now() inside the function
  const REF = new Date("2024-04-01T00:00:00Z");

  function daysAgo(days: number): string {
    return new Date(REF.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
  }

  test("empty products → all zeros, null dates", () => {
    const result = computeVelocityMetrics([], REF);
    expect(result.productsLast30Days).toBe(0);
    expect(result.productsLast90Days).toBe(0);
    expect(result.newProductRatePerMonth).toBe(0);
    expect(result.catalogFreshnessRatio).toBe(0);
    expect(result.oldestProductDate).toBeNull();
    expect(result.newestProductDate).toBeNull();
  });

  test("productsLast30Days: only products created within 30 days counted", () => {
    const products = [
      makeProduct({ id: 1, createdAt: daysAgo(10) }),  // in
      makeProduct({ id: 2, createdAt: daysAgo(29) }),  // in (boundary)
      makeProduct({ id: 3, createdAt: daysAgo(31) }),  // out
      makeProduct({ id: 4, createdAt: daysAgo(100) }), // out
    ];
    const result = computeVelocityMetrics(products, REF);
    expect(result.productsLast30Days).toBe(2);
  });

  test("productsLast90Days: counts products within 90 days", () => {
    const products = [
      makeProduct({ id: 1, createdAt: daysAgo(10) }),
      makeProduct({ id: 2, createdAt: daysAgo(45) }),
      makeProduct({ id: 3, createdAt: daysAgo(89) }),
      makeProduct({ id: 4, createdAt: daysAgo(91) }),
    ];
    const result = computeVelocityMetrics(products, REF);
    expect(result.productsLast90Days).toBe(3);
  });

  test("newProductRatePerMonth: productsLast90Days / 3 rounded to 1 decimal", () => {
    // 7 products in last 90 days → 7/3 = 2.333... → 2.3
    const products = Array.from({ length: 7 }, (_, i) =>
      makeProduct({ id: i + 1, createdAt: daysAgo(i + 1) })
    );
    const result = computeVelocityMetrics(products, REF);
    expect(result.newProductRatePerMonth).toBe(2.3);
  });

  test("catalogFreshnessRatio: % of catalog created in last 6 months (180 days)", () => {
    const products = [
      makeProduct({ id: 1, createdAt: daysAgo(30) }),   // within 180
      makeProduct({ id: 2, createdAt: daysAgo(90) }),   // within 180
      makeProduct({ id: 3, createdAt: daysAgo(150) }),  // within 180
      makeProduct({ id: 4, createdAt: daysAgo(200) }),  // outside 180
    ];
    const result = computeVelocityMetrics(products, REF);
    expect(result.catalogFreshnessRatio).toBe(75);
  });

  test("oldestProductDate and newestProductDate correctly identified", () => {
    const oldDate = "2020-01-01T00:00:00Z";
    const newDate = "2024-03-15T00:00:00Z";
    const products = [
      makeProduct({ id: 1, createdAt: "2022-06-01T00:00:00Z" }),
      makeProduct({ id: 2, createdAt: oldDate }),
      makeProduct({ id: 3, createdAt: newDate }),
    ];
    const result = computeVelocityMetrics(products, REF);
    expect(result.oldestProductDate).toBe(oldDate);
    expect(result.newestProductDate).toBe(newDate);
  });

  test("reference date drives all comparisons, not Date.now()", () => {
    // A product 22 days before REF must be in the 30-day bucket
    const products = [makeProduct({ id: 1, createdAt: daysAgo(22) })];
    const result = computeVelocityMetrics(products, REF);
    expect(result.productsLast30Days).toBe(1);
    expect(result.productsLast90Days).toBe(1);
  });

  test("future-dated products (created_at after referenceDate) not counted in any bucket", () => {
    const futureDate = new Date(REF.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const products = [makeProduct({ id: 1, createdAt: futureDate })];
    const result = computeVelocityMetrics(products, REF);
    expect(result.productsLast30Days).toBe(0);
    expect(result.productsLast90Days).toBe(0);
    // oldest/newest still tracked from date parsing
    expect(result.oldestProductDate).toBe(futureDate);
    expect(result.newestProductDate).toBe(futureDate);
  });

  test("invalid createdAt strings skipped without crash", () => {
    const products = [
      makeProduct({ id: 1, createdAt: "not-a-date" }),
      makeProduct({ id: 2, createdAt: daysAgo(10) }),
    ];
    const result = computeVelocityMetrics(products, REF);
    expect(result.productsLast30Days).toBe(1);
    expect(result.oldestProductDate).toBe(products[1].createdAt);
  });

  test("all products outside all time windows → counts 0, oldestProductDate still set", () => {
    const products = [
      makeProduct({ id: 1, createdAt: daysAgo(200) }),
      makeProduct({ id: 2, createdAt: daysAgo(365) }),
    ];
    const result = computeVelocityMetrics(products, REF);
    expect(result.productsLast30Days).toBe(0);
    expect(result.productsLast90Days).toBe(0);
    expect(result.catalogFreshnessRatio).toBe(0);
    expect(result.oldestProductDate).toBe(products[1].createdAt);
    expect(result.newestProductDate).toBe(products[0].createdAt);
  });
});

// ─── Integration: computeStoreMetrics ────────────────────────────────────────

describe("computeStoreMetrics integration", () => {
  test("end-to-end: raw ShopifyProduct[] with string prices produces correct StoreMetrics shape", () => {
    const rawProducts = [
      makeRawProduct({ id: 1, variantPrices: ["29.99"], product_type: "Shoes" }),
      makeRawProduct({ id: 2, variantPrices: ["49.99", "59.99"], product_type: "Shirts" }),
      makeRawProduct({ id: 3, variantPrices: ["0.00"], product_type: "Shoes" }),
    ];
    rawProducts[1].variants[0].compare_at_price = "79.99"; // one discounted variant

    const collections = [{ title: "Featured", handle: "featured", productsCount: 3 }];
    const warnings = ["Test warning"];

    const metrics = computeStoreMetrics("test.com", rawProducts, collections, "My Store", warnings);

    // Top-level shape
    expect(metrics.domain).toBe("test.com");
    expect(metrics.label).toBe("My Store");
    expect(metrics.warnings).toEqual(["Test warning"]);
    expect(metrics.catalogSize.totalProducts).toBe(3);
    expect(metrics.catalogSize.totalCollections).toBe(1);

    // Prices are numbers, not strings (normalization happened)
    expect(typeof metrics.pricing.averagePrice).toBe("number");
    expect(metrics.pricing.averagePrice).not.toBeNaN();
    expect(metrics.pricing.minPrice).toBe(0);

    // Product types counted
    expect(metrics.assortment.productTypes["Shoes"]).toBe(2);
    expect(metrics.assortment.productTypes["Shirts"]).toBe(1);

    // Discount detected from raw compare_at_price string
    expect(metrics.discounts.discountBreadth).toBeGreaterThan(0);

    // Availability metrics present
    expect(typeof metrics.availability.outOfStockRate).toBe("number");
    expect(typeof metrics.availability.availableSkuCount).toBe("number");
    expect(metrics.availability.outOfStockByProductType).toBeDefined();

    // Velocity metrics present
    expect(typeof metrics.velocity.productsLast30Days).toBe("number");
    expect(typeof metrics.velocity.productsLast90Days).toBe("number");
    expect(typeof metrics.velocity.newProductRatePerMonth).toBe("number");
    expect(typeof metrics.velocity.catalogFreshnessRatio).toBe("number");

    // Collections metrics populated
    expect(metrics.collections).not.toBeNull();
    expect(metrics.collections!.totalCollections).toBe(1);
  });

  test("end-to-end: malformed price string produces NaN-safe metrics", () => {
    const rawProducts = [
      makeRawProduct({ id: 1, variantPrices: ["29.99"] }),
    ];
    // Manually corrupt one price to test NaN handling via parseFloat
    rawProducts[0].variants[0].price = "invalid" as unknown as string;

    const metrics = computeStoreMetrics("test.com", rawProducts, null);

    // NaN price from parseFloat("invalid") is filtered by isFinite() in computePricingMetrics,
    // so the product is excluded from productPrices. With zero valid prices, the function
    // returns the zero-fallback (same as empty product array). This documents the NM2 fix.
    expect(metrics.catalogSize.totalProducts).toBe(1);
    expect(metrics.pricing.averagePrice).toBe(0);
    expect(metrics.pricing.minPrice).toBe(0);
    expect(metrics.pricing.maxPrice).toBe(0);
  });
});
