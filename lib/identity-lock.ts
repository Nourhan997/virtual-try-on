import "server-only";
import { fal } from "@fal-ai/client";
import sharp from "sharp";

/*
 * "Identity lock": image models redraw the whole picture, so faces drift. After the try-on we
 * paste the person's ORIGINAL face + hair pixels back onto the result.
 *
 * 1. Find the person, their head+hair and their face in the original photo (SAM 3, text-prompted segmentation).
 * 2. Find the face in the result, scale/shift the result so the two FACES line up, then fine-tune the
 *    position by sliding a few pixels and keeping the offset where the two faces match best.
 * 3. If the faces match well, blend the original head onto the result with a soft edge.
 *
 * Aligning on the body outline (first version) failed on real photos: a long dress changes the outline,
 * the head landed a few pixels off, and the result showed a ghosted double face.
 *
 * Only the head is locked: the clothes change the body's outline, so the body must come from the model.
 * Tried locking everything except the clothes — it left seams wherever the new outfit's shape differed.
 */

// https://fal.ai/models/fal-ai/sam-3/image/api — $0.005 per request (verified 2026-09-21)
const SEG_MODEL = "fal-ai/sam-3/image";
export const LOCK_COST = 5 * 0.005; // person + head + face in the original; person + face in the result

// How alike the two faces must be once aligned (1 = identical). Below this the model changed the head's
// angle or expression too much to paste cleanly — show the plain result instead.
// Measured 2026-09-21: good results score 0.84–0.98; a redrawn, re-posed figure scored 0.68 and looked wrong.
const MIN_FACE_MATCH = 0.75;

fal.config({ credentials: process.env.FAL_KEY });

type Box = { x0: number; y0: number; x1: number; y1: number };
export type LockPrep = {
  w: number;
  h: number;
  /** The photo as segmented (EXIF-rotated, flattened). Send THIS to the model so masks line up. */
  png: Buffer;
  rgb: Buffer;
  personBox: Box;
  personMask: Buffer;
  headMask: Buffer;
  headBox: Box;
  faceBox: Box;
};

/** Step 1 — needs only the original photo, so it runs while the try-on is generating. */
export async function prepareLock(photo: File): Promise<LockPrep | null> {
  const png = await sharp(Buffer.from(await photo.arrayBuffer())).rotate().flatten({ background: "#fff" }).png().toBuffer();
  const { width: w = 0, height: h = 0 } = await sharp(png).metadata();
  const [people, heads, faces, rgb] = await Promise.all([
    segment(png, "person", w, h),
    segment(png, "head and hair", w, h),
    segment(png, "face", w, h),
    sharp(png).removeAlpha().raw().toBuffer(),
  ]);
  const person = mainPerson(people);
  const head = person && headOf(heads, person.box);
  const face = person && headOf(faces, person.box);
  if (!person || !head || !face) return null;
  return {
    w,
    h,
    png,
    rgb,
    personBox: person.box,
    personMask: person.mask,
    headMask: head.mask,
    headBox: head.box,
    faceBox: face.box,
  };
}

/** Steps 2–3. `image` is a JPEG data URI, or null when the lock can't be applied cleanly. `match` is 0–1. */
export async function applyLock(prep: LockPrep, resultDataUri: string): Promise<{ image: string | null; match: number }> {
  const { w, h } = prep;
  const result = Buffer.from(resultDataUri.slice(resultDataUri.indexOf(",") + 1), "base64");
  const { width: RW = 0, height: RH = 0 } = await sharp(result).metadata();

  const resultPng = await sharp(result).png().toBuffer();
  const [people, faces] = await Promise.all([segment(resultPng, "person", RW, RH), segment(resultPng, "face", RW, RH)]);
  const person = mainPerson(people);
  const face = person && headOf(faces, person.box);
  if (!face) return { image: null, match: 0 };

  // Scale so both faces are the same size. If width and height disagree, the head turned — don't paste.
  const fo = prep.faceBox;
  const fr = face.box;
  const sx = (fo.x1 - fo.x0) / (fr.x1 - fr.x0);
  const sy = (fo.y1 - fo.y0) / (fr.y1 - fr.y0);
  const scale = (sx + sy) / 2;
  if (Math.abs(sx - sy) / scale > 0.2) return { image: null, match: 0 };
  const rw = Math.round(RW * scale);
  const rh = Math.round(RH * scale);
  const scaled = await sharp(result).resize(rw, rh, { fit: "fill" }).removeAlpha().raw().toBuffer();

  // Coarse position from the face centres, then slide ±12% of the face width and keep the best match.
  const left0 = Math.round((fo.x0 + fo.x1) / 2 - ((fr.x0 + fr.x1) / 2) * scale);
  const top0 = Math.round((fo.y0 + fo.y1) / 2 - ((fr.y0 + fr.y1) / 2) * scale);
  const reach = Math.max(4, Math.round((fo.x1 - fo.x0) * 0.12));
  let best = { match: -1, left: left0, top: top0 };
  for (let dy = -reach; dy <= reach; dy += 2) {
    for (let dx = -reach; dx <= reach; dx += 2) {
      const match = faceMatch(prep.rgb, w, h, scaled, rw, rh, fo, left0 + dx, top0 + dy);
      if (match > best.match) best = { match, left: left0 + dx, top: top0 + dy };
    }
  }
  const { match, left, top } = best;
  if (match < MIN_FACE_MATCH) return { image: null, match: Math.max(0, match) };

  // Original head over the aligned result; outside the head every pixel is the model's.
  const alpha = await sharp(prep.headMask, { raw: { width: w, height: h, channels: 1 } })
    .blur(1.5)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    const ry = y - top;
    for (let x = 0; x < w; x++) {
      const rx = x - left;
      const i = y * w + x;
      const inside = rx >= 0 && rx < rw && ry >= 0 && ry < rh;
      const a = alpha[i] / 255;
      for (let c = 0; c < 3; c++) {
        const model = inside ? scaled[(ry * rw + rx) * 3 + c] : 0;
        out[i * 3 + c] = Math.round(model * (1 - a) + prep.rgb[i * 3 + c] * a);
      }
    }
  }
  // Some models draw a tighter crop of the scene than the photo. Keep only the area the model
  // actually drew — padding it (flat bars) or filling it from the original (visible seams) both look worse.
  const x0 = Math.max(0, left);
  const y0 = Math.max(0, top);
  const drawn = { left: x0, top: y0, width: Math.min(w, left + rw) - x0, height: Math.min(h, top + rh) - y0 };
  if (drawn.width < w / 2 || drawn.height < h / 2) return { image: null, match };
  const jpeg = await sharp(out, { raw: { width: w, height: h, channels: 3 } })
    .extract(drawn)
    .jpeg({ quality: 92 })
    .toBuffer();
  return { image: `data:image/jpeg;base64,${jpeg.toString("base64")}`, match };
}

/**
 * How alike the two faces are with the result placed at (left, top): normalised cross-correlation of
 * brightness over the original's face box. 1 = identical, 0 = unrelated. Every other pixel, for speed.
 */
function faceMatch(a: Buffer, aw: number, ah: number, b: Buffer, bw: number, bh: number, box: Box, left: number, top: number) {
  let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  for (let y = Math.max(0, box.y0); y <= Math.min(ah - 1, box.y1); y += 2) {
    const by = y - top;
    if (by < 0 || by >= bh) continue;
    for (let x = Math.max(0, box.x0); x <= Math.min(aw - 1, box.x1); x += 2) {
      const bx = x - left;
      if (bx < 0 || bx >= bw) continue;
      const ia = (y * aw + x) * 3;
      const ib = (by * bw + bx) * 3;
      const va = a[ia] * 0.3 + a[ia + 1] * 0.59 + a[ia + 2] * 0.11;
      const vb = b[ib] * 0.3 + b[ib + 1] * 0.59 + b[ib + 2] * 0.11;
      n++; sa += va; sb += vb; saa += va * va; sbb += vb * vb; sab += va * vb;
    }
  }
  if (n < 50) return -1;
  const cov = sab - (sa * sb) / n;
  const den = Math.sqrt((saa - (sa * sa) / n) * (sbb - (sb * sb) / n));
  return den > 0 ? cov / den : -1;
}

type Found = { mask: Buffer; box: Box; area: number };

/** Every separate thing SAM finds for `prompt`: its mask (one byte per pixel at w×h) and bounding box. */
async function segment(png: Buffer, prompt: string, w: number, h: number): Promise<Found[]> {
  const res = await fal.subscribe(SEG_MODEL, {
    input: {
      image_url: `data:image/png;base64,${png.toString("base64")}`,
      prompt,
      apply_mask: false,
      return_multiple_masks: true,
      max_masks: 6,
      output_format: "png",
      sync_mode: true,
    },
    headers: { "X-Fal-Store-IO": "0" },
    storageSettings: { expiresIn: "immediate" },
  });
  const found: Found[] = [];
  for (const m of (res.data as { masks: { url: string }[] }).masks ?? []) {
    const src = m.url.startsWith("data:")
      ? Buffer.from(m.url.slice(m.url.indexOf(",") + 1), "base64")
      : Buffer.from(await (await fetch(m.url)).arrayBuffer());
    const mask = await sharp(src).resize(w, h, { fit: "fill" }).removeAlpha().extractChannel(0).raw().toBuffer();
    const box = boxOf(mask, w, h);
    if (box) found.push({ mask, box, area: (box.x1 - box.x0) * (box.y1 - box.y0) });
  }
  return found;
}

// Photos can hold more than one "person" — reflections in glass or mirrors, people in the background.
// The subject is the biggest one.
const mainPerson = (people: Found[]) => people.reduce<Found | null>((best, p) => (!best || p.area > best.area ? p : best), null);

// The subject's head: the biggest head whose centre sits in the top half of the subject's box.
function headOf(heads: Found[], person: Box): Found | null {
  const top = person.y0 + (person.y1 - person.y0) / 2;
  const inside = heads.filter((h) => {
    const cx = (h.box.x0 + h.box.x1) / 2;
    const cy = (h.box.y0 + h.box.y1) / 2;
    return cx >= person.x0 && cx <= person.x1 && cy >= person.y0 && cy <= top;
  });
  return mainPerson(inside);
}

function boxOf(mask: Buffer, w: number, h: number): Box | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] > 127) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null;
}

