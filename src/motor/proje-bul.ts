import { realpathSync } from "node:fs";
import { basename, isAbsolute, relative } from "node:path";
import type { Ayar } from "../kasa/ayar.ts";
import { kopyaBilgisi } from "../git/kopya.ts";

/** Çalışma klasöründen aktif projeyi bulur: kasa içindeyse proje klasörü; dışındaysa repo adı → ayar.repolar. */
export function projeBul(kok: string, ayar: Ayar, cwd: string): string | null {
  const c = realpathSync(cwd);
  let r = relative(realpathSync(kok), c).split("\\").join("/").normalize("NFC");
  const disarida = r === ".." || r.startsWith("../") || isAbsolute(r) || /^[A-Za-z]:/.test(r);
  if (!disarida) {
    r = r.replace(/^\.claude\/worktrees\/[^/]+\/?/, ""); // kasanın worktree kopyası
    const on = ayar.roller.projeler + "/";
    return r.startsWith(on) ? r.slice(on.length).split("/")[0] || null : null;
  }
  const k = kopyaBilgisi(c);
  return ayar.repolar[basename(k ? k.anaKok : c)] ?? null;
}
