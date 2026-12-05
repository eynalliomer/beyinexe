import { execFileSync } from "node:child_process";

export class GitHatasi extends Error {}

/** Kabuksuz git çağrısı; çıktının sonundaki tek satır sonu atılır. Hata mesajı stderr'in ilk satırıdır. */
export function git(dizin: string, args: string[]): string {
  try {
    return execFileSync("git", ["-c", "core.quotepath=false", ...args], {
      cwd: dizin,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).replace(/\n$/, "");
  } catch (e) {
    const h = e as { stderr?: string; message: string };
    throw new GitHatasi(`git ${args[0]}: ${(h.stderr || h.message).trim().split("\n")[0]}`);
  }
}
