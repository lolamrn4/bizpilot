"use client";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n";
import { formatMoney } from "@/lib/money";
import type { PublicShop } from "@/lib/shop";

type Done = { ref: string; total: number; currency: string; items: { name: string; qty: number; price: number }[]; whatsapp: string; title: string };

export function PublicShopClient({ shop, slug }: { shop: PublicShop; slug: string }) {
  const { d, lang } = useI18n();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<(Done & { name: string; phone: string; district: string; note: string }) | null>(null);
  const lines = useMemo(() => shop.products.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] })), [cart, shop.products]);
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const money = (n: number) => formatMoney(n, shop.currency, lang);
  const add = (id: string, n: number) => setCart((c) => { const v = Math.max(0, Math.min(99, (c[id] ?? 0) + n)); const x = { ...c }; if (v) x[id] = v; else delete x[id]; return x; });

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? ""), phone = String(f.get("phone") ?? ""), district = String(f.get("district") ?? ""), note = String(f.get("note") ?? "");
    setBusy(true); setErr(null);
    const { data, error } = await createClient().rpc("place_order", { p_slug: slug, p_name: name, p_phone: phone, p_district: district, p_note: note, p_items: lines.map((l) => ({ id: l.id, qty: l.qty })) });
    setBusy(false);
    if (error || !data) { setErr(String(error?.message).includes("ORDER_RATE") ? d.shop.pubRate : d.shop.pubError); return; }
    setDone({ ...(data as Done), name, phone, district, note });
    setCart({});
  }

  const waLink = (o: NonNullable<typeof done>) => {
    const t = [fmt(d.shop.waOrder, { shop: o.title, ref: o.ref }), ...o.items.map((i) => `• ${i.qty} × ${i.name} (${money(i.qty * i.price)})`), `${d.shop.pubTotal} : ${money(o.total)}`, `${d.shop.waName} : ${o.name}`, `${d.shop.waPhone} : ${o.phone}`, `${d.shop.waDistrict} : ${o.district}`, o.note ? `${d.shop.waNote} : ${o.note}` : ""].filter(Boolean).join("\n");
    return `https://wa.me/${o.whatsapp}?text=${encodeURIComponent(t)}`;
  };

  if (done) return (
    <div className="mx-4 mt-6 space-y-4 rounded-3xl bg-white p-6 text-center shadow">
      <p className="text-4xl">🎉</p>
      <p className="font-bold">{fmt(d.shop.pubDone, { ref: done.ref })}</p>
      <a className="btn-primary inline-flex" style={{ background: "#1FA855" }} href={waLink(done)} target="_blank" rel="noopener">{d.shop.pubWa}</a>
      <p className="text-xs text-ink-500">{d.shop.pubPayNote}</p>
    </div>
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
        {shop.products.map((p) => (
          <div key={p.id} className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.photo ? <img src={p.photo} alt={p.name} loading="lazy" className="aspect-square w-full object-cover" /> : <div className="flex aspect-square items-center justify-center bg-ink-50 text-3xl">🛍️</div>}
            <div className="flex flex-1 flex-col p-3">
              <p className="font-semibold leading-tight">{p.name}</p>
              {p.description && <p className="mt-1 line-clamp-2 text-xs text-ink-500">{p.description}</p>}
              <p className="mt-1 font-bold" style={{ color: shop.color }}>{money(p.price)}</p>
              {!p.available ? <span className="mt-auto pt-2 text-xs text-ink-400">{d.shop.pubOut}</span> : cart[p.id] ? (
                <div className="mt-auto flex items-center justify-between pt-2"><button className="size-9 rounded-full bg-ink-100 text-lg" onClick={() => add(p.id, -1)} aria-label="-">−</button><b>{cart[p.id]}</b><button className="size-9 rounded-full text-lg text-white" style={{ background: shop.color }} onClick={() => add(p.id, 1)} aria-label="+">+</button></div>
              ) : <button className="mt-auto rounded-full py-2 text-sm font-bold text-white" style={{ background: shop.color }} onClick={() => add(p.id, 1)}>{d.shop.pubAdd}</button>}
            </div>
          </div>
        ))}
      </div>
      {count > 0 && !open && (
        <div className="fixed inset-x-0 bottom-0 p-4"><button className="mx-auto flex w-full max-w-md items-center justify-between rounded-full px-6 py-4 font-bold text-white shadow-lg" style={{ background: shop.color }} onClick={() => setOpen(true)}><span>{d.shop.pubOrder} ({count})</span><span>{money(total)}</span></button></div>
      )}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <form onSubmit={send} className="max-h-[92vh] w-full space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5">
            <h2 className="text-lg font-bold">{d.shop.pubCart}</h2>
            {lines.length === 0 ? <p className="text-sm text-ink-600">{d.shop.pubEmpty}</p> : <ul className="space-y-1 text-sm">{lines.map((l) => <li key={l.id} className="flex justify-between"><span>{l.qty} × {l.name}</span><span>{money(l.qty * l.price)}</span></li>)}</ul>}
            <p className="flex justify-between border-t pt-2 font-bold"><span>{d.shop.pubTotal}</span><span>{money(total)}</span></p>
            <input className="input" name="name" required maxLength={80} placeholder={d.shop.pubName} autoComplete="name" />
            <input className="input" name="phone" required maxLength={20} inputMode="tel" placeholder={d.shop.pubPhone} autoComplete="tel" />
            <input className="input" name="district" required maxLength={120} placeholder={d.shop.pubDistrict} />
            <input className="input" name="note" maxLength={300} placeholder={d.shop.pubNote} />
            {err && <p className="alert-error" role="alert">{err}</p>}
            <p className="text-xs text-ink-500">{d.shop.pubPayNote}</p>
            <button className="w-full rounded-full py-4 font-bold text-white disabled:opacity-60" style={{ background: shop.color }} disabled={busy || !lines.length}>{busy ? d.shop.pubSending : d.shop.pubSend}</button>
          </form>
        </div>
      )}
    </>
  );
}
