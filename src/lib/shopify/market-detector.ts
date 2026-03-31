import { MarketSignals } from "@/lib/analysis/types";

const LANG_ATTR_RE = /<html[^>]+lang="([^"]+)"/i;
const HREFLANG_RE = /<link[^>]+rel="alternate"[^>]+hreflang="([^"]+)"/gi;
const MULTI_CURRENCY_RE =
  /data-currency|currency[-_]selector|currencyPicker|currency_picker|Shopify\.currency\.active/i;
const SHOPIFY_MARKETS_RE = /<form[^>]+action="\/localization"|Shopify\.locale\b/i;

/**
 * Detect language and market signals from storefront HTML.
 * Operates entirely on the already-fetched homepage string — no extra fetch.
 */
export function detectMarkets(html: string): MarketSignals {
  if (!html) {
    return {
      primaryLanguage: null,
      hreflangLocales: [],
      hasMultiCurrency: false,
      localizedBy: null,
    };
  }

  // Primary language from <html lang="...">
  const langMatch = LANG_ATTR_RE.exec(html);
  const primaryLanguage = langMatch ? langMatch[1].toLowerCase() : null;

  // All hreflang locales (exclude x-default — it's a fallback, not a market)
  const hreflangLocales: string[] = [];
  let hreflangMatch: RegExpExecArray | null;
  HREFLANG_RE.lastIndex = 0;
  while ((hreflangMatch = HREFLANG_RE.exec(html)) !== null) {
    const locale = hreflangMatch[1].toLowerCase();
    if (locale !== "x-default" && !hreflangLocales.includes(locale)) {
      hreflangLocales.push(locale);
    }
  }

  const hasMultiCurrency = MULTI_CURRENCY_RE.test(html);

  // Localization tool: check in order of specificity
  let localizedBy: string | null = null;
  if (/weglot\.com/i.test(html)) {
    localizedBy = "Weglot";
  } else if (/langify/i.test(html)) {
    localizedBy = "Langify";
  } else if (SHOPIFY_MARKETS_RE.test(html)) {
    localizedBy = "Shopify Markets";
  }

  return { primaryLanguage, hreflangLocales, hasMultiCurrency, localizedBy };
}
