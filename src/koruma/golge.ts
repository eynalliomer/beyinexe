import { join } from "node:path";

/** Gölge kipinde yazmaların gittiği, git dışı ve makineye özel klasör (kasa köküne göre). */
export const GOLGE_DIZINI = ".beyinexe/golge";

export function golgeYolu(kok: string, normalGoreli: string): string {
  return join(kok, GOLGE_DIZINI, normalGoreli);
}
