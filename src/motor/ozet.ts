import { otomatikOnEkler, type Ayar } from "../kasa/ayar.ts";
import { oturumCommitMesajlari } from "../git/fark.ts";

/** Oturumun iş commit'lerinin başlıkları; git okunamazsa boş. */
export function isCommitleri(cwd: string, baslangicSha: string | null, ayar: Ayar): string[] {
  try {
    return oturumCommitMesajlari(cwd, baslangicSha, otomatikOnEkler(ayar));
  } catch {
    return [];
  }
}

/** " Commit'ler: a; b." cümlesi (başında boşlukla); commit yoksa boş. */
export function commitCumlesi(commitler: string[]): string {
  if (!commitler.length) return "";
  return ` Commit'ler: ${commitler.slice(0, 10).join("; ")}${commitler.length > 10 ? ` (+${commitler.length - 10})` : ""}.`;
}

export function dosyaListesi(dosyalar: string[]): string {
  return dosyalar.slice(0, 20).join(", ") + (dosyalar.length > 20 ? ` (+${dosyalar.length - 20})` : "");
}

/** Asistan "yapilan" vermediğinde kayda yazılan özet. */
export function otomatikOzet(commitler: string[], dosyalar: string[]): string {
  if (!commitler.length && !dosyalar.length) return "Otomatik özet: bu oturumda kayda değer bir değişiklik görülmedi.";
  const dosyaCumlesi = dosyalar.length ? ` Değişen dosyalar: ${dosyaListesi(dosyalar)}` : "";
  return `Otomatik özet (asistan özet yazmadı).${commitCumlesi(commitler)}${dosyaCumlesi}`;
}
