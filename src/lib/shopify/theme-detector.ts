import { ThemeSignals } from "@/lib/analysis/types";

// Shopify.theme = { "name": "...", "id": ..., ... }
const THEME_NAME_RE = /Shopify\.theme\s*=\s*\{[\s\S]*?"name"\s*:\s*"([^"]+)"/;
const THEME_ID_RE = /Shopify\.theme\s*=\s*\{[\s\S]*?"id"\s*:\s*(\d+)/;

const HEADLESS_PATTERNS: { framework: string; pattern: RegExp }[] = [
  { framework: "Hydrogen", pattern: /window\.__hydrogenCtx|data-hydrogen\b/i },
  { framework: "Next.js", pattern: /__NEXT_DATA__/i },
  { framework: "Remix", pattern: /__remixContext\b/i },
];

const LAZY_LOAD_RE = /loading="lazy"/i;
const WEBP_RE = /\.webp["'\s>]/i;

/**
 * Detect theme and storefront technology signals from homepage HTML.
 * Operates entirely on the already-fetched homepage string — no extra fetch.
 */
export function detectTheme(html: string): ThemeSignals {
  if (!html) {
    return {
      themeName: null,
      themeId: null,
      isHeadless: false,
      headlessFramework: null,
      pageSpeedSignals: {
        usesLazyLoad: false,
        usesWebP: false,
        hasCriticalCssInlined: false,
      },
    };
  }

  const themeNameMatch = THEME_NAME_RE.exec(html);
  const themeName = themeNameMatch ? themeNameMatch[1].replace(/\\\//g, "/") : null;

  const themeIdMatch = THEME_ID_RE.exec(html);
  const themeId = themeIdMatch ? parseInt(themeIdMatch[1], 10) : null;

  let isHeadless = false;
  let headlessFramework: string | null = null;
  for (const { framework, pattern } of HEADLESS_PATTERNS) {
    if (pattern.test(html)) {
      isHeadless = true;
      headlessFramework = framework;
      break;
    }
  }

  // Critical CSS: any <style> tag in the document with substantial inline content (>500 chars)
  const styleTagMatch = /<style[^>]*>([\s\S]*?)<\/style>/i.exec(html);
  const hasCriticalCssInlined =
    styleTagMatch != null && styleTagMatch[1].trim().length > 500;

  return {
    themeName,
    themeId,
    isHeadless,
    headlessFramework,
    pageSpeedSignals: {
      usesLazyLoad: LAZY_LOAD_RE.test(html),
      usesWebP: WEBP_RE.test(html),
      hasCriticalCssInlined,
    },
  };
}
