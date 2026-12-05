import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { kopyaBilgisi } from "../src/git/kopya.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";
import { sahteKasaKur } from "./yardimci/sahte-kasa.ts";

test("ana kopya: worktree değil, dal main, geride/ileride 0", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const b = kopyaBilgisi(k.kok);
  assert.ok(b);
  assert.equal(b.worktreeMi, false);
  assert.equal(b.anaKok, k.kok);
  assert.equal(b.calismaKoku, k.kok);
  assert.equal(b.dal, "main");
  assert.equal(b.geride, 0);
  assert.equal(b.ileride, 0);
});
test("worktree: ana kök bulunur, main'in kaç commit gerisinde olduğu sayılır", (t) => {
  const k = gitKasaKur(true); t.after(k.temizle);
  writeFileSync(join(k.kok, "yeni.md"), "x\n");
  g(k.kok, "add", "-A");
  g(k.kok, "commit", "-q", "-m", "ana kopyada yeni iş");
  const b = kopyaBilgisi(k.worktree!);
  assert.ok(b);
  assert.equal(b.worktreeMi, true);
  assert.equal(b.anaKok, k.kok);
  assert.equal(b.calismaKoku, k.worktree);
  assert.equal(b.dal, "claude/deneme");
  assert.equal(b.geride, 1);
  assert.equal(b.ileride, 0);
});
test("git olmayan klasörde null", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  assert.equal(kopyaBilgisi(k.kok), null);
});

test("henüz commit'i olmayan repoda çökmez; dal adı yine bulunur", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  g(k.kok, "init", "-q", "-b", "main");
  const b = kopyaBilgisi(k.kok);
  assert.ok(b);
  assert.equal(b.dal, "main");
  assert.equal(b.geride, null);
});
