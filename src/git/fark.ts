import { statSync } from "node:fs";
import { join } from "node:path";
import { git } from "./calistir.ts";

export function headSha(dizin: string): string | null {
  try {
    return git(dizin, ["rev-parse", "HEAD"]);
  } catch {
    return null;
  }
}

/**
 * Oturum başından beri değişen dosyalar (kasa köküne göre, NFC, sıralı, tekrarsız).
 * `baslangic` verilirse takip edilmeyen (`??`) dosyalardan yalnız o andan sonra değişenler sayılır
 * (git'e yeni alınmış kasalarda binlerce eski not "değişti" görünmesin).
 */
export function oturumFarki(dizin: string, baslangicSha: string | null, baslangic?: Date): string[] {
  const yollar = new Set<string>();
  if (baslangicSha) {
    for (const y of git(dizin, ["diff", "--name-only", "-z", baslangicSha, "HEAD"]).split("\0")) if (y) yollar.add(y);
  }
  let ustKok: string | undefined;
  const parcalar = git(dizin, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]).split("\0");
  for (let i = 0; i < parcalar.length; i++) {
    const p = parcalar[i];
    if (p.length < 4) continue;
    const yol = p.slice(3);
    if (p.startsWith("??") && baslangic) {
      ustKok ??= git(dizin, ["rev-parse", "--show-toplevel"]);
      if (!sonradanMi(ustKok, yol, baslangic)) continue;
    }
    yollar.add(yol);
    if (p[0] === "R" || p[0] === "C") i++; // -z: yeniden adlandırmada eski ad ayrı parça olarak gelir
  }
  return [...yollar]
    .map((y) => y.normalize("NFC"))
    .filter((y) => !(y.split("/").pop() ?? "").startsWith("._"))
    .sort();
}

function sonradanMi(kok: string, goreli: string, baslangic: Date): boolean {
  try {
    return statSync(join(kok, goreli)).mtimeMs >= baslangic.getTime() - 1000;
  } catch {
    return true;
  }
}
