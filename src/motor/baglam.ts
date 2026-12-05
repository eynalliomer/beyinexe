import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { ayarOku, type Ayar } from "../kasa/ayar.ts";
import { gercekYol, notOku } from "../kasa/oku.ts";
import { notAyristir, type Not } from "../kasa/onbilgi.ts";
import { golgeYolu } from "../koruma/golge.ts";
import { headSha } from "../git/fark.ts";
import { kopyaBilgisi, type KopyaBilgisi } from "../git/kopya.ts";
import { PROJE_KARAR_DOSYASI } from "./karar.ts";
import { projeBul } from "./proje-bul.ts";
import { durumYaz } from "./yerel-durum.ts";

export const PAKET_SINIRI = 6000; // karakter (~1,5 bin token)
export const HAFIZA_SINIRI = 100;

export interface BaglamIstegi {
  kok: string;
  cwd: string;
  istemci: string;
  makine?: string;
  simdi?: Date;
  istemciOturumu?: string;
}

export interface Baglam {
  kimlik: string;
  proje: string | null;
  paket: string;
}

/** Oturumu açar: yerel durumu yazar, kısa açılış paketini döner. Kasaya yazmaz. */
export function baglamGetir(i: BaglamIstegi): Baglam {
  const { ayar, yalnizOku } = ayarOku(i.kok);
  const cwd = realpathSync(i.cwd);
  const proje = projeBul(i.kok, ayar, cwd);
  const kopya = kopyaBilgisi(cwd);
  const kimlik = randomBytes(6).toString("hex");
  durumYaz(i.kok, {
    kimlik,
    baslangic: (i.simdi ?? new Date()).toISOString(),
    istemci: i.istemci,
    makine: i.makine ?? hostname().replace(/\.local$/i, ""),
    cwd,
    proje,
    dal: kopya?.dal ?? null,
    baslangicSha: kopya ? headSha(cwd) : null,
    istemciOturumu: i.istemciOturumu ?? null,
  });
  const paket = paketKur(kimlik, [
    ["Aktif proje", aktifBolum(i.kok, ayar, proje), false],
    ["Uyarılar", uyariBolumu(i.kok, ayar, kopya, yalnizOku), false],
    [`Hafıza (${ayar.roller.hafiza})`, hafizaBolumu(i.kok, ayar, proje), true],
    ["Son kararlar", kararBolumu(i.kok, ayar, proje), true],
  ]);
  return { kimlik, proje, paket };
}

const kirp = (s: string, n: number) => (s.length > n ? s.slice(0, Math.max(0, n - 1)) + "…" : s);

/** `## Başlık` ile başlayan bölümün gövdesi (bir sonraki `## `'e kadar). */
function bolumAl(govde: string, baslik: RegExp): string {
  const satirlar = govde.split("\n");
  const bas = satirlar.findIndex((s) => baslik.test(s));
  if (bas < 0) return "";
  const son = satirlar.findIndex((s, j) => j > bas && /^## /.test(s));
  return satirlar.slice(bas + 1, son < 0 ? undefined : son).join("\n").trim();
}

function sonOturumKaydi(kok: string, ayar: Ayar, proje: string): Not | null {
  const dizinler = [gercekYol(kok, ayar.roller.oturumlar), golgeYolu(kok, ayar.roller.oturumlar)]
    .filter((d): d is string => d !== null && existsSync(d));
  const adaylar: Array<[string, string]> = [];
  for (const dizin of dizinler) {
    for (const ay of readdirSync(dizin).filter((a) => /^\d{4}-\d{2}$/.test(a))) {
      for (const f of readdirSync(join(dizin, ay)).filter((x) => x.endsWith(".md") && !x.startsWith("._"))) {
        adaylar.push([f, join(dizin, ay, f)]);
      }
    }
  }
  adaylar.sort((a, b) => b[0].localeCompare(a[0])); // dosya adı tarih-saatle başlar
  for (const [, yol] of adaylar.slice(0, 300)) {
    const n = notAyristir(readFileSync(yol, "utf8"));
    if (n.onbilgi.proje === proje) return n;
  }
  return null;
}

function aktifBolum(kok: string, ayar: Ayar, proje: string | null): string {
  if (!proje) return "Yok: genel oturum (kasa kökü ya da eşlenmemiş bir klasör).";
  const parcalar = [`**${proje}**`];
  try {
    const durum = bolumAl(notOku(kok, `${ayar.roller.projeler}/${proje}/CLAUDE.md`).govde, /^## Durum\s*$/);
    if (durum) parcalar.push(kirp(durum, 1500));
  } catch { /* proje notu yok */ }
  const son = sonOturumKaydi(kok, ayar, proje);
  if (son) {
    const sira = bolumAl(son.govde, /^## Sırada ne var\s*$/) || "—";
    const taslak = bolumAl(son.govde, /^## Ne yapıldı\s*$/).startsWith("Otomatik taslak:");
    parcalar.push(
      `Son oturum (${String(son.onbilgi.created ?? "?")}, ${String(son.onbilgi.istemci ?? "?")}) sıradaki: ${kirp(sira, 400)}` +
        (taslak ? "\n⚠ Önceki oturum kayıt yazmadan kapandı (otomatik taslak); değişen dosyalara bak." : ""),
    );
  }
  return parcalar.join("\n\n");
}

function uyariBolumu(kok: string, ayar: Ayar, kopya: KopyaBilgisi | null, yalnizOku: boolean): string {
  const u: string[] = [];
  if (yalnizOku) u.push("Kasa ayarı motordan yeni bir şemada: motor yalnız okuma kipinde, yazmaz.");
  if (kopya?.worktreeMi && kopya.geride) u.push(`Bu worktree ana daldan ${kopya.geride} commit geride.`);
  if (kopya?.worktreeMi && kopya.ileride) u.push(`Bu worktree'de ana kasaya birleşmemiş ${kopya.ileride} commit var.`);
  const hafiza = gercekYol(kok, ayar.roller.hafiza);
  if (hafiza) {
    const n = readFileSync(hafiza, "utf8").split("\n").length;
    if (n >= HAFIZA_SINIRI - 10) u.push(`${ayar.roller.hafiza} ${n}/${HAFIZA_SINIRI} satır: damıtma zamanı.`);
  }
  return u.length ? u.map((x) => `- ${x}`).join("\n") : "Yok.";
}

function hafizaBolumu(kok: string, ayar: Ayar, proje: string | null): string {
  let govde: string;
  try { govde = notOku(kok, ayar.roller.hafiza).govde; } catch { return `${ayar.roller.hafiza} okunamadı.`; }
  const parcalar: string[] = [];
  const bekleyen = bolumAl(govde, /^## .*Bekleyen/i);
  if (bekleyen) parcalar.push(kirp(bekleyen, 1200));
  if (proje) {
    const p = proje.toLocaleLowerCase("tr");
    const ilgili = govde.split("\n")
      .filter((s) => s.toLocaleLowerCase("tr").includes(p) && !bekleyen.includes(s))
      .slice(0, 10);
    if (ilgili.length) parcalar.push(ilgili.join("\n"));
  }
  return parcalar.join("\n\n") || "İlgili satır yok.";
}

function kararBolumu(kok: string, ayar: Ayar, proje: string | null): string {
  const s: string[] = [];
  if (proje) {
    try {
      s.push(...notOku(kok, `${ayar.roller.projeler}/${proje}/${PROJE_KARAR_DOSYASI}`).govde.split("\n").filter((x) => x.startsWith("- ")).slice(-3));
    } catch { /* proje karar dosyası yok */ }
  }
  try {
    s.push(...notOku(kok, `${ayar.roller.kararlar}/INDEX.md`).govde.split("\n").filter((x) => x.startsWith("- [[")).slice(-3));
  } catch { /* karar indeksi yok */ }
  return s.length ? s.join("\n") : "Yok.";
}

/** Bölümleri birleştirir; sınır aşılırsa kırpılabilir bölümler sondan başlayarak kısaltılır. */
function paketKur(kimlik: string, bolumler: Array<[string, string, boolean]>): string {
  const bas = `beyinexe açılış paketi · oturum ${kimlik}`;
  const son = "İş bitince ya da büyük bir aşama sonunda oturumu_kapat aracını bu oturum kimliğiyle çağır (tekrar çağrılabilir).";
  const metin = () => [bas, ...bolumler.map(([b, g]) => `## ${b}\n\n${g}`), son].join("\n\n");
  for (let i = bolumler.length - 1; i >= 0 && metin().length > PAKET_SINIRI; i--) {
    const [b, g, kirpilir] = bolumler[i];
    if (!kirpilir) continue;
    const fazla = metin().length - PAKET_SINIRI;
    bolumler[i] = [b, g.length - fazla > 40 ? kirp(g, g.length - fazla) : "(sınır nedeniyle çıkarıldı)", kirpilir];
  }
  return metin();
}
