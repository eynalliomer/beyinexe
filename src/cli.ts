import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";
import { ayarOku } from "./kasa/ayar.ts";
import { GOLGE_DIZINI } from "./koruma/golge.ts";
import { git } from "./git/calistir.ts";
import { geriAl } from "./git/commit.ts";
import { kilitAl } from "./git/kilit.ts";
import { kopyaBilgisi } from "./git/kopya.ts";
import { baglamGetir } from "./motor/baglam.ts";
import { kararYaz } from "./motor/karar.ts";
import { oturumuKapat } from "./motor/kapanis.ts";
import { projeBul } from "./motor/proje-bul.ts";
import { kancaCalistir, type KancaGirdisi } from "./motor/kanca.ts";
import { kur } from "./kurulum/kur.ts";
import { esitle } from "./git/esitle.ts";
import { homedir } from "node:os";

export interface CliSonucu {
  kod: number;
  cikti: string;
}

type Ortam = Record<string, string | undefined>;

const KULLANIM = `kullanım: beyinexe <komut> [seçenekler]
  kur         [--kasa <klasör>] [--uzak <git url>] [--dene] [--golge] [--guncelle]   kasa + MCP + kancalar (varsayılan kasa: ~/beyin)
  baglam      --cwd <yol> --istemci <ad>                     açılış paketi (oturumu açar)
  kapat       --kimlik <id> --girdi <json|->                 oturum kaydı (kontrol noktası)
  karar       --karar <metin> --neden <metin> --kapsam genel|proje [--proje <ad>] [--cwd <yol>]
  esitle      [--cek | --gonder]                             kasayı uzak repo (origin) ile eşitler
  saglik                                                     ayar, kopya, gölge durumu
  golge-rapor                                                gölgedeki dosyalar (yeni → eski)
  geri-al     --sha <commit>                                 beyinexe commit'ini geri alır
  kanca       oturum-basi|hatirlat|dur|oturum-sonu [--istemci ad] istemci kancası (girdi stdin'den)
ortak: --kasa <yol> (ya da BEYINEXE_KASA). Gölge (isteğe bağlı): BEYINEXE_GOLGE=1 ise yazmalar yalnız .beyinexe/golge/ altına gider.`;

export function calistir(argv: string[], ortam: Ortam = process.env): CliSonucu {
  try {
    const { positionals, values } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        kasa: { type: "string" }, cwd: { type: "string" }, istemci: { type: "string" },
        kimlik: { type: "string" }, girdi: { type: "string" }, karar: { type: "string" },
        neden: { type: "string" }, kapsam: { type: "string" }, proje: { type: "string" }, sha: { type: "string" },
        dene: { type: "boolean" }, golge: { type: "boolean" }, guncelle: { type: "boolean" },
        cek: { type: "boolean" }, gonder: { type: "boolean" }, uzak: { type: "string" },
      },
    });
    const komut = positionals[0];
    if (!komut || komut === "yardim") return { kod: komut ? 0 : 1, cikti: KULLANIM };
    if (komut === "kanca") {
      let girdi: KancaGirdisi = {};
      try {
        girdi = JSON.parse(readFileSync(values.girdi ?? 0, "utf8")) as KancaGirdisi;
      } catch { /* boş ya da bozuk girdi: kanca sessiz kalır */ }
      const kancaOrtami = { ...ortam, ...(values.kasa ? { BEYINEXE_KASA: values.kasa } : {}), ...(values.golge ? { BEYINEXE_GOLGE: "1" } : {}) };
      return { kod: 0, cikti: kancaCalistir(positionals[1] ?? "", girdi, kancaOrtami, values.istemci ?? "claude-code") ?? "" };
    }
    if (komut === "kur") {
      const adimlar = kur({ kasa: values.kasa ?? join(homedir(), "beyin"), dene: values.dene, golge: !!values.golge, guncelle: values.guncelle, uzak: values.uzak });
      const isaret = { yapildi: "✓", zaten: "·", atlandi: "!", elle: "→" } as const;
      const satirlar = adimlar.map((a) => `${isaret[a.durum]} ${a.ne}${a.ayrinti ? `: ${a.ayrinti}` : ""}`);
      if (!values.dene) {
        satirlar.push(
          "",
          "Sonraki adımlar:",
          "  1. Asistanını (Claude Code, Codex, Cursor…) yeniden başlat; ilk mesajda beyinexe açılış paketi görünmeli.",
          "  2. İlk oturumda \"beni tanı ve projelerimi aç\" de; asistan birkaç soru sorup kasanı kurar.",
          values.golge
            ? "  Not: gölge kipi açık; yazmalar .beyinexe/golge/ altında kalır. Gerçek yazma için: kur --guncelle (--golge olmadan)."
            : "  beyinexe her yazmayı ayrı bir commit olarak yapar; geri almak için: beyinexe geri-al --sha <commit>.",
        );
      }
      return { kod: 0, cikti: satirlar.join("\n") };
    }
    const kok = values.kasa ?? ortam.BEYINEXE_KASA;
    if (!kok || !existsSync(kok)) return { kod: 1, cikti: "kasa yolu yok: --kasa ya da BEYINEXE_KASA ver (kasa klasörüne erişilebiliyor mu?)" };
    const golge = ortam.BEYINEXE_GOLGE === "1";
    const cwd = values.cwd ?? process.cwd();

    switch (komut) {
      case "baglam":
        return { kod: 0, cikti: baglamGetir({ kok, cwd, istemci: values.istemci ?? "bilinmiyor" }).paket };
      case "kapat": {
        if (!values.kimlik || !values.girdi) return { kod: 1, cikti: "kapat: --kimlik ve --girdi gerekli" };
        const ham = JSON.parse(readFileSync(values.girdi === "-" ? 0 : values.girdi, "utf8")) as Record<string, unknown>;
        const sonuc = oturumuKapat({
          kok, kimlik: values.kimlik, golge,
          yapilan: String(ham.yapilan ?? ""), takilan: String(ham.takilan ?? ""), siradaki: String(ham.siradaki ?? ""),
          kararlar: Array.isArray(ham.kararlar) ? (ham.kararlar as KapanisKarari[]) : [],
        });
        return { kod: 0, cikti: JSON.stringify(sonuc, null, 2) };
      }
      case "karar": {
        if (!values.karar || !values.neden) return { kod: 1, cikti: "karar: --karar ve --neden gerekli" };
        const kapsam = values.kapsam === "proje" ? "proje" : "genel";
        const proje = values.proje ?? (kapsam === "proje" ? projeBul(kok, ayarOku(kok).ayar, cwd) : null);
        return { kod: 0, cikti: JSON.stringify(kararYaz({ kok, karar: values.karar, neden: values.neden, kapsam, proje, golge }), null, 2) };
      }
      case "saglik": {
        let ayar = "tamam";
        let yalnizOku = false;
        try { yalnizOku = ayarOku(kok).yalnizOku; } catch (e) { ayar = (e as Error).message; }
        return { kod: 0, cikti: JSON.stringify({ ayar, yalnizOku, golge, kopya: kopyaBilgisi(kok), golgeDosyasi: golgeListesi(kok).length }, null, 2) };
      }
      case "esitle": {
        const r = esitle(kok, values.cek ? "cek" : values.gonder ? "gonder" : "ikisi");
        return { kod: r.durum === "tamam" ? 0 : 1, cikti: r.mesaj };
      }
      case "golge-rapor": {
        const liste = golgeListesi(kok);
        return { kod: 0, cikti: liste.length ? liste.map((g) => `${g.zaman}  ${g.yol}`).join("\n") : "Gölgede dosya yok." };
      }
      case "geri-al": {
        if (!values.sha) return { kod: 1, cikti: "geri-al: --sha gerekli" };
        const mesaj = git(kok, ["log", "-1", "--format=%s", values.sha]);
        if (!mesaj.startsWith("beyinexe:")) return { kod: 1, cikti: `yalnız beyinexe commit'leri geri alınır (bu commit: "${mesaj}")` };
        const birak = kilitAl(kok);
        try { return { kod: 0, cikti: geriAl(kok, values.sha) }; } finally { birak(); }
      }
      default:
        return { kod: 1, cikti: `bilinmeyen komut: ${komut}\n${KULLANIM}` };
    }
  } catch (e) {
    return { kod: 1, cikti: (e as Error).message };
  }
}

type KapanisKarari = { karar: string; neden: string; kapsam: "proje" | "genel" };

function golgeListesi(kok: string): Array<{ yol: string; zaman: string }> {
  const dizin = join(kok, GOLGE_DIZINI);
  if (!existsSync(dizin)) return [];
  const out: Array<{ yol: string; zaman: string; ms: number }> = [];
  const gez = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const tam = join(d, e.name);
      if (e.isDirectory()) gez(tam);
      else if (!e.name.startsWith("._")) {
        const ms = statSync(tam).mtimeMs;
        out.push({ yol: relative(dizin, tam).split("\\").join("/"), zaman: new Date(ms).toISOString(), ms });
      }
    }
  };
  gez(dizin);
  return out.sort((a, b) => b.ms - a.ms).map(({ yol, zaman }) => ({ yol, zaman }));
}
