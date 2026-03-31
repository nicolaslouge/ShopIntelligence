import { GoogleGenerativeAI } from "@google/generative-ai";
import { ComparisonResult, GeminiInsightResult } from "@/lib/analysis/types";
import { buildInsightsPrompt } from "./prompts";

const MODEL_NAME = "gemini-2.5-flash";
const TIMEOUT_MS = 60_000;

export async function generateInsights(
  comparison: ComparisonResult
): Promise<GeminiInsightResult> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return {
      recommendations: "",
      model: MODEL_NAME,
      generationTimeMs: 0,
      error: "AI insights are temporarily unavailable (API key not configured).",
    };
  }

  const prompt = buildInsightsPrompt(comparison);
  const startTime = Date.now();

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: MODEL_NAME });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        reject(new Error(`Gemini request timed out after ${TIMEOUT_MS / 1000} seconds.`));
      }, TIMEOUT_MS);
    });

    const result = await Promise.race([
      model.generateContent(prompt),
      timeoutPromise,
    ]);

    const generationTimeMs = Date.now() - startTime;
    const recommendations = result.response.text();

    return {
      recommendations,
      model: MODEL_NAME,
      generationTimeMs,
    };
  } catch (err: unknown) {
    const generationTimeMs = Date.now() - startTime;
    const message =
      err instanceof Error ? err.message : "Unknown error from Gemini API.";
    return {
      recommendations: "",
      model: MODEL_NAME,
      generationTimeMs,
      error: message,
    };
  } finally {
    if (timeoutHandle !== undefined) {
      clearTimeout(timeoutHandle);
    }
  }
}
