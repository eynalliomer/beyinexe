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
import { isCommitleri, otomatikOzet } from "./ozet.ts";

export interface KapanisIstegi {
  kok: string;
  kimlik: string;
  yapilan: string; // boşsa: önceki elle yazılmış özet korunur, o da yoksa commit'lerden otomatik özet
  kararlar: OturumKarari[]; // önceki kapanışların kararlarına eklenir
  takilan: string; // boşsa önceki değer korunur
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
  const kasaIci = ayniRepoMu(d.cwd, i.kok);
  const isDosyalari = fark.filter((f) => !motorDosyasiMi(f, ayar, kasaIci));

  // Kayıt her kapanışta baştan yazılır; boş bırakılan alanlar önceki kapanıştan taşınır (yalnız "siradaki" ile güncelleme).
  const onceki = d.sonKayit;
  let yapilan = i.yapilan.trim();
  let otomatik = false;
  if (!yapilan) {
    if (onceki && !onceki.otomatik) yapilan = onceki.yapilan;
    else {
      yapilan = otomatikOzet(isCommitleri(d.cwd, d.baslangicSha, ayar), isDosyalari);
      otomatik = true;
    }
  }
  const takilan = i.takilan.trim() || onceki?.takilan || "";
  const kararlar: OturumKarari[] = [...(onceki?.kararlar ?? [])];
  for (const k of i.kararlar) if (!kararlar.some((o) => o.karar === k.karar)) kararlar.push(k);

  const kayit: OturumKaydi = {
    kimlik: d.kimlik, baslangic: new Date(d.baslangic), makine: d.makine, istemci: d.istemci,
    proje: d.proje, dal: d.dal, baslangicSha: d.baslangicSha, bitisSha,
    yapilan, kararlar, takilan, siradaki: i.siradaki,
  };
  const istek = oturumKaydiIstegi(b, kayit);
  const s = kayitliYaz(b, istek, `beyinexe: oturum kaydı (${d.istemci}, ${d.proje ?? "genel"})`);
  // Kararlar oturum kaydının yanında kendi yerlerine de yazılır (proje kararı projeye, genel karar kararlar klasörüne);
  // aynı oturum tekrar kapatılırsa aynı karar ikinci kez yazılmaz.
  const yazilan = new Set(d.yazilanKararlar ?? []);
  for (const k of i.kararlar) {
    if (yazilan.has(k.karar)) continue;
    const kapsam = k.kapsam === "proje" && d.proje ? "proje" : "genel";
    kararYaz({ kok: i.kok, karar: k.karar, neden: k.neden, kapsam, proje: d.proje, golge: i.golge });
  }
  // Durum yeniden okunur: bu çağrı sürerken bir kanca (ör. durdurma sayacı) yazmış olabilir.
  durumYaz(i.kok, {
    ...(durumOku(i.kok, i.kimlik) ?? d),
    yazilanKararlar: [...new Set([...yazilan, ...i.kararlar.map((k) => k.karar)])],
    sonKayit: { yapilan, otomatik, takilan, kararlar },
    kayitFarki: isDosyalari.length,
  });

  const metin = [yapilan, takilan, i.siradaki, ...kararlar.flatMap((k) => [k.karar, k.neden])]
    .join("\n").toLocaleLowerCase("tr");
  const anilmayanlar = isDosyalari.filter((f) => {
    const ad = basename(f).replace(/\.[^.]+$/, "").toLocaleLowerCase("tr");
    return !metin.includes(ad) && !metin.includes(f.toLocaleLowerCase("tr"));
  });
  return { kayit: istek.goreli, sha: s.sha, golge: s.golge, anilmayanlar };
}
