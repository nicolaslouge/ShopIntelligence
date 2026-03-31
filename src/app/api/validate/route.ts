import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  normalizeUrl,
  validateShopifyStore,
  validateUrlFormat,
  findDuplicateDomains,
} from "@/lib/shopify/validators";
import { StoreValidationResult } from "@/lib/analysis/types";

const validateSchema = z.object({
  urls: z
    .array(z.string().max(2048, "URL is too long"))
    .min(2, "At least 2 URLs required")
    .max(4, "Maximum 4 URLs"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = validateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { urls } = parsed.data;

    // 1. Format validation — cheap rejection before normalization
    for (const url of urls) {
      const formatError = validateUrlFormat(url);
      if (formatError) {
        return NextResponse.json(
          { error: `${url}: ${formatError}` },
          { status: 400 }
        );
      }
    }

    // 2. Normalize all URLs
    const normalized = urls.map((u) => normalizeUrl(u));

    // 3. Duplicate check via canonical utility
    const duplicates = findDuplicateDomains(normalized);
    if (duplicates.size > 0) {
      const [first] = duplicates;
      return NextResponse.json(
        { error: `Duplicate store: ${first}` },
        { status: 400 }
      );
    }

    // 4. Validate all stores in parallel
    const results: StoreValidationResult[] = await Promise.all(
      normalized.map((url) => validateShopifyStore(url))
    );

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400 }
    );
  }
}
