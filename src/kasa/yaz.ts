import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { Ayar } from "./ayar.ts";
import { bicimBul, bicimUygula, govdeAl, satirEkle } from "./metin.ts";
import { gercekYol } from "./oku.ts";
import { bolgeDenetle, yolNormal } from "../koruma/bolge.ts";
import { sirYoksaGec } from "../koruma/sir.ts";
import { golgeYolu } from "../koruma/golge.ts";

export interface YazmaBaglami {
  kok: string;
  ayar: Ayar;
  yalnizOku: boolean;
  golge: boolean;
}

export interface YazmaIstegi {
  goreli: string;
  islem: "olustur" | "degistir" | "ekle"; // motor v1 dosya silmez
  icerik: string; // olustur/degistir: dosyanın tamamı · ekle: tek satır
}

export interface YazmaSonucu {
  goreli: string; // normalleşmiş
  tamYol: string; // yazılan gerçek ya da gölge yol
  golge: boolean;
}

export class YazmaReddedildi extends Error {}

/** Motorun kasaya yazabildiği TEK yol. Sıra: kip → yol → bölge → sır → hedef → biçim → güvenli yazma. */
export function yaz(b: YazmaBaglami, istek: YazmaIstegi): YazmaSonucu {
  if (b.yalnizOku) throw new YazmaReddedildi("kasa ayarı motordan yeni bir şemada: yalnız okuma kipi");
  const goreli = yolNormal(istek.goreli);
  const gercek = gercekYol(b.kok, goreli);
  // Gölge kipinde daha önce gölgeye yazılmış dosya da "var" sayılır (kontrol noktası güncellemesi, ezmeme kuralı).
  const golgeVar = b.golge && existsSync(golgeYolu(b.kok, goreli));
  const varMi = (gercek !== null && existsSync(gercek)) || golgeVar;
  bolgeDenetle(b.ayar, goreli, istek.islem, varMi);
  sirYoksaGec(istek.icerik);

  if (istek.islem === "olustur" && varMi) throw new YazmaReddedildi(`zaten var, ezilmez: ${goreli}`);
  if (istek.islem !== "olustur" && !varMi) throw new YazmaReddedildi(`dosya yok: ${goreli}`);

  const hedef = b.golge ? golgeYolu(b.kok, goreli) : (gercek ?? join(b.kok, goreli));
  // Gölgede önceki gölge yazması varsa onun üstüne kurulur; yoksa gerçek dosyanın son hali.
  const kaynak = b.golge && existsSync(hedef) ? hedef : gercek;
  const once = kaynak && existsSync(kaynak) ? readFileSync(kaynak, "utf8") : null;

  let yeni: string;
  if (istek.islem === "ekle") yeni = satirEkle(once ?? "", istek.icerik);
  else if (istek.islem === "degistir") yeni = bicimUygula(govdeAl(istek.icerik), bicimBul(once ?? ""));
  else yeni = istek.icerik;

  guvenliYaz(hedef, yeni);
  return { goreli, tamYol: hedef, golge: b.golge };
}

/** Aynı klasörde geçici dosya + yeniden adlandırma: yarım yazılmış dosya hiçbir an görünmez. */
function guvenliYaz(hedef: string, icerik: string): void {
  mkdirSync(dirname(hedef), { recursive: true });
  const gecici = join(dirname(hedef), `.${basename(hedef)}.motor-${process.pid}-${Date.now()}.tmp`);
  try {
    writeFileSync(gecici, icerik);
    renameSync(gecici, hedef);
  } catch (e) {
    rmSync(gecici, { force: true });
    throw e;
  }
}
