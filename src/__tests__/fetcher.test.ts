import {
  fetchAllProducts,
  fetchCollections,
  fetchStoreCatalog,
  fetchMultipleStoreCatalogs,
  PRODUCTS_PER_PAGE,
  MAX_PAGES,
} from "@/lib/shopify/fetcher";
import { ShopifyProduct } from "@/lib/shopify/types";

// Helper to create a mock product with minimal required fields
function makeProduct(id: number): ShopifyProduct {
  return {
    id,
    title: `Product ${id}`,
    handle: `product-${id}`,
    body_html: null,
    published_at: "2024-01-01T00:00:00Z",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    vendor: "TestVendor",
    product_type: "TestType",
    tags: [],
    variants: [
      {
        id: id * 10,
        title: "Default",
        option1: null,
        option2: null,
        option3: null,
        sku: "",
        requires_shipping: true,
        taxable: true,
        featured_image: null,
        available: true,
        price: "29.99",
        grams: 100,
        compare_at_price: null,
        position: 1,
        product_id: id,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
      },
    ],
    images: [],
    options: [{ name: "Title", position: 1, values: ["Default Title"] }],
  };
}

function makeProducts(count: number, startId = 1): ShopifyProduct[] {
  return Array.from({ length: count }, (_, i) => makeProduct(startId + i));
}

// Store original fetch
const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
});

describe("fetchAllProducts", () => {
  test("stops after page 1 when fewer than 250 products returned", async () => {
    let fetchCount = 0;
    global.fetch = jest.fn(async () => {
      fetchCount++;
      return new Response(
        JSON.stringify({ products: makeProducts(100) }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);

    expect(result.products).toHaveLength(100);
    expect(result.pagesFetched).toBe(1);
    expect(fetchCount).toBe(1);
    expect(result.warnings).toHaveLength(0);
  });

  test("stops on empty products array", async () => {
    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({ products: [] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);

    expect(result.products).toHaveLength(0);
    expect(result.pagesFetched).toBe(1);
  });

  test("paginates when page returns exactly 250 products", async () => {
    let page = 0;
    global.fetch = jest.fn(async () => {
      page++;
      const count = page === 1 ? PRODUCTS_PER_PAGE : 50;
      return new Response(
        JSON.stringify({ products: makeProducts(count, (page - 1) * PRODUCTS_PER_PAGE + 1) }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);

    expect(result.products).toHaveLength(PRODUCTS_PER_PAGE + 50);
    expect(result.pagesFetched).toBe(2);
    expect(page).toBe(2);
  });

  test("stops at MAX_PAGES with warning", async () => {
    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({ products: makeProducts(PRODUCTS_PER_PAGE) }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);

    expect(result.products).toHaveLength(PRODUCTS_PER_PAGE * MAX_PAGES);
    expect(result.pagesFetched).toBe(MAX_PAGES);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings[0]).toContain("truncated");
  });

  test("concatenates products from multiple pages", async () => {
    let page = 0;
    global.fetch = jest.fn(async () => {
      page++;
      // 3 full pages, then a partial page
      const count = page <= 3 ? PRODUCTS_PER_PAGE : 75;
      return new Response(
        JSON.stringify({
          products: makeProducts(count, (page - 1) * PRODUCTS_PER_PAGE + 1),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);

    expect(result.products).toHaveLength(3 * PRODUCTS_PER_PAGE + 75);
    expect(result.pagesFetched).toBe(4);
    // Verify products have unique IDs (concatenation, not overwrite)
    const ids = new Set(result.products.map((p) => p.id));
    expect(ids.size).toBe(result.products.length);
  });

  test("handles mid-pagination failure with partial results", async () => {
    let page = 0;
    global.fetch = jest.fn(async () => {
      page++;
      if (page === 2) {
        return new Response("Forbidden", { status: 403 });
      }
      return new Response(
        JSON.stringify({ products: makeProducts(PRODUCTS_PER_PAGE) }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);

    expect(result.products).toHaveLength(PRODUCTS_PER_PAGE);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings[0]).toContain("Partial");
  });

  test("throws on first page failure", async () => {
    global.fetch = jest.fn(async () => {
      return new Response("Not Found", { status: 404 });
    }) as jest.Mock;

    await expect(
      fetchAllProducts("https://test-store.myshopify.com")
    ).rejects.toThrow();
  });

  test("prices remain as strings (no premature parsing)", async () => {
    const product = makeProduct(1);
    product.variants[0].price = "95.00";
    product.variants[0].compare_at_price = "120.00";

    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({ products: [product] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);

    expect(typeof result.products[0].variants[0].price).toBe("string");
    expect(typeof result.products[0].variants[0].compare_at_price).toBe("string");
  });

  test("handles products with null body_html", async () => {
    const product = makeProduct(1);
    product.body_html = null;

    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({ products: [product] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);
    expect(result.products[0].body_html).toBeNull();
  });

  test("handles products with empty tags", async () => {
    const product = makeProduct(1);
    product.tags = [];

    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({ products: [product] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);
    expect(result.products[0].tags).toEqual([]);
  });

  test("handles variant with null compare_at_price", async () => {
    const product = makeProduct(1);
    product.variants[0].compare_at_price = null;

    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({ products: [product] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchAllProducts("https://test-store.myshopify.com", 0);
    expect(result.products[0].variants[0].compare_at_price).toBeNull();
  });
});

describe("fetchCollections", () => {
  test("returns collections on success", async () => {
    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({
          collections: [
            {
              id: 1,
              title: "Summer",
              handle: "summer",
              description: "",
              published_at: "2024-01-01T00:00:00Z",
              updated_at: "2024-01-01T00:00:00Z",
              image: null,
              products_count: 15,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchCollections("https://test-store.myshopify.com");

    expect(result).not.toBeNull();
    expect(result!.collections).toHaveLength(1);
    expect(result!.collections[0]).toEqual({
      title: "Summer",
      handle: "summer",
      productsCount: 15,
    });
    expect(result!.warnings).toHaveLength(0);
  });

  test("returns null on 403", async () => {
    global.fetch = jest.fn(async () => {
      return new Response("Forbidden", { status: 403 });
    }) as jest.Mock;

    const result = await fetchCollections("https://test-store.myshopify.com");
    expect(result).toBeNull();
  });

  test("returns null on network error", async () => {
    global.fetch = jest.fn(async () => {
      throw new Error("Network error");
    }) as jest.Mock;

    const result = await fetchCollections("https://test-store.myshopify.com");
    expect(result).toBeNull();
  });

  test("returns null on non-JSON response", async () => {
    global.fetch = jest.fn(async () => {
      return new Response("<html>Not JSON</html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      });
    }) as jest.Mock;

    const result = await fetchCollections("https://test-store.myshopify.com");
    expect(result).toBeNull();
  });
});

describe("fetchStoreCatalog", () => {
  test("returns complete CatalogFetchResult shape", async () => {
    let callCount = 0;
    global.fetch = jest.fn(async (url: string | URL | Request) => {
      callCount++;
      const urlStr = url.toString();
      if (urlStr.includes("/collections.json")) {
        return new Response(
          JSON.stringify({ collections: [] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ products: makeProducts(5) }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchStoreCatalog("https://test-store.myshopify.com");

    expect(result).toHaveProperty("domain", "test-store.myshopify.com");
    expect(result).toHaveProperty("products");
    expect(result).toHaveProperty("collections");
    expect(result).toHaveProperty("productCount", 5);
    expect(result).toHaveProperty("pagesFetched");
    expect(result).toHaveProperty("fetchTimeMs");
    expect(result).toHaveProperty("warnings");
    expect(typeof result.fetchTimeMs).toBe("number");
    expect(result.fetchTimeMs).toBeGreaterThanOrEqual(0);
    // Should have called fetch for both products and collections
    expect(callCount).toBe(2);
  });

  test("includes warning when collections unavailable", async () => {
    global.fetch = jest.fn(async (url: string | URL | Request) => {
      const urlStr = url.toString();
      if (urlStr.includes("/collections.json")) {
        return new Response("Forbidden", { status: 403 });
      }
      return new Response(
        JSON.stringify({ products: makeProducts(3) }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const result = await fetchStoreCatalog("https://test-store.myshopify.com");

    expect(result.collections).toBeNull();
    expect(result.warnings.some((w) => w.includes("Collections"))).toBe(true);
    // Products should still be there
    expect(result.productCount).toBe(3);
  });
});

describe("fetchMultipleStoreCatalogs", () => {
  test("full success: both stores return catalogs with result populated", async () => {
    global.fetch = jest.fn(async (url: string | URL | Request) => {
      const urlStr = url.toString();
      if (urlStr.includes("/collections.json")) {
        return new Response(JSON.stringify({ collections: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({ products: makeProducts(3) }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const results = await fetchMultipleStoreCatalogs([
      "https://store-a.myshopify.com",
      "https://store-b.myshopify.com",
    ]);

    expect(results).toHaveLength(2);
    expect(results[0].result).not.toBeNull();
    expect(results[0].result!.productCount).toBe(3);
    expect(results[0].error).toBeUndefined();
    expect(results[1].result).not.toBeNull();
    expect(results[1].result!.productCount).toBe(3);
    expect(results[1].error).toBeUndefined();
  });

  test("partial failure: one store fails → result null with error, other succeeds", async () => {
    global.fetch = jest.fn(async (url: string | URL | Request) => {
      const urlStr = url.toString();
      if (urlStr.includes("store-b")) {
        // store-b products.json throws (network error)
        if (urlStr.includes("/products.json")) throw new Error("Network error");
        // collections.json also unavailable but that doesn't throw
        return new Response("Forbidden", { status: 403 });
      }
      if (urlStr.includes("/collections.json")) {
        return new Response(JSON.stringify({ collections: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({ products: makeProducts(5) }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as jest.Mock;

    const results = await fetchMultipleStoreCatalogs([
      "https://store-a.myshopify.com",
      "https://store-b.myshopify.com",
    ]);

    expect(results).toHaveLength(2);
    // store-a succeeds
    expect(results[0].url).toBe("https://store-a.myshopify.com");
    expect(results[0].result).not.toBeNull();
    expect(results[0].result!.productCount).toBe(5);
    // store-b fails
    expect(results[1].url).toBe("https://store-b.myshopify.com");
    expect(results[1].result).toBeNull();
    expect(results[1].error).toBeDefined();
    expect(results[1].error).toContain("Network error");
  });
});
