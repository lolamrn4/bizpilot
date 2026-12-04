import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/session";
import { createServiceClient } from "@/lib/supabase/admin";
import { mmConfigured, settlePending } from "@/lib/saspay";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Après le retour de SasPay : revérifie côté serveur les paiements en attente de l'utilisateur connecté. */
export async function POST() {
  const { user } = await getAppContext();
  if (!mmConfigured()) return NextResponse.json({ granted: 0 });
  const res = await settlePending(createServiceClient(), user.id);
  return NextResponse.json({ granted: res.filter((x) => x.result.startsWith("granted")).length }, { headers: { "cache-control": "no-store" } });
}
