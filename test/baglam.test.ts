import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ayarOku } from "../src/kasa/ayar.ts";
import { oturumKaydiYaz } from "../src/kasa/oturum-kaydi.ts";
import { baglamGetir, PAKET_SINIRI } from "../src/motor/baglam.ts";
import { durumOku } from "../src/motor/yerel-durum.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

test("proje klasöründe: durum, bekleyenler ve kimlik pakette; yerel durum yazılır", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const b = baglamGetir({ kok: k.kok, cwd: join(k.kok, "projeler/ornek"), istemci: "claude-code", makine: "test" });
  assert.equal(b.proje, "ornek");
  assert.match(b.paket, /Sıradaki: test\./);
  assert.match(b.paket, /örnek iş/);
  assert.ok(b.paket.includes(b.kimlik));
  const d = durumOku(k.kok, b.kimlik);
  assert.equal(d?.baslangicSha, g(k.kok, "rev-parse", "HEAD"));
  assert.equal(d?.istemci, "claude-code");
});
test("son oturum kaydının sıradaki adımı pakette", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const { ayar, yalnizOku } = ayarOku(k.kok);
  oturumKaydiYaz({ kok: k.kok, ayar, yalnizOku, golge: false }, {
    kimlik: "a1b2c3d4e5f6", baslangic: new Date("2026-12-03T10:00:00Z"), makine: "m", istemci: "codex",
    proje: "ornek", dal: null, baslangicSha: null, bitisSha: null,
    yapilan: "x", kararlar: [], takilan: "", siradaki: "Kilit testini bitir",
  });
  const b = baglamGetir({ kok: k.kok, cwd: join(k.kok, "projeler/ornek"), istemci: "claude-code" });
  assert.match(b.paket, /Son oturum \(2026-12-03, codex\) sıradaki: Kilit testini bitir/);
});
test("paket sınırı aşılmaz; aktif proje ve uyarılar kesilmez", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  writeFileSync(join(k.kok, "hafiza.md"), "---\ntitle: H\ntype: memory\n---\n\n## Bekleyen\n" + "- uzun satır ornek\n".repeat(2000));
  const b = baglamGetir({ kok: k.kok, cwd: join(k.kok, "projeler/ornek"), istemci: "x" });
  assert.ok(b.paket.length <= PAKET_SINIRI, String(b.paket.length));
  assert.match(b.paket, /## Aktif proje\n\n\*\*ornek\*\*/);
  assert.match(b.paket, /hafiza\.md \d+\/100 satır/);
});
test("worktree ana daldan geride ise uyarı verir", (t) => {
  const k = gitKasaKur(true); t.after(k.temizle);
  writeFileSync(join(k.kok, "yeni.md"), "x\n");
  g(k.kok, "add", "-A");
  g(k.kok, "commit", "-q", "-m", "ana");
  const b = baglamGetir({ kok: k.kok, cwd: k.worktree!, istemci: "x" });
  assert.match(b.paket, /Bu worktree ana daldan 1 commit geride/);
});
test("kasa kökünde genel oturum", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const b = baglamGetir({ kok: k.kok, cwd: k.kok, istemci: "x" });
  assert.equal(b.proje, null);
  assert.match(b.paket, /genel oturum/);
});

import { GOLGE_DIZINI } from "../src/koruma/golge.ts";

test("gölgedeki son oturum kaydı ve otomatik taslak uyarısı pakette", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const { ayar, yalnizOku } = ayarOku(k.kok);
  oturumKaydiYaz({ kok: k.kok, ayar, yalnizOku, golge: true }, {
    kimlik: "dddddddddddd", baslangic: new Date("2026-12-04T09:00:00Z"), makine: "m", istemci: "claude-code",
    proje: "ornek", dal: null, baslangicSha: null, bitisSha: null,
    yapilan: "Otomatik taslak: model oturum kaydı yazmadan oturum kapandı. Değişen dosyalar: a.md",
    kararlar: [], takilan: "", siradaki: "—",
  });
  const b = baglamGetir({ kok: k.kok, cwd: join(k.kok, "projeler/ornek"), istemci: "x" });
  assert.match(b.paket, /Son oturum \(2026-12-04, claude-code\)/);
  assert.match(b.paket, /Önceki oturum kayıt yazmadan kapandı/);
  assert.ok(GOLGE_DIZINI.length > 0);
});

test("hafıza başlığı ayardaki dosya adını kullanır; satırlar tekrarlanmaz", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  writeFileSync(join(k.kok, "hafiza.md"), "---\ntitle: H\ntype: memory\n---\n\n## Bekleyen\n- ornek projesinde iş\n");
  const b = baglamGetir({ kok: k.kok, cwd: join(k.kok, "projeler/ornek"), istemci: "x" });
  assert.match(b.paket, /## Hafıza \(hafiza\.md\)/);
  assert.equal(b.paket.split("- ornek projesinde iş").length - 1, 1);
});
