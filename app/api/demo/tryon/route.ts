import { POST as tryon } from "@/app/api/v1/tryon/route";
import { stores } from "@/lib/keys";

/*
 * The demo page's door to the service. The browser never sees a store key: this route adds the demo
 * store's key (DEMO_STORE, default "demo", from STORE_KEYS) and hands the request to /api/v1/tryon.
 * Same limits, same log line, so the demo counts like any store.
 */
export const maxDuration = 150;

export async function POST(request: Request) {
  const name = process.env.DEMO_STORE ?? "demo";
  const store = stores().find((s) => s.name === name);
  if (!store) {
    console.error(`[demo] no store "${name}" in STORE_KEYS`);
    return Response.json({ error: "failed", message: "Demo store is not configured." }, { status: 503 });
  }
  // Next's request object can't be wrapped; re-pack the form into a plain Request with the key.
  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: "bad_request", message: "Missing form data." }, { status: 400 });
  return tryon(new Request(request.url, { method: "POST", headers: { "x-api-key": store.key }, body: form }));
}
