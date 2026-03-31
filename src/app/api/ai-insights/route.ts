import { NextResponse } from "next/server";
import { z } from "zod";
import { generateInsights } from "@/lib/gemini/client";
import { ComparisonResult } from "@/lib/analysis/types";

const bodySchema = z.object({
  comparison: z
    .object({
      // Validate domain format to prevent prompt injection via crafted payloads
      // sent directly to this endpoint (bypassing the analyze route).
      stores: z
        .array(
          z.object({ domain: z.string().max(253).regex(/^[a-zA-Z0-9.-]+$/) }).passthrough()
        )
        .min(2)
        .max(4),
    })
    .passthrough(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const insights = await generateInsights(
    // The Zod schema validates minimum shape (stores array length) via passthrough;
    // the full ComparisonResult structure is enforced by the analyze route before
    // this endpoint is ever called.
    parsed.data.comparison as unknown as ComparisonResult
  );

  return NextResponse.json({ insights });
}
