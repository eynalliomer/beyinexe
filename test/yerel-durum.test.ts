import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { durumOku, durumYaz, DURUM_DIZINI, GecersizKimlik, type OturumDurumu } from "../src/motor/yerel-durum.ts";
import { sahteKasaKur } from "./yardimci/sahte-kasa.ts";

const d: OturumDurumu = {
  kimlik: "a1b2c3d4e5f6", baslangic: "2026-12-04T18:05:00.000Z", istemci: "claude-code",
  makine: "test", cwd: "/tmp", proje: "ornek", dal: "main", baslangicSha: "abc",
};

test("yazılan durum aynen okunur, yeri git dışı state klasörü", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  durumYaz(k.kok, d);
  assert.deepEqual(durumOku(k.kok, d.kimlik), d);
  assert.ok(existsSync(join(k.kok, DURUM_DIZINI, "a1b2c3d4e5f6.json")));
  assert.ok(DURUM_DIZINI.startsWith(".beyinexe/"));
});
test("olmayan oturum null", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  assert.equal(durumOku(k.kok, "ffffffffffff"), null);
});
test("geçersiz kimlik yol dışına çıkamaz", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  assert.throws(() => durumOku(k.kok, "../../memory"), GecersizKimlik);
  assert.throws(() => durumYaz(k.kok, { ...d, kimlik: "../x" }), GecersizKimlik);
});

import { istemciOturumuylaBul } from "../src/motor/yerel-durum.ts";

test("istemci oturumuyla en yeni motor oturumu bulunur", (t) => {
  const k = sahteKasaKur(); t.after(k.temizle);
  durumYaz(k.kok, { ...d, kimlik: "aaaaaaaaaaaa", istemciOturumu: "claude-1", baslangic: "2026-12-04T10:00:00.000Z" });
  durumYaz(k.kok, { ...d, kimlik: "bbbbbbbbbbbb", istemciOturumu: "claude-1", baslangic: "2026-12-04T11:00:00.000Z" });
  durumYaz(k.kok, { ...d, kimlik: "cccccccccccc", istemciOturumu: "claude-2" });
  assert.equal(istemciOturumuylaBul(k.kok, "claude-1")?.kimlik, "bbbbbbbbbbbb");
  assert.equal(istemciOturumuylaBul(k.kok, "yok"), null);
});
