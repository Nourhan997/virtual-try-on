import "server-only";
import { fal } from "@fal-ai/client";
import { MODEL_ID, type Part } from "./models";
import { renderPrompt } from "./prompt";

/*
 * The model call: Seedream 5.0 Pro on fal. Schema verified 2026-09-22 (tryon-demo/eval/models.ts, SEEDREAM_FAL).
 * Privacy: photos go inline as data URIs (never uploaded to fal storage), fal is told not to keep the
 * request payload (X-Fal-Store-IO: 0), and any hosted output file expires within a minute.
 */

fal.config({ credentials: process.env.FAL_KEY });

type Output = { images: { url: string }[] };

/** Sends both photos to Seedream and returns the result as a JPEG data URI. Same size as the photo (auto_1K). */
export async function generate(person: File | Buffer, garment: File, part: Part): Promise<string> {
  const result = await fal.subscribe(MODEL_ID, {
    input: {
      prompt: renderPrompt(part),
      image_urls: [await toDataUri(person), await toDataUri(garment)],
      image_size: "auto_1K", // keeps the photo's aspect ratio; 2K costs double and gains nothing on a phone
      output_format: "jpeg",
      sync_mode: true, // result comes back inline instead of as a hosted file
    },
    headers: { "X-Fal-Store-IO": "0" },
    storageSettings: { expiresIn: "immediate" },
  });

  const url = (result.data as Output).images?.[0]?.url;
  if (!url) throw new Error("fal returned no image");
  if (url.startsWith("data:")) return url;

  // In case the model ignores sync_mode and returns a hosted URL: pull it in so the caller never touches fal's CDN.
  const res = await fetch(url);
  const type = res.headers.get("content-type") ?? "image/jpeg";
  return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
}

async function toDataUri(file: File | Buffer) {
  if (Buffer.isBuffer(file)) return `data:image/png;base64,${file.toString("base64")}`;
  return `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
}
