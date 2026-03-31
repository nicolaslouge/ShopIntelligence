"use client";

import { StoreMetrics, ComparisonResult } from "@/lib/analysis/types";

interface Props {
  blog: ComparisonResult["blog"];
  stores: StoreMetrics[];
  colors: string[];
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function BlogSection({ blog, stores, colors }: Props) {
  const storesWithBlog = blog.perStore.filter((s) => s.metrics !== null);

  if (storesWithBlog.length === 0) {
    return (
      <p className="text-base text-gray-400 dark:text-gray-500">
        Blog Activity — No blog content found in either store.
      </p>
    );
  }

  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Blog Activity</h2>

      {blog.mostActiveStore && (
        <p className="text-base text-gray-600 dark:text-gray-400 mb-4">
          Most active (last 90 days):{" "}
          <span className="font-medium text-gray-800 dark:text-gray-200">
            {blog.mostActiveStore}
          </span>
          {blog.inactiveStores.length > 0 && (
            <>
              {" "}— no recent posts from:{" "}
              <span className="text-amber-700 dark:text-amber-400">
                {blog.inactiveStores.join(", ")}
              </span>
            </>
          )}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-base border-collapse table-fixed">
          <thead>
            <tr>
              <th className="w-44" />
              {stores.map((store, i) => (
                <th key={store.domain} className="text-left py-2 px-3 font-semibold">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-block w-3 h-3 rounded-full"
                      style={{ backgroundColor: colors[i] }}
                    />
                    {store.domain}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              {
                label: "Total posts",
                render: (m: typeof blog.perStore[0]["metrics"]) =>
                  m ? String(m.totalPosts) : "—",
              },
              {
                label: "Posts (last 90 days)",
                render: (m: typeof blog.perStore[0]["metrics"]) =>
                  m ? String(m.postsLast90Days) : "—",
              },
              {
                label: "Avg posts / month",
                render: (m: typeof blog.perStore[0]["metrics"]) =>
                  m ? String(m.avgPostsPerMonth) : "—",
              },
              {
                label: "First post",
                render: (m: typeof blog.perStore[0]["metrics"]) =>
                  m ? formatDate(m.firstPostDate) : "—",
              },
              {
                label: "Latest post",
                render: (m: typeof blog.perStore[0]["metrics"]) =>
                  m ? formatDate(m.lastPostDate) : "—",
              },
              {
                label: "Number of blogs",
                render: (m: typeof blog.perStore[0]["metrics"]) =>
                  m ? String(m.blogs.length) : "—",
              },
            ].map(({ label, render }) => (
              <tr key={label} className="border-t border-gray-100 dark:border-gray-800">
                <td className="py-2 px-3 text-gray-700 dark:text-gray-300">{label}</td>
                {blog.perStore.map((entry) => (
                  <td key={entry.domain} className="py-2 px-3 font-mono">
                    {render(entry.metrics)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
