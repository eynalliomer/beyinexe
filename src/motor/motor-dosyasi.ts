import type { Ayar } from "../kasa/ayar.ts";

/**
 * Motorun kendi ürettiği ya da istemcinin kendi aracı olan dosyalar. Bunlar oturumun "yaptığı iş" sayılmaz:
 * hatırlatma eşiğine, otomatik taslağa ve "kayıtta anılmayan dosya" denetimine girmez. Tek tanım burada.
 * Oturum kayıtları klasörü yalnız kasanın kendi kopyalarında anlamlıdır (`kasaIci`): oturum başka bir repoda
 * açıldıysa o reponun aynı adlı klasörü sıradan iş dosyasıdır.
 */
export function motorDosyasiMi(yol: string, ayar: Ayar, kasaIci: boolean): boolean {
  if (yol.startsWith(".claude/") || yol.startsWith(".beyinexe/")) return true;
  return kasaIci && yol.startsWith(ayar.roller.oturumlar + "/");
}
