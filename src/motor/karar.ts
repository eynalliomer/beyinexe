import { existsSync } from "node:fs";
import { ayarOku, yazarAdi } from "../kasa/ayar.ts";
import { gercekYol } from "../kasa/oku.ts";
import { kisaAd } from "../kasa/oturum-kaydi.ts";
import type { YazmaBaglami } from "../kasa/yaz.ts";
import { golgeYolu } from "../koruma/golge.ts";
import { kayitliYaz } from "../git/kayitli-yazma.ts";

export const PROJE_KARAR_DOSYASI = "process/kararlar.md";

export interface KararIstegi {
  kok: string;
  karar: string;
  neden: string;
  kapsam: "proje" | "genel";
  proje: string | null;
  golge: boolean;
  simdi?: Date;
}

export interface KararSonucu {
  dosya: string;
  shalar: string[];
  golge: boolean;
}

export class KararHatasi extends Error {}

const gunu = (d: Date, saatDilimi?: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: saatDilimi, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const tekSatir = (s: string) => s.replace(/\s+/g, " ").trim();
const kisa = (s: string) => (s.length > 60 ? s.slice(0, 59) + "…" : s);

export function kararYaz(i: KararIstegi): KararSonucu {
  const karar = tekSatir(i.karar);
  const neden = tekSatir(i.neden);
  if (!karar || !neden) throw new KararHatasi("karar ve neden boş olamaz");
  const { ayar, yalnizOku } = ayarOku(i.kok);
  const b: YazmaBaglami = { kok: i.kok, ayar, yalnizOku, golge: i.golge };
  const gun = gunu(i.simdi ?? new Date(), ayar.saatDilimi);
  const varMi = (goreli: string) => gercekYol(i.kok, goreli) !== null || (i.golge && existsSync(golgeYolu(i.kok, goreli)));
  const shalar: string[] = [];
  const kaydet = (r: { sha: string | null }) => { if (r.sha) shalar.push(r.sha); };

  if (i.kapsam === "genel") {
    const kok = `${gun}-${kisaAd(karar).slice(0, 60)}`;
    let ad = kok;
    for (let n = 2; varMi(`${ayar.roller.kararlar}/${ad}.md`); n++) ad = `${kok}-${n}`;
    const dosya = `${ayar.roller.kararlar}/${ad}.md`;
    kaydet(kayitliYaz(b, { goreli: dosya, islem: "olustur", icerik: kararMetni(karar, neden, gun, yazarAdi(ayar)) }, `beyinexe: karar — ${kisa(karar)}`));
    kaydet(kayitliYaz(b, { goreli: `${ayar.roller.kararlar}/INDEX.md`, islem: "ekle", icerik: `- [[${ad}]] — ${karar}` }, `beyinexe: karar indeksi — ${kisa(karar)}`));
    return { dosya, shalar, golge: i.golge };
  }

  if (!i.proje) throw new KararHatasi("proje kararı için aktif proje gerekli");
  const dosya = `${ayar.roller.projeler}/${i.proje}/${PROJE_KARAR_DOSYASI}`;
  if (!varMi(dosya)) {
    const bas = [
      "---",
      `title: ${JSON.stringify(`${i.proje} — kararlar`)}`,
      "type: decision",
      `created: ${gun}`,
      `updated: ${gun}`,
      `tags: [karar, ${JSON.stringify(i.proje)}]`,
      `author: ${yazarAdi(ayar)}`,
      "---",
      "",
      `# ${i.proje} — kararlar`,
      "",
      "Yalnız satır eklenir; eski satır değiştirilmez.",
      "",
    ].join("\n");
    kaydet(kayitliYaz(b, { goreli: dosya, islem: "olustur", icerik: bas }, `beyinexe: ${i.proje} karar günlüğü`));
  }
  kaydet(kayitliYaz(b, { goreli: dosya, islem: "ekle", icerik: `- ${gun} **${karar}**: ${neden}` }, `beyinexe: ${i.proje} kararı — ${kisa(karar)}`));
  return { dosya, shalar, golge: i.golge };
}

function kararMetni(karar: string, neden: string, gun: string, yazar: string): string {
  return [
    "---",
    `title: ${JSON.stringify(karar)}`,
    "type: decision",
    `created: ${gun}`,
    `updated: ${gun}`,
    "status: active",
    "tags: [karar]",
    `author: ${yazar}`,
    "---",
    "",
    `# ${karar}`,
    "",
    "## Neden",
    "",
    neden,
    "",
  ].join("\n");
}
