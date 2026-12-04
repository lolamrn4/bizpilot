import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/** SasPay (Mobile Money) : API serveur uniquement. La clé secrète ne quitte jamais le serveur. */
const API = "https://api.saspay.me/api/v1";
const key = (n: string) => (process.env[n] ?? "").trim();
export const mmConfigured = () => /^[\x21-\x7e]+$/.test(key("SASPAY_SECRET_KEY")) && /^[\x21-\x7e]+$/.test(key("SASPAY_WEBHOOK_SECRET")) && /^[\x21-\x7e]+$/.test(key("SUPABASE_SERVICE_ROLE_KEY"));
export const MM_CURRENCIES = ["GNF", "XOF"] as const;
export type MmCurrency = (typeof MM_CURRENCIES)[number];
export const MM_COUNTRY: Partial<Record<MmCurrency, string>> = { GNF: "GN" };
/** 12 mois = 10 mois payés. */
export const mmAmount = (monthly: number, months: 1 | 12) => Math.round(monthly * (months === 12 ? 10 : 1));

export async function saspay(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}) {
  const res = await fetch(API + path, {
    method: init.method ?? "GET",
    headers: { authorization: `Bearer ${key("SASPAY_SECRET_KEY")}`, "content-type": "application/json", accept: "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}
export const unwrap = (j: unknown): Record<string, unknown> => {
  const o = j as { data?: unknown } | null;
  return (o && typeof o === "object" && o.data && typeof o.data === "object" ? o.data : o ?? {}) as Record<string, unknown>;
};

/** X-Webhook-Signature = hex(HMAC-SHA256(secret, `${timestamp}.${corps brut}`)), fenêtre de 5 minutes. */
export function verifySaspaySignature(raw: string, sig: string | null, ts: string | null, now = Math.floor(Date.now() / 1000)) {
  const secret = key("SASPAY_WEBHOOK_SECRET");
  if (!sig || !ts || !secret || !/^\d+$/.test(ts) || Math.abs(now - Number(ts)) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex"));
  const got = Buffer.from(sig.trim().toLowerCase());
  return expected.length === got.length && timingSafeEqual(expected, got);
}

/** Revérifie auprès de SasPay les sessions en attente (3 derniers jours) et accorde la formule si le paiement est confirmé. */
export async function settlePending(db: SupabaseClient, userId: string | null) {
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  let q = db.from("mm_sessions").select("session_id").eq("status", "pending").gte("created_at", since).order("created_at", { ascending: false }).limit(30);
  if (userId) q = q.eq("user_id", userId);
  const { data } = await q;
  const out: { session_id: string; result: string }[] = [];
  for (const { session_id } of data ?? []) {
    const r = await saspay(`/checkout-sessions/${encodeURIComponent(session_id)}/status/`);
    const d = unwrap(r.json);
    const paid = r.ok && String(d.status).toUpperCase() === "PAID" && String(d.transaction_status).toUpperCase() === "SUCCESS";
    if (!paid) { out.push({ session_id, result: "not_paid" }); continue; }
    const { data: res, error } = await db.rpc("apply_mm_payment", { p_session: session_id, p_txn: String(d.transaction_id ?? "") });
    out.push({ session_id, result: error ? "error" : String(res) });
  }
  return out;
}
