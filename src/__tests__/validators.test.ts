import {
  normalizeUrl,
  extractDomain,
  validateUrlFormat,
  findDuplicateDomains,
  validateShopifyStore,
} from "@/lib/shopify/validators";

describe("normalizeUrl", () => {
  test("adds https:// when no protocol specified", () => {
    expect(normalizeUrl("allbirds.com")).toBe("https://allbirds.com");
  });

  test("removes trailing slash", () => {
    expect(normalizeUrl("https://allbirds.com/")).toBe("https://allbirds.com");
  });

  test("strips path from URL", () => {
    expect(normalizeUrl("https://allbirds.com/collections/shoes")).toBe(
      "https://allbirds.com"
    );
  });

  test("handles myshopify.com domains", () => {
    expect(normalizeUrl("store-name.myshopify.com")).toBe(
      "https://store-name.myshopify.com"
    );
  });

  test("trims whitespace", () => {
    expect(normalizeUrl("  allbirds.com  ")).toBe("https://allbirds.com");
  });

  test("strips query parameters", () => {
    expect(normalizeUrl("https://allbirds.com?foo=bar")).toBe(
      "https://allbirds.com"
    );
  });

  test("preserves http protocol", () => {
    expect(normalizeUrl("http://example.com")).toBe("http://example.com");
  });
});

describe("extractDomain", () => {
  test("extracts domain from normalized URL", () => {
    expect(extractDomain("https://allbirds.com")).toBe("allbirds.com");
  });

  test("extracts domain from myshopify URL", () => {
    expect(extractDomain("https://store-name.myshopify.com")).toBe(
      "store-name.myshopify.com"
    );
  });
});

describe("validateUrlFormat", () => {
  test("returns null for valid domain", () => {
    expect(validateUrlFormat("allbirds.com")).toBeNull();
  });

  test("returns null for valid https URL", () => {
    expect(validateUrlFormat("https://allbirds.com")).toBeNull();
  });

  test("returns null for myshopify domain", () => {
    expect(validateUrlFormat("store.myshopify.com")).toBeNull();
  });

  test("returns error for empty input", () => {
    expect(validateUrlFormat("")).toBe("URL is required");
    expect(validateUrlFormat("   ")).toBe("URL is required");
  });

  test("rejects localhost", () => {
    expect(validateUrlFormat("localhost")).toBe(
      "Private/local addresses are not allowed"
    );
  });

  test("rejects 127.0.0.1", () => {
    expect(validateUrlFormat("http://127.0.0.1")).toBe(
      "Private/local addresses are not allowed"
    );
  });

  test("rejects 192.168.x.x", () => {
    expect(validateUrlFormat("http://192.168.1.1")).toBe(
      "Private/local addresses are not allowed"
    );
  });

  test("rejects 10.x.x.x", () => {
    expect(validateUrlFormat("http://10.0.0.1")).toBe(
      "Private/local addresses are not allowed"
    );
  });

  test("rejects 0.0.0.0", () => {
    expect(validateUrlFormat("http://0.0.0.0")).toBe(
      "Private/local addresses are not allowed"
    );
  });

  test("rejects URL exceeding max domain length", () => {
    const longDomain = "a".repeat(250) + ".com";
    expect(validateUrlFormat(longDomain)).toBe("URL is too long");
  });

  test("rejects invalid domain format", () => {
    expect(validateUrlFormat("not-a-domain")).toBe("Invalid domain format");
  });

  test("rejects non-http protocols (ftp, javascript)", () => {
    expect(validateUrlFormat("ftp://store.myshopify.com")).not.toBeNull();
    expect(validateUrlFormat("javascript://store.myshopify.com")).not.toBeNull();
  });

  test("rejects 169.254.x.x (AWS/GCP/Azure metadata service)", () => {
    expect(validateUrlFormat("http://169.254.169.254")).toBe(
      "Private/local addresses are not allowed"
    );
    expect(validateUrlFormat("169.254.169.254")).toBe(
      "Private/local addresses are not allowed"
    );
  });

  test("rejects 172.16-31.x.x private range", () => {
    expect(validateUrlFormat("http://172.16.0.1")).toBe(
      "Private/local addresses are not allowed"
    );
    expect(validateUrlFormat("http://172.31.255.255")).toBe(
      "Private/local addresses are not allowed"
    );
  });
});

describe("findDuplicateDomains", () => {
  test("detects duplicate domains", () => {
    const duplicates = findDuplicateDomains([
      "https://allbirds.com",
      "allbirds.com",
    ]);
    expect(duplicates.has("allbirds.com")).toBe(true);
  });

  test("returns empty set when no duplicates", () => {
    const duplicates = findDuplicateDomains([
      "https://allbirds.com",
      "https://bombas.com",
    ]);
    expect(duplicates.size).toBe(0);
  });

  test("handles case-insensitive comparison", () => {
    const duplicates = findDuplicateDomains([
      "https://AllBirds.com",
      "https://allbirds.com",
    ]);
    expect(duplicates.has("allbirds.com")).toBe(true);
  });

  test("ignores empty strings", () => {
    const duplicates = findDuplicateDomains(["", "", "https://allbirds.com"]);
    expect(duplicates.size).toBe(0);
  });

  test("detects duplicates with different paths", () => {
    const duplicates = findDuplicateDomains([
      "https://allbirds.com/shoes",
      "https://allbirds.com/socks",
    ]);
    expect(duplicates.has("allbirds.com")).toBe(true);
  });
});

// ─── validateShopifyStore ─────────────────────────────────────────────────────

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

const VALID_PRODUCTS_RESPONSE = JSON.stringify({ products: [{ id: 1 }] });

describe("validateShopifyStore", () => {
  test("200 with valid products JSON → valid: true", async () => {
    global.fetch = jest.fn(async () =>
      new Response(VALID_PRODUCTS_RESPONSE, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    ) as jest.Mock;

    const result = await validateShopifyStore("https://allbirds.com");
    expect(result.valid).toBe(true);
    expect(result.domain).toBe("allbirds.com");
  });

  test("403 → valid: false with restricted-access error", async () => {
    global.fetch = jest.fn(async () =>
      new Response("Forbidden", { status: 403 })
    ) as jest.Mock;

    const result = await validateShopifyStore("https://allbirds.com");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/restricted/i);
  });

  test("404 → valid: false with not-Shopify error", async () => {
    global.fetch = jest.fn(async () =>
      new Response("Not Found", { status: 404 })
    ) as jest.Mock;

    const result = await validateShopifyStore("https://allbirds.com");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/shopify/i);
  });

  test("430 → valid: false with BOT_BLOCKED code, retries once", async () => {
    jest.useFakeTimers();
    let callCount = 0;
    global.fetch = jest.fn(async () => {
      callCount++;
      // First call returns 430; retry returns 200
      if (callCount === 1) {
        return new Response("Too Many Requests", { status: 430 });
      }
      return new Response(VALID_PRODUCTS_RESPONSE, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as jest.Mock;

    const promise = validateShopifyStore("https://allbirds.com");
    await jest.runAllTimersAsync();
    const result = await promise;

    jest.useRealTimers();

    expect(callCount).toBe(2); // initial attempt + retry
    expect(result.valid).toBe(true);
  });

  test("430 on both attempts → valid: false", async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn(async () =>
      new Response("Too Many Requests", { status: 430 })
    ) as jest.Mock;

    const promise = validateShopifyStore("https://allbirds.com");
    await jest.runAllTimersAsync();
    const result = await promise;

    jest.useRealTimers();

    expect(result.valid).toBe(false);
    expect(result.code).toBe("BOT_BLOCKED");
  });

  test("headless Shopify (Hydrogen/Oxygen) returns 404 with Shopify powered-by header → clear error", async () => {
    global.fetch = jest.fn(async () =>
      new Response("Not Found", {
        status: 404,
        headers: { "powered-by": "Shopify, Oxygen, Hydrogen" },
      })
    ) as jest.Mock;

    const result = await validateShopifyStore("https://skims.com");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/hydrogen/i);
  });

  test("plain 404 with no Shopify header → generic not-a-shopify-store error", async () => {
    global.fetch = jest.fn(async () =>
      new Response("Not Found", { status: 404 })
    ) as jest.Mock;

    const result = await validateShopifyStore("https://example.com");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/doesn't appear to be a Shopify store/i);
  });

  test("redirect to /password → valid: false with password-protected error", async () => {
    global.fetch = jest.fn(async () =>
      new Response(null, {
        status: 302,
        headers: { Location: "https://allbirds.com/password" },
      })
    ) as jest.Mock;

    const result = await validateShopifyStore("https://allbirds.com");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/password/i);
  });

  test("redirect to internal address → valid: false (SSRF guard)", async () => {
    global.fetch = jest.fn(async () =>
      new Response(null, {
        status: 302,
        headers: { Location: "http://169.254.169.254/latest/meta-data/" },
      })
    ) as jest.Mock;

    const result = await validateShopifyStore("https://allbirds.com");
    expect(result.valid).toBe(false);
  });

  test("relative redirect (e.g. market prefix /en-ca/products.json) → resolved and followed", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { Location: "/en-ca/products.json?limit=1" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ products: [{ id: 1 }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      ) as jest.Mock;

    const result = await validateShopifyStore("https://skims.com");
    expect(result.valid).toBe(true);
    // Confirm the second fetch used the resolved absolute URL
    const secondCall = (global.fetch as jest.Mock).mock.calls[1][0] as string;
    expect(secondCall).toBe("https://skims.com/en-ca/products.json?limit=1");
  });

  test("relative redirect to /password → valid: false with password-protected error", async () => {
    global.fetch = jest.fn(async () =>
      new Response(null, {
        status: 302,
        headers: { Location: "/password" },
      })
    ) as jest.Mock;

    const result = await validateShopifyStore("https://allbirds.com");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/password/i);
  });

  test("timeout / abort → valid: false with reach error", async () => {
    global.fetch = jest.fn(async () => {
      throw new DOMException("The operation was aborted", "AbortError");
    }) as jest.Mock;

    const result = await validateShopifyStore("https://allbirds.com");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/reach/i);
  });
});
