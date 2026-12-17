import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { calistir } from "../src/cli.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

const ortam = (kok: string, golge = "0") => ({ BEYINEXE_KASA: kok, BEYINEXE_GOLGE: golge });

test("baglam: paketi yazar, ilk satırda kimlik", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const s = calistir(["baglam", "--cwd", join(k.kok, "projeler/ornek"), "--istemci", "test"], ortam(k.kok));
  assert.equal(s.kod, 0);
  assert.match(s.cikti, /^beyinexe açılış paketi · oturum [a-f0-9]{12}/);
});
test("kasa yolu yoksa anlaşılır hata, kod 1", () => {
  const s = calistir(["baglam"], {});
  assert.equal(s.kod, 1);
  assert.match(s.cikti, /kasa yolu yok/);
});
test("kapat: JSON girdiyle kayıt yazar (gölge kapalı ortamda commit)", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const kimlik = /oturum ([a-f0-9]{12})/.exec(calistir(["baglam", "--cwd", k.kok, "--istemci", "test"], ortam(k.kok)).cikti)![1];
  const girdi = join(mkdtempSync(join(tmpdir(), "girdi-")), "g.json");
  writeFileSync(girdi, JSON.stringify({ yapilan: "deneme", kararlar: [], takilan: "", siradaki: "x" }));
  const s = calistir(["kapat", "--kimlik", kimlik, "--girdi", girdi], ortam(k.kok));
  assert.equal(s.kod, 0, s.cikti);
  assert.ok(JSON.parse(s.cikti).sha);
});
test("gölge yalnız BEYINEXE_GOLGE=1 ile açılır", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const kimlik = /oturum ([a-f0-9]{12})/.exec(calistir(["baglam", "--cwd", k.kok], { BEYINEXE_KASA: k.kok }).cikti)![1];
  const girdi = join(mkdtempSync(join(tmpdir(), "girdi-")), "g.json");
  writeFileSync(girdi, JSON.stringify({ yapilan: "deneme", kararlar: [], takilan: "", siradaki: "x" }));
  assert.equal(JSON.parse(calistir(["kapat", "--kimlik", kimlik, "--girdi", girdi], { BEYINEXE_KASA: k.kok }).cikti).golge, false);
  const s = calistir(["kapat", "--kimlik", kimlik, "--girdi", girdi], { BEYINEXE_KASA: k.kok, BEYINEXE_GOLGE: "1" });
  assert.equal(JSON.parse(s.cikti).golge, true);
});
test("geri-al yalnız beyinexe commit'lerini geri alır", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const insan = g(k.kok, "rev-parse", "HEAD");
  const s = calistir(["geri-al", "--sha", insan], ortam(k.kok));
  assert.equal(s.kod, 1);
  assert.match(s.cikti, /yalnız beyinexe commit/);
});
test("saglik: ayar ve kopya bilgisini JSON verir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const s = calistir(["saglik"], ortam(k.kok));
  assert.equal(s.kod, 0);
  const j = JSON.parse(s.cikti);
  assert.equal(j.ayar, "tamam");
  assert.equal(j.kopya.dal, "main");
});
test("golge-rapor: gölgedeki dosyaları listeler", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  calistir(["karar", "--karar", "Gölge denemesi", "--neden", "test", "--kapsam", "genel"], { BEYINEXE_KASA: k.kok, BEYINEXE_GOLGE: "1" });
  const s = calistir(["golge-rapor"], { BEYINEXE_KASA: k.kok, BEYINEXE_GOLGE: "1" });
  assert.equal(s.kod, 0);
  assert.match(s.cikti, /kararlar\/\d{4}-\d{2}-\d{2}-golge-denemesi\.md/);
});

test("kanca: --girdi ile SessionStart JSON'u; kasa yoksa boş çıktı, kod 0", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const girdi = join(mkdtempSync(join(tmpdir(), "girdi-")), "g.json");
  writeFileSync(girdi, JSON.stringify({ session_id: "s1", cwd: k.kok }));
  const s = calistir(["kanca", "oturum-basi", "--girdi", girdi], {});
  assert.equal(s.kod, 0);
  assert.equal(JSON.parse(s.cikti).hookSpecificOutput.hookEventName, "SessionStart");
  writeFileSync(girdi, JSON.stringify({ session_id: "s1", cwd: mkdtempSync(join(tmpdir(), "bos-")) }));
  assert.deepEqual(calistir(["kanca", "oturum-basi", "--girdi", girdi], {}), { kod: 0, cikti: "" });
});

test("kanca dur: eşik aşılınca block JSON'u, ikinci çağrıda boş çıktı", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const girdi = join(mkdtempSync(join(tmpdir(), "girdi-")), "g.json");
  writeFileSync(girdi, JSON.stringify({ session_id: "s-dur", cwd: k.kok }));
  calistir(["kanca", "oturum-basi", "--girdi", girdi], {});
  for (let i = 0; i < 3; i++) writeFileSync(join(k.kok, `yeni-${i}.md`), "x\n");
  writeFileSync(girdi, JSON.stringify({ session_id: "s-dur", cwd: k.kok, hook_event_name: "Stop", stop_hook_active: false }));
  const s = calistir(["kanca", "dur", "--girdi", girdi], {});
  assert.equal(s.kod, 0);
  assert.equal(JSON.parse(s.cikti).decision, "block");
  assert.deepEqual(calistir(["kanca", "dur", "--girdi", girdi], {}), { kod: 0, cikti: "" });
});
test("kanca --istemci codex", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const girdi = join(mkdtempSync(join(tmpdir(), "girdi-")), "g.json");
  writeFileSync(girdi, JSON.stringify({ session_id: "cx", cwd: k.kok }));
  const s = calistir(["kanca", "oturum-basi", "--istemci", "codex", "--girdi", girdi], {});
  assert.equal(s.kod, 0);
  assert.match(s.cikti, /açılış paketi/);
});

test("kanca varsayılan olarak gerçek yazar", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const girdi = join(mkdtempSync(join(tmpdir(), "girdi-")), "g.json");
  writeFileSync(girdi, JSON.stringify({ session_id: "gk", cwd: k.kok }));
  calistir(["kanca", "oturum-basi", "--kasa", k.kok, "--girdi", girdi], {});
  writeFileSync(join(k.kok, "hafiza.md"), "değişti\n");
  calistir(["kanca", "oturum-sonu", "--kasa", k.kok, "--girdi", girdi], {});
  assert.match(g(k.kok, "log", "-1", "--format=%s"), /^beyinexe: oturum kaydı/);
});
