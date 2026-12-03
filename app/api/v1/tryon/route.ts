import { ApiError } from "@fal-ai/client";
import { describeError, isBalanceLock } from "@/lib/errors";
import { DEFAULT_LANG, isLang, strings, type ErrorCode, type Lang } from "@/lib/i18n";
import { admitStore, storeFor } from "@/lib/keys";
import { admit } from "@/lib/limits";
import { DEFAULT_PART, LOCK_FACE, MAX_IMAGE_BYTES, MODEL_LABEL, isPart } from "@/lib/models";
import { runPipeline } from "@/lib/pipeline";

/*
 * POST /api/v1/tryon — the service every connector calls.
 *   multipart: person (image), garment (image), part (top|bottom|full, default full), lang (ar|en, default ar)
 *   header:    X-Api-Key: <store key>
 *   200:       { image: "data:image/jpeg;base64,…", seconds, lock, costUsd }
 *   4xx/5xx:   { error: <code>, message: <text in `lang`> }
 * Nothing is stored and no image is ever logged.
 */

// Seedream took ~25s in the eval; the face lock adds a few seconds. Room for a slow day.
export const maxDuration = 150;

export async function POST(request: Request) {
  const store = storeFor(request.headers.get("x-api-key"));
  if (!store) return fail("unauthorized", 401, DEFAULT_LANG);

  const form = await request.formData().catch(() => null);
  if (!form) return fail("bad_request", 400, DEFAULT_LANG);
  const langPicked = form.get("lang");
  const lang: Lang = isLang(langPicked) ? langPicked : DEFAULT_LANG;
  const person = form.get("person");
  const garment = form.get("garment");
  const partPicked = form.get("part");
  const part = isPart(partPicked) ? partPicked : DEFAULT_PART;

  if (!(person instanceof File) || !(garment instanceof File)) return fail("bad_request", 400, lang);
  if (!isImage(person) || !isImage(garment)) return fail("bad_image", 400, lang);

  // Checked after the photos are validated, so a bad upload doesn't use up a slot.
  const slot = admitStore(store);
  if (!slot.ok) {
    console.log(`[tryon] ${store.name} refused — ${slot.reason}`);
    return fail(slot.reason, 429, lang);
  }
  const daily = admit();
  if (!daily.ok) {
    slot.refund();
    console.log(`[tryon] ${store.name} refused — daily cap reached`);
    return fail("capped", 429, lang);
  }

  const started = Date.now();
  const label = `${store.name} · ${MODEL_LABEL} · ${part}`;
  try {
    const r = await runPipeline(person, garment, part, LOCK_FACE);
    // Terminal cost log: model, seconds, estimated USD, lock outcome, store. Never the images.
    console.log(
      `[tryon] ${label}${r.label} ok in ${r.seconds}s (model ${r.genSeconds.toFixed(1)}s, lock ${r.lockSeconds.toFixed(1)}s)` +
        ` — est. $${r.costUsd.toFixed(3)} — lock=${r.lock} — ${store.name} ${slot.used}/${slot.cap} this month — today ${daily.used}/${daily.cap}`,
    );
    return Response.json({ image: r.image, seconds: r.seconds, lock: r.lock, costUsd: r.costUsd }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    slot.refund(); // a failed try doesn't count against anyone's budget
    daily.refund();
    // Only status + fal's reason: error bodies can echo the input, which would be the photo.
    console.error(`[tryon] ${label} failed after ${((Date.now() - started) / 1000).toFixed(1)}s — ${describeError(err)}`);
    if (isBalanceLock(err)) console.error("[tryon] fal balance is exhausted — top up at https://fal.ai/dashboard/billing");
    const badInput = err instanceof ApiError && err.status === 422;
    return fail(badInput ? "bad_image" : "failed", badInput ? 422 : 502, lang);
  }
}

function fail(error: ErrorCode, status: number, lang: Lang) {
  return Response.json({ error, message: strings[lang].errors[error] }, { status, headers: { "Cache-Control": "no-store" } });
}

function isImage(file: File): boolean {
  return file.type.startsWith("image/") && file.size > 0 && file.size <= MAX_IMAGE_BYTES;
}
