import { basename } from "node:path";
import { ayarOku } from "../kasa/ayar.ts";
import { oturumKaydiIstegi, type OturumKarari, type OturumKaydi } from "../kasa/oturum-kaydi.ts";
import type { YazmaBaglami } from "../kasa/yaz.ts";
import { headSha, oturumFarki } from "../git/fark.ts";
import { kayitliYaz } from "../git/kayitli-yazma.ts";
import { ayniRepoMu } from "../git/kopya.ts";
import { durumOku, durumYaz } from "./yerel-durum.ts";
import { kararYaz } from "./karar.ts";
import { motorDosyasiMi } from "./motor-dosyasi.ts";

export interface KapanisIstegi {
  kok: string;
  kimlik: string;
  yapilan: string;
  kararlar: OturumKarari[];
  takilan: string;
  siradaki: string;
  golge: boolean;
}

export interface KapanisSonucu {
  kayit: string; // oturum kaydının kasa içi yolu
  sha: string | null; // gölgede null
  golge: boolean;
  anilmayanlar: string[]; // oturumda değişip kayıtta adı geçmeyen dosyalar (engelleyici değil)
}

export class OturumBulunamadi extends Error {}

export function oturumuKapat(i: KapanisIstegi): KapanisSonucu {
  const d = durumOku(i.kok, i.kimlik);
  if (!d) throw new OturumBulunamadi(`oturum bulunamadı: ${i.kimlik} (önce baglam_getir çağrılmalı)`);
  const { ayar, yalnizOku } = ayarOku(i.kok);
  const b: YazmaBaglami = { kok: i.kok, ayar, yalnizOku, golge: i.golge };

  let bitisSha: string | null = null;
  let fark: string[] = [];
  try {
    bitisSha = headSha(d.cwd);
    fark = oturumFarki(d.cwd, d.baslangicSha, new Date(d.baslangic));
  } catch { /* çalışma klasörü artık yok ya da git değil */ }

  const kayit: OturumKaydi = {
    kimlik: d.kimlik, baslangic: new Date(d.baslangic), makine: d.makine, istemci: d.istemci,
    proje: d.proje, dal: d.dal, baslangicSha: d.baslangicSha, bitisSha,
    yapilan: i.yapilan, kararlar: i.kararlar, takilan: i.takilan, siradaki: i.siradaki,
  };
  const istek = oturumKaydiIstegi(b, kayit);
  const s = kayitliYaz(b, istek, `beyinexe: oturum kaydı (${d.istemci}, ${d.proje ?? "genel"})`);
  // Kararlar oturum kaydının yanında kendi yerlerine de yazılır (proje kararı projeye, genel karar kararlar klasörüne);
  // aynı oturum tekrar kapatılırsa aynı karar ikinci kez yazılmaz.
  const onceki = new Set(d.yazilanKararlar ?? []);
  for (const k of i.kararlar) {
    if (onceki.has(k.karar)) continue;
    const kapsam = k.kapsam === "proje" && d.proje ? "proje" : "genel";
    kararYaz({ kok: i.kok, karar: k.karar, neden: k.neden, kapsam, proje: d.proje, golge: i.golge });
  }
  durumYaz(i.kok, { ...d, yazilanKararlar: [...new Set([...onceki, ...i.kararlar.map((k) => k.karar)])] });

  const metin = [i.yapilan, i.takilan, i.siradaki, ...i.kararlar.flatMap((k) => [k.karar, k.neden])]
    .join("\n").toLocaleLowerCase("tr");
  const kasaIci = ayniRepoMu(d.cwd, i.kok);
  const anilmayanlar = fark
    .filter((f) => !motorDosyasiMi(f, ayar, kasaIci))
    .filter((f) => {
      const ad = basename(f).replace(/\.[^.]+$/, "").toLocaleLowerCase("tr");
      return !metin.includes(ad) && !metin.includes(f.toLocaleLowerCase("tr"));
    });
  return { kayit: istek.goreli, sha: s.sha, golge: s.golge, anilmayanlar };
}
