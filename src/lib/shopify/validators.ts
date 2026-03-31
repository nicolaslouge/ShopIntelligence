import { StoreValidationResult } from "@/lib/analysis/types";

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^0\.0\.0\.0$/,
  /^\[::1\]$/,
  /^169\.254\./, // Link-local — covers AWS/GCP/Azure metadata service (169.254.169.254)
  /^100\.64\./, // Carrier-grade NAT (RFC 6598)
  /^198\.1[89]\./, // Benchmark testing ranges (RFC 2544)
];

const MAX_DOMAIN_LENGTH = 253;
const VALIDATION_TIMEOUT_MS = 10_000;

/**
 * Normalize a user-entered URL to a clean domain with https protocol.
 * Strips paths, query params, trailing slashes, and adds https:// if missing.
 */
export function normalizeUrl(input: string): string {
  let url = input.trim();

  // Add protocol if missing
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  try {
    const parsed = new URL(url);
    // Only keep the origin (protocol + host), strip path/query/hash
    return `${parsed.protocol}//${parsed.hostname}`.replace(/\/$/, "");
  } catch {
    // If URL parsing fails, return cleaned input for downstream validation to reject
    return url.replace(/\/+$/, "");
  }
}

/**
 * Extract the domain (hostname) from a normalized URL.
 */
export function extractDomain(normalizedUrl: string): string {
  try {
    return new URL(normalizedUrl).hostname.replace(/^www\./, "");
  } catch {
    return normalizedUrl.replace(/^https?:\/\//, "").replace(/^www\./, "");
  }
}

/**
 * Client-side URL format validation. Returns an error message or null if valid.
 */
export function validateUrlFormat(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return "URL is required";

  const normalized = normalizeUrl(trimmed);
  const domain = extractDomain(normalized);

  if (domain.length > MAX_DOMAIN_LENGTH) {
    return "URL is too long";
  }

  // Reject non-http(s) protocols
  if (!/^https?:\/\//i.test(normalized)) {
    return "Only HTTP and HTTPS URLs are supported";
  }

  // Reject private IPs and localhost (SSRF protection)
  for (const pattern of PRIVATE_IP_PATTERNS) {
    if (pattern.test(domain)) {
      return "Private/local addresses are not allowed";
    }
  }

  // Basic domain format check
  if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain)) {
    return "Invalid domain format";
  }

  return null;
}

/**
 * Check for duplicate domains across all inputs.
 * Returns a set of duplicated domain strings.
 */
export function findDuplicateDomains(urls: string[]): Set<string> {
  const domains = urls
    .filter((u) => u.trim())
    .map((u) => extractDomain(normalizeUrl(u)).toLowerCase());

  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const domain of domains) {
    if (seen.has(domain)) {
      duplicates.add(domain);
    }
    seen.add(domain);
  }

  return duplicates;
}

/**
 * Server-side: validate that a domain is a live Shopify store with accessible public data.
 * Fetches /products.json?limit=1 and checks the response.
 */
export async function validateShopifyStore(
  normalizedUrl: string
): Promise<StoreValidationResult> {
  const domain = extractDomain(normalizedUrl);
  const productsUrl = `${normalizedUrl}/products.json?limit=1`;

  const attempt = async (): Promise<StoreValidationResult> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), VALIDATION_TIMEOUT_MS);
    try {
      const response = await fetch(productsUrl, {
        signal: controller.signal,
        redirect: "manual", // Don't auto-follow redirects so we can detect password pages
      });

      // Handle redirects — check if redirecting to /password.
      // Only one redirect hop is followed: if the redirect target itself redirects
      // again, checkResponse() will handle it as a non-OK status and return invalid.
      if (response.status === 301 || response.status === 302) {
        const rawLocation = response.headers.get("location") || "";
        // Resolve relative redirect URLs (e.g. /en-ca/products.json) against the
        // original request URL so validateUrlFormat receives an absolute URL.
        let location = rawLocation;
        try {
          location = new URL(rawLocation, productsUrl).href;
        } catch {
          // rawLocation is not parseable — leave as-is and let validateUrlFormat reject it
        }
        if (location.includes("/password")) {
          return {
            url: normalizedUrl,
            domain,
            valid: false,
            error: "This store is password-protected and cannot be analyzed.",
          };
        }
        // Follow the redirect manually for other redirects — validate first (SSRF guard)
        const locationError = validateUrlFormat(location);
        if (locationError) {
          return {
            url: normalizedUrl,
            domain,
            valid: false,
            error: "This doesn't appear to be a Shopify store.",
          };
        }
        const redirectController = new AbortController();
        const redirectTimeout = setTimeout(
          () => redirectController.abort(),
          VALIDATION_TIMEOUT_MS
        );
        try {
          // Keep redirect: "manual" to prevent auto-following further hops unchecked
          const redirectResponse = await fetch(location, {
            signal: redirectController.signal,
            redirect: "manual",
          });
          return checkResponse(redirectResponse, normalizedUrl, domain);
        } finally {
          clearTimeout(redirectTimeout);
        }
      }

      return checkResponse(response, normalizedUrl, domain);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return {
          url: normalizedUrl,
          domain,
          valid: false,
          error: "Could not reach this store. Please check the URL and try again.",
        };
      }
      return {
        url: normalizedUrl,
        domain,
        valid: false,
        error: "Could not reach this store. Please check the URL and try again.",
      };
    } finally {
      clearTimeout(timeout);
    }
  };

  const result = await attempt();

  // Retry once on 430 (Shopify bot detection)
  if (!result.valid && result.code === "BOT_BLOCKED") {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return attempt();
  }

  return result;
}

async function checkResponse(
  response: Response,
  url: string,
  domain: string
): Promise<StoreValidationResult> {
  if (response.status === 403) {
    return {
      url,
      domain,
      valid: false,
      error:
        "This store has restricted public catalog access and cannot be analyzed.",
    };
  }

  if (response.status === 430) {
    return {
      url,
      domain,
      valid: false,
      error: "This store's security blocked our request. Try again later.",
      code: "BOT_BLOCKED",
    };
  }

  if (response.status === 402 || response.status === 423) {
    return {
      url,
      domain,
      valid: false,
      error: "This store appears to be inactive.",
    };
  }

  if (response.status === 404 || !response.ok) {
    // Headless Shopify stores (Hydrogen/Oxygen) return 404 on /products.json
    // because they don't expose the public catalog API.
    const poweredBy = response.headers.get("powered-by") || "";
    if (poweredBy.toLowerCase().includes("shopify")) {
      return {
        url,
        domain,
        valid: false,
        error:
          "This store uses a custom Shopify storefront (Hydrogen/Oxygen) and doesn't expose the public catalog API required for analysis.",
      };
    }
    return {
      url,
      domain,
      valid: false,
      error: "This doesn't appear to be a Shopify store.",
    };
  }

  // Check that response is JSON with a products array
  // Some Shopify stores return JSON without proper content-type, so we try parsing regardless.
  try {
    const data = await response.json();

    if (!data || !Array.isArray(data.products)) {
      return {
        url,
        domain,
        valid: false,
        error: "This doesn't appear to be a Shopify store.",
      };
    }

    return { url, domain, valid: true };
  } catch {
    // A 200 response with an unparseable body (e.g. Shopify's HTML error page)
    // still has powered-by: Shopify when bot detection triggers — treat it as
    // a bot block so the retry logic in validateShopifyStore can kick in.
    const poweredBy = response.headers.get("powered-by") || "";
    if (poweredBy.toLowerCase().includes("shopify")) {
      return {
        url,
        domain,
        valid: false,
        error: "This store's security blocked our request. Try again later.",
        code: "BOT_BLOCKED",
      };
    }
    return {
      url,
      domain,
      valid: false,
      error: "This doesn't appear to be a Shopify store.",
    };
  }
}
