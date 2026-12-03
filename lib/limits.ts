import "server-only";

/*
 * Global cost guardrail, kept in memory only: a daily cap on generations for the whole service
 * (env DAILY_CAP, default 50, 0 = closed). It sits above the per-store caps in lib/keys.ts.
 *
 * In memory means: resets on restart, and each Vercel instance counts on its own.
 * The hard stop is the spending limit in the fal dashboard. TODO(phase 3): same KV store as lib/keys.ts.
 */

const RESET_TIMEZONE = "Asia/Beirut"; // "tomorrow" means the visitors' tomorrow, not UTC's

export function dailyCap(): number {
  const n = Number.parseInt(process.env.DAILY_CAP ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : 50;
}

let day = "";
let usedToday = 0;

const dayKey = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: RESET_TIMEZONE }).format(now);

function rollDay(now: number) {
  const today = dayKey(now);
  if (today !== day) {
    day = today;
    usedToday = 0;
  }
}

export function isOpen(now = Date.now()): boolean {
  rollDay(now);
  return usedToday < dailyCap();
}

export type Admission = { ok: true; used: number; cap: number; refund: () => void } | { ok: false; reason: "capped" };

/** Reserve one generation against the daily cap. Call `refund()` if it fails. */
export function admit(now = Date.now()): Admission {
  rollDay(now);
  const cap = dailyCap();
  if (usedToday >= cap) return { ok: false, reason: "capped" };
  usedToday++;
  const reservedOn = day;
  let refunded = false;
  return {
    ok: true,
    used: usedToday,
    cap,
    refund: () => {
      if (refunded) return;
      refunded = true;
      if (day === reservedOn && usedToday > 0) usedToday--;
    },
  };
}
