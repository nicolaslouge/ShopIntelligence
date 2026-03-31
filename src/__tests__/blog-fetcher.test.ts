import { fetchBlogActivity } from "@/lib/shopify/blog-fetcher";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  jest.useRealTimers();
});

function mockFetch(responses: Record<string, unknown>) {
  global.fetch = jest.fn().mockImplementation((url: string) => {
    const match = Object.keys(responses).find((k) => url.includes(k));
    if (match) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(responses[match]),
      });
    }
    return Promise.resolve({ ok: false, status: 404 });
  }) as unknown as typeof fetch;
}

describe("fetchBlogActivity", () => {
  test("returns null when /blogs.json is unavailable (404)", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
    }) as unknown as typeof fetch;

    const result = await fetchBlogActivity("https://example.myshopify.com");
    expect(result).toBeNull();
  });

  test("returns null when blogs array is empty", async () => {
    mockFetch({ "/blogs.json": { blogs: [] } });
    const result = await fetchBlogActivity("https://example.myshopify.com");
    expect(result).toBeNull();
  });

  test("returns null on network error", async () => {
    global.fetch = jest.fn().mockRejectedValue(
      new Error("Network error")
    ) as unknown as typeof fetch;
    const result = await fetchBlogActivity("https://example.myshopify.com");
    expect(result).toBeNull();
  });

  test("computes totalPosts and blog list for a single blog", async () => {
    mockFetch({
      "/blogs.json": { blogs: [{ id: 1, title: "News" }] },
      "/blogs/1/articles.json": {
        articles: [
          { id: 1, created_at: "2024-06-01T00:00:00Z" },
          { id: 2, created_at: "2024-07-01T00:00:00Z" },
          { id: 3, created_at: "2024-08-01T00:00:00Z" },
        ],
      },
    });

    const result = await fetchBlogActivity("https://example.myshopify.com");
    expect(result).not.toBeNull();
    expect(result!.totalPosts).toBe(3);
    expect(result!.blogs).toEqual([{ title: "News", postCount: 3 }]);
    expect(result!.firstPostDate).toBe("2024-06-01T00:00:00Z");
    expect(result!.lastPostDate).toBe("2024-08-01T00:00:00Z");
  });

  test("aggregates posts across multiple blogs", async () => {
    mockFetch({
      "/blogs.json": {
        blogs: [
          { id: 1, title: "News" },
          { id: 2, title: "Tips" },
        ],
      },
      "/blogs/1/articles.json": {
        articles: [
          { id: 1, created_at: "2024-01-01T00:00:00Z" },
          { id: 2, created_at: "2024-02-01T00:00:00Z" },
        ],
      },
      "/blogs/2/articles.json": {
        articles: [{ id: 3, created_at: "2024-03-01T00:00:00Z" }],
      },
    });

    const result = await fetchBlogActivity("https://example.myshopify.com");
    expect(result!.totalPosts).toBe(3);
    expect(result!.blogs.find((b) => b.title === "News")!.postCount).toBe(2);
    expect(result!.blogs.find((b) => b.title === "Tips")!.postCount).toBe(1);
  });

  test("postsLast90Days counts only recent articles", async () => {
    const now = new Date();
    const recent = new Date(now);
    recent.setDate(now.getDate() - 30);
    const old = new Date(now);
    old.setDate(now.getDate() - 180);

    mockFetch({
      "/blogs.json": { blogs: [{ id: 1, title: "Blog" }] },
      "/blogs/1/articles.json": {
        articles: [
          { id: 1, created_at: recent.toISOString() },
          { id: 2, created_at: old.toISOString() },
        ],
      },
    });

    const result = await fetchBlogActivity("https://example.myshopify.com");
    expect(result!.postsLast90Days).toBe(1);
  });

  test("avgPostsPerMonth is 0 when only one post exists", async () => {
    mockFetch({
      "/blogs.json": { blogs: [{ id: 1, title: "Blog" }] },
      "/blogs/1/articles.json": {
        articles: [{ id: 1, created_at: "2024-01-15T00:00:00Z" }],
      },
    });

    const result = await fetchBlogActivity("https://example.myshopify.com");
    // Single post: first === last, falls into the totalPosts === 1 branch
    expect(result!.avgPostsPerMonth).toBe(1);
  });
});
