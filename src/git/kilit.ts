import { mkdirSync, rmdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ortakGitDizini } from "./kopya.ts";

export const KILIT_ADI = "beyinexe.lock"; // ortak git dizininde; worktree'ler ve paralel oturumlar paylaşır
export const BAYAT_MS = 10 * 60 * 1000;

export class KilitAlinamadi extends Error {}

export function kilitYolu(dizin: string): string {
  return join(ortakGitDizini(dizin), KILIT_ADI);
}

const bekle = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Kilidi alır, bırakma fonksiyonunu döner. Meşgulse `sureMs` boyunca 100 ms aralıkla dener. */
export function kilitAl(dizin: string, sureMs = 5000): () => void {
  const yol = kilitYolu(dizin);
  const son = Date.now() + sureMs;
  for (;;) {
    try {
      mkdirSync(yol);
      return () => {
        try { rmdirSync(yol); } catch { /* zaten bırakılmış */ }
      };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      try {
        if (Date.now() - statSync(yol).mtimeMs > BAYAT_MS) {
          rmdirSync(yol); // çökmüş sürecin kilidi
          continue;
        }
      } catch {
        continue; // arada bırakıldı; yeniden dene
      }
      if (Date.now() >= son) throw new KilitAlinamadi(`kilit meşgul (başka bir beyinexe oturumu yazıyor): ${yol}`);
      bekle(100);
    }
  }
}
