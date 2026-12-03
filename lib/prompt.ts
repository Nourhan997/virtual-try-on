import type { Part } from "./models";

/*
 * Prompt v9 (tryon-demo/eval/prompts/v9.md, chosen 2026-09-23): the identity block first, as a hard
 * constraint, then the short v2 clothing instruction. `{{kind}}` is the plain-language name of the part
 * picked in the UI; `{{part}}` its key. No other prompt is used in production (docs/LATER.md for ideas).
 */
export const PROMPT_VERSION = "v9";

export const PROMPT_TEMPLATE = `This is an identity-preserving clothing edit. The person's face, head and hair in the result are pixel-identical to image 1: same features, same skin, same expression, same hairstyle, same head position and size. Do not regenerate, beautify, smooth, slim or retouch the face or the body in any way.

Only the clothing changes. Dress the person in image 1 in the {{kind}} from image 2, so it fully replaces what they are wearing on that part of the body now. Ignore the model in image 2 completely: do not copy their face, body, pose or background.

Keep everything else exactly as in image 1: body shape, pose, hands, shoes, accessories, background, lighting, camera angle, framing and image size. Match the garment's color, fabric, pattern, neckline, sleeves and length faithfully. The result is the same phone photograph as image 1 with different clothes, not a new photo.`;

// Plain-language name of the part, for {{kind}}. Same wording as tryon-demo/lib/tryon.ts so results compare 1:1.
export const KIND: Record<Part, string> = { top: "top", bottom: "bottom garment (trousers or skirt)", full: "full outfit" };

export const renderPrompt = (part: Part, template = PROMPT_TEMPLATE) =>
  template.split("{{part}}").join(part).split("{{kind}}").join(KIND[part]);
