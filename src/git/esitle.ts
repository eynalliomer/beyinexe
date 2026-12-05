import { spawn } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sirTara } from "../koruma/sir.ts";
import { git } from "./calistir.ts";
import { kilitAl } from "./kilit.ts";

/**
 * Kasayı uzak git reposuyla (origin) eşitler. Sıra: kilit → (gönder ise) yerel değişiklikleri sır ve boyut
 * denetiminden geçirip commit'le → uzaktan çek (rebase, autostash) → (gönder ise) it. Çakışmada durur, hiçbir
 * şey kaybetmez; yarım rebase bırakmaz.
 */

export const BUYUK_DOSYA = 50 * 1024 * 1024;

export interface EsitlemeSonucu {
  durum: "tamam" | "uzak-yok" | "cakisma" | "engellendi";
  cekildi: boolean;
  gonderilen: number;
  mesaj: string;
}

export interface EsitlemeSecenekleri {
  kilitSuresiMs?: number;
  buyukDosya?: number;
}

const sonuc = (durum: EsitlemeSonucu["durum"], mesaj: string, gonderilen = 0, cekildi = false): EsitlemeSonucu => ({
  durum, mesaj, gonderilen, cekildi,
});

export function esitle(kok: string, yon: "cek" | "gonder" | "ikisi" = "ikisi", s: EsitlemeSecenekleri = {}): EsitlemeSonucu {
  if (!git(kok, ["remote"]).split("\n").includes("origin")) {
    return sonuc("uzak-yok", "uzak repo (origin) yok: önce özel bir repo oluştur ve `git remote add origin <url>`");
  }
  const birak = kilitAl(kok, s.kilitSuresiMs ?? 5000);
  try {
    let gonderilen = 0;
    // Benimsenen kasada kişinin mevcut notları izinsiz buluta gitmez: yalnız git'te izlenen dosyalar gönderilir.
    const yalnizIzlenen = benimsenmisMi(kok);
    if (yon !== "cek" && git(kok, ["status", "--porcelain", ...(yalnizIzlenen ? ["--untracked-files=no"] : [])])) {
      git(kok, ["add", yalnizIzlenen ? "-u" : "-A"]);
      const eklenen = git(kok, ["diff", "--cached", "-U0", "--no-color"]).split("\n")
        .filter((x) => x.startsWith("+") && !x.startsWith("+++")).map((x) => x.slice(1)).join("\n");
      const bulgular = sirTara(eklenen);
      if (bulgular.length) {
        git(kok, ["reset", "-q"]);
        return sonuc("engellendi", `sır gibi görünen içerik bulundu (${[...new Set(bulgular.map((b) => b.desen))].join(", ")}); hiçbir şey gönderilmedi`);
      }
      const dosyalar = git(kok, ["diff", "--cached", "--name-only", "-z"]).split("\0").filter(Boolean);
      const sinir = s.buyukDosya ?? BUYUK_DOSYA;
      const buyuk = dosyalar.filter((f) => {
        try { return statSync(join(kok, f)).size > sinir; } catch { return false; }
      });
      if (buyuk.length) {
        git(kok, ["reset", "-q"]);
        return sonuc("engellendi", `çok büyük dosya (>${sinir >= 1048576 ? `${Math.round(sinir / 1048576)} MB` : `${sinir} B`}): ${buyuk.slice(0, 5).join(", ")}; .gitignore'a ekle`);
      }
      gonderilen = dosyalar.length;
      if (gonderilen) git(kok, ["commit", "-q", "-m", `beyinexe: eşitleme (${gonderilen} dosya)`]);
    }

    git(kok, ["fetch", "-q", "origin"]);
    const dal = git(kok, ["rev-parse", "--abbrev-ref", "HEAD"]);
    let uzakDal: string | null = `origin/${dal}`;
    try { git(kok, ["rev-parse", "--verify", "-q", uzakDal]); } catch { uzakDal = null; }
    if (uzakDal) {
      try {
        git(kok, ["rebase", "-q", "--autostash", uzakDal]);
      } catch {
        try { git(kok, ["rebase", "--abort"]); } catch { /* başlamamış */ }
        return sonuc("cakisma", "uzaktaki değişikliklerle çakışma: yerel işin commit'li ve yerinde; `git pull --rebase` ile elle birleştir", gonderilen);
      }
    }
    if (yon !== "cek") {
      const ileride = uzakDal ? Number(git(kok, ["rev-list", "--count", `${uzakDal}..HEAD`])) : 1;
      if (ileride > 0) git(kok, ["push", "-q", "-u", "origin", dal]);
    }
    return sonuc("tamam", `eşitlendi${gonderilen ? ` (${gonderilen} dosya gönderildi)` : ""}`, gonderilen, uzakDal !== null);
  } finally {
    birak();
  }
}

/** Eşitlemeyi arka planda başlatır (kanca ve MCP süre sınırını beklemesin). Hata yutulur. */
export function arkaPlandaEsitle(kok: string): void {
  try {
    const bin = fileURLToPath(new URL("../../bin/beyinexe.ts", import.meta.url));
    spawn(process.execPath, [bin, "esitle", "--kasa", kok], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  } catch { /* eşitleme bir sonraki oturuma kalır */ }
}

function benimsenmisMi(kok: string): boolean {
  try {
    return (JSON.parse(readFileSync(join(kok, "beyinexe.json"), "utf8")) as { kaynak?: string }).kaynak === "benimseme";
  } catch {
    return false;
  }
}
