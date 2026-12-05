import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, normalize } from "node:path";
import type { Ayar } from "./ayar.ts";
import { notAyristir, type Not } from "./onbilgi.ts";

export class NotBulunamadi extends Error {}

export interface Proje {
  ad: string;
  durum: string | null;
  repo: string | null;
}

const nfc = (s: string) => s.normalize("NFC");

/**
 * Kasa içi göreli yolu diskteki gerçek yola çevirir. exFAT/macOS'ta ad diskte NFD olabilir;
 * her parça önce doğrudan, olmazsa dizindeki NFC karşılığıyla eşlenir.
 */
export function gercekYol(kok: string, goreli: string): string | null {
  const n = normalize(goreli).replace(/\\/g, "/");
  if (n === ".." || n.startsWith("../") || n.startsWith("/")) return null;
  let yol = kok;
  for (const parca of n.split("/").filter(Boolean)) {
    const dogrudan = join(yol, parca);
    if (existsSync(dogrudan)) { yol = dogrudan; continue; }
    let girdiler: string[];
    try { girdiler = readdirSync(yol); } catch { return null; }
    const eslesen = girdiler.find((g) => !g.startsWith("._") && nfc(g) === nfc(parca));
    if (!eslesen) return null;
    yol = join(yol, eslesen);
  }
  return yol;
}

export function notOku(kok: string, goreli: string): Not {
  const yol = gercekYol(kok, goreli);
  if (!yol) throw new NotBulunamadi(`not bulunamadı: ${goreli}`);
  return notAyristir(readFileSync(yol, "utf8"));
}

export function projeleriListele(kok: string, ayar: Ayar): Proje[] {
  const dizin = gercekYol(kok, ayar.roller.projeler);
  if (!dizin) return [];
  return readdirSync(dizin, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith("."))
    .map((e) => {
      const ad = nfc(e.name);
      let onbilgi: Record<string, unknown> = {};
      try { onbilgi = notOku(kok, `${ayar.roller.projeler}/${ad}/INDEX.md`).onbilgi; } catch { /* INDEX yok */ }
      return {
        ad,
        durum: typeof onbilgi.status === "string" ? onbilgi.status : null,
        repo: typeof onbilgi.repo === "string" ? onbilgi.repo : null,
      };
    })
    .sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
}
