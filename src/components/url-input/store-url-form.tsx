"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  validateUrlFormat,
  normalizeUrl,
  extractDomain,
  findDuplicateDomains,
} from "@/lib/shopify/validators";
import { StoreValidationResult } from "@/lib/analysis/types";
import { randomCategoryPlaceholders } from "./store-placeholders";

interface StoreInput {
  id: number;
  url: string;
  label: string;
}

const DEFAULT_LABELS = ["Store A", "Store B", "Store C", "Store D"];
const MIN_STORES = 2;
const MAX_STORES = 4;

export default function StoreUrlForm() {
  const router = useRouter();
  const nextId = useRef(2); // 0 and 1 used for initial stores
  const [placeholders, setPlaceholders] = useState<string[]>([]);
  useEffect(() => {
    setPlaceholders(randomCategoryPlaceholders(MAX_STORES));
  }, []);
  const [stores, setStores] = useState<StoreInput[]>([
    { id: 0, url: "", label: DEFAULT_LABELS[0] },
    { id: 1, url: "", label: DEFAULT_LABELS[1] },
  ]);
  // keyed by stable store ID, not array index
  const [validationResults, setValidationResults] = useState<
    Record<number, StoreValidationResult>
  >({});
  const [isValidating, setIsValidating] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const updateStore = (storeId: number, field: keyof Omit<StoreInput, "id">, value: string) => {
    setStores((prev) =>
      prev.map((s) => (s.id === storeId ? { ...s, [field]: value } : s))
    );
    // Clear validation for this store when editing
    setValidationResults((prev) => {
      const updated = { ...prev };
      delete updated[storeId];
      return updated;
    });
    setGlobalError(null);
  };

  const addStore = () => {
    if (stores.length >= MAX_STORES) return;
    const id = nextId.current++;
    setStores((prev) => [
      ...prev,
      { id, url: "", label: DEFAULT_LABELS[prev.length] },
    ]);
  };

  const removeStore = (storeId: number) => {
    if (stores.length <= MIN_STORES) return;
    setStores((prev) => prev.filter((s) => s.id !== storeId));
    // No re-indexing needed — results are keyed by stable store ID
    setValidationResults((prev) => {
      const updated = { ...prev };
      delete updated[storeId];
      return updated;
    });
  };

  // Computed once per render so every getClientError call in the .map() shares it
  const duplicateDomains = useMemo(
    () => findDuplicateDomains(stores.map((s) => s.url)),
    [stores]
  );

  const getClientError = (store: StoreInput): string | null => {
    const url = store.url.trim();
    if (!url) return null;

    const formatError = validateUrlFormat(url);
    if (formatError) return formatError;

    const domain = extractDomain(normalizeUrl(url)).toLowerCase();
    if (duplicateDomains.has(domain)) return "Duplicate store URL";

    return null;
  };

  const filledCount = stores.filter((s) => s.url.trim()).length;
  const hasClientErrors = stores.some((s) => getClientError(s) !== null);
  const canSubmit = filledCount >= MIN_STORES && !hasClientErrors && !isValidating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setIsValidating(true);
    setGlobalError(null);
    setValidationResults({});

    const filledUrls = stores
      .map((s) => ({ url: s.url.trim(), storeId: s.id }))
      .filter((s) => s.url);

    try {
      const response = await fetch("/api/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: filledUrls.map((s) => s.url) }),
      });

      const data = await response.json();

      if (!response.ok) {
        setGlobalError(data.error || "Validation failed");
        setIsValidating(false);
        return;
      }

      const results: StoreValidationResult[] = data.results;
      const newValidation: Record<number, StoreValidationResult> = {};
      filledUrls.forEach((s, i) => {
        newValidation[s.storeId] = results[i];
      });
      setValidationResults(newValidation);

      const validStores = results.filter((r) => r.valid);
      if (validStores.length < MIN_STORES) {
        setIsValidating(false);
        return;
      }

      // Navigate to results with validated store data
      const params = new URLSearchParams();
      stores.forEach((store) => {
        const result = newValidation[store.id];
        if (result?.valid) {
          params.append("url", result.url);
          params.append("label", store.label || result.domain);
        }
      });
      router.push(`/results?${params.toString()}`);
    } catch {
      setGlobalError("Something went wrong. Please try again.");
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {stores.map((store, index) => {
        const clientError = getClientError(store);
        const serverResult = validationResults[store.id];
        const isValid = serverResult?.valid;
        const serverError = serverResult && !serverResult.valid ? serverResult.error : null;
        const error = clientError || serverError;

        const urlInputId = `store-url-${store.id}`;
        const errorId = `store-url-error-${store.id}`;
        const statusId = `store-url-status-${store.id}`;

        return (
          <div key={store.id} className="space-y-2">
            <div className="flex items-center gap-2">
              <div
                aria-hidden="true"
                className="w-3 h-3 rounded-full shrink-0"
                style={{
                  backgroundColor: ["#3b82f6", "#f97316", "#22c55e", "#a855f7"][index],
                }}
              />
              <span className="text-base font-medium text-gray-700 dark:text-gray-300">
                {store.label}
              </span>
              {stores.length > MIN_STORES && (
                <button
                  type="button"
                  onClick={() => removeStore(store.id)}
                  className="ml-auto min-h-6 px-2 text-gray-400 hover:text-red-500 text-sm rounded focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-500"
                  aria-label={`Remove store ${index + 1}`}
                >
                  Remove
                </button>
              )}
            </div>
            <div className="relative">
              <label htmlFor={urlInputId} className="sr-only">
                Store {index + 1} URL
              </label>
              <input
                id={urlInputId}
                type="text"
                value={store.url}
                onChange={(e) => updateStore(store.id, "url", e.target.value)}
                placeholder={`e.g. ${placeholders[index] ?? "allbirds.com"}`}
                maxLength={2048}
                aria-invalid={error ? true : undefined}
                aria-describedby={[error ? errorId : null, isValid ? statusId : null].filter(Boolean).join(" ") || undefined}
                className={`w-full px-4 py-4 rounded-lg border bg-white dark:bg-gray-900 text-base outline-none transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 ${
                  error
                    ? "border-red-400 focus:border-red-500 focus-visible:ring-red-500"
                    : isValid
                    ? "border-green-400 focus:border-green-500 focus-visible:ring-green-500"
                    : "border-gray-300 dark:border-gray-700 focus:border-blue-500 focus-visible:ring-blue-500"
                }`}
              />
              {isValid && (
                <span aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 text-sm">
                  ✓ Valid
                </span>
              )}
              <span id={statusId} className="sr-only" role="status">
                {isValid ? "Valid Shopify store" : ""}
              </span>
            </div>
            {error && (
              <p id={errorId} role="alert" className="text-sm text-red-500 pl-1">
                {error}
              </p>
            )}
          </div>
        );
      })}

      {stores.length < MAX_STORES && (
        <button
          type="button"
          onClick={addStore}
          className="w-full py-3 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 text-base text-gray-500 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:border-blue-500 dark:hover:text-blue-400 dark:hover:bg-blue-950/40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500"
        >
          + Add Store
        </button>
      )}

      {globalError && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-sm text-red-600 dark:text-red-400">
          {globalError}
        </div>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full py-4 rounded-lg bg-blue-600 text-white font-medium text-base hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
      >
        {isValidating ? "Validating stores..." : "Analyze"}
      </button>
    </form>
  );
}
