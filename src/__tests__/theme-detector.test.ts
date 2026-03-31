import { detectTheme } from "@/lib/shopify/theme-detector";

describe("detectTheme", () => {
  test("returns null/false defaults for empty HTML", () => {
    const t = detectTheme("");
    expect(t.themeName).toBeNull();
    expect(t.themeId).toBeNull();
    expect(t.isHeadless).toBe(false);
    expect(t.headlessFramework).toBeNull();
    expect(t.pageSpeedSignals.usesLazyLoad).toBe(false);
    expect(t.pageSpeedSignals.usesWebP).toBe(false);
    expect(t.pageSpeedSignals.hasCriticalCssInlined).toBe(false);
  });

  test("extracts theme name from Shopify.theme assignment", () => {
    const html = `<script>Shopify.theme = {"name":"Dawn","id":123456,"role":"main"};</script>`;
    expect(detectTheme(html).themeName).toBe("Dawn");
  });

  test("extracts theme id from Shopify.theme assignment", () => {
    const html = `<script>Shopify.theme = {"name":"Dawn","id":123456,"role":"main"};</script>`;
    expect(detectTheme(html).themeId).toBe(123456);
  });

  test("returns null themeName when Shopify.theme absent", () => {
    const html = `<html><body><p>Hello</p></body></html>`;
    expect(detectTheme(html).themeName).toBeNull();
  });

  test("detects Next.js headless framework", () => {
    const html = `<script id="__NEXT_DATA__" type="application/json">{"page":"/"}</script>`;
    const t = detectTheme(html);
    expect(t.isHeadless).toBe(true);
    expect(t.headlessFramework).toBe("Next.js");
  });

  test("detects Hydrogen headless framework", () => {
    const html = `<div data-hydrogen="true"><script>window.__hydrogenCtx = {}</script></div>`;
    const t = detectTheme(html);
    expect(t.isHeadless).toBe(true);
    expect(t.headlessFramework).toBe("Hydrogen");
  });

  test("detects Remix headless framework", () => {
    const html = `<script>window.__remixContext = { state: {} }</script>`;
    const t = detectTheme(html);
    expect(t.isHeadless).toBe(true);
    expect(t.headlessFramework).toBe("Remix");
  });

  test("isHeadless false for standard Shopify theme", () => {
    const html = `<script>Shopify.theme = {"name":"Debut","id":1};</script>`;
    expect(detectTheme(html).isHeadless).toBe(false);
  });

  test("detects lazy load images", () => {
    const html = `<img src="product.jpg" loading="lazy" alt="product" />`;
    expect(detectTheme(html).pageSpeedSignals.usesLazyLoad).toBe(true);
  });

  test("usesLazyLoad false when no lazy images", () => {
    const html = `<img src="product.jpg" alt="product" />`;
    expect(detectTheme(html).pageSpeedSignals.usesLazyLoad).toBe(false);
  });

  test("detects WebP images", () => {
    const html = `<img src="product.webp" alt="product" />`;
    expect(detectTheme(html).pageSpeedSignals.usesWebP).toBe(true);
  });

  test("detects critical CSS inlined when style tag content > 500 chars", () => {
    const css = "a".repeat(600);
    const html = `<html><head><style>${css}</style></head><body></body></html>`;
    expect(detectTheme(html).pageSpeedSignals.hasCriticalCssInlined).toBe(true);
  });

  test("hasCriticalCssInlined false when style tag content <= 500 chars", () => {
    const css = "a".repeat(100);
    const html = `<html><head><style>${css}</style></head><body></body></html>`;
    expect(detectTheme(html).pageSpeedSignals.hasCriticalCssInlined).toBe(false);
  });

  test("hasCriticalCssInlined false when no style tag present", () => {
    const html = `<html><head><title>Store</title></head><body></body></html>`;
    expect(detectTheme(html).pageSpeedSignals.hasCriticalCssInlined).toBe(false);
  });
});
