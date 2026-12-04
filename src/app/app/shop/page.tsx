import { getAppContext } from "@/lib/session";
import { getDict } from "@/i18n/server";
import { cleanLogo, slugify, waNumber, type LogoCfg } from "@/lib/shop";
import { ShopSettings, ShopProducts, ShopShare, ShopOrders } from "./ShopClient";

export const dynamic = "force-dynamic";

export default async function ShopPage() {
  const { supabase, business, isManager, entitlements } = await getAppContext();
  const { d } = await getDict();
  const [{ data: shop }, { data: products }, { data: orders }] = await Promise.all([
    supabase.from("shops").select("*").eq("business_id", business.id).maybeSingle(),
    supabase.from("products").select("id,name,sale_price,currency,stock_quantity,shop_visible,shop_photo,shop_description").eq("business_id", business.id).eq("archived", false).order("name").limit(300),
    supabase.from("shop_orders").select("*").eq("business_id", business.id).order("created_at", { ascending: false }).limit(60),
  ]);
  const b = business as typeof business & { phone?: string };
  const initial = {
    title: shop?.title ?? business.name,
    slug: shop?.slug ?? slugify(business.name),
    tagline: shop?.tagline ?? "",
    whatsapp: shop?.whatsapp ?? waNumber(b.phone ?? ""),
    city: shop?.city ?? business.city ?? "",
    delivery_note: shop?.delivery_note ?? "",
    color: shop?.color ?? "#c92c6b",
    published: shop?.published ?? false,
    logo: cleanLogo((shop?.logo ?? {}) as LogoCfg, shop?.title ?? business.name),
  };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="h1">{d.shop.title}</h1>
        <p className="text-sm text-ink-600">{d.shop.intro}</p>
      </div>
      {isManager && <ShopSettings initial={initial} />}
      {shop && <ShopShare slug={shop.slug} published={shop.published} title={shop.title} />}
      {isManager && <ShopProducts businessId={business.id} products={products ?? []} free={entitlements.plan === "free"} />}
      <ShopOrders orders={orders ?? []} />
    </div>
  );
}
