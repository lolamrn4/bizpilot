import { NextResponse, type NextRequest } from "next/server";
import { getAppContext } from "@/lib/session";
import { getDict } from "@/i18n/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { getDisplayPrices } from "@/lib/prices";
import { PAID_PLANS, type PaidPlan } from "@/lib/pricing";
import { mmConfigured, mmAmount, MM_CURRENCIES, MM_COUNTRY, saspay, unwrap, type MmCurrency } from "@/lib/saspay";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Crée une session de paiement Mobile Money (SasPay). Le montant est calculé ici, jamais envoyé par le navigateur. */
export async function POST(req: NextRequest) {
  const { supabase, user } = await getAppContext();
  const { d } = await getDict();
  if (!mmConfigured()) return NextResponse.json({ error: d.billing.mmUnavailable }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { plan?: string; months?: number; currency?: string };
  const plan = body.plan as PaidPlan, months = body.months === 12 ? 12 : body.months === 1 ? 1 : 0, currency = body.currency as MmCurrency;
  if (!PAID_PLANS.includes(plan) || !months || !MM_CURRENCIES.includes(currency)) return NextResponse.json({ error: d.billing.invalidPlan }, { status: 400 });

  const { data: billing } = await supabase.rpc("my_billing");
  const b = billing as { has_paddle: boolean; status: string; provider: string | null } | null;
  if (b?.has_paddle && ["active", "trialing", "past_due"].includes(b.status)) return NextResponse.json({ error: d.billing.mmHasCard }, { status: 409 });

  const grid = await getDisplayPrices(supabase);
  const monthly = grid[plan]?.[currency];
  if (!monthly || !Number.isFinite(monthly)) return NextResponse.json({ error: d.billing.mmUnavailable }, { status: 503 });
  const amount = mmAmount(Number(monthly), months as 1 | 12);

  const db = createServiceClient();
  const since = new Date(Date.now() - 864e5).toISOString();
  const { count } = await db.from("mm_sessions").select("session_id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if ((count ?? 0) >= 10) return NextResponse.json({ error: d.billing.mmTooMany }, { status: 429 });

  const origin = new URL(req.url).origin;
  const payload: Record<string, unknown> = {
    amount: amount.toFixed(2),
    currency,
    description: `Biz Pilot ${d.plans[plan]} · ${months === 12 ? "12" : "1"} ${months === 12 ? d.billing.mmMonthsShort : d.billing.mmMonthShort}`,
    customer_email: user.email,
    customer_name: String(user.user_metadata?.full_name || user.email?.split("@")[0] || "Biz Pilot").slice(0, 80),
    return_url: `${origin}/app/billing?mm=1`,
    metadata: { app: "bizpilot", user_id: user.id, plan, months },
  };
  if (MM_COUNTRY[currency]) payload.country = MM_COUNTRY[currency];
  const r = await saspay("/checkout-sessions/", { method: "POST", body: payload });
  const s = unwrap(r.json);
  if (!r.ok || !s.id || !s.checkout_url) {
    await db.from("error_logs").insert({ user_id: user.id, context: "billing:mm-checkout", message: `${r.status}: ${JSON.stringify(r.json).slice(0, 300)}` });
    return NextResponse.json({ error: d.billing.mmUnavailable }, { status: 502 });
  }
  const { error } = await db.from("mm_sessions").insert({ session_id: String(s.id), user_id: user.id, plan_code: plan, months, amount, currency });
  if (error) {
    await db.from("error_logs").insert({ user_id: user.id, context: "billing:mm-session", message: `${error.code}: ${error.message}`.slice(0, 300) });
    return NextResponse.json({ error: d.billing.mmUnavailable }, { status: 500 });
  }
  return NextResponse.json({ url: String(s.checkout_url) });
}
