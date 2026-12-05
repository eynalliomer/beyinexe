import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { geriAl, yazmayiCommitle } from "../src/git/commit.ts";
import { GitHatasi } from "../src/git/calistir.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

test("yalnız verilen dosya commit'lenir, stage'deki başka dosya dışarıda kalır", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  writeFileSync(join(k.kok, "hafiza.md"), "motor\n");
  writeFileSync(join(k.kok, "CLAUDE.md"), "başka bir oturumun işi\n");
  g(k.kok, "add", "CLAUDE.md");
  const sha = yazmayiCommitle(k.kok, ["hafiza.md"], "beyinexe: hafıza");
  assert.equal(g(k.kok, "show", "--name-only", "--format=", "HEAD"), "hafiza.md");
  assert.equal(g(k.kok, "rev-parse", "HEAD"), sha);
  assert.equal(g(k.kok, "log", "-1", "--format=%s"), "beyinexe: hafıza");
  assert.match(g(k.kok, "status", "--porcelain"), /^M  CLAUDE\.md$/m);
});
test("yeni dosya commit'lenir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  writeFileSync(join(k.kok, "projeler/ornek/yeni.md"), "x\n");
  yazmayiCommitle(k.kok, ["projeler/ornek/yeni.md"], "beyinexe: yeni");
  assert.equal(g(k.kok, "show", "--name-only", "--format=", "HEAD"), "projeler/ornek/yeni.md");
});
test("geri alma içeriği eski haline döndürür, geçmiş yeniden yazılmaz", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const once = readFileSync(join(k.kok, "hafiza.md"), "utf8");
  writeFileSync(join(k.kok, "hafiza.md"), "motor\n");
  const sha = yazmayiCommitle(k.kok, ["hafiza.md"], "beyinexe: hafıza");
  const geri = geriAl(k.kok, sha);
  assert.equal(readFileSync(join(k.kok, "hafiza.md"), "utf8"), once);
  assert.notEqual(geri, sha);
  assert.equal(g(k.kok, "rev-list", "--count", "HEAD"), "3");
});
test("boş dosya listesi hata verir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  assert.throws(() => yazmayiCommitle(k.kok, [], "x"), GitHatasi);
});
