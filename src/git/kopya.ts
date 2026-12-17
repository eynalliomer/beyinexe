import { realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { git } from "./calistir.ts";

export interface KopyaBilgisi {
  calismaKoku: string; // bu kopyanın kökü (worktree ya da ana)
  anaKok: string; // ana kasanın kökü (ortak .git'in üst klasörü)
  worktreeMi: boolean;
  dal: string | null; // ayrık HEAD'de null
  geride: number | null; // main'de olup bu dalda olmayan commit sayısı; main yoksa null
  ileride: number | null; // bu dalda olup main'de olmayan commit sayısı
}

/** Ortak git dizini (ana kopyanın .git klasörü); worktree'de de ana kopyanınkini döner. */
export function ortakGitDizini(dizin: string): string {
  return realpathSync(resolve(dizin, git(dizin, ["rev-parse", "--git-common-dir"])));
}

/** İki klasör aynı reponun kopyaları mı (ana kopya ya da worktree'leri)? Biri git değilse false. */
export function ayniRepoMu(a: string, b: string): boolean {
  try {
    return ortakGitDizini(a) === ortakGitDizini(b);
  } catch {
    return false;
  }
}

export function kopyaBilgisi(dizin: string): KopyaBilgisi | null {
  let ust: string;
  try {
    ust = git(dizin, ["rev-parse", "--show-toplevel"]);
  } catch {
    return null;
  }
  const gitDizini = realpathSync(resolve(dizin, git(dizin, ["rev-parse", "--git-dir"])));
  const ortak = ortakGitDizini(dizin);
  let dalHam: string;
  try {
    dalHam = git(dizin, ["symbolic-ref", "--short", "-q", "HEAD"]); // commit'siz repoda da çalışır
  } catch {
    dalHam = "HEAD"; // ayrık HEAD
  }
  let geride: number | null = null;
  let ileride: number | null = null;
  try {
    const [il, ge] = git(dizin, ["rev-list", "--left-right", "--count", "HEAD...main"]).split(/\s+/).map(Number);
    ileride = il;
    geride = ge;
  } catch {
    /* yerel main dalı yok */
  }
  return {
    calismaKoku: realpathSync(ust),
    anaKok: dirname(ortak),
    worktreeMi: gitDizini !== ortak,
    dal: dalHam === "HEAD" ? null : dalHam,
    geride,
    ileride,
  };
}
