import { computeContentMetrics } from "@/lib/analysis/metrics";
import { ShopifyProduct } from "@/lib/shopify/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeRawProduct(id: number, overrides: Partial<ShopifyProduct> = {}): ShopifyProduct {
  return {
    id,
    title: `Product ${id}`,
    handle: `product-${id}`,
    body_html: null,
    published_at: "2024-01-01T00:00:00Z",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    vendor: "TestVendor",
    product_type: "TestType",
    tags: [],
    variants: [
      {
        id: id * 10,
        title: "Default",
        option1: null,
        option2: null,
        option3: null,
        sku: "",
        requires_shipping: true,
        taxable: true,
        featured_image: null,
        available: true,
        price: "29.99",
        grams: 100,
        compare_at_price: null,
        position: 1,
        product_id: id,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
      },
    ],
    images: [],
    options: [{ name: "Title", position: 1, values: ["Default Title"] }],
    ...overrides,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("computeContentMetrics", () => {
  test("empty catalog returns all-zero metrics", () => {
    const m = computeContentMetrics([]);
    expect(m.avgDescriptionWordCount).toBe(0);
    expect(m.pctProductsNoDescription).toBe(0);
    expect(m.pctProductsRichHtml).toBe(0);
    expect(m.avgImagesPerProduct).toBe(0);
    expect(m.pctProductsWithAltText).toBe(0);
    expect(m.avgTagsPerProduct).toBe(0);
    expect(m.pctProductsNoTags).toBe(0);
  });

  test("100% no-description for products with null body_html", () => {
    const products = [makeRawProduct(1), makeRawProduct(2)];
    const m = computeContentMetrics(products);
    expect(m.pctProductsNoDescription).toBe(100);
    expect(m.avgDescriptionWordCount).toBe(0);
  });

  test("word count stripped of HTML tags", () => {
    const products = [
      makeRawProduct(1, { body_html: "<p>Hello world this is a test</p>" }),
    ];
    const m = computeContentMetrics(products);
    expect(m.avgDescriptionWordCount).toBe(6);
    expect(m.pctProductsNoDescription).toBe(0);
  });

  test("detects rich HTML when block-level tags present", () => {
    const products = [
      makeRawProduct(1, { body_html: "<ul><li>Feature A</li></ul>" }),
      makeRawProduct(2, { body_html: "Plain text description" }),
      makeRawProduct(3, { body_html: "<strong>Bold</strong> text" }),
    ];
    const m = computeContentMetrics(products);
    expect(m.pctProductsRichHtml).toBeCloseTo(66.7, 1);
  });

  test("avg images per product", () => {
    const products = [
      makeRawProduct(1, { images: [{ id: 1, created_at: "", position: 1, updated_at: "", product_id: 1, variant_ids: [], src: "a.jpg", width: 100, height: 100, alt: null }] }),
      makeRawProduct(2, { images: [] }),
    ];
    const m = computeContentMetrics(products);
    expect(m.avgImagesPerProduct).toBe(0.5);
  });

  test("pctProductsWithAltText counts products with ≥1 non-empty alt", () => {
    const products = [
      makeRawProduct(1, {
        images: [
          { id: 1, created_at: "", position: 1, updated_at: "", product_id: 1, variant_ids: [], src: "a.jpg", width: 100, height: 100, alt: "A knife" },
        ],
      }),
      makeRawProduct(2, {
        images: [
          { id: 2, created_at: "", position: 1, updated_at: "", product_id: 2, variant_ids: [], src: "b.jpg", width: 100, height: 100, alt: null },
        ],
      }),
      makeRawProduct(3, { images: [] }),
    ];
    const m = computeContentMetrics(products);
    // Only product 1 has alt text
    expect(m.pctProductsWithAltText).toBeCloseTo(33.3, 1);
  });

  test("avg tags and pctProductsNoTags", () => {
    const products = [
      makeRawProduct(1, { tags: ["sale", "new", "featured"] }),
      makeRawProduct(2, { tags: ["sale"] }),
      makeRawProduct(3, { tags: [] }),
    ];
    const m = computeContentMetrics(products);
    expect(m.avgTagsPerProduct).toBeCloseTo(1.3, 1);
    expect(m.pctProductsNoTags).toBeCloseTo(33.3, 1);
  });

  test("integration: well-described products score high on all signals", () => {
    const products = [
      makeRawProduct(1, {
        body_html: "<ul><li>Feature A</li><li>Feature B</li></ul><p>This knife is made with premium steel and a comfortable handle perfect for everyday cooking.</p>",
        images: [
          { id: 1, created_at: "", position: 1, updated_at: "", product_id: 1, variant_ids: [], src: "a.jpg", width: 800, height: 800, alt: "Chef knife on cutting board" },
          { id: 2, created_at: "", position: 2, updated_at: "", product_id: 1, variant_ids: [], src: "b.jpg", width: 800, height: 800, alt: "Knife detail" },
        ],
        tags: ["chef", "knife", "kitchen", "premium", "steel"],
      }),
    ];
    const m = computeContentMetrics(products);
    expect(m.pctProductsNoDescription).toBe(0);
    expect(m.pctProductsRichHtml).toBe(100);
    expect(m.pctProductsWithAltText).toBe(100);
    expect(m.pctProductsNoTags).toBe(0);
    expect(m.avgTagsPerProduct).toBe(5);
  });
});
