import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ayarOku } from "../src/kasa/ayar.ts";
import { kayitYolu, type OturumKaydi } from "../src/kasa/oturum-kaydi.ts";
import { GOLGE_DIZINI } from "../src/koruma/golge.ts";
import { kancaCalistir, kasaBul, HATIRLATMA_ESIGI } from "../src/motor/kanca.ts";
import { istemciOturumuylaBul } from "../src/motor/yerel-durum.ts";
import { oturumuKapat } from "../src/motor/kapanis.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

const ac = (kok: string, cwd: string, sid = "claude-1") => kancaCalistir("oturum-basi", { session_id: sid, cwd }, {});

test("kasa ortam değişkeni olmadan ana git kökünden bulunur (worktree dahil)", (t) => {
  const k = gitKasaKur(true); t.after(k.temizle);
  assert.equal(kasaBul({}, k.worktree!), k.kok);
  assert.equal(kasaBul({}, mkdtempSync(join(tmpdir(), "bos-"))), null);
});
test("oturum-basi: SessionStart bağlamı döner, Claude oturumu eşlenir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const cikti = JSON.parse(ac(k.kok, join(k.kok, "projeler/ornek"))!);
  assert.equal(cikti.hookSpecificOutput.hookEventName, "SessionStart");
  assert.match(cikti.hookSpecificOutput.additionalContext, /açılış paketi/);
  assert.equal(istemciOturumuylaBul(k.kok, "claude-1")?.istemci, "claude-code");
});
test("hatirlat: eşik altında sessiz, üstünde hatırlatır, en çok 3 kez", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  ac(k.kok, k.kok);
  const g = { session_id: "claude-1", cwd: k.kok };
  assert.equal(kancaCalistir("hatirlat", g, {}), null);
  for (let i = 0; i < HATIRLATMA_ESIGI; i++) writeFileSync(join(k.kok, `yeni-${i}.md`), "x\n");
  const ilk = JSON.parse(kancaCalistir("hatirlat", g, {})!);
  assert.equal(ilk.hookSpecificOutput.hookEventName, "UserPromptSubmit");
  assert.match(ilk.hookSpecificOutput.additionalContext, /oturumu_kapat/);
  kancaCalistir("hatirlat", g, {});
  kancaCalistir("hatirlat", g, {});
  assert.equal(kancaCalistir("hatirlat", g, {}), null);
});
test("hatirlat: kayıt yazıldıysa sessiz", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  ac(k.kok, k.kok);
  for (let i = 0; i < HATIRLATMA_ESIGI; i++) writeFileSync(join(k.kok, `yeni-${i}.md`), "x\n");
  const d = istemciOturumuylaBul(k.kok, "claude-1")!;
  oturumuKapat({ kok: k.kok, kimlik: d.kimlik, yapilan: "yeni dosyalar", kararlar: [], takilan: "", siradaki: "x", golge: true });
  assert.equal(kancaCalistir("hatirlat", { session_id: "claude-1", cwd: k.kok }, {}), null);
});
test("oturum-sonu: değişiklik var ve kayıt yoksa gölgeye otomatik taslak", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  ac(k.kok, k.kok);
  writeFileSync(join(k.kok, "hafiza.md"), "değişti\n");
  assert.equal(kancaCalistir("oturum-sonu", { session_id: "claude-1", cwd: k.kok }, { BEYINEXE_GOLGE: "1" }), null);
  const d = istemciOturumuylaBul(k.kok, "claude-1")!;
  const yol = kayitYolu(ayarOku(k.kok).ayar, { kimlik: d.kimlik, baslangic: new Date(d.baslangic), makine: d.makine } as OturumKaydi);
  assert.match(readFileSync(join(k.kok, GOLGE_DIZINI, yol), "utf8"), /Otomatik taslak: .*hafiza\.md/);
  assert.equal(existsSync(join(k.kok, yol)), false);
});
test("oturum-sonu: değişiklik yoksa taslak yok", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  ac(k.kok, k.kok);
  kancaCalistir("oturum-sonu", { session_id: "claude-1", cwd: k.kok }, {});
  assert.equal(existsSync(join(k.kok, GOLGE_DIZINI)), false);
});
test("bilinmeyen olay, eşlenmemiş oturum ve kasa dışı klasör sessizce null", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  assert.equal(kancaCalistir("bilinmeyen", { session_id: "x", cwd: k.kok }, {}), null);
  assert.equal(kancaCalistir("hatirlat", { session_id: "eslenmemis", cwd: k.kok }, {}), null);
  assert.equal(kancaCalistir("oturum-basi", { session_id: "x", cwd: mkdtempSync(join(tmpdir(), "bos-")) }, {}), null);
});

test("istemci adı verilebilir (Codex), varsayılan claude-code", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  kancaCalistir("oturum-basi", { session_id: "codex-1", cwd: k.kok }, {}, "codex");
  assert.equal(istemciOturumuylaBul(k.kok, "codex-1")?.istemci, "codex");
  kancaCalistir("oturum-basi", { session_id: "claude-9", cwd: k.kok }, {});
  assert.equal(istemciOturumuylaBul(k.kok, "claude-9")?.istemci, "claude-code");
});

test("eşitleme açıkken oturum başında uzaktan çekilir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const ayarYolu = join(k.kok, "beyinexe.json");
  const ayar = JSON.parse(readFileSync(ayarYolu, "utf8"));
  writeFileSync(ayarYolu, JSON.stringify({ ...ayar, esitleme: true }));
  g(k.kok, "commit", "-q", "-am", "eşitleme açık");
  const dis = mkdtempSync(join(tmpdir(), "uzak-"));
  g(dis, "init", "-q", "--bare", "-b", "main", join(dis, "u.git"));
  g(k.kok, "remote", "add", "origin", join(dis, "u.git"));
  g(k.kok, "push", "-q", "-u", "origin", "main");
  g(dis, "clone", "-q", join(dis, "u.git"), join(dis, "b"));
  g(join(dis, "b"), "config", "user.email", "t@ornek.invalid"); g(join(dis, "b"), "config", "user.name", "t");
  writeFileSync(join(dis, "b", "uzaktan.md"), "uzaktan\n");
  g(join(dis, "b"), "add", "-A"); g(join(dis, "b"), "commit", "-q", "-m", "u"); g(join(dis, "b"), "push", "-q");
  kancaCalistir("oturum-basi", { session_id: "e1", cwd: k.kok }, {});
  assert.ok(existsSync(join(k.kok, "uzaktan.md")));
});
