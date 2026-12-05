import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ayarOku } from "../src/kasa/ayar.ts";
import { projeBul } from "../src/motor/proje-bul.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

test("kasa içinde proje klasörü ve alt klasörü → proje", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const { ayar } = ayarOku(k.kok);
  mkdirSync(join(k.kok, "projeler/ornek/process"), { recursive: true });
  assert.equal(projeBul(k.kok, ayar, join(k.kok, "projeler/ornek/process")), "ornek");
});
test("kasa kökü → genel oturum (null)", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  assert.equal(projeBul(k.kok, ayarOku(k.kok).ayar, k.kok), null);
});
test("kasanın worktree kopyasında proje klasörü → proje", (t) => {
  const k = gitKasaKur(true); t.after(k.temizle);
  assert.equal(projeBul(k.kok, ayarOku(k.kok).ayar, join(k.worktree!, "projeler/ornek")), "ornek");
});
test("kasa dışı repo adı ayar.repolar'dan eşlenir; eşlenmeyen null", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const dis = realpathSync(mkdtempSync(join(tmpdir(), "dis-")));
  t.after(() => rmSync(dis, { recursive: true, force: true }));
  for (const ad of ["ornek", "baska"]) {
    mkdirSync(join(dis, ad, "src"), { recursive: true });
    g(join(dis, ad), "init", "-q", "-b", "main");
  }
  const { ayar } = ayarOku(k.kok);
  assert.equal(projeBul(k.kok, ayar, join(dis, "ornek", "src")), "ornek");
  assert.equal(projeBul(k.kok, ayar, join(dis, "baska")), null);
});
