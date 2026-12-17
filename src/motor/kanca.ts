import { existsSync } from "node:fs";
import { join } from "node:path";
import { ayarOku, AYAR_YOLU, type Ayar } from "../kasa/ayar.ts";
import { gercekYol } from "../kasa/oku.ts";
import { kayitYolu, type OturumKaydi } from "../kasa/oturum-kaydi.ts";
import { golgeYolu } from "../koruma/golge.ts";
import { oturumFarki } from "../git/fark.ts";
import { motorDosyasiMi } from "./motor-dosyasi.ts";
import { ayniRepoMu, kopyaBilgisi } from "../git/kopya.ts";
import { esitle, arkaPlandaEsitle } from "../git/esitle.ts";
import { baglamGetir } from "./baglam.ts";
import { oturumuKapat } from "./kapanis.ts";
import { commitCumlesi, dosyaListesi, isCommitleri } from "./ozet.ts";
import { durumYaz, istemciOturumuylaBul, type OturumDurumu } from "./yerel-durum.ts";

export interface KancaGirdisi {
  session_id?: string;
  cwd?: string;
  hook_event_name?: string;
  stop_hook_active?: boolean; // Stop: istemci zaten bir Stop kancası yüzünden sürüyor
}

type Ortam = Record<string, string | undefined>;

export const HATIRLATMA_ESIGI = 10; // bu kadar dosya değişip kayıt yoksa hatırlat
export const EN_COK_HATIRLATMA = 3;
export const DURDURMA_DOSYA_ESIGI = 3; // kayıt yokken bu kadar iş dosyası değiştiyse (ya da bir iş commit'i varsa) bir kez durdur
export const ESKIME_ESIGI = 5; // kayıttan sonra bu kadar yeni dosya değiştiyse "kaydı güncelle" de
export const EN_COK_ESKIME_HATIRLATMA = 2;

/** Kasa: BEYINEXE_KASA; yoksa çalışma klasörünün ana git kökü (motor ayarı varsa). */
export function kasaBul(ortam: Ortam, cwd: string): string | null {
  if (ortam.BEYINEXE_KASA) return existsSync(ortam.BEYINEXE_KASA) ? ortam.BEYINEXE_KASA : null;
  const k = kopyaBilgisi(cwd);
  return k && existsSync(join(k.anaKok, AYAR_YOLU)) ? k.anaKok : null;
}

const baglamCiktisi = (olay: string, metin: string) =>
  JSON.stringify({ hookSpecificOutput: { hookEventName: olay, additionalContext: metin } });

function kayitVarMi(kok: string, ayar: Ayar, d: OturumDurumu): boolean {
  const yol = kayitYolu(ayar, { kimlik: d.kimlik, baslangic: new Date(d.baslangic), makine: d.makine } as OturumKaydi);
  return gercekYol(kok, yol) !== null || existsSync(golgeYolu(kok, yol));
}

function degisenler(kok: string, d: OturumDurumu, ayar: Ayar): string[] {
  try {
    const kasaIci = ayniRepoMu(d.cwd, kok);
    return oturumFarki(d.cwd, d.baslangicSha, new Date(d.baslangic)).filter((f) => !motorDosyasiMi(f, ayar, kasaIci));
  } catch {
    return [];
  }
}

/** Claude Code kancaları için tek giriş. Asla fırlatmaz; stdout'a yazılacak metni ya da null döner. */
export function kancaCalistir(olay: string, g: KancaGirdisi, ortam: Ortam, istemci = "claude-code"): string | null {
  try {
    // Etkileşimsiz görev yürütücüleri BEYINEXE_KAPALI=1 verir: paket yok, durum yok, taslak yok.
    if (ortam.BEYINEXE_KAPALI === "1") return null;
    const cwd = g.cwd ?? process.cwd();
    const kok = kasaBul(ortam, cwd);
    if (!kok) return null;
    const golge = ortam.BEYINEXE_GOLGE === "1";

    if (olay === "oturum-basi") {
      let not = "";
      if (ayarOku(kok).ayar.esitleme) {
        try {
          const r = esitle(kok, "cek", { kilitSuresiMs: 2000 });
          if (r.durum !== "tamam") not = `\n\n⚠ Eşitleme: ${r.mesaj}`;
        } catch (e) {
          not = `\n\n⚠ Eşitleme yapılamadı: ${(e as Error).message}`;
        }
      }
      return baglamCiktisi("SessionStart", baglamGetir({ kok, cwd, istemci, istemciOturumu: g.session_id }).paket + not);
    }
    if (olay !== "hatirlat" && olay !== "dur" && olay !== "oturum-sonu") return null;
    if (!g.session_id) return null;
    if (olay === "oturum-sonu" && ayarOku(kok).ayar.esitleme) {
      // taslak yazılsa da yazılmasa da oturum sonunda gönder (arka planda; kanca süre sınırını beklemez)
      process.on("exit", () => arkaPlandaEsitle(kok));
    }
    const d = istemciOturumuylaBul(kok, g.session_id);
    if (!d) return null;
    const { ayar } = ayarOku(kok);
    const kayitli = kayitVarMi(kok, ayar, d);

    if (olay === "dur") {
      // Bir kez: istemci zaten bu kanca yüzünden sürüyorsa ya da daha önce durdurulduysa asla.
      if (g.stop_hook_active || kayitli || (d.durdurma ?? 0) >= 1) return null;
      const fark = degisenler(kok, d, ayar);
      const commitler = isCommitleri(d.cwd, d.baslangicSha, ayar);
      if (fark.length < DURDURMA_DOSYA_ESIGI && commitler.length < 1) return null;
      durumYaz(kok, { ...d, durdurma: 1 });
      return JSON.stringify({
        decision: "block",
        reason:
          `beyinexe: bu oturumda ${fark.length} dosya değişti${commitler.length ? `, ${commitler.length} commit atıldı` : ""} ve henüz oturum kaydı yok. ` +
          `Şimdi oturumu_kapat aracını ${d.kimlik} kimliğiyle çağır: "siradaki" zorunlu; "yapilan" boş bırakılırsa commit'lerden doldurulur. ` +
          `Bu istek oturum başına bir kez yapılır; iş sürerse kaydı aynı araçla sonra güncelleyebilirsin.`,
      });
    }

    if (olay === "hatirlat") {
      if (kayitli) {
        // Kayıt var ama iş sürmüş olabilir: durdurmadan, seyrek bir "kaydı güncelle" notu.
        const n = d.eskimeHatirlatma ?? 0;
        if (d.kayitFarki === undefined || n >= EN_COK_ESKIME_HATIRLATMA) return null;
        const simdi = degisenler(kok, d, ayar).length;
        const yeni = simdi - d.kayitFarki;
        if (yeni < ESKIME_ESIGI) return null;
        durumYaz(kok, { ...d, eskimeHatirlatma: n + 1, kayitFarki: simdi });
        return baglamCiktisi(
          "UserPromptSubmit",
          `beyinexe: oturum kaydından sonra ${yeni} dosya daha değişti. Uygun bir anda oturumu_kapat aracını ${d.kimlik} kimliğiyle yeniden çağırıp kaydı güncelle (yalnız "siradaki" yeterli; boş bırakılan alanlar korunur).`,
        );
      }
      const fark = degisenler(kok, d, ayar);
      const n = d.hatirlatma ?? 0;
      if (fark.length < HATIRLATMA_ESIGI || n >= EN_COK_HATIRLATMA) return null;
      durumYaz(kok, { ...d, hatirlatma: n + 1 });
      return baglamCiktisi(
        "UserPromptSubmit",
        `beyinexe: bu oturumda ${fark.length} dosya değişti, henüz oturum kaydı yok. Uygun bir anda oturumu_kapat aracını ${d.kimlik} kimliğiyle çağır.`,
      );
    }

    if (kayitli) return null;
    const fark = degisenler(kok, d, ayar);
    if (!fark.length) return null;
    oturumuKapat({
      kok, kimlik: d.kimlik, golge, kararlar: [], takilan: "", siradaki: "—",
      yapilan: `Otomatik taslak: model oturum kaydı yazmadan oturum kapandı.${commitCumlesi(isCommitleri(d.cwd, d.baslangicSha, ayar))} Değişen dosyalar: ${dosyaListesi(fark)}`,
    });
    return null;
  } catch (e) {
    process.stderr.write(`beyinexe kanca (${olay}): ${(e as Error).message}\n`);
    return null; // kanca asla oturumu bozmaz
  }
}
