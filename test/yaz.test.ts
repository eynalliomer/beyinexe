import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ayarOku } from "../src/kasa/ayar.ts";
import { yaz, YazmaReddedildi, type YazmaBaglami } from "../src/kasa/yaz.ts";
import { BolgeIhlali } from "../src/koruma/bolge.ts";
import { SirBulundu } from "../src/koruma/sir.ts";
import { GOLGE_DIZINI } from "../src/koruma/golge.ts";
import { sahteKasaKur } from "./yardimci/sahte-kasa.ts";

function kur(t: { after(f: () => void): void }, golge = false): YazmaBaglami {
  const k = sahteKasaKur(); t.after(k.temizle);
  const { ayar, yalnizOku } = ayarOku(k.kok);
  return { kok: k.kok, ayar, yalnizOku, golge };
}
const oku = (b: YazmaBaglami, y: string) => readFileSync(join(b.kok, y), "utf8");

test("yeni dosya oluşturur, ara klasörleri açar", (t) => {
  const b = kur(t);
  const s = yaz(b, { goreli: "projeler/ornek/yeni/not.md", islem: "olustur", icerik: "merhaba\n" });
  assert.equal(oku(b, "projeler/ornek/yeni/not.md"), "merhaba\n");
  assert.equal(s.golge, false);
});
test("var olan dosyayı 'olustur' ezmez", (t) => {
  const b = kur(t);
  assert.throws(() => yaz(b, { goreli: "hafiza.md", islem: "olustur", icerik: "x\n" }), YazmaReddedildi);
});
test("olmayan dosyaya 'degistir' ve 'ekle' reddedilir", (t) => {
  const b = kur(t);
  assert.throws(() => yaz(b, { goreli: "yok.md", islem: "degistir", icerik: "x\n" }), YazmaReddedildi);
  assert.throws(() => yaz(b, { goreli: "yok.md", islem: "ekle", icerik: "x" }), YazmaReddedildi);
});
test("ekleme CRLF biçimini korur", (t) => {
  const b = kur(t);
  yaz(b, { goreli: "projeler/ornek/crlf.md", islem: "ekle", icerik: "yeni" });
  assert.equal(oku(b, "projeler/ornek/crlf.md"), "---\r\ntitle: CRLF\r\ntype: concept\r\n---\r\nsatır\r\nyeni\r\n");
});
test("değiştirme BOM'u korur", (t) => {
  const b = kur(t);
  yaz(b, { goreli: "projeler/ornek/bom.md", islem: "degistir", icerik: "yeni gövde\n" });
  assert.equal(oku(b, "projeler/ornek/bom.md"), "\uFEFFyeni gövde\n");
});
test("NFD diskteki dosyaya NFC adla eklenir, yeni dosya açılmaz", (t) => {
  const b = kur(t);
  yaz(b, { goreli: "projeler/ornek/başlık-nfd.md".normalize("NFC"), islem: "ekle", icerik: "ek" });
  const adlar = readdirSync(join(b.kok, "projeler/ornek")).filter((a) => a.normalize("NFC") === "başlık-nfd.md".normalize("NFC"));
  assert.equal(adlar.length, 1);
});
test("yasak bölge reddedilir, dosya değişmez", (t) => {
  const b = kur(t);
  const once = oku(b, "kisisel/hedefler.md");
  assert.throws(() => yaz(b, { goreli: "kisisel/hedefler.md", islem: "degistir", icerik: "x\n" }), BolgeIhlali);
  assert.equal(oku(b, "kisisel/hedefler.md"), once);
});
test("karar dosyası değişmez, INDEX'e satır eklenir", (t) => {
  const b = kur(t);
  assert.throws(() => yaz(b, { goreli: "kararlar/2026-01-01-ilk.md", islem: "ekle", icerik: "x" }), BolgeIhlali);
  yaz(b, { goreli: "kararlar/INDEX.md", islem: "ekle", icerik: "- [[2026-12-04-yeni]] — yeni karar" });
  assert.match(oku(b, "kararlar/INDEX.md"), /2026-12-04-yeni/);
});
test("sır içeren içerik yazılmaz, dosya oluşmaz", (t) => {
  const b = kur(t);
  assert.throws(
    () => yaz(b, { goreli: "projeler/ornek/sir.md", islem: "olustur", icerik: "sk-ant-" + "x".repeat(30) + "\n" }),
    SirBulundu,
  );
  assert.equal(existsSync(join(b.kok, "projeler/ornek/sir.md")), false);
});
test("gölge kipinde gerçek dosya değişmez, ikinci ekleme gölgenin üstüne gider", (t) => {
  const b = kur(t, true);
  const once = oku(b, "hafiza.md");
  yaz(b, { goreli: "hafiza.md", islem: "ekle", icerik: "bir" });
  const s = yaz(b, { goreli: "hafiza.md", islem: "ekle", icerik: "iki" });
  assert.equal(oku(b, "hafiza.md"), once);
  assert.equal(s.golge, true);
  assert.equal(readFileSync(join(b.kok, GOLGE_DIZINI, "hafiza.md"), "utf8"), once + "bir\niki\n");
});
test("gölge kipinde de yasak bölge ve sır kuralları geçerli", (t) => {
  const b = kur(t, true);
  assert.throws(() => yaz(b, { goreli: "gunluk/a.md", islem: "olustur", icerik: "x\n" }), BolgeIhlali);
});
test("yalnız-okuma kipinde hiçbir yazma yapılmaz", (t) => {
  const b = { ...kur(t), yalnizOku: true };
  assert.throws(() => yaz(b, { goreli: "projeler/ornek/a.md", islem: "olustur", icerik: "x\n" }), YazmaReddedildi);
});
test("yazmadan sonra geçici dosya kalmaz", (t) => {
  const b = kur(t);
  yaz(b, { goreli: "projeler/ornek/temiz.md", islem: "olustur", icerik: "x\n" });
  assert.deepEqual(readdirSync(join(b.kok, "projeler/ornek")).filter((a) => a.endsWith(".tmp")), []);
});
test("yazma, dışarıdan değişen dosyanın son halinin üstüne yapılır", (t) => {
  const b = kur(t);
  writeFileSync(join(b.kok, "hafiza.md"), "dışarıdan\n");
  yaz(b, { goreli: "hafiza.md", islem: "ekle", icerik: "motor" });
  assert.equal(oku(b, "hafiza.md"), "dışarıdan\nmotor\n");
});
