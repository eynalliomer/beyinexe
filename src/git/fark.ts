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

// HEAD reflog'unda bu klasörde commit üreten eylemler. Rebase satırı komutun tamamını taşır
// ("pull -q --rebase (pick): ..."), bu yüzden "rebase" sözcüğünün önündeki ve ardındaki seçenekler serbesttir.
const YEREL_EYLEM = /^(?:(?:commit|cherry-pick|revert|am)(?: \(|:)|(?:pull\b[^(:]*)?rebase\b[^(:]*\((?:pick|reword|squash|fixup|edit|continue)\))/;
const TOPLU = 200; // tek git çağrısına verilen commit sayısı (Windows komut satırı sınırının çok altında)

/**
 * `baslangicSha..HEAD` aralığında BU çalışma klasöründe yapılan commit'ler (HEAD reflog'una göre), en yeni başta.
 * Oturum içinde `git pull` ile gelen başkasının commit'leri dahil değildir. Reflog okunamıyorsa ya da boşsa null:
 * çağıran eski davranışa (aralığın tamamı) düşer.
 */
export function yerelCommitler(dizin: string, baslangicSha: string): string[] | null {
  let log: string;
  try {
    log = git(dizin, ["reflog", "show", "--format=%H%x09%gs", "HEAD"]);
  } catch {
    return null;
  }
  if (!log) return null;
  const aralik = new Set(git(dizin, ["rev-list", `${baslangicSha}..HEAD`]).split("\n").filter(Boolean));
  const sonuc: string[] = [];
  for (const satir of log.split("\n")) {
    const [sha, eylem = ""] = satir.split("\t");
    if (aralik.has(sha) && YEREL_EYLEM.test(eylem) && !sonuc.includes(sha)) sonuc.push(sha);
  }
  return sonuc;
}

/**
 * Oturumda bu klasörde yapılan commit'lerin başlıkları (eskiden yeniye). `yoksay` ön ekleriyle başlayanlar
 * (motorun kendi `beyinexe:` commit'leri, kasanın otomatik eşitleme commit'leri) sayılmaz.
 */
export function oturumCommitMesajlari(dizin: string, baslangicSha: string | null, yoksay: string[] = ["beyinexe:"]): string[] {
  if (!baslangicSha) return [];
  const yerel = yerelCommitler(dizin, baslangicSha);
  const shalar = yerel
    ? [...yerel].reverse()
    : git(dizin, ["rev-list", "--reverse", `${baslangicSha}..HEAD`]).split("\n").filter(Boolean);
  const mesajlar: string[] = [];
  for (let i = 0; i < shalar.length; i += TOPLU) {
    mesajlar.push(...git(dizin, ["show", "-s", "--format=%s", ...shalar.slice(i, i + TOPLU)]).split("\n"));
  }
  return mesajlar.filter((m) => m && !yoksay.some((o) => m.startsWith(o)));
}

/**
 * Oturum başından beri değişen dosyalar (kasa köküne göre, NFC, sıralı, tekrarsız).
 * Commit'lerden yalnız bu klasörde yapılanlar sayılır; oturum içinde `git pull` ile gelenler sayılmaz.
 * `baslangic` verilirse takip edilmeyen (`??`) dosyalardan yalnız o andan sonra değişenler sayılır
 * (git'e yeni alınmış kasalarda binlerce eski not "değişti" görünmesin).
 */
export function oturumFarki(dizin: string, baslangicSha: string | null, baslangic?: Date): string[] {
  const yollar = new Set<string>();
  if (baslangicSha) {
    const yerel = yerelCommitler(dizin, baslangicSha);
    if (yerel === null) {
      for (const y of git(dizin, ["diff", "--name-only", "-z", baslangicSha, "HEAD"]).split("\0")) if (y) yollar.add(y);
    } else {
      // -M: commit'lenmiş yeniden adlandırmada yalnız yeni ad (git diff'in varsayılanıyla aynı)
      for (let i = 0; i < yerel.length; i += TOPLU) {
        const cikti = git(dizin, ["show", "--format=", "--name-only", "-z", "-M", ...yerel.slice(i, i + TOPLU)]);
        for (const y of cikti.split("\0")) if (y.trim()) yollar.add(y.replace(/^\n+/, ""));
      }
    }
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
