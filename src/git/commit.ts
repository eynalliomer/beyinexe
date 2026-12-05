import { git, GitHatasi } from "./calistir.ts";

/** Yalnız verilen dosyaları içeren bir commit atar (`git commit -- <yollar>`); stage'deki diğer işlere dokunmaz. */
export function yazmayiCommitle(dizin: string, dosyalar: string[], mesaj: string): string {
  if (dosyalar.length === 0) throw new GitHatasi("commit için dosya yok");
  git(dizin, ["add", "--", ...dosyalar]);
  git(dizin, ["commit", "-q", "-m", mesaj, "--", ...dosyalar]);
  return git(dizin, ["rev-parse", "HEAD"]);
}

/** Bir motor commit'ini yeni bir commit'le geri alır; geçmiş yeniden yazılmaz. Çakışırsa iptal eder. */
export function geriAl(dizin: string, sha: string): string {
  try {
    git(dizin, ["revert", "--no-edit", sha]);
  } catch (e) {
    try { git(dizin, ["revert", "--abort"]); } catch { /* başlamamış */ }
    throw e;
  }
  return git(dizin, ["rev-parse", "HEAD"]);
}
