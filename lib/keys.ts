import "server-only";

/*
 * Store API keys and their budgets.
 *
 * For now the list lives in one env variable, one entry per store:
 *   STORE_KEYS=demo:sk_live_xxx:300:6,acme:sk_live_yyy
 *   ─ name : key [: monthly cap [: per-minute limit]]
 * Missing caps fall back to MONTHLY_CAP / PER_MINUTE (env, or the defaults below).
 *
 * Usage is counted IN MEMORY: the counters reset when the server restarts, and on Vercel each server
 * instance counts on its own, so a busy month could exceed the cap by a few tries. Good enough for the
 * demo partner; the hard stop is the spending limit in the fal dashboard.
 *
 * TODO(phase 3): move keys + counters to a KV store (Vercel KV / Upstash Redis): `INCR store:<name>:<yyyy-mm>`
 * with an expiry, and the same for the per-minute window. Later a `stores` table with the key hashed.
 */

const RESET_TIMEZONE = "Asia/Beirut"; // "next month" means the stores' next month, not UTC's

export type Store = { name: string; key: string; monthlyCap: number; perMinute: number };

const int = (v: string | undefined, fallback: number) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export function stores(): Store[] {
  const monthlyDefault = int(process.env.MONTHLY_CAP, 300);
  const perMinuteDefault = int(process.env.PER_MINUTE, 6);
  return (process.env.STORE_KEYS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [name, key, monthly, perMinute] = entry.split(":");
      return { name, key, monthlyCap: int(monthly, monthlyDefault), perMinute: int(perMinute, perMinuteDefault) };
    })
    .filter((s) => s.name && s.key);
}

/** The store behind an `X-Api-Key` header, or null. Compared in constant time so timing can't leak a key. */
export function storeFor(key: string | null): Store | null {
  if (!key) return null;
  return stores().find((s) => s.key.length === key.length && sameString(s.key, key)) ?? null;
}

function sameString(a: string, b: string): boolean {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// name → { month, used, recent start times }
const usage = new Map<string, { month: string; used: number; recent: number[] }>();

const monthKey = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: RESET_TIMEZONE, year: "numeric", month: "2-digit" }).format(now);

export type StoreAdmission =
  | { ok: true; used: number; cap: number; refund: () => void }
  | { ok: false; reason: "monthly_cap" | "slow_down" };

/** Reserve one generation for a store. Call `refund()` if it fails, so errors don't eat their budget. */
export function admitStore(store: Store, now = Date.now()): StoreAdmission {
  const month = monthKey(now);
  let u = usage.get(store.name);
  if (!u || u.month !== month) {
    u = { month, used: 0, recent: [] };
    usage.set(store.name, u);
  }
  if (u.used >= store.monthlyCap) return { ok: false, reason: "monthly_cap" };

  u.recent = u.recent.filter((t) => now - t < 60_000);
  if (u.recent.length >= store.perMinute) return { ok: false, reason: "slow_down" };
  u.recent.push(now);

  // Reserved up front, so two requests arriving together can't both take the last slot.
  u.used++;
  const reserved = u;
  let refunded = false;
  return {
    ok: true,
    used: u.used,
    cap: store.monthlyCap,
    refund: () => {
      if (refunded) return;
      refunded = true;
      if (usage.get(store.name) === reserved && reserved.used > 0) reserved.used--;
    },
  };
}

/** For the health/usage log only. */
export function usedThisMonth(store: Store, now = Date.now()): number {
  const u = usage.get(store.name);
  return u && u.month === monthKey(now) ? u.used : 0;
}
