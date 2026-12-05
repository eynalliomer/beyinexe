import { relative } from "node:path";
import { yaz, type YazmaBaglami, type YazmaIstegi, type YazmaSonucu } from "../kasa/yaz.ts";
import { kilitAl } from "./kilit.ts";
import { yazmayiCommitle } from "./commit.ts";

export interface KayitliYazmaSonucu extends YazmaSonucu {
  sha: string | null; // gölgede null
}

/** Kilit al → tek yazma girişi → (gölge değilse) yalnız o dosyayı commit'le → kilidi her durumda bırak. */
export function kayitliYaz(b: YazmaBaglami, istek: YazmaIstegi, mesaj: string, kilitSuresiMs = 5000): KayitliYazmaSonucu {
  const birak = kilitAl(b.kok, kilitSuresiMs);
  try {
    const s = yaz(b, istek);
    if (s.golge) return { ...s, sha: null };
    const goreli = relative(b.kok, s.tamYol).split("\\").join("/");
    return { ...s, sha: yazmayiCommitle(b.kok, [goreli], mesaj) };
  } finally {
    birak();
  }
}
