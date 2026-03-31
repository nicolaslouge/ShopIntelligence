import { APP_REGISTRY } from "./app-registry";
import { DetectedApp } from "@/lib/analysis/types";

const FETCH_TIMEOUT_MS = 10000;

/**
 * Fetch the HTML of a store's homepage.
 * Returns empty string on any failure — app detection is non-blocking.
 * The URL must have been validated and normalized before passing here.
 */
export async function fetchStorefront(normalizedUrl: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(normalizedUrl, {
      signal: controller.signal,
      headers: {
        Accept: "text/html",
        "User-Agent":
          "Mozilla/5.0 (compatible; ShopIntelligence/1.0; +https://shopintelligence.com)",
      },
    });
    if (!response.ok) return "";
    return await response.text();
  } catch {
    return "";
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Detect installed Shopify apps from storefront HTML.
 * Each app in the registry is matched at most once regardless of how many
 * patterns match, so the returned array contains no duplicates.
 */
export function detectApps(html: string): DetectedApp[] {
  if (!html) return [];
  const detected: DetectedApp[] = [];
  for (const app of APP_REGISTRY) {
    if (app.patterns.some((pattern) => pattern.test(html))) {
      detected.push({ name: app.name, category: app.category });
    }
  }
  return detected;
}

// Matches: cdn.shopify.com/extensions/{uuid}/{app-slug}/
const SHOPIFY_EXT_CDN_RE =
  /cdn\.shopify\.com\/extensions\/[0-9a-f-]{36}\/([a-z0-9][a-z0-9-]*)\//gi;

// Matches the opening tag of a Shopify app block root element.
// Shopify renders app blocks as: <div id="shopify-block-{uuid}" class="shopify-block shopify-app-block [app-class]">
// We capture the full opening tag so we can extract its class attribute.
const SHOPIFY_BLOCK_TAG_RE = /<[a-z][^>]*\bid=["']shopify-block-[0-9a-f-]+["'][^>]*>/gi;

// Classes that are structural markers, not app identifiers.
const SHOPIFY_STRUCTURAL_CLASSES = new Set([
  "shopify-block",
  "shopify-app-block",
  "shopify-section",
  "shopify-section-group",
]);

/**
 * Strip trailing numeric ID segments from a CDN slug.
 * Examples: "planet-21" → "planet", "sezzle-widget-2-154" → "sezzle-widget", "event-promotion-bar-87" → "event-promotion-bar"
 */
function stripTrailingId(slug: string): string {
  return slug.replace(/(-\d+)+$/, "");
}

function slugToName(slug: string): string {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Detect Shopify app extensions from storefront HTML using two sources:
 *  1. CDN asset URLs: cdn.shopify.com/extensions/{uuid}/{slug}/
 *  2. App block CSS classes: elements with class="... shopify-app-block shopify-{slug} ..."
 * Returns display names sorted alphabetically, with no duplicates.
 */
export function detectShopifyExtensions(html: string): string[] {
  if (!html) return [];
  const slugs = new Set<string>();

  // Source 1: CDN asset URLs
  SHOPIFY_EXT_CDN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SHOPIFY_EXT_CDN_RE.exec(html)) !== null) {
    const slug = match[1];
    // Skip pure hex strings — these are version/content hashes, not app slugs
    if (/^[0-9a-f]+$/i.test(slug)) continue;
    slugs.add(stripTrailingId(slug));
  }

  // Source 2: app block root elements identified by id="shopify-block-{uuid}".
  // Shopify renders each app block as a single root tag with that id.
  // We extract the class attribute of that tag only — inner elements carry
  // utility classes, not app identifiers, so we never scan child elements.
  SHOPIFY_BLOCK_TAG_RE.lastIndex = 0;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = SHOPIFY_BLOCK_TAG_RE.exec(html)) !== null) {
    const classAttrMatch = /class=["']([^"']*)["']/.exec(tagMatch[0]);
    if (!classAttrMatch) continue;
    for (const cls of classAttrMatch[1].split(/\s+/)) {
      if (cls.startsWith("shopify-") && !SHOPIFY_STRUCTURAL_CLASSES.has(cls)) {
        slugs.add(stripTrailingId(cls.slice("shopify-".length)));
      }
    }
  }

  return [...slugs].sort().map(slugToName);
}
