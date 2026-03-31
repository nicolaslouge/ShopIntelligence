// Types matching the actual Shopify public /products.json endpoint response

export interface ShopifyVariant {
  id: number;
  title: string;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  sku: string;
  requires_shipping: boolean;
  taxable: boolean;
  featured_image: Record<string, unknown> | null;
  available: boolean;
  price: string; // NOTE: string, not number (e.g., "95.00")
  grams: number;
  compare_at_price: string | null; // string or null
  position: number;
  product_id: number;
  created_at: string;
  updated_at: string;
}

export interface ShopifyImage {
  id: number;
  created_at: string;
  position: number;
  updated_at: string;
  product_id: number;
  variant_ids: number[];
  src: string;
  width: number;
  height: number;
  alt: string | null;
}

export interface ShopifyOption {
  name: string;
  position: number;
  values: string[];
}

export interface ShopifyProduct {
  id: number;
  title: string;
  handle: string;
  body_html: string | null;
  published_at: string;
  created_at: string;
  updated_at: string;
  vendor: string;
  product_type: string;
  tags: string[];
  variants: ShopifyVariant[];
  images: ShopifyImage[];
  options: ShopifyOption[];
}

export interface ShopifyCollection {
  id: number;
  title: string;
  handle: string;
  description: string;
  published_at: string;
  updated_at: string;
  image: Record<string, unknown> | null;
  products_count: number;
}

// API response wrappers
export interface ShopifyProductsResponse {
  products: ShopifyProduct[];
}

export interface ShopifyCollectionsResponse {
  collections: ShopifyCollection[];
}
