import { isOpen } from "@/lib/limits";
import { MODEL_ID, PROVIDER } from "@/lib/models";
import { PROMPT_VERSION } from "@/lib/prompt";

/** GET /api/v1/health — no key needed. `ok` is false when the daily cap is reached or FAL_KEY is missing. */
export function GET() {
  const ok = isOpen() && Boolean(process.env.FAL_KEY);
  return Response.json({ ok, model: MODEL_ID, provider: PROVIDER, prompt: PROMPT_VERSION }, { headers: { "Cache-Control": "no-store" } });
}
