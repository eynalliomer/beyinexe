import { readFileSync } from "node:fs";
import { isAbsolute, join, normalize } from "node:path";

export const MOTOR_SEMA = 1;
export const AYAR_YOLU = "beyinexe.json";

const ROLLER = ["hafiza", "kararlar", "projeler", "oturumlar", "ham"] as const;
const YASAK_LISTELERI = ["yazilamaz", "yalnizEkleme", "silinemez"] as const;

export interface Ayar {
  sema: number;
  roller: Record<(typeof ROLLER)[number], string>;
  yasak: Record<(typeof YASAK_LISTELERI)[number], string[]>;
  repolar: Record<string, string>; // repo klasör adı → proje adı
  saatDilimi?: string; // IANA adı (ör. "Europe/Berlin"); yoksa sistemin saat dilimi
  esitleme?: boolean; // true: oturum başında uzaktan çek, sonunda gönder (origin gerekir)
  onBilgi?: OnBilgi; // motorun yazdığı notların front matter'ı (kasanın kendi kurallarına uymak için)
  otomatikCommitler?: string[]; // otomatik yedek/eşitleme commit'lerinin başlık ön ekleri (ör. "Eşitleme:"); iş commit'i sayılmaz
}

export interface OnBilgi {
  yazar?: string; // "author" alanı; varsayılan "beyinexe"
  oturumTuru?: string; // oturum kaydının "type" alanı; varsayılan "oturum"
}

/** Front matter'a tek satır, tırnaksız yazılabilecek kısa değer. */
const ON_BILGI_DEGERI = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/;

export const yazarAdi = (a: Ayar): string => a.onBilgi?.yazar ?? "beyinexe";
export const oturumTuru = (a: Ayar): string => a.onBilgi?.oturumTuru ?? "oturum";
/** İş sayılmayan commit başlığı ön ekleri: motorun kendi commit'leri + kasanın otomatik commit'leri. */
export const otomatikOnEkler = (a: Ayar): string[] => ["beyinexe:", ...(a.otomatikCommitler ?? [])];

export interface AyarSonucu {
  ayar: Ayar;
  yalnizOku: boolean;
}

export class AyarHatasi extends Error {}

export function ayarOku(kasaKoku: string): AyarSonucu {
  let ham: unknown;
  try {
    ham = JSON.parse(readFileSync(join(kasaKoku, AYAR_YOLU), "utf8"));
  } catch (e) {
    throw new AyarHatasi(`ayar okunamadı: ${AYAR_YOLU} (${(e as Error).message})`);
  }
  const a = ham as Partial<Ayar>;
  if (typeof a.sema !== "number") throw new AyarHatasi("ayar: 'sema' sayı olmalı");
  for (const rol of ROLLER) {
    const yol = a.roller?.[rol];
    if (typeof yol !== "string" || !goreliMi(yol)) throw new AyarHatasi(`ayar: roller.${rol} kasa içinde göreli bir yol olmalı`);
  }
  for (const liste of YASAK_LISTELERI) {
    const l = a.yasak?.[liste];
    if (!Array.isArray(l) || !l.every((y) => typeof y === "string" && goreliMi(y))) {
      throw new AyarHatasi(`ayar: yasak.${liste} kasa içinde göreli yollar listesi olmalı`);
    }
  }
  if (!a.repolar || typeof a.repolar !== "object" || Array.isArray(a.repolar)) {
    throw new AyarHatasi("ayar: 'repolar' nesne olmalı");
  }
  if (a.esitleme !== undefined && typeof a.esitleme !== "boolean") throw new AyarHatasi("ayar: esitleme true/false olmalı");
  if (a.onBilgi !== undefined) {
    const o = a.onBilgi as unknown;
    if (!o || typeof o !== "object" || Array.isArray(o)) throw new AyarHatasi("ayar: onBilgi nesne olmalı");
    for (const alan of ["yazar", "oturumTuru"] as const) {
      const d = (o as Record<string, unknown>)[alan];
      if (d !== undefined && (typeof d !== "string" || !ON_BILGI_DEGERI.test(d))) {
        throw new AyarHatasi(`ayar: onBilgi.${alan} harf/rakamla başlayan, boşluksuz kısa bir değer olmalı (ör. "claude")`);
      }
    }
  }
  if (a.otomatikCommitler !== undefined) {
    const l = a.otomatikCommitler as unknown;
    if (!Array.isArray(l) || !l.every((o) => typeof o === "string" && o.trim().length > 0)) {
      throw new AyarHatasi('ayar: otomatikCommitler boş olmayan metinlerden oluşan bir liste olmalı (ör. ["Eşitleme:"])');
    }
  }
  if (a.saatDilimi !== undefined) {
    try { new Intl.DateTimeFormat("en", { timeZone: a.saatDilimi }); } catch { throw new AyarHatasi(`ayar: saatDilimi geçersiz: ${a.saatDilimi}`); }
  }
  return { ayar: a as Ayar, yalnizOku: a.sema > MOTOR_SEMA };
}

function goreliMi(yol: string): boolean {
  if (yol.length === 0 || isAbsolute(yol) || /^[A-Za-z]:/.test(yol)) return false;
  const n = normalize(yol).replace(/\\/g, "/");
  return n !== ".." && !n.startsWith("../");
}
