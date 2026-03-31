"use client";

import { useState } from "react";
import { GeminiInsightResult } from "@/lib/analysis/types";

interface Props {
  insights: GeminiInsightResult | null;
  loading?: boolean;
}

const FALLBACK_MESSAGE =
  "AI insights unavailable — all metrics are displayed below.";

/**
 * Render a text string that may contain **bold** markers as React nodes.
 * Handles inline bold (e.g. "Use **more** images") as well as full-line bold.
 * Unclosed or unpaired ** markers are treated as plain text.
 */
function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  if (parts.length === 1) return text;
  return (
    <>
      {parts.map((part, i) =>
        /^\*\*[^*]+\*\*$/.test(part) ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          part || null
        )
      )}
    </>
  );
}

function AIHeader({ open, onToggle, loading }: { open: boolean; onToggle: () => void; loading?: boolean }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="ai-insights-content"
      className="w-full flex items-center justify-between px-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 rounded-xl"
    >
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="text-lg">✦</span>
        <span className="font-semibold text-base text-purple-700 dark:text-purple-300">
          AI Insights
        </span>
        {loading && (
          <span className="text-xs text-purple-500 dark:text-purple-400 animate-pulse" aria-live="polite">
            Generating…
          </span>
        )}
      </div>
      <svg
        aria-hidden="true"
        className={`w-4 h-4 text-purple-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
      </svg>
    </button>
  );
}

export default function AIInsightsSection({ insights, loading }: Props) {
  const [open, setOpen] = useState(true);

  const wrapperClass =
    "rounded-xl border border-purple-300 dark:border-purple-700 bg-purple-50/40 dark:bg-purple-950/20";

  function renderContent() {
    if (loading) {
      return (
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-purple-100 dark:bg-purple-900/40 rounded w-3/4" />
          <div className="h-4 bg-purple-100 dark:bg-purple-900/40 rounded w-full" />
          <div className="h-4 bg-purple-100 dark:bg-purple-900/40 rounded w-5/6" />
        </div>
      );
    }
    if (insights === null) {
      return <p className="text-gray-500 dark:text-gray-400 text-sm">{FALLBACK_MESSAGE}</p>;
    }
    if (insights.error) {
      return (
        <>
          <p className="text-red-600 dark:text-red-400 text-sm mb-2">{insights.error}</p>
          <p className="text-gray-500 dark:text-gray-400 text-sm">{FALLBACK_MESSAGE}</p>
        </>
      );
    }
    const lines = insights.recommendations.split("\n");
    return (
      <div className="space-y-4 text-base">
        {lines.map((line, i) => {
          const trimmed = line.trim();
          if (!trimmed) return null;
          const isHeader = /^\*\*\d+\./.test(trimmed);
          return (
            <p
              key={i}
              className={
                isHeader
                  ? "font-semibold text-purple-900 dark:text-purple-200"
                  : "text-gray-700 dark:text-gray-300"
              }
            >
              {renderInline(trimmed)}
            </p>
          );
        })}
      </div>
    );
  }

  return (
    <section className={wrapperClass}>
      <AIHeader open={open} onToggle={() => setOpen((v) => !v)} loading={loading} />
      <div id="ai-insights-content" hidden={!open} className="px-5 pb-5">
        {renderContent()}
      </div>
    </section>
  );
}
