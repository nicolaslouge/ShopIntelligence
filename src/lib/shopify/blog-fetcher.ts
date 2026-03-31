import { BlogMetrics } from "@/lib/analysis/types";

const FETCH_TIMEOUT_MS = 10000;
const ARTICLES_PER_PAGE = 250;
const MAX_ARTICLE_PAGES = 10;

interface ShopifyBlog {
  id: number;
  title: string;
}

interface ShopifyArticle {
  id: number;
  created_at: string;
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetch all article dates for a single blog, paginating up to MAX_ARTICLE_PAGES.
 * Returns an array of ISO date strings (created_at).
 */
async function fetchArticleDates(
  baseUrl: string,
  blogId: number
): Promise<string[]> {
  const dates: string[] = [];
  let page = 1;

  while (page <= MAX_ARTICLE_PAGES) {
    const url = `${baseUrl}/blogs/${blogId}/articles.json?limit=${ARTICLES_PER_PAGE}&page=${page}`;
    const data = await fetchJson<{ articles: ShopifyArticle[] }>(url);
    if (!data || !Array.isArray(data.articles)) break;

    dates.push(...data.articles.map((a) => a.created_at));

    if (data.articles.length < ARTICLES_PER_PAGE) break;
    page++;
  }

  return dates;
}

/**
 * Fetch blog activity metrics for a store.
 * Returns null if the blogs endpoint is unavailable.
 * The URL must have been validated and normalized before passing here.
 */
export async function fetchBlogActivity(
  normalizedUrl: string
): Promise<BlogMetrics | null> {
  const data = await fetchJson<{ blogs: ShopifyBlog[] }>(
    `${normalizedUrl}/blogs.json`
  );
  if (!data || !Array.isArray(data.blogs) || data.blogs.length === 0) {
    return null;
  }

  // Fetch articles for all blogs in parallel
  const allDateArrays = await Promise.all(
    data.blogs.map((blog) => fetchArticleDates(normalizedUrl, blog.id))
  );

  const blogs = data.blogs.map((blog, i) => ({
    title: blog.title,
    postCount: allDateArrays[i].length,
  }));

  const allDates = allDateArrays.flat().sort();
  const totalPosts = allDates.length;

  const firstPostDate = allDates[0] ?? null;
  const lastPostDate = allDates[allDates.length - 1] ?? null;

  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const postsLast90Days = allDates.filter(
    (d) => new Date(d) >= ninetyDaysAgo
  ).length;

  // avgPostsPerMonth over the active period (first to last post).
  // When all posts share the same date (bulk import), treat span as < 1 month
  // and return totalPosts as the monthly rate rather than 0.
  let avgPostsPerMonth = 0;
  if (firstPostDate && lastPostDate) {
    const spanMs =
      new Date(lastPostDate).getTime() - new Date(firstPostDate).getTime();
    const spanMonths = spanMs / (1000 * 60 * 60 * 24 * 30.44);
    avgPostsPerMonth =
      spanMonths > 0
        ? Math.round((totalPosts / spanMonths) * 10) / 10
        : totalPosts; // same-day or single post — all posts within one month
  }

  return {
    totalPosts,
    blogs,
    firstPostDate,
    lastPostDate,
    postsLast90Days,
    avgPostsPerMonth,
  };
}
