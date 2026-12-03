// Shared by the page (part selector) and the server (which model to call). No secrets here.

// Which piece of the outfit to swap. Fills `{{kind}}` in the prompt.
export const PARTS = ["top", "bottom", "full"] as const;
export type Part = (typeof PARTS)[number];
export const DEFAULT_PART: Part = "full";
export const isPart = (v: unknown): v is Part => PARTS.includes(v as Part);

// The one model in production: Seedream 5.0 Pro on fal (decision in CLAUDE.md, evaluated in tryon-demo).
export const PROVIDER = "fal";
export const MODEL_ID = "bytedance/seedream/v5/pro/edit";
export const MODEL_LABEL = "Seedream 5.0 Pro (fal)";
// fal launch notes: $0.0675 per output image up to 1536², + $0.0045 per extra reference image → ~$0.072 per try-on at 1K.
export const MODEL_COST_USD = 0.072;

// Paste the person's original face + hair back onto the result (+$0.025, a few seconds). Always on.
export const LOCK_FACE = true;

// Both photos are shrunk in the browser (lib/resize.ts), so real uploads are well under this.
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
