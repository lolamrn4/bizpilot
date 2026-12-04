"use server";
import { revalidatePath } from "next/cache";
import { getAppContext } from "@/lib/session";
import { getDict } from "@/i18n/server";
import { errorMessage } from "@/lib/errors";
import { cleanLogo, SLUG_RE, waNumber } from "@/lib/shop";
import type { ActionState } from "@/components/forms";

const FREE_LIMIT = 5;

export async function saveShopAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, business, isManager } = await getAppContext();
  const { d } = await getDict();
  if (!isManager) return { error: d.errors.BP070 };
  const s = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const title = s("title", 80), slug = s("slug", 40).toLowerCase(), whatsapp = waNumber(s("whatsapp", 30));
  if (!title) return { error: d.errors.required };
  if (!SLUG_RE.test(slug)) return { error: d.shop.slugInvalid };
  if (!/^[0-9]{8,15}$/.test(whatsapp)) return { error: d.shop.whatsappInvalid };
  const color = /^#[0-9a-fA-F]{6}$/.test(s("color", 7)) ? s("color", 7) : "#c92c6b";
  const logo = cleanLogo({ text: s("logo_text", 14), icon: s("logo_icon", 20), font: s("logo_font", 20), shape: s("logo_shape", 20), color, fg: s("logo_fg", 7) }, title);
  const row = { business_id: business.id, title, slug, whatsapp, color, logo, tagline: s("tagline", 160), city: s("city", 80), delivery_note: s("delivery_note", 200), published: fd.get("published") === "on", updated_at: new Date().toISOString() };
  const { error } = await supabase.from("shops").upsert(row, { onConflict: "business_id" });
  if (error) return { error: error.code === "23505" ? d.shop.slugTaken : errorMessage(error, d) };
  revalidatePath("/app/shop");
  revalidatePath(`/s/${slug}`);
  return { ok: d.common.saved };
}

export async function toggleShopProductAction(productId: string, visible: boolean): Promise<{ error?: string }> {
  const { supabase, business, isManager, entitlements } = await getAppContext();
  const { d } = await getDict();
  if (!isManager) return { error: d.errors.BP070 };
  if (visible && entitlements.plan === "free") {
    const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("shop_visible", true);
    if ((count ?? 0) >= FREE_LIMIT) return { error: d.shop.freeLimit };
  }
  const { error } = await supabase.from("products").update({ shop_visible: visible }).eq("id", productId).eq("business_id", business.id);
  if (error) return { error: errorMessage(error, d) };
  revalidatePath("/app/shop");
  return {};
}

export async function setShopPhotoAction(productId: string, path: string | null): Promise<{ error?: string }> {
  const { supabase, business, isManager } = await getAppContext();
  const { d } = await getDict();
  if (!isManager) return { error: d.errors.BP070 };
  if (path !== null && !(path.startsWith(`${business.id}/`) && /^[0-9a-f-]{36}\/[0-9a-f-]{36}-\d+\.jpg$/.test(path))) return { error: d.shop.photoError };
  const { data: old } = await supabase.from("products").select("shop_photo").eq("id", productId).eq("business_id", business.id).maybeSingle();
  const { error } = await supabase.from("products").update({ shop_photo: path }).eq("id", productId).eq("business_id", business.id);
  if (error) return { error: errorMessage(error, d) };
  if (old?.shop_photo && old.shop_photo !== path) await supabase.storage.from("shop").remove([old.shop_photo]);
  revalidatePath("/app/shop");
  return {};
}

export async function setShopDescriptionAction(productId: string, text: string): Promise<{ error?: string }> {
  const { supabase, business, isManager } = await getAppContext();
  const { d } = await getDict();
  if (!isManager) return { error: d.errors.BP070 };
  const { error } = await supabase.from("products").update({ shop_description: text.trim().slice(0, 300) }).eq("id", productId).eq("business_id", business.id);
  return error ? { error: errorMessage(error, d) } : {};
}

export async function orderStatusAction(orderId: string, status: string): Promise<{ error?: string }> {
  const { supabase, business } = await getAppContext();
  const { d } = await getDict();
  if (!["new", "confirmed", "delivered", "cancelled"].includes(status)) return { error: d.common.unexpected };
  const { error } = await supabase.from("shop_orders").update({ status }).eq("id", orderId).eq("business_id", business.id);
  revalidatePath("/app/shop");
  return error ? { error: errorMessage(error, d) } : {};
}

/** Transforme une commande en ventes (une ligne par article) : le stock et le tableau de bord se mettent à jour. */
export async function recordOrderSaleAction(orderId: string, paid: boolean): Promise<{ error?: string; ok?: string }> {
  const { supabase, business } = await getAppContext();
  const { d } = await getDict();
  const { data: o } = await supabase.from("shop_orders").select("*").eq("id", orderId).eq("business_id", business.id).maybeSingle();
  if (!o) return { error: d.common.unexpected };
  if (o.sale_recorded) return { ok: d.shop.recorded };
  const today = new Date().toISOString().slice(0, 10);
  for (const it of (o.items as { product_id: string; name: string; qty: number; price: number }[])) {
    const total = Math.round(it.qty * it.price * 100) / 100;
    const { error } = await supabase.rpc("create_sale", {
      p_business: business.id, p_product: it.product_id, p_item_name: it.name, p_quantity: it.qty, p_unit_price: it.price,
      p_sale_date: today, p_customer: `${o.customer_name} (${o.phone})`.slice(0, 120), p_payment_method: "cash",
      p_amount_paid: paid ? total : 0, p_note: `Commande en ligne n° ${o.ref} · ${o.district}`.slice(0, 500),
    });
    if (error) return { error: errorMessage(error, d) };
  }
  await supabase.from("shop_orders").update({ sale_recorded: true, status: o.status === "new" ? "confirmed" : o.status }).eq("id", orderId);
  revalidatePath("/app", "layout");
  return { ok: d.shop.recorded };
}
