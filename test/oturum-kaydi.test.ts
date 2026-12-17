import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ayarOku } from "../src/kasa/ayar.ts";
import { notAyristir } from "../src/kasa/onbilgi.ts";
import { kayitYolu, oturumKaydiYaz, type OturumKaydi } from "../src/kasa/oturum-kaydi.ts";
import type { YazmaBaglami } from "../src/kasa/yaz.ts";
import { sahteKasaKur } from "./yardimci/sahte-kasa.ts";

const ornek = (ek: Partial<OturumKaydi> = {}): OturumKaydi => ({
  kimlik: "a1b2c3d4e5f6",
  baslangic: new Date("2026-12-04T18:05:00Z"), // UTC 18:05
  makine: "test-makinesi",
  istemci: "claude-code",
  proje: "ornek",
  dal: "claude/deneme",
  baslangicSha: "abc1234",
  bitisSha: null,
  yapilan: "P2b planı yazıldı.",
  kararlar: [{ karar: "Sır istisnası yok", neden: "Gerek yoktu", kapsam: "proje" }],
  takilan: "",
  siradaki: "P2b uygulaması.",
  ...ek,
});

function kur(t: { after(f: () => void): void }): YazmaBaglami {
  const k = sahteKasaKur(); t.after(k.temizle);
  const { ayar, yalnizOku } = ayarOku(k.kok);
  return { kok: k.kok, ayar, yalnizOku, golge: false };
}

test("kayıt yolu: ay klasörü, tarih-saat, makine, kısa kimlik", (t) => {
  const b = kur(t);
  assert.equal(kayitYolu(b.ayar, ornek()), "oturumlar/2026-12/2026-12-04-1805-test-makinesi-a1b2c3d4.md");
});
test("ilk çağrı oluşturur, aynı kimlikle ikinci çağrı aynı dosyayı günceller", (t) => {
  const b = kur(t);
  oturumKaydiYaz(b, ornek());
  oturumKaydiYaz(b, ornek({ yapilan: "P2b uygulandı.", bitisSha: "def5678" }));
  const dizin = join(b.kok, "oturumlar/2026-12");
  const dosyalar = readdirSync(dizin);
  assert.equal(dosyalar.length, 1);
  const n = notAyristir(readFileSync(join(dizin, dosyalar[0]), "utf8"));
  assert.equal(n.onbilgi.bitis_sha, "def5678");
  assert.match(n.govde, /P2b uygulandı\./);
  assert.doesNotMatch(n.govde, /P2b planı yazıldı\./);
});
test("front matter okunur; dört bölüm ve karar kapsamı yazılır", (t) => {
  const b = kur(t);
  const s = oturumKaydiYaz(b, ornek({ takilan: "" }));
  const n = notAyristir(readFileSync(s.tamYol, "utf8"));
  assert.equal(n.onbilgi.type, "oturum");
  assert.equal(n.onbilgi.istemci, "claude-code");
  assert.equal(n.onbilgi.proje, "ornek");
  assert.deepEqual(n.onbilgi.tags, ["oturum", "ornek"]);
  for (const bolum of ["## Ne yapıldı", "## Kararlar", "## Nerede takıldı", "## Sırada ne var"]) assert.ok(n.govde.includes(bolum), bolum);
  assert.match(n.govde, /- \*\*Sır istisnası yok\*\* \(proje\): Gerek yoktu/);
  assert.match(n.govde, /## Nerede takıldı\n\n—/);
});
test("başlıkta iki nokta front matter'ı bozmaz", (t) => {
  const b = kur(t);
  const s = oturumKaydiYaz(b, ornek({ proje: "a: b" }));
  assert.equal(notAyristir(readFileSync(s.tamYol, "utf8")).onbilgi.proje, "a: b");
});
test("kayıttaki sır yazmayı durdurur", (t) => {
  const b = kur(t);
  assert.throws(() => oturumKaydiYaz(b, ornek({ yapilan: "anahtar sk-ant-" + "z".repeat(30) })), /sır gibi görünen/);
});

test("gölge kipinde aynı kimlikle ikinci çağrı gölge dosyasını günceller", (t) => {
  const b = { ...kur(t), golge: true };
  oturumKaydiYaz(b, ornek());
  const s = oturumKaydiYaz(b, ornek({ yapilan: "ikinci" }));
  assert.equal(s.golge, true);
  assert.match(readFileSync(s.tamYol, "utf8"), /ikinci/);
});
test("onBilgi ayarı: kayıt author ve type alanlarını ayardan alır", (t) => {
  const b = kur(t);
  b.ayar = { ...b.ayar, onBilgi: { yazar: "claude", oturumTuru: "conversation" } };
  const n = notAyristir(readFileSync(oturumKaydiYaz(b, ornek()).tamYol, "utf8"));
  assert.equal(n.onbilgi.author, "claude");
  assert.equal(n.onbilgi.type, "conversation");
});
test("onBilgi yoksa author beyinexe, type oturum", (t) => {
  const n = notAyristir(readFileSync(oturumKaydiYaz(kur(t), ornek()).tamYol, "utf8"));
  assert.equal(n.onbilgi.author, "beyinexe");
  assert.equal(n.onbilgi.type, "oturum");
});
