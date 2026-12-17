import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { baglamGetir } from "./motor/baglam.ts";
import { oturumuKapat } from "./motor/kapanis.ts";
import { kararYaz } from "./motor/karar.ts";
import { ayarOku } from "./kasa/ayar.ts";
import { projeBul } from "./motor/proje-bul.ts";
import { existsSync } from "node:fs";
import { arkaPlandaEsitle } from "./git/esitle.ts";

type Ortam = Record<string, string | undefined>;
type Sonuc = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const metin = (text: string, isError = false): Sonuc => ({ content: [{ type: "text", text }], ...(isError ? { isError } : {}) });

export function sunucuKur(ortam: Ortam = process.env): McpServer {
  const sunucu = new McpServer({ name: "beyinexe", version: "0.2.0" });
  const kasa = (): string => {
    const kok = ortam.BEYINEXE_KASA;
    if (!kok || !existsSync(kok)) throw new Error("kasa bulunamadı: BEYINEXE_KASA ayarlı değil ya da kasa klasörüne erişilemiyor");
    return kok;
  };
  const golge = () => ortam.BEYINEXE_GOLGE === "1"; // gölge isteğe bağlı
  const sar = (is: () => string): Sonuc => { try { return metin(is()); } catch (e) { return metin((e as Error).message, true); } };

  sunucu.registerTool("baglam_getir", {
    title: "Açılış bağlamı",
    description: "Oturumun başında çağır: kasadan kısa açılış paketini (aktif proje, son durum, uyarılar, bekleyenler, son kararlar) ve oturum kimliğini verir.",
    inputSchema: { cwd: z.string().describe("Oturumun çalışma klasörü (mutlak yol)"), istemci: z.string().describe("claude-code, codex, cursor, hermes, grok") },
  }, ({ cwd, istemci }) => sar(() => baglamGetir({ kok: kasa(), cwd, istemci }).paket));

  sunucu.registerTool("oturumu_kapat", {
    title: "Oturum kaydı",
    description: "İş bitince ya da büyük bir aşama sonunda çağır (tekrar çağrılabilir): ne yapıldı, kararlar ve nedenleri, nerede takıldı, sırada ne var. Yalnız kimlik ve siradaki zorunlu: yapilan boşsa commit'lerden özetlenir; yeniden çağrıda boş bırakılan alanlar korunur, kararlar birikir.",
    inputSchema: {
      kimlik: z.string().describe("baglam_getir'in verdiği oturum kimliği"),
      yapilan: z.string().default("").describe("Ne yapıldı; boşsa önceki özet korunur ya da commit'lerden üretilir"),
      kararlar: z.array(z.object({ karar: z.string(), neden: z.string(), kapsam: z.enum(["proje", "genel"]) })).default([]),
      takilan: z.string().default(""),
      siradaki: z.string(),
    },
  }, (a) => sar(() => {
    const kok = kasa();
    const sonuc = oturumuKapat({ kok, golge: golge(), ...a });
    if (!sonuc.golge && ayarOku(kok).ayar.esitleme) arkaPlandaEsitle(kok);
    return JSON.stringify(sonuc, null, 2);
  }));

  sunucu.registerTool("karar_yaz", {
    title: "Karar kaydı",
    description: "Bir kararı gerekçesiyle kaydeder. kapsam=proje: projenin karar dosyasına satır; kapsam=genel: kararlar klasörüne yeni karar.",
    inputSchema: {
      karar: z.string(), neden: z.string(), kapsam: z.enum(["proje", "genel"]),
      proje: z.string().optional().describe("Verilmezse cwd'den bulunur"), cwd: z.string().optional(),
    },
  }, ({ karar, neden, kapsam, proje, cwd }) => sar(() => {
    const kok = kasa();
    const p = proje ?? (kapsam === "proje" && cwd ? projeBul(kok, ayarOku(kok).ayar, cwd) : null);
    return JSON.stringify(kararYaz({ kok, karar, neden, kapsam, proje: p, golge: golge() }), null, 2);
  }));
  return sunucu;
}
