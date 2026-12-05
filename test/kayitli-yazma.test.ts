import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ayarOku } from "../src/kasa/ayar.ts";
import type { YazmaBaglami } from "../src/kasa/yaz.ts";
import { BolgeIhlali } from "../src/koruma/bolge.ts";
import { kayitliYaz } from "../src/git/kayitli-yazma.ts";
import { kilitAl, kilitYolu, KilitAlinamadi } from "../src/git/kilit.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

function kur(t: { after(f: () => void): void }, golge = false): YazmaBaglami {
  const k = gitKasaKur(); t.after(k.temizle);
  const { ayar, yalnizOku } = ayarOku(k.kok);
  return { kok: k.kok, ayar, yalnizOku, golge };
}

test("gerçek yazma tek dosyalık bir commit üretir, kilit bırakılır", (t) => {
  const b = kur(t);
  const s = kayitliYaz(b, { goreli: "projeler/ornek/not.md", islem: "olustur", icerik: "x\n" }, "beyinexe: not");
  assert.ok(s.sha);
  assert.equal(g(b.kok, "show", "--name-only", "--format=", "HEAD"), "projeler/ornek/not.md");
  assert.ok(!existsSync(kilitYolu(b.kok)));
});
test("gölge yazma commit üretmez, çalışma ağacı temiz kalır", (t) => {
  const b = kur(t, true);
  const once = g(b.kok, "rev-parse", "HEAD");
  const s = kayitliYaz(b, { goreli: "hafiza.md", islem: "ekle", icerik: "gölge" }, "beyinexe: hafıza");
  assert.equal(s.sha, null);
  assert.equal(g(b.kok, "rev-parse", "HEAD"), once);
  assert.equal(g(b.kok, "status", "--porcelain"), "");
});
test("reddedilen yazma commit üretmez, kilit yine bırakılır", (t) => {
  const b = kur(t);
  const once = g(b.kok, "rev-parse", "HEAD");
  assert.throws(
    () => kayitliYaz(b, { goreli: "kisisel/hedefler.md", islem: "degistir", icerik: "x\n" }, "beyinexe: x"),
    BolgeIhlali,
  );
  assert.equal(g(b.kok, "rev-parse", "HEAD"), once);
  assert.ok(!existsSync(kilitYolu(b.kok)));
});
test("kilit başkasındaysa yazma hiç yapılmaz", (t) => {
  const b = kur(t);
  const birak = kilitAl(b.kok); t.after(birak);
  assert.throws(
    () => kayitliYaz(b, { goreli: "projeler/ornek/k.md", islem: "olustur", icerik: "x\n" }, "beyinexe: k", 200),
    KilitAlinamadi,
  );
  assert.ok(!existsSync(join(b.kok, "projeler/ornek/k.md")));
});
