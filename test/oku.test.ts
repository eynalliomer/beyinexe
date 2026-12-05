import { test } from "node:test";
import assert from "node:assert/strict";
import { ayarOku } from "../src/kasa/ayar.ts";
import { notOku, projeleriListele, NotBulunamadi } from "../src/kasa/oku.ts";
import { sahteKasaKur } from "./yardimci/sahte-kasa.ts";

test("projeler durumlarıyla listelenir, ._ artığı atlanır", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  const { ayar } = ayarOku(k.kok);
  assert.deepEqual(projeleriListele(k.kok, ayar), [
    { ad: "eski", durum: "bitti", repo: null },
    { ad: "ornek", durum: "aktif", repo: "~/kod/ornek" },
  ]);
});
test("CRLF not okunur, biçim korunur", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  const n = notOku(k.kok, "projeler/ornek/crlf.md");
  assert.equal(n.onbilgi.title, "CRLF");
  assert.equal(n.bicim.eol, "\r\n");
});
test("diskte NFD olan dosya NFC adla bulunur", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  const n = notOku(k.kok, "projeler/ornek/başlık-nfd.md".normalize("NFC"));
  assert.equal(n.onbilgi.title, "NFD");
});
test("olmayan not anlaşılır hata verir", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  assert.throws(() => notOku(k.kok, "projeler/yok.md"), NotBulunamadi);
});
test("kasa dışına çıkan yol reddedilir", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  assert.throws(() => notOku(k.kok, "../dis.md"), NotBulunamadi);
});
