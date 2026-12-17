import { existsSync } from "node:fs";
import { oturumTuru, yazarAdi, type Ayar } from "./ayar.ts";
import { gercekYol } from "./oku.ts";
import { yaz, type YazmaBaglami, type YazmaIstegi, type YazmaSonucu } from "./yaz.ts";
import { golgeYolu } from "../koruma/golge.ts";

export interface OturumKarari {
  karar: string;
  neden: string;
  kapsam: "proje" | "genel";
}

export interface OturumKaydi {
  kimlik: string;
  baslangic: Date;
  makine: string;
  istemci: string; // claude-code, codex, cursor, hermes, grok
  proje: string | null;
  dal: string | null;
  baslangicSha: string | null;
  bitisSha: string | null;
  yapilan: string;
  kararlar: OturumKarari[];
  takilan: string;
  siradaki: string;
}

function zaman(d: Date, saatDilimi?: string): { gun: string; ay: string; saat: string } {
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: saatDilimi, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(d); // "2026-12-04 21:05"
  const [gun, saat] = p.split(" ");
  return { gun, ay: gun.slice(0, 7), saat: saat.replace(":", "") };
}

const TR: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
export function kisaAd(s: string): string {
  return s.toLocaleLowerCase("tr").replace(/[çğıöşü]/g, (h) => TR[h])
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "makine";
}

export function kayitYolu(ayar: Ayar, k: OturumKaydi): string {
  const z = zaman(k.baslangic, ayar.saatDilimi);
  return `${ayar.roller.oturumlar}/${z.ay}/${z.gun}-${z.saat}-${kisaAd(k.makine)}-${k.kimlik.slice(0, 8)}.md`;
}

/** YAML güvenli tek satır değer: JSON dizesi geçerli bir YAML çift tırnaklı dizedir. */
const y = (v: string | null) => (v === null ? "" : JSON.stringify(v));
const bosIse = (s: string) => (s.trim() ? s.trim() : "—");

export function kayitMetni(k: OturumKaydi, guncelleme: Date = new Date(), saatDilimi?: string, onBilgi?: Ayar["onBilgi"]): string {
  const z = zaman(k.baslangic, saatDilimi);
  const ayarli = { onBilgi } as Ayar;
  const etiketler = ["oturum", ...(k.proje ? [k.proje] : [])];
  const kararlar = k.kararlar.length
    ? k.kararlar.map((c) => `- **${c.karar}** (${c.kapsam}): ${c.neden}`).join("\n")
    : "—";
  return [
    "---",
    `title: ${y(`Oturum — ${k.proje ?? "genel"} — ${z.gun} ${z.saat.slice(0, 2)}:${z.saat.slice(2)}`)}`,
    `type: ${oturumTuru(ayarli)}`,
    `created: ${z.gun}`,
    `updated: ${zaman(guncelleme, saatDilimi).gun}`,
    `tags: [${etiketler.map((e) => JSON.stringify(e)).join(", ")}]`,
    `author: ${yazarAdi(ayarli)}`,
    `oturum: ${y(k.kimlik)}`,
    `istemci: ${y(k.istemci)}`,
    `makine: ${y(k.makine)}`,
    `proje: ${y(k.proje)}`,
    `dal: ${y(k.dal)}`,
    `baslangic_sha: ${y(k.baslangicSha)}`,
    `bitis_sha: ${y(k.bitisSha)}`,
    "---",
    "",
    "## Ne yapıldı", "", bosIse(k.yapilan), "",
    "## Kararlar", "", kararlar, "",
    "## Nerede takıldı", "", bosIse(k.takilan), "",
    "## Sırada ne var", "", bosIse(k.siradaki), "",
  ].join("\n");
}

/** Oturum kaydının yazma isteği: yol ve (ilk kez mi, güncelleme mi) işlem. */
export function oturumKaydiIstegi(b: YazmaBaglami, k: OturumKaydi): YazmaIstegi {
  const goreli = kayitYolu(b.ayar, k);
  const varMi = gercekYol(b.kok, goreli) !== null || (b.golge && existsSync(golgeYolu(b.kok, goreli)));
  return { goreli, islem: varMi ? "degistir" : "olustur", icerik: kayitMetni(k, new Date(), b.ayar.saatDilimi, b.ayar.onBilgi) };
}

/** Oturum kaydını yazar; aynı kimlikle tekrar çağrılırsa aynı dosyanın tamamını günceller. */
export function oturumKaydiYaz(b: YazmaBaglami, k: OturumKaydi): YazmaSonucu {
  return yaz(b, oturumKaydiIstegi(b, k));
}
