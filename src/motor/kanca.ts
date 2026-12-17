import { existsSync } from "node:fs";
import { join } from "node:path";
import { ayarOku, AYAR_YOLU, type Ayar } from "../kasa/ayar.ts";
import { gercekYol } from "../kasa/oku.ts";
import { kayitYolu, type OturumKaydi } from "../kasa/oturum-kaydi.ts";
import { golgeYolu } from "../koruma/golge.ts";
import { oturumCommitMesajlari, oturumFarki } from "../git/fark.ts";
import { motorDosyasiMi } from "./motor-dosyasi.ts";
import { ayniRepoMu, kopyaBilgisi } from "../git/kopya.ts";
import { esitle, arkaPlandaEsitle } from "../git/esitle.ts";
import { baglamGetir } from "./baglam.ts";
import { oturumuKapat } from "./kapanis.ts";
import { durumYaz, istemciOturumuylaBul, type OturumDurumu } from "./yerel-durum.ts";

export interface KancaGirdisi {
  session_id?: string;
  cwd?: string;
  hook_event_name?: string;
}

type Ortam = Record<string, string | undefined>;

export const HATIRLATMA_ESIGI = 10; // bu kadar dosya değişip kayıt yoksa hatırlat
export const EN_COK_HATIRLATMA = 3;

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

/** "Commit'ler: a; b." cümlesi; commit yoksa ya da git okunamazsa boş. */
function commitCumlesi(d: OturumDurumu): string {
  try {
    const m = oturumCommitMesajlari(d.cwd, d.baslangicSha);
    if (!m.length) return "";
    return ` Commit'ler: ${m.slice(0, 10).join("; ")}${m.length > 10 ? ` (+${m.length - 10})` : ""}.`;
  } catch {
    return "";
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
    if (olay !== "hatirlat" && olay !== "oturum-sonu") return null;
    if (!g.session_id) return null;
    if (olay === "oturum-sonu" && ayarOku(kok).ayar.esitleme) {
      // taslak yazılsa da yazılmasa da oturum sonunda gönder (arka planda; kanca süre sınırını beklemez)
      process.on("exit", () => arkaPlandaEsitle(kok));
    }
    const d = istemciOturumuylaBul(kok, g.session_id);
    if (!d) return null;
    const { ayar } = ayarOku(kok);
    if (kayitVarMi(kok, ayar, d)) return null;
    const fark = degisenler(kok, d, ayar);

    if (olay === "hatirlat") {
      const n = d.hatirlatma ?? 0;
      if (fark.length < HATIRLATMA_ESIGI || n >= EN_COK_HATIRLATMA) return null;
      durumYaz(kok, { ...d, hatirlatma: n + 1 });
      return baglamCiktisi(
        "UserPromptSubmit",
        `beyinexe: bu oturumda ${fark.length} dosya değişti, henüz oturum kaydı yok. Uygun bir anda oturumu_kapat aracını ${d.kimlik} kimliğiyle çağır.`,
      );
    }

    if (!fark.length) return null;
    const liste = fark.slice(0, 20).join(", ") + (fark.length > 20 ? ` (+${fark.length - 20})` : "");
    oturumuKapat({
      kok, kimlik: d.kimlik, golge, kararlar: [], takilan: "", siradaki: "—",
      yapilan: `Otomatik taslak: model oturum kaydı yazmadan oturum kapandı.${commitCumlesi(d)} Değişen dosyalar: ${liste}`,
    });
    return null;
  } catch (e) {
    process.stderr.write(`beyinexe kanca (${olay}): ${(e as Error).message}\n`);
    return null; // kanca asla oturumu bozmaz
  }
}
