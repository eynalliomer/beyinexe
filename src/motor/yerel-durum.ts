import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Git dışı, makineye özel oturum durumu. Kasa içeriği değildir; silinirse yalnız açık oturumun farkı kaybolur. */
export const DURUM_DIZINI = ".beyinexe/oturumlar";

export interface OturumDurumu {
  kimlik: string;
  baslangic: string; // ISO
  istemci: string;
  makine: string;
  cwd: string;
  proje: string | null;
  dal: string | null;
  baslangicSha: string | null;
  istemciOturumu?: string | null; // Claude Code session_id gibi
  hatirlatma?: number; // bu oturumda verilen kapanış hatırlatması sayısı
  yazilanKararlar?: string[]; // bu oturumda karar dosyalarına yazılmış kararlar (tekrar yazılmasın)
  durdurma?: number; // Stop kancasının "önce kaydı yaz" diye durdurma sayısı (oturum başına en çok 1)
  kayitFarki?: number; // son oturum kaydı yazılırken değişmiş iş dosyası sayısı (kayıt eskidi mi ölçüsü)
  eskimeHatirlatma?: number; // "kaydı güncelle" hatırlatması sayısı
  sonKayit?: SonKayit; // son yazılan kaydın alanları: yeniden kapatmada boş bırakılanlar buradan korunur
}

export interface SonKayit {
  yapilan: string;
  otomatik: boolean; // "yapilan" motorun otomatik özeti miydi
  takilan: string;
  kararlar: Array<{ karar: string; neden: string; kapsam: "proje" | "genel" }>;
}

export class GecersizKimlik extends Error {}

const GECERLI_KIMLIK = /^[a-f0-9]{8,32}$/;

function yol(kok: string, kimlik: string): string {
  if (!GECERLI_KIMLIK.test(kimlik)) throw new GecersizKimlik(`geçersiz oturum kimliği: ${kimlik}`);
  return join(kok, DURUM_DIZINI, `${kimlik}.json`);
}

export function durumYaz(kok: string, d: OturumDurumu): void {
  const hedef = yol(kok, d.kimlik);
  mkdirSync(join(kok, DURUM_DIZINI), { recursive: true });
  const gecici = `${hedef}.${process.pid}.tmp`;
  writeFileSync(gecici, JSON.stringify(d, null, 2) + "\n");
  renameSync(gecici, hedef);
}

export function durumOku(kok: string, kimlik: string): OturumDurumu | null {
  const hedef = yol(kok, kimlik);
  try {
    return JSON.parse(readFileSync(hedef, "utf8")) as OturumDurumu;
  } catch {
    return null;
  }
}

/** İstemcinin kendi oturum kimliğine bağlı en yeni motor oturumu. */
export function istemciOturumuylaBul(kok: string, istemciOturumu: string): OturumDurumu | null {
  let adlar: string[];
  try {
    adlar = readdirSync(join(kok, DURUM_DIZINI)).filter((a) => a.endsWith(".json"));
  } catch {
    return null;
  }
  let en: OturumDurumu | null = null;
  for (const a of adlar) {
    try {
      const d = JSON.parse(readFileSync(join(kok, DURUM_DIZINI, a), "utf8")) as OturumDurumu;
      if (d.istemciOturumu === istemciOturumu && (!en || d.baslangic > en.baslangic)) en = d;
    } catch { /* bozuk durum dosyası atlanır */ }
  }
  return en;
}
