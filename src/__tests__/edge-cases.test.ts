/**
 * WBS 08 — Error Handling & Edge Cases
 *
 * Unit tests for data quality edge cases and integration tests for the
 * analyze route's partial-failure handling.
 */

// ─── next/server mock (must be before any import that uses it) ────────────────

jest.mock("next/server", () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) =>
      new Response(JSON.stringify(data), {
        status: init?.status ?? 200,
        headers: { "Content-Type": "application/json" },
      }),
  },
}));

import { normalizeProduct, computeDiscountMetrics, computeStoreMetrics } from "@/lib/analysis/metrics";
import { ShopifyProduct } from "@/lib/shopify/types";
import { POST } from "@/app/api/analyze/route";

// ─── Minimal fixture helpers ──────────────────────────────────────────────────

function makeRawProduct(overrides: Partial<ShopifyProduct> & { variantPrices?: string[]; variantCompareAt?: (string | null)[] } = {}): ShopifyProduct {
  const { variantPrices, variantCompareAt, ...rest } = overrides;
  const prices = variantPrices ?? ["29.99"];
  return {
    id: 1,
    title: "Test",
    handle: "test",
    body_html: null,
    published_at: "2024-01-01T00:00:00Z",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    vendor: "Brand",
    product_type: "Type",
    tags: [],
    variants: prices.map((price, i) => ({
      id: i + 1,
      title: `Variant ${i + 1}`,
      option1: null, option2: null, option3: null,
      sku: "", requires_shipping: true, taxable: true, featured_image: null,
      available: true,
      price,
      grams: 100,
      compare_at_price: variantCompareAt ? (variantCompareAt[i] ?? null) : null,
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

const PRODUCTS_JSON = (count = 1, id = 1) =>
  JSON.stringify({
    products: Array.from({ length: count }, (_, i) => makeRawProduct({ id: id + i })),
  });

const COLLECTIONS_JSON = JSON.stringify({ collections: [] });

const jsonResponse = (body: string, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "application/json" } });

// ─── Data Quality Edge Cases ──────────────────────────────────────────────────

describe("data quality edge cases", () => {
  test("empty-catalog-metrics: 0 products → all metrics zero, no crash", () => {
    const metrics = computeStoreMetrics("test.com", [], null);
    expect(metrics.pricing.averagePrice).toBe(0);
    expect(metrics.pricing.medianPrice).toBe(0);
    expect(metrics.pricing.minPrice).toBe(0);
    expect(metrics.pricing.maxPrice).toBe(0);
    expect(metrics.discounts.discountBreadth).toBe(0);
    expect(metrics.assortment.totalProducts).toBe(0);
    expect(metrics.complexity.avgVariantsPerProduct).toBe(0);
  });

  test("free-product-included: $0.00 product counted in average and distribution", () => {
    const products = [
      makeRawProduct({ id: 1, variantPrices: ["0.00"] }),
      makeRawProduct({ id: 2, variantPrices: ["20.00"] }),
    ];
    const metrics = computeStoreMetrics("test.com", products, null);
    expect(metrics.pricing.minPrice).toBe(0);
    expect(metrics.pricing.averagePrice).toBe(10); // (0 + 20) / 2
    expect(metrics.pricing.priceDistribution["$0-10"]).toBe(1);
  });

  test("compare-at-zero: compare_at_price '0.00' not counted as discount", () => {
    const product = makeRawProduct({
      variantPrices: ["29.99"],
      variantCompareAt: ["0.00"],
    });
    const normalized = normalizeProduct(product);
    const metrics = computeDiscountMetrics([normalized]);
    expect(metrics.discountBreadth).toBe(0);
    expect(metrics.averageDiscountDepth).toBe(0);
  });

  test("empty-vendor: vendor '' → normalized to 'Unknown Vendor'", () => {
    const product = makeRawProduct({ vendor: "" });
    const normalized = normalizeProduct(product);
    expect(normalized.vendor).toBe("Unknown Vendor");
  });

  test("empty-product-type: product_type '' → 'Uncategorized'", () => {
    const product = makeRawProduct({ product_type: "" });
    const normalized = normalizeProduct(product);
    expect(normalized.productType).toBe("Uncategorized");
  });

  test("tags-empty: empty tags array doesn't appear in tagFrequency", () => {
    const product = makeRawProduct({ tags: [] });
    const metrics = computeStoreMetrics("test.com", [product], null);
    expect(Object.keys(metrics.assortment.tagFrequency)).toHaveLength(0);
  });
});

// ─── Analyze Route — Partial Store Failures ────────────────────────────────────

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

function makeAnalyzeRequest(storeUrls: string[]) {
  return new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      stores: storeUrls.map((url) => ({ url })),
    }),
  });
}

/**
 * Returns a fetch mock where stores listed in `failingDomains` return 404 on
 * /products.json, all others return a valid products payload.
 */
function makeFetchMock(failingDomains: string[]) {
  return jest.fn(async (url: string | URL | Request) => {
    const urlStr = url.toString();
    const isDomainFailing = failingDomains.some((d) => urlStr.includes(d));

    if (urlStr.includes("/products.json")) {
      if (isDomainFailing) return new Response("Not Found", { status: 404 });
      return jsonResponse(PRODUCTS_JSON(3));
    }
    if (urlStr.includes("/collections.json")) {
      return jsonResponse(COLLECTIONS_JSON);
    }
    return new Response("Not Found", { status: 404 });
  }) as jest.Mock;
}

describe("analyze route — partial store failures", () => {
  test("one-store-fails-three-succeed: comparison proceeds with 3 stores", async () => {
    global.fetch = makeFetchMock(["store-d.myshopify.com"]);

    const req = makeAnalyzeRequest([
      "https://store-a.myshopify.com",
      "https://store-b.myshopify.com",
      "https://store-c.myshopify.com",
      "https://store-d.myshopify.com",
    ]);
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.comparison.stores).toHaveLength(3);
    expect(body.comparison.stores.map((s: { domain: string }) => s.domain)).not.toContain("store-d.myshopify.com");
  });

  test("two-stores-fail-two-succeed: comparison proceeds with 2 stores (minimum)", async () => {
    global.fetch = makeFetchMock(["store-c.myshopify.com", "store-d.myshopify.com"]);

    const req = makeAnalyzeRequest([
      "https://store-a.myshopify.com",
      "https://store-b.myshopify.com",
      "https://store-c.myshopify.com",
      "https://store-d.myshopify.com",
    ]);
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.comparison.stores).toHaveLength(2);
  });

  test("three-stores-fail: only 1 succeeds → 400 error", async () => {
    global.fetch = makeFetchMock([
      "store-b.myshopify.com",
      "store-c.myshopify.com",
      "store-d.myshopify.com",
    ]);

    const req = makeAnalyzeRequest([
      "https://store-a.myshopify.com",
      "https://store-b.myshopify.com",
      "https://store-c.myshopify.com",
      "https://store-d.myshopify.com",
    ]);
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toMatch(/at least 2/i);
  });

  test("all-stores-fail: 0 succeed → 400 error", async () => {
    global.fetch = makeFetchMock([
      "store-a.myshopify.com",
      "store-b.myshopify.com",
    ]);

    const req = makeAnalyzeRequest([
      "https://store-a.myshopify.com",
      "https://store-b.myshopify.com",
    ]);
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toMatch(/at least 2/i);
  });

  test("user-store-fails: first URL (user's store) fails, two competitors succeed → 400 with specific error", async () => {
    // store-a is the user's store (index 0); it fails. store-b and store-c succeed.
    // With 2 competitors succeeding, successful.length >= 2 so the "at least 2" check
    // passes, but the NM1 guard detects that the first successful entry is not index 0
    // and returns a clear error rather than silently using a competitor as the reference.
    global.fetch = makeFetchMock(["store-a.myshopify.com"]);

    const req = makeAnalyzeRequest([
      "https://store-a.myshopify.com",
      "https://store-b.myshopify.com",
      "https://store-c.myshopify.com",
    ]);
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toMatch(/first store url/i);
  });

  test("partial-catalog: mid-pagination failure → partial products included with warning", async () => {
    const pageCallCount: Record<string, number> = {};

    global.fetch = jest.fn(async (url: string | URL | Request) => {
      const urlStr = url.toString();

      if (urlStr.includes("/collections.json")) {
        return jsonResponse(COLLECTIONS_JSON);
      }

      if (urlStr.includes("store-a") && urlStr.includes("/products.json")) {
        // Page 1 → full 250 products; page 2 → failure
        pageCallCount["store-a"] = (pageCallCount["store-a"] ?? 0) + 1;
        if (pageCallCount["store-a"] === 1) {
          return jsonResponse(PRODUCTS_JSON(250, 1));
        }
        return new Response("Server Error", { status: 500 });
      }

      if (urlStr.includes("store-b") && urlStr.includes("/products.json")) {
        return jsonResponse(PRODUCTS_JSON(5, 1000));
      }

      return new Response("Not Found", { status: 404 });
    }) as jest.Mock;

    const req = makeAnalyzeRequest([
      "https://store-a.myshopify.com",
      "https://store-b.myshopify.com",
    ]);
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    // store-a should have its partial 250 products
    const storeA = body.comparison.stores.find((s: { domain: string }) => s.domain === "store-a.myshopify.com");
    expect(storeA).toBeDefined();
    expect(storeA.catalogSize.totalProducts).toBe(250);
    // Warning should be present in storeA's metrics
    expect(storeA.warnings.some((w: string) => w.includes("Partial") || w.includes("partial"))).toBe(true);
  });
});
