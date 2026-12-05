import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { kilitAl, kilitYolu, KilitAlinamadi } from "../src/git/kilit.ts";
import { gitKasaKur } from "./yardimci/gecici-git.ts";

test("kilit alınır ve bırakılır", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const birak = kilitAl(k.kok);
  assert.ok(existsSync(kilitYolu(k.kok)));
  birak();
  assert.ok(!existsSync(kilitYolu(k.kok)));
});
test("meşgul kilit, süre dolunca hata verir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const birak = kilitAl(k.kok); t.after(birak);
  assert.throws(() => kilitAl(k.kok, 300), KilitAlinamadi);
});
test("10 dakikadan eski kilit bayat sayılır ve devralınır", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  mkdirSync(kilitYolu(k.kok));
  const eski = new Date(Date.now() - 11 * 60 * 1000);
  utimesSync(kilitYolu(k.kok), eski, eski);
  const birak = kilitAl(k.kok, 300);
  birak();
});
test("worktree ve ana kopya aynı kilidi kullanır", (t) => {
  const k = gitKasaKur(true); t.after(k.temizle);
  assert.equal(kilitYolu(k.worktree!), kilitYolu(k.kok));
  assert.equal(kilitYolu(k.kok), join(k.kok, ".git", "beyinexe.lock"));
});
