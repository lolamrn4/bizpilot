/** Boutique en ligne : outils partagés (logo, adresse, liens). Aucune donnée privée ici. */
import { SUPABASE_URL } from "@/lib/env";

export type LogoCfg = { text?: string; icon?: string; font?: string; shape?: string; color?: string; fg?: string };
export type ShopProduct = { id: string; name: string; price: number; photo: string | null; description: string; category: string; available: boolean };
export type PublicShop = { slug: string; title: string; tagline: string; city: string; color: string; logo: LogoCfg; delivery_note: string; currency: string; products: ShopProduct[] };

export const LOGO_ICONS: Record<string, string> = {
  none: "",
  bag: "M6 7h12l1 13H5zM9 7a3 3 0 0 1 6 0",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  crown: "M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z",
  leaf: "M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7",
  dress: "M9 3h6l-1 4 4 13H6l4-13z",
  shoe: "M3 15c4 0 6-3 7-6l5 3c2 1 6 1 6 4v2H3z",
  cake: "M4 12h16v8H4zM4 15c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 4 0M12 7v5M12 4v1",
  phone: "M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
};
export const LOGO_FONTS: Record<string, string> = {
  moderne: "'Plus Jakarta Sans', system-ui, sans-serif",
  elegant: "Georgia, 'Times New Roman', serif",
  gras: "Impact, 'Arial Black', sans-serif",
  manuscrit: "'Brush Script MT', 'Segoe Script', cursive",
};
export const LOGO_SHAPES = ["rond", "arrondi", "carre"] as const;
const HEX = /^#[0-9a-fA-F]{6}$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Nettoie une configuration de logo venant d'un formulaire (valeurs fermées uniquement). */
export function cleanLogo(raw: Partial<LogoCfg>, fallbackText: string): LogoCfg {
  const text = String(raw.text ?? "").trim().slice(0, 14) || initials(fallbackText);
  return {
    text,
    icon: raw.icon && raw.icon in LOGO_ICONS ? raw.icon : "none",
    font: raw.font && raw.font in LOGO_FONTS ? raw.font : "moderne",
    shape: (LOGO_SHAPES as readonly string[]).includes(String(raw.shape)) ? String(raw.shape) : "arrondi",
    color: HEX.test(String(raw.color)) ? String(raw.color) : "#c92c6b",
    fg: HEX.test(String(raw.fg)) ? String(raw.fg) : "#ffffff",
  };
}
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase() || "B";

/** Logo en SVG construit uniquement à partir de valeurs contrôlées (texte échappé). */
export function logoSvg(cfg: LogoCfg, size = 256) {
  const c = cleanLogo(cfg, cfg.text ?? "B");
  const r = c.shape === "rond" ? 128 : c.shape === "carre" ? 10 : 56;
  const icon = LOGO_ICONS[c.icon ?? "none"];
  const t = esc(c.text ?? "");
  const fs = t.length <= 2 ? 104 : t.length <= 5 ? 64 : t.length <= 9 ? 40 : 30;
  const textY = icon ? 196 : 128 + fs * 0.35;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${size}" height="${size}"><rect width="256" height="256" rx="${r}" fill="${c.color}"/>` +
    (icon ? `<g transform="translate(78 26) scale(4.2)" fill="none" stroke="${c.fg}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}"/></g>` : "") +
    `<text x="128" y="${textY}" text-anchor="middle" font-family="${esc(LOGO_FONTS[c.font ?? "moderne"])}" font-weight="800" font-size="${icon ? Math.min(fs, 38) : fs}" fill="${c.fg}">${t}</text></svg>`;
}

export const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const photoUrl = (path: string | null) => (path ? `${SUPABASE_URL}/storage/v1/object/public/shop/${path.split("/").map(encodeURIComponent).join("/")}` : null);
export const waNumber = (s: string) => s.replace(/[^0-9]/g, "");
