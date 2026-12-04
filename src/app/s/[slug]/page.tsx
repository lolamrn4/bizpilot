import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/env";
import { getDict } from "@/i18n/server";
import { logoSvg, photoUrl, type PublicShop } from "@/lib/shop";
import { PublicShopClient } from "./PublicShopClient";

export const dynamic = "force-dynamic";

async function load(slug: string): Promise<PublicShop | null> {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data } = await sb.rpc("get_shop", { p_slug: slug });
  return (data as PublicShop) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await load((await params).slug);
  if (!s) return { title: "Boutique" };
  const first = s.products.find((p) => p.photo);
  return { title: s.title, description: s.tagline || s.title, openGraph: { title: s.title, description: s.tagline || s.title, images: first?.photo ? [photoUrl(first.photo)!] : [] }, robots: { index: true } };
}

export default async function PublicShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const [shop, { d }] = await Promise.all([load(slug), getDict()]);
  if (!shop) return <main className="mx-auto max-w-lg p-8 text-center text-ink-600">{d.shop.pubNotFound}</main>;
  return (
    <main className="mx-auto min-h-screen max-w-3xl pb-40" style={{ ["--shop" as string]: shop.color }}>
      <header className="px-5 pb-6 pt-8 text-center text-white" style={{ background: `linear-gradient(160deg, ${shop.color}, ${shop.color}cc)` }}>
        <div className="mx-auto mb-3 size-24 overflow-hidden rounded-3xl shadow-lg" aria-hidden dangerouslySetInnerHTML={{ __html: logoSvg(shop.logo, 96) }} />
        <h1 className="text-2xl font-extrabold">{shop.title}</h1>
        {shop.tagline && <p className="mt-1 opacity-90">{shop.tagline}</p>}
        {(shop.city || shop.delivery_note) && <p className="mt-2 text-sm opacity-90">{[shop.city, shop.delivery_note].filter(Boolean).join(" · ")}</p>}
      </header>
      <PublicShopClient shop={{ ...shop, products: shop.products.map((p) => ({ ...p, photo: photoUrl(p.photo) })) }} slug={slug} />
      <p className="mt-10 text-center text-xs text-ink-400"><Link href="/" className="underline">{d.shop.pubBy}</Link></p>
    </main>
  );
}
