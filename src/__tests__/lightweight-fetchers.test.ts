import {
  fetchSitemapMetrics,
  fetchRobotsMetrics,
  fetchPagesMetrics,
  fetchFeaturedProductsMetrics,
} from "@/lib/shopify/lightweight-fetchers";

// ─── Mock helpers ──────────────────────────────────────────────────────────────

const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => mockFetch.mockReset());

function mockOk(body: string, contentType = "text/plain") {
  mockFetch.mockResolvedValueOnce({
    ok: true,
    status: 200,
    text: async () => body,
    json: async () => JSON.parse(body),
  });
}

function mockStatus(status: number) {
  mockFetch.mockResolvedValueOnce({ ok: false, status, text: async () => "", json: async () => ({}) });
}

function mockAbort() {
  mockFetch.mockRejectedValueOnce(new DOMException("Aborted", "AbortError"));
}

function mockMalformed() {
  // json() throws on malformed data
  mockFetch.mockResolvedValueOnce({
    ok: true,
    status: 200,
    text: async () => "not xml or json",
    json: async () => { throw new SyntaxError("Unexpected token"); },
  });
}

// ─── fetchSitemapMetrics ───────────────────────────────────────────────────────

describe("fetchSitemapMetrics", () => {
  test("flat sitemap: 200 with product/blog locs → correct metrics", async () => {
    mockOk(`<?xml version="1.0"?>
<urlset>
  <url><loc>https://shop.com/products/item-1</loc></url>
  <url><loc>https://shop.com/products/item-2</loc></url>
  <url><loc>https://shop.com/blogs/news/post-1</loc></url>
  <url><loc>https://shop.com/pages/about</loc></url>
</urlset>`);

    const result = await fetchSitemapMetrics("https://shop.com");
    expect(result.sitemapAvailable).toBe(true);
    expect(result.totalUrls).toBe(4);
    expect(result.hasProductSitemap).toBe(true);
    expect(result.hasBlogSitemap).toBe(true);
    expect(result.hasPagesSitemap).toBe(true);
    expect(result.contentSections).toEqual(["blogs", "pages", "products"]);
  });

  test("sitemap index: fetches child sitemaps and sums URL counts", async () => {
    // First call: sitemap index with two child sitemaps
    mockOk(`<?xml version="1.0"?>
<sitemapindex>
  <sitemap><loc>https://shop.com/sitemap_products_1.xml</loc></sitemap>
  <sitemap><loc>https://shop.com/sitemap_pages_1.xml</loc></sitemap>
</sitemapindex>`);
    // Second call: child products sitemap with 3 locs
    mockOk(`<?xml version="1.0"?>
<urlset>
  <url><loc>https://shop.com/products/a</loc></url>
  <url><loc>https://shop.com/products/b</loc></url>
  <url><loc>https://shop.com/products/c</loc></url>
</urlset>`);
    // Third call: child pages sitemap with 2 locs
    mockOk(`<?xml version="1.0"?>
<urlset>
  <url><loc>https://shop.com/pages/about</loc></url>
  <url><loc>https://shop.com/pages/faq</loc></url>
</urlset>`);

    const result = await fetchSitemapMetrics("https://shop.com");
    expect(result.sitemapAvailable).toBe(true);
    expect(result.totalUrls).toBe(5); // 3 + 2
    expect(result.hasProductSitemap).toBe(true);
    expect(result.hasPagesSitemap).toBe(true);
    expect(result.hasBlogSitemap).toBe(false);
  });

  test("non-200 response → unavailable", async () => {
    mockStatus(404);
    const result = await fetchSitemapMetrics("https://shop.com");
    expect(result.sitemapAvailable).toBe(false);
    expect(result.totalUrls).toBeNull();
  });

  test("timeout/abort → unavailable", async () => {
    mockAbort();
    const result = await fetchSitemapMetrics("https://shop.com");
    expect(result.sitemapAvailable).toBe(false);
  });

  test("malformed XML with no locs → available but empty", async () => {
    mockOk("<not-a-sitemap>garbage</not-a-sitemap>");
    const result = await fetchSitemapMetrics("https://shop.com");
    expect(result.sitemapAvailable).toBe(true);
    expect(result.totalUrls).toBe(0);
    expect(result.contentSections).toEqual([]);
  });

  test("sitemap without blog locs → hasBlogSitemap false", async () => {
    mockOk(`<urlset><url><loc>https://shop.com/products/a</loc></url></urlset>`);
    const result = await fetchSitemapMetrics("https://shop.com");
    expect(result.hasBlogSitemap).toBe(false);
    expect(result.hasProductSitemap).toBe(true);
  });
});

// ─── fetchRobotsMetrics ────────────────────────────────────────────────────────

describe("fetchRobotsMetrics", () => {
  test("200 with disallow rules → parses correctly", async () => {
    mockOk(`User-agent: *\nDisallow: /admin\nDisallow: /checkout\nCrawl-delay: 5\n`);
    const result = await fetchRobotsMetrics("https://shop.com");
    expect(result.robotsAvailable).toBe(true);
    expect(result.disallowedPaths).toEqual(["/admin", "/checkout"]);
    expect(result.crawlDelay).toBe(5);
    expect(result.blocksAiCrawlers).toBe(false);
    expect(result.allowsGooglebot).toBe(true);
  });

  test("blocksAiCrawlers: GPTBot Disallow: / → true", async () => {
    mockOk(`User-agent: *\nDisallow: /admin\n\nUser-agent: GPTBot\nDisallow: /\n`);
    const result = await fetchRobotsMetrics("https://shop.com");
    expect(result.blocksAiCrawlers).toBe(true);
    expect(result.disallowedPaths).toEqual(["/admin"]);
  });

  test("blocksAiCrawlers: ClaudeBot Disallow: / → true", async () => {
    mockOk(`User-agent: ClaudeBot\nDisallow: /\n`);
    const result = await fetchRobotsMetrics("https://shop.com");
    expect(result.blocksAiCrawlers).toBe(true);
  });

  test("allowsGooglebot: Googlebot Disallow: / → false", async () => {
    mockOk(`User-agent: Googlebot\nDisallow: /\n`);
    const result = await fetchRobotsMetrics("https://shop.com");
    expect(result.allowsGooglebot).toBe(false);
  });

  test("AI bot Disallow other path → blocksAiCrawlers remains false", async () => {
    mockOk(`User-agent: GPTBot\nDisallow: /private\n`);
    const result = await fetchRobotsMetrics("https://shop.com");
    expect(result.blocksAiCrawlers).toBe(false);
  });

  test("non-200 → unavailable", async () => {
    mockStatus(404);
    const result = await fetchRobotsMetrics("https://shop.com");
    expect(result.robotsAvailable).toBe(false);
  });

  test("timeout/abort → unavailable", async () => {
    mockAbort();
    const result = await fetchRobotsMetrics("https://shop.com");
    expect(result.robotsAvailable).toBe(false);
  });

  test("empty robots.txt → available, no paths, no delay", async () => {
    mockOk("");
    const result = await fetchRobotsMetrics("https://shop.com");
    expect(result.robotsAvailable).toBe(true);
    expect(result.disallowedPaths).toEqual([]);
    expect(result.crawlDelay).toBeNull();
  });
});

// ─── fetchPagesMetrics ────────────────────────────────────────────────────────

describe("fetchPagesMetrics", () => {
  const makePages = (pages: { title: string; body_html: string | null }[]) =>
    JSON.stringify({ pages });

  test("200 with pages → correct metrics", async () => {
    mockOk(makePages([
      { title: "About Us", body_html: "<p>We are a small team of passionate people.</p>" },
      { title: "FAQ", body_html: "<p>Question? Answer.</p>" },
      { title: "Shipping Policy", body_html: null },
    ]));

    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.pagesAvailable).toBe(true);
    expect(result.totalPages).toBe(3);
    expect(result.contentSignals.hasAboutUs).toBe(true);
    expect(result.contentSignals.hasFAQ).toBe(true);
    expect(result.contentSignals.hasShipping).toBe(true);
    expect(result.contentSignals.hasWholesale).toBe(false);
  });

  test("avgBodyWordCount: strips HTML and counts words", async () => {
    mockOk(makePages([
      { title: "A", body_html: "<p>one two three</p>" },
      { title: "B", body_html: "<p>four five</p>" },
    ]));

    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.avgBodyWordCount).toBe(3); // (3+2)/2 = 2.5 → round → 3
  });

  test("pages with no body_html excluded from word count", async () => {
    mockOk(makePages([
      { title: "A", body_html: "<p>one two</p>" },
      { title: "B", body_html: null },
    ]));

    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.avgBodyWordCount).toBe(2); // only page A counted
  });

  test("content signal: hasSustainability detected from title", async () => {
    mockOk(makePages([{ title: "Our Sustainability Story", body_html: null }]));
    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.contentSignals.hasSustainability).toBe(true);
  });

  test("content signal: hasWholesale detected via 'b2b'", async () => {
    mockOk(makePages([{ title: "B2B Wholesale Inquiries", body_html: null }]));
    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.contentSignals.hasWholesale).toBe(true);
  });

  test("non-200 → unavailable", async () => {
    mockStatus(403);
    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.pagesAvailable).toBe(false);
  });

  test("timeout/abort → unavailable", async () => {
    mockAbort();
    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.pagesAvailable).toBe(false);
  });

  test("malformed JSON → unavailable", async () => {
    mockMalformed();
    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.pagesAvailable).toBe(false);
  });

  test("response missing pages array → unavailable", async () => {
    mockOk(JSON.stringify({ products: [] }));
    const result = await fetchPagesMetrics("https://shop.com");
    expect(result.pagesAvailable).toBe(false);
  });
});

// ─── fetchFeaturedProductsMetrics ────────────────────────────────────────────

describe("fetchFeaturedProductsMetrics", () => {
  function makeResponse(products: object[]) {
    return JSON.stringify({ resources: { results: { products } } });
  }

  test("200 with products → correct metrics", async () => {
    mockOk(makeResponse([
      { title: "Knife A", product_type: "Knives", vendor: "BrandX", price: "29.99" },
      { title: "Knife B", product_type: "Knives", vendor: "BrandY", price: "49.99" },
      { title: "Sheath",  product_type: "Accessories", vendor: "BrandX", price: "19.99" },
    ]));

    const result = await fetchFeaturedProductsMetrics("https://shop.com");
    expect(result.suggestAvailable).toBe(true);
    expect(result.featuredProducts).toHaveLength(3);
    expect(result.featuredProductTypes).toEqual(["Knives", "Accessories"]);
    expect(result.featuredVendors).toEqual(["BrandX", "BrandY"]);
    expect(result.featuredPriceRange?.min).toBe(19.99);
    expect(result.featuredPriceRange?.max).toBe(49.99);
    expect(result.featuredPriceRange?.avg).toBeCloseTo(33.32, 1);
  });

  test("price string parsed to number", async () => {
    mockOk(makeResponse([{ title: "X", product_type: "", vendor: "", price: "99.95" }]));
    const result = await fetchFeaturedProductsMetrics("https://shop.com");
    expect(result.featuredProducts[0].price).toBe(99.95);
  });

  test("non-200 → unavailable", async () => {
    mockStatus(404);
    const result = await fetchFeaturedProductsMetrics("https://shop.com");
    expect(result.suggestAvailable).toBe(false);
  });

  test("timeout/abort → unavailable", async () => {
    mockAbort();
    const result = await fetchFeaturedProductsMetrics("https://shop.com");
    expect(result.suggestAvailable).toBe(false);
  });

  test("malformed JSON → unavailable", async () => {
    mockMalformed();
    const result = await fetchFeaturedProductsMetrics("https://shop.com");
    expect(result.suggestAvailable).toBe(false);
  });

  test("response shape missing resources.results.products → unavailable", async () => {
    mockOk(JSON.stringify({ resources: {} }));
    const result = await fetchFeaturedProductsMetrics("https://shop.com");
    expect(result.suggestAvailable).toBe(false);
  });

  test("empty products array → available with empty lists and null priceRange", async () => {
    mockOk(makeResponse([]));
    const result = await fetchFeaturedProductsMetrics("https://shop.com");
    expect(result.suggestAvailable).toBe(true);
    expect(result.featuredProducts).toHaveLength(0);
    expect(result.featuredPriceRange).toBeNull();
  });
});
