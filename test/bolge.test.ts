import { test } from "node:test";
import assert from "node:assert/strict";
import { bolgeDenetle, yolNormal, BolgeIhlali } from "../src/koruma/bolge.ts";
import { ORNEK_AYAR } from "./yardimci/sahte-kasa.ts";
import type { Ayar } from "../src/kasa/ayar.ts";

const ayar = ORNEK_AYAR as Ayar;
const izinli = (yol: string, islem: Parameters<typeof bolgeDenetle>[2], varMi: boolean) =>
  assert.doesNotThrow(() => bolgeDenetle(ayar, yol, islem, varMi));
const yasak = (yol: string, islem: Parameters<typeof bolgeDenetle>[2], varMi: boolean) =>
  assert.throws(() => bolgeDenetle(ayar, yol, islem, varMi), BolgeIhlali);

test("yol normalleşir: NFC, eğik çizgi, ./ ve gereksiz ..", () => {
  assert.equal(yolNormal("./projeler\\ornek/../ornek/a.md"), "projeler/ornek/a.md");
  assert.equal(yolNormal("başlık.md".normalize("NFD")), "başlık.md".normalize("NFC"));
});
test("kasadan çıkan yol ihlaldir", () => {
  assert.throws(() => yolNormal("../dis.md"), BolgeIhlali);
  assert.throws(() => yolNormal("/etc/passwd"), BolgeIhlali);
  assert.throws(() => yolNormal("C:\\dis.md"), BolgeIhlali);
});
test("yazılamaz bölgeye hiçbir işlem yapılamaz", () => {
  yasak("kisisel/hedefler.md", "degistir", true);
  yasak("gunluk/yeni.md", "olustur", false);
  yasak("./gunluk/../gunluk/a.md", "ekle", true);
});
test("yalnız-ekleme bölgesi: yeni dosya ve INDEX satırı serbest", () => {
  izinli("kararlar/2026-12-04-yeni.md", "olustur", false);
  izinli("kararlar/INDEX.md", "ekle", true);
});
test("yalnız-ekleme bölgesi: var olanı değiştirme, ekleme, silme yasak", () => {
  yasak("kararlar/2026-01-01-ilk.md", "degistir", true);
  yasak("kararlar/2026-01-01-ilk.md", "ekle", true);
  yasak("kararlar/2026-01-01-ilk.md", "olustur", true);
  yasak("kararlar/INDEX.md", "degistir", true);
  yasak("kararlar/2026-01-01-ilk.md", "sil", true);
});
test("silinemez bölgede silme yasak, yazma serbest", () => {
  yasak("ham/manifest.csv", "sil", true);
  izinli("ham/yeni.md", "olustur", false);
});
test("bölge adının öneki başka klasörü yakalamaz", () => {
  izinli("gunluk-arsiv/a.md", "olustur", false);
});
