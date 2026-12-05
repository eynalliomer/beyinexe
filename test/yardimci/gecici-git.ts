import { execFileSync } from "node:child_process";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sahteKasaKur, type SahteKasa } from "./sahte-kasa.ts";

export const g = (dizin: string, ...args: string[]): string =>
  execFileSync("git", args, { cwd: dizin, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

export interface GitKasa extends SahteKasa {
  worktree?: string;
}

export function gitKasaKur(worktree = false): GitKasa {
  const k = sahteKasaKur();
  const kok = realpathSync(k.kok);
  writeFileSync(join(kok, ".gitignore"), "._*\n.claude/worktrees/\n.beyinexe/\n");
  mkdirSync(join(kok, ".bos-kancalar"));
  g(kok, "init", "-q", "-b", "main");
  g(kok, "config", "user.email", "test@ornek.invalid");
  g(kok, "config", "user.name", "test");
  g(kok, "config", "commit.gpgsign", "false");
  g(kok, "config", "core.hooksPath", join(kok, ".bos-kancalar"));
  g(kok, "add", "-A");
  g(kok, "commit", "-q", "-m", "ilk");
  if (!worktree) return { ...k, kok };
  const w = join(kok, ".claude/worktrees/deneme");
  g(kok, "worktree", "add", "-q", "-b", "claude/deneme", w);
  return { ...k, kok, worktree: w };
}
