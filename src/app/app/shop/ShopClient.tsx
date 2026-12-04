"use client";
import { useActionState, useMemo, useRef, useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/forms";
import { LOGO_FONTS, LOGO_ICONS, LOGO_SHAPES, logoSvg, photoUrl, type LogoCfg } from "@/lib/shop";
import { saveShopAction, toggleShopProductAction, setShopPhotoAction, setShopDescriptionAction, orderStatusAction, recordOrderSaleAction } from "./actions";

type Initial = { title: string; slug: string; tagline: string; whatsapp: string; city: string; delivery_note: string; color: string; published: boolean; logo: LogoCfg };

export function ShopSettings({ initial }: { initial: Initial }) {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(saveShopAction, undefined);
  const [logo, setLogo] = useState<LogoCfg>(initial.logo);
  const [color, setColor] = useState(initial.color);
  const svg = useMemo(() => logoSvg({ ...logo, color }, 160), [logo, color]);
  const set = (k: keyof LogoCfg) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setLogo((l) => ({ ...l, [k]: e.target.value }));
  function download() {
    const img = new Image();
    img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 1024; c.getContext("2d")!.drawImage(img, 0, 0, 1024, 1024); const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "logo.png"; a.click(); };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(logoSvg({ ...logo, color }, 1024));
  }
  return (
    <ActionForm action={action} pending={pending} className="card space-y-4 p-5">
      <h2 className="text-lg font-bold">{d.shop.step1}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={d.shop.shopName}><input className="input" name="title" defaultValue={initial.title} maxLength={80} required /></Field>
        <Field label={d.shop.slug} hint={d.shop.slugHint}><input className="input" name="slug" defaultValue={initial.slug} maxLength={40} pattern="[a-z0-9-]{3,40}" required /></Field>
        <Field label={d.shop.whatsapp} hint={d.shop.whatsappHint}><input className="input" name="whatsapp" inputMode="tel" defaultValue={initial.whatsapp} required /></Field>
        <Field label={d.shop.city} optional><input className="input" name="city" defaultValue={initial.city} maxLength={80} /></Field>
        <Field label={d.shop.tagline} optional><input className="input" name="tagline" defaultValue={initial.tagline} maxLength={160} placeholder={d.shop.taglinePh} /></Field>
        <Field label={d.shop.deliveryNote} optional><input className="input" name="delivery_note" defaultValue={initial.delivery_note} maxLength={200} placeholder={d.shop.deliveryPh} /></Field>
      </div>
      <div className="rounded-2xl border border-ink-100 p-4">
        <h3 className="font-bold">{d.shop.logoTitle}</h3>
        <p className="mb-3 text-sm text-ink-600">{d.shop.logoIntro}</p>
        <div className="flex flex-wrap items-start gap-4">
          <div className="shrink-0" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <Field label={d.shop.logoText}><input className="input" name="logo_text" value={logo.text ?? ""} maxLength={14} onChange={set("text")} /></Field>
            <Field label={d.shop.color}><input className="input h-11" type="color" name="color" value={color} onChange={(e) => setColor(e.target.value)} /></Field>
            <Field label={d.shop.logoIcon}>
              <select className="input" name="logo_icon" value={logo.icon} onChange={set("icon")}>{Object.keys(LOGO_ICONS).map((k) => <option key={k} value={k}>{k === "none" ? d.shop.noIcon : k}</option>)}</select>
            </Field>
            <Field label={d.shop.logoFont}>
              <select className="input" name="logo_font" value={logo.font} onChange={set("font")}>{Object.keys(LOGO_FONTS).map((k) => <option key={k} value={k}>{k}</option>)}</select>
            </Field>
            <Field label={d.shop.logoShape}>
              <select className="input" name="logo_shape" value={logo.shape} onChange={set("shape")}>{LOGO_SHAPES.map((k) => <option key={k} value={k}>{k}</option>)}</select>
            </Field>
            <input type="hidden" name="logo_fg" value={logo.fg ?? "#ffffff"} />
            <button type="button" className="btn-secondary self-end" onClick={download}>{d.shop.logoDownload}</button>
          </div>
        </div>
      </div>
      <label className="flex items-center gap-2 font-medium"><input type="checkbox" name="published" defaultChecked={initial.published} className="size-5 accent-brand-600" />{d.shop.published}</label>
      <FormMessage state={state} />
      <SubmitButton>{d.shop.save}</SubmitButton>
    </ActionForm>
  );
}

export function ShopShare({ slug, published, title }: { slug: string; published: boolean; title: string }) {
  const { d } = useI18n();
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? `${window.location.origin}/s/${slug}` : `/s/${slug}`;
  return (
    <div className="card space-y-3 p-5">
      <h2 className="text-lg font-bold">{d.shop.step3}</h2>
      {!published && <p className="alert-warn">{d.shop.notPublished}</p>}
      <p className="break-all rounded-xl bg-ink-50 px-3 py-2 font-mono text-sm">{url}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={() => navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>{copied ? d.shop.copied : d.shop.copy}</button>
        <a className="btn-secondary" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`${title} · ${d.shop.shareText} ${url}`)}`}>{d.shop.shareWa}</a>
        <a className="btn-secondary" target="_blank" rel="noopener" href={`/s/${slug}`}>{d.shop.open}</a>
      </div>
    </div>
  );
}

type P = { id: string; name: string; sale_price: number; currency: string; stock_quantity: number; shop_visible: boolean; shop_photo: string | null; shop_description: string };

/** Réduit la photo dans le téléphone avant l'envoi (≈ 900 px, JPEG) : chargement rapide même avec une petite connexion. */
function compress(file: File): Promise<Blob> {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => {
      const m = 900, s = Math.min(1, m / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? ok(b) : ko(new Error("blob"))), "image/jpeg", 0.82);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => ko(new Error("img"));
    img.src = URL.createObjectURL(file);
  });
}

function ProductRow({ p, businessId }: { p: P; businessId: string }) {
  const { d, lang } = useI18n();
  const [vis, setVis] = useState(p.shop_visible);
  const [photo, setPhoto] = useState(p.shop_photo);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  async function onFile(f: File | undefined) {
    if (!f) return;
    setErr(null); setBusy(true);
    try {
      const blob = await compress(f);
      const path = `${businessId}/${p.id}-${Date.now()}.jpg`;
      const up = await createClient().storage.from("shop").upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (up.error) throw up.error;
      const r = await setShopPhotoAction(p.id, path);
      if (r.error) throw new Error(r.error);
      setPhoto(path);
    } catch { setErr(d.shop.photoError); }
    setBusy(false);
  }
  return (
    <div className="flex gap-3 px-4 py-3">
      <button type="button" className="size-20 shrink-0 overflow-hidden rounded-xl bg-ink-100 text-xs text-ink-500" onClick={() => input.current?.click()} aria-label={photo ? d.shop.changePhoto : d.shop.addPhoto}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo ? <img src={photoUrl(photo)!} alt="" className="size-full object-cover" /> : busy ? "…" : "+ 📷"}
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><p className="truncate font-semibold">{p.name}</p><p className="text-xs text-ink-500">{formatMoney(p.sale_price, p.currency, lang)} · stock {p.stock_quantity}</p></div>
          <label className="flex shrink-0 items-center gap-1.5 text-sm font-medium">
            <input type="checkbox" className="size-5 accent-brand-600" checked={vis} onChange={(e) => { const v = e.target.checked; setVis(v); setErr(null); start(async () => { const r = await toggleShopProductAction(p.id, v); if (r.error) { setVis(!v); setErr(r.error); } }); }} />
            {d.shop.show}
          </label>
        </div>
        <input className="input mt-2 py-1.5 text-sm" defaultValue={p.shop_description} maxLength={300} placeholder={d.shop.description} onBlur={(e) => { if (e.target.value !== p.shop_description) setShopDescriptionAction(p.id, e.target.value); }} />
        {busy && <p className="text-xs text-ink-500">{d.shop.photoUploading}</p>}
        {err && <p className="text-xs text-red-600" role="alert">{err}</p>}
      </div>
    </div>
  );
}

export function ShopProducts({ products, businessId, free }: { products: P[]; businessId: string; free: boolean }) {
  const { d } = useI18n();
  return (
    <div className="card">
      <div className="p-5 pb-2">
        <h2 className="text-lg font-bold">{d.shop.step2}</h2>
        <p className="text-sm text-ink-600">{d.shop.articlesIntro}</p>
        {free && <p className="mt-2 text-xs text-ink-500">{d.shop.freeLimit}</p>}
      </div>
      {products.length === 0 ? <p className="p-5 text-sm text-ink-600">{d.shop.noProducts}</p> : <div className="divide-y divide-ink-100">{products.map((p) => <ProductRow key={p.id} p={p} businessId={businessId} />)}</div>}
    </div>
  );
}

type O = { id: string; ref: string; customer_name: string; phone: string; district: string; note: string; items: { name: string; qty: number; price: number }[]; total: number; currency: string; status: string; sale_recorded: boolean; created_at: string };

export function ShopOrders({ orders }: { orders: O[] }) {
  const { d, lang } = useI18n();
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const label = (s: string) => (d.shop as Record<string, string>)[`st_${s}`] ?? s;
  const run = (id: string, f: () => Promise<{ error?: string; ok?: string }>) => start(async () => { const r = await f(); setMsg((m) => ({ ...m, [id]: r.error ?? r.ok ?? "" })); });
  return (
    <div className="card">
      <h2 className="p-5 pb-2 text-lg font-bold">{d.shop.ordersTitle}</h2>
      {orders.length === 0 ? <p className="p-5 pt-0 text-sm text-ink-600">{d.shop.noOrders}</p> : (
        <div className="divide-y divide-ink-100">
          {orders.map((o) => (
            <div key={o.id} className="space-y-2 px-5 py-4">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-semibold">n° {o.ref} · {o.customer_name}</p><p className="text-xs text-ink-500">{new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(o.created_at))} · {d.shop.district} : {o.district}</p></div>
                <span className="badge bg-brand-50 text-brand-700">{label(o.status)}</span>
              </div>
              <ul className="text-sm text-ink-700">{o.items.map((it, i) => <li key={i}>{it.qty} × {it.name} — {formatMoney(it.qty * it.price, o.currency, lang)}</li>)}</ul>
              {o.note && <p className="text-sm italic text-ink-600">« {o.note} »</p>}
              <p className="font-bold">{d.shop.pubTotal} : {formatMoney(o.total, o.currency, lang)}</p>
              <div className="flex flex-wrap gap-2">
                <a className="btn-secondary" href={`tel:${o.phone.replace(/\s/g, "")}`}>{d.shop.call}</a>
                <a className="btn-secondary" target="_blank" rel="noopener" href={`https://wa.me/${o.phone.replace(/[^0-9]/g, "")}`}>{d.shop.writeWa}</a>
                {o.status === "new" && <button className="btn-secondary" disabled={pending} onClick={() => run(o.id, () => orderStatusAction(o.id, "confirmed"))}>{d.shop.confirm}</button>}
                {["new", "confirmed"].includes(o.status) && <button className="btn-secondary" disabled={pending} onClick={() => run(o.id, () => orderStatusAction(o.id, "delivered"))}>{d.shop.delivered}</button>}
                {o.status !== "cancelled" && !o.sale_recorded && <button className="btn-secondary" disabled={pending} onClick={() => run(o.id, () => orderStatusAction(o.id, "cancelled"))}>{d.shop.cancel}</button>}
                {!o.sale_recorded && o.status !== "cancelled" && <>
                  <button className="btn-primary" disabled={pending} onClick={() => run(o.id, () => recordOrderSaleAction(o.id, true))}>{d.shop.recordPaid}</button>
                  <button className="btn-secondary" disabled={pending} onClick={() => run(o.id, () => recordOrderSaleAction(o.id, false))}>{d.shop.recordCredit}</button>
                </>}
              </div>
              {(msg[o.id] || o.sale_recorded) && <p className="text-sm text-ink-600">{msg[o.id] || d.shop.recorded}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
