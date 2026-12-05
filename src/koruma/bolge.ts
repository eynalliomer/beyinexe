import { posix } from "node:path";
import type { Ayar } from "../kasa/ayar.ts";

export type Islem = "olustur" | "degistir" | "ekle" | "sil";

export class BolgeIhlali extends Error {}

/** Kasa içi göreli yolu tek biçime indirir (NFC, `/`); kasadan çıkan yolu reddeder. */
export function yolNormal(goreli: string): string {
  const ham = goreli.normalize("NFC").replace(/\\/g, "/");
  if (ham.startsWith("/") || /^[A-Za-z]:/.test(ham)) throw new BolgeIhlali(`kasa dışı yol: ${goreli}`);
  const n = posix.normalize(ham).replace(/^\.\//, "").replace(/\/$/, "");
  if (n === "." || n === ".." || n.startsWith("../")) throw new BolgeIhlali(`kasa dışı yol: ${goreli}`);
  return n;
}

const altinda = (yol: string, bolge: string) => yol === bolge || yol.startsWith(bolge + "/");

export function bolgeDenetle(ayar: Ayar, goreli: string, islem: Islem, varMi: boolean): void {
  const yol = yolNormal(goreli);
  const icinde = (liste: string[]) => liste.some((b) => altinda(yol, yolNormal(b)));

  if (icinde(ayar.yasak.yazilamaz)) throw new BolgeIhlali(`yazılamaz bölge: ${yol}`);
  if (islem === "sil" && icinde(ayar.yasak.silinemez)) throw new BolgeIhlali(`silinemez bölge: ${yol}`);
  if (icinde(ayar.yasak.yalnizEkleme)) {
    const indexMi = posix.basename(yol) === "INDEX.md";
    const serbest = (islem === "olustur" && !varMi) || (islem === "ekle" && indexMi && varMi);
    if (!serbest) throw new BolgeIhlali(`yalnız-ekleme bölgesi (${islem}): ${yol}`);
  }
}
