import {
  ShopifyProduct,
  ShopifyProductsResponse,
  ShopifyCollectionsResponse,
} from "./types";
import { CatalogFetchResult } from "@/lib/analysis/types";
import { extractDomain } from "./validators";

const PRODUCTS_PER_PAGE = 250;
const MAX_PAGES = 20;
const COLLECTIONS_PER_PAGE = 250;
const MAX_COLLECTION_PAGES = 10;
const REQUEST_TIMEOUT_MS = 10000;
const PAGE_DELAY_MS = 1000;
const RETRY_DELAY_MS = 2000;

/**
 * Fetch a single page of products from a Shopify store.
 * Returns the parsed products array, or throws on failure.
 */
async function fetchProductPage(
  baseUrl: string,
  page: number
): Promise<ShopifyProduct[]> {
  const url = `${baseUrl}/products.json?limit=${PRODUCTS_PER_PAGE}&page=${page}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });

    if (response.status === 430) {
      // Shopify bot detection — retry once after delay.
      // The original controller/timeout only covers the first request; the retry
      // uses its own AbortSignal.timeout(). Worst-case per page: REQUEST_TIMEOUT_MS
      // (first attempt) + RETRY_DELAY_MS + REQUEST_TIMEOUT_MS (retry) = ~22 s.
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      const retryResponse = await fetch(url, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!retryResponse.ok) {
        throw new Error(`HTTP ${retryResponse.status} after retry`);
      }
      const retryData: ShopifyProductsResponse = await retryResponse.json();
      return retryData.products ?? [];
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data: ShopifyProductsResponse = await response.json();
    return data.products ?? [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetch all products from a Shopify store, paginating through all pages.
 * Returns the concatenated products array and metadata.
 */
async function fetchAllProducts(
  baseUrl: string,
  pageDelayMs: number = PAGE_DELAY_MS
): Promise<{
  products: ShopifyProduct[];
  pagesFetched: number;
  warnings: string[];
}> {
  const allProducts: ShopifyProduct[] = [];
  const warnings: string[] = [];
  let page = 1;
  let pagesFetched = 0;

  while (page <= MAX_PAGES) {
    try {
      const products = await fetchProductPage(baseUrl, page);
      allProducts.push(...products);
      pagesFetched = page; // record successful completion before any break

      // Stop if this page returned fewer than the limit (last page)
      if (products.length < PRODUCTS_PER_PAGE) {
        break;
      }

      // If we've hit the max pages limit, warn and stop
      if (page === MAX_PAGES) {
        warnings.push(
          `Catalog truncated at ${allProducts.length} products (reached ${MAX_PAGES} page limit).`
        );
        break;
      }

      // Delay before next page to avoid bot detection
      if (pageDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, pageDelayMs));
      }
      page++;
    } catch (error) {
      // Mid-pagination failure: keep what we have so far
      if (allProducts.length > 0) {
        warnings.push(
          `Partial catalog retrieved (${allProducts.length} products). Page ${page} failed: ${error instanceof Error ? error.message : "unknown error"}.`
        );
        break;
      }
      // First page failure: re-throw
      throw error;
    }
  }

  return { products: allProducts, pagesFetched, warnings };
}

/**
 * Fetch all collections from a Shopify store, paginating through all pages.
 * Returns null if the endpoint is unavailable (non-blocking).
 * Returns a result object with the collections array and any truncation warnings.
 */
async function fetchCollections(baseUrl: string): Promise<{
  collections: { title: string; handle: string; productsCount: number }[];
  warnings: string[];
} | null> {
  const allCollections: { title: string; handle: string; productsCount: number }[] = [];
  const warnings: string[] = [];
  let page = 1;

  while (page <= MAX_COLLECTION_PAGES) {
    const url = `${baseUrl}/collections.json?limit=${COLLECTIONS_PER_PAGE}&page=${page}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, { signal: controller.signal });

      if (!response.ok) {
        if (page === 1) return null; // endpoint unavailable
        break; // mid-pagination failure — keep what we have
      }

      const data: ShopifyCollectionsResponse = await response.json();
      if (!data.collections || !Array.isArray(data.collections)) {
        if (page === 1) return null;
        break;
      }

      const batch = data.collections.map((c) => ({
        title: c.title,
        handle: c.handle,
        productsCount: c.products_count,
      }));
      allCollections.push(...batch);

      if (batch.length < COLLECTIONS_PER_PAGE) {
        break; // last page
      }

      if (page === MAX_COLLECTION_PAGES) {
        warnings.push(
          `Collections data truncated at ${allCollections.length} collections (reached ${MAX_COLLECTION_PAGES} page limit).`
        );
        break;
      }

      page++;
    } catch {
      if (page === 1) return null;
      break;
    } finally {
      clearTimeout(timeout);
    }
  }

  return { collections: allCollections, warnings };
}

/**
 * Fetch the complete catalog (products + collections) for a single store.
 */
export async function fetchStoreCatalog(
  normalizedUrl: string
): Promise<CatalogFetchResult> {
  const domain = extractDomain(normalizedUrl);
  const startTime = Date.now();
  const warnings: string[] = [];

  // Fetch products and collections in parallel
  // (collections don't depend on products)
  const [productResult, collectionResult] = await Promise.all([
    fetchAllProducts(normalizedUrl),
    fetchCollections(normalizedUrl),
  ]);

  warnings.push(...productResult.warnings);

  let collections: { title: string; handle: string; productsCount: number }[] | null = null;
  if (collectionResult === null) {
    warnings.push("Collections data unavailable for this store.");
  } else {
    collections = collectionResult.collections;
    warnings.push(...collectionResult.warnings);
  }

  return {
    domain,
    products: productResult.products,
    collections,
    productCount: productResult.products.length,
    pagesFetched: productResult.pagesFetched,
    fetchTimeMs: Date.now() - startTime,
    warnings,
  };
}

/**
 * Fetch catalogs for multiple stores in parallel.
 * Uses Promise.allSettled — individual store failures return `result: null` with
 * an `error` field rather than rejecting the entire operation.
 */
export async function fetchMultipleStoreCatalogs(
  normalizedUrls: string[]
): Promise<{ url: string; result: CatalogFetchResult | null; error?: string }[]> {
  const settled = await Promise.allSettled(
    normalizedUrls.map((url) => fetchStoreCatalog(url))
  );
  return settled.map((outcome, i) => {
    if (outcome.status === "fulfilled") {
      return { url: normalizedUrls[i], result: outcome.value };
    }
    return {
      url: normalizedUrls[i],
      result: null,
      error:
        outcome.reason instanceof Error
          ? outcome.reason.message
          : "Unknown error",
    };
  });
}

// Exported for testing
export { fetchProductPage, fetchAllProducts, fetchCollections };
export { PRODUCTS_PER_PAGE, MAX_PAGES, COLLECTIONS_PER_PAGE, MAX_COLLECTION_PAGES, REQUEST_TIMEOUT_MS, PAGE_DELAY_MS };
