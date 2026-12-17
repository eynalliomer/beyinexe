import { test } from "node:test";
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { ayarOku, AyarHatasi, AYAR_YOLU, yazarAdi, oturumTuru } from "../src/kasa/ayar.ts";
import { sahteKasaKur, ORNEK_AYAR } from "./yardimci/sahte-kasa.ts";

test("geçerli ayar okunur, yazılabilir", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  const s = ayarOku(k.kok);
  assert.equal(s.ayar.roller.kararlar, "kararlar");
  assert.equal(s.yalnizOku, false);
});
test("yeni şema sürümü yalnız okuma kipine düşer", (t) => {
  const k = sahteKasaKur({ ...ORNEK_AYAR, sema: 99 }); t.after(k.temizle);
  assert.equal(ayarOku(k.kok).yalnizOku, true);
});
test("mutlak yol reddedilir", (t) => {
  const k = sahteKasaKur({ ...ORNEK_AYAR, roller: { ...ORNEK_AYAR.roller, hafiza: "/etc/passwd" } }); t.after(k.temizle);
  assert.throws(() => ayarOku(k.kok), AyarHatasi);
});
test("kasadan çıkan yol reddedilir", (t) => {
  const k = sahteKasaKur({ ...ORNEK_AYAR, yasak: { ...ORNEK_AYAR.yasak, silinemez: ["../dis"] } }); t.after(k.temizle);
  assert.throws(() => ayarOku(k.kok), AyarHatasi);
});
test("Windows sürücü yolu reddedilir", (t) => {
  const k = sahteKasaKur({ ...ORNEK_AYAR, roller: { ...ORNEK_AYAR.roller, ham: "D:\\kasa\\ham" } }); t.after(k.temizle);
  assert.throws(() => ayarOku(k.kok), AyarHatasi);
});
test("ayar dosyası yoksa anlaşılır hata", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  rmSync(join(k.kok, AYAR_YOLU));
  assert.throws(() => ayarOku(k.kok), /ayar okunamadı/);
});

test("geçersiz saat dilimi reddedilir", (t) => {
  const k = sahteKasaKur({ ...ORNEK_AYAR, saatDilimi: "Mars/Olympus" }); t.after(k.temizle);
  assert.throws(() => ayarOku(k.kok), /saatDilimi geçersiz/);
});
test("onBilgi: yazar ve oturum türü okunur; yoksa varsayılanlar", (t) => {
  const k = sahteKasaKur({ ...ORNEK_AYAR, onBilgi: { yazar: "claude", oturumTuru: "conversation" } }); t.after(k.temizle);
  const { ayar } = ayarOku(k.kok);
  assert.equal(yazarAdi(ayar), "claude");
  assert.equal(oturumTuru(ayar), "conversation");
  const v = sahteKasaKur(); t.after(v.temizle);
  assert.equal(yazarAdi(ayarOku(v.kok).ayar), "beyinexe");
  assert.equal(oturumTuru(ayarOku(v.kok).ayar), "oturum");
});
test("onBilgi: YAML'ı bozabilecek ya da boş değer reddedilir", (t) => {
  for (const onBilgi of [{ yazar: "a: b" }, { yazar: "" }, { oturumTuru: "x\ny" }, { yazar: 5 }, "claude", ["claude"]]) {
    const k = sahteKasaKur({ ...ORNEK_AYAR, onBilgi }); t.after(k.temizle);
    assert.throws(() => ayarOku(k.kok), AyarHatasi, JSON.stringify(onBilgi));
  }
});
test("otomatikCommitler: metin listesi kabul edilir, başka biçim reddedilir", (t) => {
  const k = sahteKasaKur({ ...ORNEK_AYAR, otomatikCommitler: ["Eşitleme:", "yedek:"] }); t.after(k.temizle);
  assert.deepEqual(ayarOku(k.kok).ayar.otomatikCommitler, ["Eşitleme:", "yedek:"]);
  for (const otomatikCommitler of ["Eşitleme:", [5], [""], { a: 1 }]) {
    const b = sahteKasaKur({ ...ORNEK_AYAR, otomatikCommitler }); t.after(b.temizle);
    assert.throws(() => ayarOku(b.kok), AyarHatasi, JSON.stringify(otomatikCommitler));
  }
});
