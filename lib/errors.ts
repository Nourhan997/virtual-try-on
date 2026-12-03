import { ApiError } from "@fal-ai/client";

/**
 * One line about an error, safe for the terminal: status + fal's `detail` (which the client does not put
 * in `message`), truncated because provider error bodies can echo the request, which would be the photo.
 */
export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    const body = err.body as { detail?: unknown } | undefined;
    const detail = typeof body?.detail === "string" ? body.detail : body?.detail ? JSON.stringify(body.detail) : err.message;
    return `${err.status} ${detail}`.slice(0, 200);
  }
  return String(err).slice(0, 200);
}

/** True when fal says the account is locked (exhausted balance): every call will fail until it is topped up. */
export const isBalanceLock = (err: unknown) =>
  err instanceof ApiError && err.status === 403 && /balance|locked/i.test(String((err.body as { detail?: unknown })?.detail ?? ""));
