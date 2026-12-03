import "server-only";
import { describeError } from "./errors";
import { LOCK_COST, applyLock, prepareLock } from "./identity-lock";
import { MODEL_COST_USD, type Part } from "./models";
import { generate } from "./seedream";

/*
 * The try-on pipeline (tryon-demo/lib/pipeline.ts, cut down to what Seedream needs):
 *
 *   segment the person in the original (face lock prep)  →  generate  →  paste the original head back
 *
 * The prep only needs the original photo, so it runs while the model is generating.
 * Nothing here logs or stores an image; error messages are truncated because API error bodies can echo the input.
 */

export type LockOutcome =
  | "face" // original head pasted back (face match ≥ threshold)
  | "face_skipped_low_match" // model changed the head too much to paste cleanly
  | "face_skipped_no_head" // no person/head found in the original photo
  | "face_failed" // segmentation or paste threw; plain result returned
  | "off";

export type PipelineResult = {
  /** JPEG data URI. */
  image: string;
  lock: LockOutcome;
  /** Face similarity after alignment (0–1), when the face lock ran. */
  faceMatch: number | null;
  seconds: number;
  genSeconds: number;
  lockSeconds: number;
  costUsd: number;
  /** Human-readable summary of what ran, for the terminal log. Never contains image data. */
  label: string;
};

export const estimateCost = (lockFace: boolean) => MODEL_COST_USD + (lockFace ? LOCK_COST : 0);

export async function runPipeline(person: File, garment: File, part: Part, lockFace: boolean): Promise<PipelineResult> {
  const started = Date.now();
  const costUsd = estimateCost(lockFace);

  // Segmentation problems never fail the request: we fall back to the plain result.
  let prepFailed = false;
  const prepping = lockFace
    ? prepareLock(person).catch((e) => {
        prepFailed = true;
        console.error(`[tryon] segmentation failed — ${describeError(e)}`);
        return null;
      })
    : Promise.resolve(null);

  const t0 = Date.now();
  let image = await generate(person, garment, part);
  const genSeconds = (Date.now() - t0) / 1000;

  const t1 = Date.now();
  const prep = await prepping;
  let lock: LockOutcome = "off";
  let faceMatch: number | null = null;
  let label = "";
  if (prep) {
    const out = await applyLock(prep, image).catch((e) => (console.error(`[tryon] lock failed — ${describeError(e)}`), null));
    faceMatch = out?.match ?? 0;
    const pct = `face match ${Math.round(faceMatch * 100)}%`;
    if (out?.image) {
      image = out.image;
      lock = "face";
      label = ` + face lock (${pct})`;
    } else {
      lock = out ? "face_skipped_low_match" : "face_failed";
      label = ` + face lock SKIPPED (${pct})`;
    }
  } else if (lockFace) {
    lock = prepFailed ? "face_failed" : "face_skipped_no_head";
    label = " + face lock SKIPPED (no person/head found in original)";
  }

  const seconds = Math.round((Date.now() - started) / 100) / 10;
  const lockSeconds = Math.round(((Date.now() - t1) / 1000) * 10) / 10;
  return { image, lock, faceMatch, seconds, genSeconds, lockSeconds, costUsd, label };
}
