import { StoreMetrics, ComparisonResult, DetectedApp } from "./types";

const PRICE_TIERS = ["$0-10", "$10-25", "$25-50", "$50-100", "$100-200", "$200+"];

// ─── Pricing Comparison ───────────────────────────────────────────────────────

function computePricingComparison(stores: StoreMetrics[]): ComparisonResult["pricing"] {
  // Positioning: sort by median, split into thirds
  const sorted = [...stores].sort(
    (a, b) => a.pricing.medianPrice - b.pricing.medianPrice
  );

  const n = sorted.length;
  // Use integer index boundaries to avoid float-thirds rounding errors (e.g. n=4 with
  // float thirds assigns 2 "Value" instead of 1). Rule: index 0 → Value,
  // index n-1 → Premium, everything else → Mid-Range. Special-cased for n=1.
  const positioning = sorted.map((store, i) => {
    let label: string;
    if (n === 1) {
      label = "Mid-Range";
    } else if (i === 0) {
      label = "Value";
    } else if (i === n - 1) {
      label = "Premium";
    } else {
      label = "Mid-Range";
    }
    return { domain: store.domain, label, medianPrice: store.pricing.medianPrice };
  });

  // Handle equal medians: if all medians equal, everyone is Mid-Range
  const allEqual = stores.every(
    (s) => s.pricing.medianPrice === stores[0].pricing.medianPrice
  );
  if (allEqual && n > 1) {
    for (const p of positioning) p.label = "Mid-Range";
  }

  // Price spread: count per store per tier
  const priceSpread = PRICE_TIERS.map((tier) => {
    const counts: Record<string, number> = {};
    for (const store of stores) {
      counts[store.domain] = store.pricing.priceDistribution[tier] ?? 0;
    }
    return { tier, counts };
  });

  // Price gaps: tiers where at least one store is present and at least one absent
  const priceGaps: ComparisonResult["pricing"]["priceGaps"] = [];
  for (const { tier, counts } of priceSpread) {
    const present = Object.entries(counts)
      .filter(([, c]) => c > 0)
      .map(([d]) => d);
    const absent = Object.entries(counts)
      .filter(([, c]) => c === 0)
      .map(([d]) => d);
    if (present.length > 0 && absent.length > 0) {
      priceGaps.push({ tier, storesPresent: present, storesAbsent: absent });
    }
  }

  return { positioning, priceGaps, priceSpread };
}

// ─── Discount Comparison ──────────────────────────────────────────────────────

function computeDiscountComparison(stores: StoreMetrics[]): ComparisonResult["discounts"] {
  const comparison = stores.map((store) => ({
    domain: store.domain,
    breadth: store.discounts.discountBreadth,
    depth: store.discounts.averageDiscountDepth,
    permanentSale: store.discounts.permanentSaleFlag,
  }));

  const mostAggressive = comparison.reduce((best, curr) =>
    curr.breadth > best.breadth ? curr : best,
    comparison[0]
  ).domain;

  return { comparison, mostAggressive };
}

// ─── Assortment Comparison ────────────────────────────────────────────────────

function computeAssortmentComparison(stores: StoreMetrics[]): ComparisonResult["assortment"] {
  // Exclude "Uncategorized" from gap/overlap analysis
  const typeSetPerStore = stores.map((store) =>
    new Set(
      Object.keys(store.assortment.productTypes).filter(
        (t) => t !== "Uncategorized"
      )
    )
  );

  // Shared: types carried by ALL stores
  const allTypes = new Set(typeSetPerStore.flatMap((s) => [...s]));
  const shared = [...allTypes].filter((type) =>
    typeSetPerStore.every((s) => s.has(type))
  );

  // Exclusive: types carried by only one store
  const exclusive: Record<string, string[]> = {};
  for (let i = 0; i < stores.length; i++) {
    const exclusiveTypes = [...typeSetPerStore[i]].filter(
      (type) => typeSetPerStore.filter((s) => s.has(type)).length === 1
    );
    exclusive[stores[i].domain] = exclusiveTypes;
  }

  // Gaps: types competitors (stores[1..n]) have but the user store (stores[0]) doesn't
  const userTypes = typeSetPerStore[0];
  const competitorTypes = new Set(
    typeSetPerStore.slice(1).flatMap((s) => [...s])
  );
  const gaps = [...competitorTypes].filter((type) => !userTypes.has(type));

  // Category depth: product count per store for types carried by ALL stores.
  // Types exclusive to a subset of stores are not represented here — see `exclusive`
  // and `gaps` for those. If you need depth data for types present in 2+ stores (but
  // not all), extend this to filter by `typeSetPerStore.filter(s => s.has(type)).length >= 2`.
  const categoryDepth: Record<string, Record<string, number>> = {};
  for (const type of shared) {
    categoryDepth[type] = {};
    for (const store of stores) {
      categoryDepth[type][store.domain] = store.assortment.productTypes[type] ?? 0;
    }
  }

  // Vendor overlap: case-insensitive
  const normalizeVendor = (v: string) => v.toLowerCase().trim();

  // Exclude "Unknown Vendor" from overlap analysis — it represents products with no
  // vendor field and creates false "shared vendor" signals between unrelated stores.
  const vendorSetPerStore = stores.map((store) =>
    new Set(
      Object.keys(store.assortment.vendors)
        .filter((v) => v !== "Unknown Vendor")
        .map(normalizeVendor)
    )
  );

  // Build canonical vendor name map (first seen wins)
  const canonicalVendor: Record<string, string> = {};
  for (const store of stores) {
    for (const vendor of Object.keys(store.assortment.vendors)) {
      const norm = normalizeVendor(vendor);
      if (!canonicalVendor[norm]) canonicalVendor[norm] = vendor;
    }
  }

  const allVendorNorms = new Set(vendorSetPerStore.flatMap((s) => [...s]));
  const sharedVendors = [...allVendorNorms]
    .filter((v) => vendorSetPerStore.every((s) => s.has(v)))
    .map((v) => canonicalVendor[v]);

  const exclusiveVendors: Record<string, string[]> = {};
  for (let i = 0; i < stores.length; i++) {
    const exclusiveNorms = [...vendorSetPerStore[i]].filter(
      (v) => vendorSetPerStore.filter((s) => s.has(v)).length === 1
    );
    exclusiveVendors[stores[i].domain] = exclusiveNorms.map(
      (v) => canonicalVendor[v]
    );
  }

  // Vendor gaps: vendors competitors (stores[1..n]) carry that stores[0] doesn't
  const userVendors = vendorSetPerStore[0];
  const competitorVendorNorms = new Set(
    vendorSetPerStore.slice(1).flatMap((s) => [...s])
  );
  const vendorGaps = [...competitorVendorNorms]
    .filter((v) => !userVendors.has(v))
    .map((v) => canonicalVendor[v]);

  return {
    shared,
    exclusive,
    gaps,
    categoryDepth,
    vendorOverlap: { shared: sharedVendors, exclusive: exclusiveVendors },
    vendorGaps,
  };
}

// ─── Complexity Comparison ────────────────────────────────────────────────────

function computeComplexityComparison(stores: StoreMetrics[]): ComparisonResult["complexity"] {
  return {
    comparison: stores.map((store) => ({
      domain: store.domain,
      avgVariants: store.complexity.avgVariantsPerProduct,
      avgImages: store.complexity.avgImagesPerProduct,
      totalProducts: store.assortment.totalProducts,
    })),
  };
}

// ─── Markets Comparison ───────────────────────────────────────────────────────

function computeMarketsComparison(stores: import("./types").StoreMetrics[]): import("./types").ComparisonResult["markets"] {
  const perStore = stores.map((store) => ({
    domain: store.domain,
    markets: store.markets,
  }));

  const userLocales = new Set(stores[0].markets.hreflangLocales);
  const competitorLocales = new Set(
    stores.slice(1).flatMap((s) => s.markets.hreflangLocales)
  );
  const localeGaps = [...competitorLocales]
    .filter((l) => !userLocales.has(l))
    .sort();

  return { perStore, localeGaps };
}

// ─── Theme Comparison ─────────────────────────────────────────────────────────

function computeThemeComparison(stores: import("./types").StoreMetrics[]): import("./types").ComparisonResult["theme"] {
  const perStore = stores.map((store) => ({
    domain: store.domain,
    theme: store.theme,
  }));

  const headlessStores = stores
    .filter((s) => s.theme.isHeadless)
    .map((s) => s.domain);

  return { perStore, headlessStores };
}

// ─── Blog Comparison ──────────────────────────────────────────────────────────

function computeBlogComparison(stores: import("./types").StoreMetrics[]): import("./types").ComparisonResult["blog"] {
  const perStore = stores.map((store) => ({
    domain: store.domain,
    metrics: store.blog,
  }));

  const storesWithBlog = perStore.filter((s) => s.metrics !== null);

  const mostActiveStore =
    storesWithBlog.length > 0
      ? storesWithBlog.reduce((best, curr) =>
          (curr.metrics!.postsLast90Days > best.metrics!.postsLast90Days ? curr : best),
          storesWithBlog[0]
        ).domain
      : null;

  const inactiveStores = storesWithBlog
    .filter((s) => s.metrics!.postsLast90Days === 0)
    .map((s) => s.domain);

  return { perStore, mostActiveStore, inactiveStores };
}

// ─── Content Comparison ───────────────────────────────────────────────────────

function contentScore(m: import("./types").ContentMetrics): number {
  // Composite 0–100: weighted average of 4 signals (higher = better content)
  // Description: 40pts — word count (capped at 200 words = full score) and rich HTML
  // Images: 30pts — avg images (capped at 5 = full score) and alt text coverage
  // Tags: 30pts — avg tags (capped at 5 = full score) and no-tags penalty
  const descScore =
    Math.min(m.avgDescriptionWordCount / 200, 1) * 25 +
    (m.pctProductsRichHtml / 100) * 15;
  const imageScore =
    Math.min(m.avgImagesPerProduct / 5, 1) * 20 +
    (m.pctProductsWithAltText / 100) * 10;
  const tagScore =
    Math.min(m.avgTagsPerProduct / 5, 1) * 20 +
    ((100 - m.pctProductsNoTags) / 100) * 10;
  return Math.round((descScore + imageScore + tagScore) * 10) / 10;
}

function computeContentComparison(stores: import("./types").StoreMetrics[]): import("./types").ComparisonResult["content"] {
  const comparison = stores.map((store) => ({
    domain: store.domain,
    metrics: store.content,
  }));

  const contentLeader = comparison.reduce((best, curr) =>
    contentScore(curr.metrics) > contentScore(best.metrics) ? curr : best,
    comparison[0]
  ).domain;

  return { comparison, contentLeader };
}

// ─── Tech Stack Comparison ────────────────────────────────────────────────────

function computeTechStackComparison(stores: StoreMetrics[]): ComparisonResult["techStack"] {
  const perStore = stores.map((store) => ({
    domain: store.domain,
    apps: store.techStack.apps,
  }));

  // Shared: apps detected in every store (matched by name)
  const appCountByName: Record<string, { app: DetectedApp; count: number }> = {};
  for (const store of stores) {
    for (const app of store.techStack.apps) {
      if (!appCountByName[app.name]) {
        appCountByName[app.name] = { app, count: 0 };
      }
      appCountByName[app.name].count++;
    }
  }
  const sharedApps = Object.values(appCountByName)
    .filter(({ count }) => count === stores.length)
    .map(({ app }) => app);

  return { perStore, sharedApps };
}

// ─── Entry Point ──────────────────────────────────────────────────────────────

/**
 * Compute a full cross-store comparison.
 *
 * IMPORTANT: `stores[0]` is treated as the **user's own store** (the reference store).
 * Gap analysis (`assortment.gaps`) reports product types that competitors carry but
 * `stores[0]` does not. Callers must ensure the user's store is always at index 0.
 *
 * @throws if fewer than 2 stores are provided
 */
export function compareStores(stores: StoreMetrics[]): ComparisonResult {
  if (stores.length < 2) {
    throw new Error("compareStores requires at least 2 stores");
  }
  return {
    stores,
    pricing: computePricingComparison(stores),
    discounts: computeDiscountComparison(stores),
    assortment: computeAssortmentComparison(stores),
    complexity: computeComplexityComparison(stores),
    techStack: computeTechStackComparison(stores),
    content: computeContentComparison(stores),
    blog: computeBlogComparison(stores),
    markets: computeMarketsComparison(stores),
    theme: computeThemeComparison(stores),
  };
}
