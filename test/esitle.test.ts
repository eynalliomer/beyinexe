import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { esitle } from "../src/git/esitle.ts";
import { kilitAl, KilitAlinamadi } from "../src/git/kilit.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

function uzakli(t: { after(f: () => void): void }) {
  const k = gitKasaKur(); t.after(k.temizle);
  const dis = mkdtempSync(join(tmpdir(), "uzak-")); t.after(() => rmSync(dis, { recursive: true, force: true }));
  const uzak = join(dis, "uzak.git");
  g(dis, "init", "-q", "--bare", "-b", "main", uzak);
  g(k.kok, "remote", "add", "origin", uzak);
  g(k.kok, "push", "-q", "-u", "origin", "main");
  const ikinci = join(dis, "ikinci");
  g(dis, "clone", "-q", uzak, ikinci);
  g(ikinci, "config", "user.email", "t@ornek.invalid"); g(ikinci, "config", "user.name", "t");
  return { k, uzak, ikinci };
}

test("uzak repo yoksa uzak-yok döner", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  assert.equal(esitle(k.kok).durum, "uzak-yok");
});
test("gönder: değişiklik commit'lenir ve uzağa gider", (t) => {
  const { k, uzak } = uzakli(t);
  const once = g(uzak, "rev-list", "--count", "main");
  writeFileSync(join(k.kok, "notlar-yeni.md"), "x\n");
  const s = esitle(k.kok);
  assert.equal(s.durum, "tamam");
  assert.equal(s.gonderilen, 1);
  assert.equal(Number(g(uzak, "rev-list", "--count", "main")), Number(once) + 1);
  assert.match(g(uzak, "log", "-1", "--format=%s", "main"), /^beyinexe: eşitleme/);
});
test("çek: başka bilgisayardaki değişiklik gelir", (t) => {
  const { k, ikinci } = uzakli(t);
  writeFileSync(join(ikinci, "oteki.md"), "öteki\n");
  g(ikinci, "add", "-A"); g(ikinci, "commit", "-q", "-m", "öteki"); g(ikinci, "push", "-q");
  assert.equal(esitle(k.kok, "cek").durum, "tamam");
  assert.equal(readFileSync(join(k.kok, "oteki.md"), "utf8"), "öteki\n");
});
test("çakışmada durur, yarım rebase bırakmaz, yerel iş kaybolmaz", (t) => {
  const { k, ikinci } = uzakli(t);
  writeFileSync(join(ikinci, "hafiza.md"), "öteki makine\n");
  g(ikinci, "commit", "-q", "-am", "öteki"); g(ikinci, "push", "-q");
  writeFileSync(join(k.kok, "hafiza.md"), "bu makine\n");
  const s = esitle(k.kok);
  assert.equal(s.durum, "cakisma");
  assert.equal(existsSync(join(k.kok, ".git", "rebase-merge")) || existsSync(join(k.kok, ".git", "rebase-apply")), false);
  assert.match(g(k.kok, "log", "-1", "--format=%s"), /^beyinexe: eşitleme/);
  assert.equal(readFileSync(join(k.kok, "hafiza.md"), "utf8"), "bu makine\n");
});
test("sır içeren değişiklik gönderilmez, commit'lenmez", (t) => {
  const { k, uzak } = uzakli(t);
  const once = g(uzak, "rev-parse", "main");
  writeFileSync(join(k.kok, "anahtar.md"), "sk-ant-" + "q".repeat(30) + "\n");
  const s = esitle(k.kok);
  assert.equal(s.durum, "engellendi");
  assert.doesNotMatch(s.mesaj, /qqqq/);
  assert.equal(g(uzak, "rev-parse", "main"), once);
  assert.match(g(k.kok, "status", "--porcelain"), /anahtar\.md/);
});
test("büyük dosya gönderilmez", (t) => {
  const { k } = uzakli(t);
  writeFileSync(join(k.kok, "buyuk.bin"), "x".repeat(100));
  const s = esitle(k.kok, "ikisi", { buyukDosya: 50 });
  assert.equal(s.durum, "engellendi");
  assert.match(s.mesaj, /buyuk\.bin/);
});
test("kilit başkasındaysa beklemeden hata verir", (t) => {
  const { k } = uzakli(t);
  const birak = kilitAl(k.kok); t.after(birak);
  assert.throws(() => esitle(k.kok, "ikisi", { kilitSuresiMs: 200 }), KilitAlinamadi);
});
