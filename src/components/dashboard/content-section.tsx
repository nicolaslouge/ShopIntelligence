"use client";

import { StoreMetrics, ComparisonResult, ContentMetrics } from "@/lib/analysis/types";

interface Props {
  content: ComparisonResult["content"];
  stores: StoreMetrics[];
  colors: string[];
}

function contentScore(m: ContentMetrics): number {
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

const ROWS: { label: string; key: keyof ContentMetrics; format: (v: number) => string }[] = [
  { label: "Avg description words", key: "avgDescriptionWordCount", format: (v) => String(v) },
  { label: "% no description", key: "pctProductsNoDescription", format: (v) => `${v}%` },
  { label: "% rich HTML", key: "pctProductsRichHtml", format: (v) => `${v}%` },
  { label: "Avg images / product", key: "avgImagesPerProduct", format: (v) => String(v) },
  { label: "% with alt text", key: "pctProductsWithAltText", format: (v) => `${v}%` },
  { label: "Avg tags / product", key: "avgTagsPerProduct", format: (v) => String(v) },
  { label: "% no tags", key: "pctProductsNoTags", format: (v) => `${v}%` },
];

export default function ContentSection({ content, stores, colors }: Props) {
  return (
    <section>
      <h2 className="text-xl font-semibold uppercase tracking-wide mb-4">Content Quality</h2>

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
            {ROWS.map(({ label, key, format }) => (
              <tr key={key} className="border-t border-gray-100 dark:border-gray-800">
                <td className="py-2 px-3 text-gray-700 dark:text-gray-300">{label}</td>
                {content.comparison.map((entry) => (
                  <td key={entry.domain} className="py-2 px-3 font-mono">
                    {format(entry.metrics[key])}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t-2 border-gray-300 dark:border-gray-600">
              <td className="py-2 px-3 font-semibold text-gray-700 dark:text-gray-300">
                Content score
              </td>
              {content.comparison.map((entry) => {
                const score = contentScore(entry.metrics);
                const isLeader = entry.domain === content.contentLeader;
                return (
                  <td
                    key={entry.domain}
                    className={`py-2 px-3 font-mono font-semibold ${isLeader ? "text-green-700 dark:text-green-400" : ""}`}
                  >
                    {score} / 100
                    {isLeader && (
                      <span className="ml-1 text-sm font-normal text-green-600 dark:text-green-500">
                        leader
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

    </section>
  );
}
