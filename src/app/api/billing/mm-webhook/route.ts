import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { mmConfigured, settlePending, verifySaspaySignature } from "@/lib/saspay";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Webhook SasPay : signature vérifiée, puis chaque paiement est revérifié directement auprès de SasPay avant d'accorder la formule. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 512 * 1024) return NextResponse.json({ error: "too large" }, { status: 413 });
  // Appel non signé (test de SasPay à l'enregistrement, ou tiers) : on répond OK mais on n'agit pas.
  if (!mmConfigured() || !verifySaspaySignature(raw, req.headers.get("x-webhook-signature"), req.headers.get("x-webhook-timestamp"))) {
    console.warn("[mm-webhook] appel non signé ignoré");
    return NextResponse.json({ ok: true, ignored: "unsigned" });
  }
  let evt: { event?: string; data?: { id?: string } };
  try { evt = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid json" }, { status: 400 }); }
  const type = String(evt.event ?? req.headers.get("x-webhook-event") ?? "");
  const db = createServiceClient();
  await db.rpc("log_billing_event", { p_event_id: `saspay:${evt.data?.id ?? ""}:${type}`, p_event_type: `saspay.${type}`, p_occurred_at: new Date().toISOString(), p_data: { id: evt.data?.id ?? null } });
  if (type !== "transaction.success") return NextResponse.json({ ok: true, ignored: type });
  try {
    const res = await settlePending(db, null);
    return NextResponse.json({ ok: true, granted: res.filter((x) => x.result.startsWith("granted")).length });
  } catch (e) {
    console.error("[mm-webhook]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}

/** Vérification de disponibilité de l'adresse (aucune action) + état de configuration, sans jamais renvoyer de valeur. */
export async function GET() {
  const st = (n: string) => { const v = process.env[n] ?? ""; if (!v.trim()) return "absente"; return /^[\x21-\x7e]+$/.test(v.trim()) ? "ok" : "caractère invalide"; };
  return NextResponse.json({ ok: true, configured: mmConfigured(), cles: { SASPAY_SECRET_KEY: st("SASPAY_SECRET_KEY"), SASPAY_WEBHOOK_SECRET: st("SASPAY_WEBHOOK_SECRET"), SUPABASE_SERVICE_ROLE_KEY: st("SUPABASE_SERVICE_ROLE_KEY") } }, { headers: { "cache-control": "no-store" } });
}
