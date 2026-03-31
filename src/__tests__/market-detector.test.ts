import { detectMarkets } from "@/lib/shopify/market-detector";

describe("detectMarkets", () => {
  test("returns null/empty defaults for empty HTML", () => {
    const m = detectMarkets("");
    expect(m.primaryLanguage).toBeNull();
    expect(m.hreflangLocales).toEqual([]);
    expect(m.hasMultiCurrency).toBe(false);
    expect(m.localizedBy).toBeNull();
  });

  test("extracts primary language from html lang attribute", () => {
    const html = `<html lang="fr"><head></head><body></body></html>`;
    expect(detectMarkets(html).primaryLanguage).toBe("fr");
  });

  test("normalises language to lowercase", () => {
    const html = `<html lang="EN-US"><head></head></html>`;
    expect(detectMarkets(html).primaryLanguage).toBe("en-us");
  });

  test("returns null primaryLanguage when lang attribute absent", () => {
    const html = `<html><head></head><body></body></html>`;
    expect(detectMarkets(html).primaryLanguage).toBeNull();
  });

  test("extracts hreflang locales, excludes x-default", () => {
    const html = `
      <link rel="alternate" hreflang="x-default" href="https://example.com/" />
      <link rel="alternate" hreflang="en-US" href="https://example.com/en-us/" />
      <link rel="alternate" hreflang="fr-FR" href="https://example.com/fr/" />
      <link rel="alternate" hreflang="de" href="https://example.com/de/" />
    `;
    const locales = detectMarkets(html).hreflangLocales;
    expect(locales).toContain("en-us");
    expect(locales).toContain("fr-fr");
    expect(locales).toContain("de");
    expect(locales).not.toContain("x-default");
  });

  test("deduplicates hreflang locales", () => {
    const html = `
      <link rel="alternate" hreflang="en-US" href="https://example.com/1" />
      <link rel="alternate" hreflang="en-US" href="https://example.com/2" />
    `;
    const locales = detectMarkets(html).hreflangLocales;
    expect(locales.filter((l) => l === "en-us")).toHaveLength(1);
  });

  test("detects multi-currency via data-currency attribute", () => {
    const html = `<div data-currency="USD"></div>`;
    expect(detectMarkets(html).hasMultiCurrency).toBe(true);
  });

  test("detects multi-currency via Shopify.currency.active", () => {
    const html = `<script>Shopify.currency.active = 'EUR';</script>`;
    expect(detectMarkets(html).hasMultiCurrency).toBe(true);
  });

  test("returns hasMultiCurrency false when no signals present", () => {
    const html = `<html lang="en"><body><p>Hello</p></body></html>`;
    expect(detectMarkets(html).hasMultiCurrency).toBe(false);
  });

  test("detects Weglot as localizedBy", () => {
    const html = `<script src="https://cdn.weglot.com/weglot.min.js"></script>`;
    expect(detectMarkets(html).localizedBy).toBe("Weglot");
  });

  test("detects Langify as localizedBy", () => {
    const html = `<script src="https://cdn.langify-app.com/langify.js"></script>`;
    expect(detectMarkets(html).localizedBy).toBe("Langify");
  });

  test("detects Shopify Markets via localization form", () => {
    const html = `<form action="/localization" method="post"><input name="locale_code" /></form>`;
    expect(detectMarkets(html).localizedBy).toBe("Shopify Markets");
  });

  test("Weglot takes priority over Shopify Markets when both present", () => {
    const html = `
      <script src="https://cdn.weglot.com/weglot.min.js"></script>
      <form action="/localization" method="post"></form>
    `;
    expect(detectMarkets(html).localizedBy).toBe("Weglot");
  });
});
