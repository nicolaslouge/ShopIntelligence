import { detectApps, fetchStorefront, detectShopifyExtensions } from "@/lib/shopify/app-detector";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
});

describe("detectApps", () => {
  test("returns empty array for empty HTML", () => {
    expect(detectApps("")).toHaveLength(0);
  });

  test("detects Klaviyo from script src", () => {
    const html = `<script src="https://static.klaviyo.com/onsite/js/klaviyo.js"></script>`;
    expect(detectApps(html)).toContainEqual({ name: "Klaviyo", category: "Email / SMS" });
  });

  test("detects Judge.me from script src", () => {
    const html = `<script src="https://cdn.judge.me/assets/shopify.js"></script>`;
    expect(detectApps(html)).toContainEqual({ name: "Judge.me", category: "Reviews" });
  });

  test("detects Gorgias from inline script", () => {
    const html = `<script>window.gorgias_chat = { api_base_url: "https://us-east1.gorgias.com" }</script>`;
    expect(detectApps(html)).toContainEqual({ name: "Gorgias", category: "Support" });
  });

  test("detects multiple apps from the same HTML", () => {
    const html = `
      <script src="https://static.klaviyo.com/js/klaviyo.js"></script>
      <script src="https://cdn.judge.me/assets/shopify.js"></script>
      <script src="https://config.gorgias.com/bundle-loader/123.js"></script>
    `;
    const names = detectApps(html).map((a) => a.name);
    expect(names).toContain("Klaviyo");
    expect(names).toContain("Judge.me");
    expect(names).toContain("Gorgias");
  });

  test("does not produce duplicate entries for the same app", () => {
    const html = `
      <script src="https://static.klaviyo.com/js/klaviyo.js"></script>
      <div data-src="https://www.klaviyoforms.com/form.js"></div>
    `;
    const klaviyo = detectApps(html).filter((a) => a.name === "Klaviyo");
    expect(klaviyo).toHaveLength(1);
  });

  test("returns correct category for detected app", () => {
    const html = `<script src="https://cdn.smile.io/smile-shopify.js"></script>`;
    const apps = detectApps(html);
    expect(apps).toContainEqual({ name: "Smile.io", category: "Loyalty" });
  });

  test("returns empty array for HTML with no known apps", () => {
    const html = `<html><head><title>My Store</title></head><body><p>Hello</p></body></html>`;
    expect(detectApps(html)).toHaveLength(0);
  });
});

describe("detectShopifyExtensions", () => {
  test("returns empty array for empty HTML", () => {
    expect(detectShopifyExtensions("")).toHaveLength(0);
  });

  test("extracts slug from CDN extensions URL", () => {
    const html = `<script src="https://cdn.shopify.com/extensions/bfcf5cb7-5cc3-4ed1-85bf-fc7aef44f93b/upcart/assets/main.js"></script>`;
    expect(detectShopifyExtensions(html)).toContain("Upcart");
  });

  test("strips trailing numeric ID from CDN slug (multi-digit)", () => {
    const html = `<script src="https://cdn.shopify.com/extensions/bfcf5cb7-5cc3-4ed1-85bf-fc7aef44f93b/sezzle-widget-2-154/assets/widget.js"></script>`;
    expect(detectShopifyExtensions(html)).toContain("Sezzle Widget");
    expect(detectShopifyExtensions(html)).not.toContain("Sezzle Widget 2 154");
  });

  test("strips trailing numeric ID from CDN slug (single digit)", () => {
    const html = `<script src="https://cdn.shopify.com/extensions/bfcf5cb7-5cc3-4ed1-85bf-fc7aef44f93b/backinstock-1/assets/widget.js"></script>`;
    expect(detectShopifyExtensions(html)).toContain("Backinstock");
    expect(detectShopifyExtensions(html)).not.toContain("Backinstock 1");
  });

  test("strips trailing numeric ID from CDN slug (two digits)", () => {
    const html = `<script src="https://cdn.shopify.com/extensions/bfcf5cb7-5cc3-4ed1-85bf-fc7aef44f93b/planet-21/assets/banner.js"></script>`;
    expect(detectShopifyExtensions(html)).toContain("Planet");
    expect(detectShopifyExtensions(html)).not.toContain("Planet 21");
  });

  test("detects extension from shopify-block-{id} root element (double quotes)", () => {
    const html = `<div id="shopify-block-abc123" class="shopify-block shopify-app-block shopify-planet-banner-v2"></div>`;
    expect(detectShopifyExtensions(html)).toContain("Planet Banner V2");
  });

  test("detects extension from shopify-block-{id} root element (single quotes)", () => {
    const html = `<div id='shopify-block-abc123' class='shopify-block shopify-app-block shopify-planet-banner-v2'></div>`;
    expect(detectShopifyExtensions(html)).toContain("Planet Banner V2");
  });

  test("does not pick up utility classes from inner elements", () => {
    const html = `
      <div id="shopify-block-abc123" class="shopify-block shopify-app-block shopify-planet-banner-v2">
        <div class="shopify-planet-banner-v2-row shopify-planet-banner-v2-spaced">content</div>
      </div>
    `;
    const results = detectShopifyExtensions(html);
    expect(results).toContain("Planet Banner V2");
    expect(results).not.toContain("Planet Banner V2 Row");
    expect(results).not.toContain("Planet Banner V2 Spaced");
  });

  test("deduplicates when CDN URL and block element both present for same slug", () => {
    const html = `
      <script src="https://cdn.shopify.com/extensions/bfcf5cb7-5cc3-4ed1-85bf-fc7aef44f93b/planet-banner-v2/assets/main.js"></script>
      <div id="shopify-block-abc123" class="shopify-block shopify-app-block shopify-planet-banner-v2"></div>
    `;
    const results = detectShopifyExtensions(html);
    expect(results.filter((n) => n === "Planet Banner V2")).toHaveLength(1);
  });

  test("excludes structural shopify classes from block element", () => {
    const html = `<div id="shopify-block-abc123" class="shopify-block shopify-app-block shopify-section"></div>`;
    expect(detectShopifyExtensions(html)).toHaveLength(0);
  });

  test("ignores shopify-prefixed classes on elements without shopify-block id", () => {
    const html = `<div class="shopify-planet-banner-v2-row">content</div>`;
    expect(detectShopifyExtensions(html)).toHaveLength(0);
  });

  test("returns results sorted alphabetically", () => {
    const html = `
      <script src="https://cdn.shopify.com/extensions/bfcf5cb7-5cc3-4ed1-85bf-fc7aef44f93b/zebra-app/assets/main.js"></script>
      <div id="shopify-block-abc123" class="shopify-block shopify-app-block shopify-alpha-widget"></div>
    `;
    const results = detectShopifyExtensions(html);
    expect(results[0]).toBe("Alpha Widget");
    expect(results[1]).toBe("Zebra App");
  });
});

describe("fetchStorefront", () => {
  test("returns HTML body on successful response", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve("<html>klaviyo.com</html>"),
    }) as unknown as typeof fetch;

    const html = await fetchStorefront("https://example.myshopify.com");
    expect(html).toBe("<html>klaviyo.com</html>");
  });

  test("returns empty string on non-ok HTTP status", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
    }) as unknown as typeof fetch;

    expect(await fetchStorefront("https://example.myshopify.com")).toBe("");
  });

  test("returns empty string on network error", async () => {
    global.fetch = jest.fn().mockRejectedValue(
      new Error("Network error")
    ) as unknown as typeof fetch;

    expect(await fetchStorefront("https://example.myshopify.com")).toBe("");
  });

  test("returns empty string on abort (timeout)", async () => {
    global.fetch = jest.fn().mockRejectedValue(
      Object.assign(new Error("aborted"), { name: "AbortError" })
    ) as unknown as typeof fetch;

    expect(await fetchStorefront("https://example.myshopify.com")).toBe("");
  });
});
