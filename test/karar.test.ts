import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { kararYaz, KararHatasi } from "../src/motor/karar.ts";
import { GOLGE_DIZINI } from "../src/koruma/golge.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

const simdi = new Date("2026-12-04T18:05:00Z");

test("genel karar: yeni dosya + INDEX satırı, iki commit", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const s = kararYaz({ kok: k.kok, karar: "Sır istisnası yok", neden: "Gerek yoktu", kapsam: "genel", proje: null, golge: false, simdi });
  assert.equal(s.dosya, "kararlar/2026-12-04-sir-istisnasi-yok.md");
  assert.equal(s.shalar.length, 2);
  assert.match(readFileSync(join(k.kok, s.dosya), "utf8"), /## Neden\n\nGerek yoktu/);
  assert.match(readFileSync(join(k.kok, "kararlar/INDEX.md"), "utf8"), /- \[\[2026-12-04-sir-istisnasi-yok\]\] — Sır istisnası yok\n$/);
});
test("aynı gün aynı karar adı: -2 eki, eski dosya değişmez", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  kararYaz({ kok: k.kok, karar: "Aynı", neden: "bir", kapsam: "genel", proje: null, golge: false, simdi });
  const s = kararYaz({ kok: k.kok, karar: "Aynı", neden: "iki", kapsam: "genel", proje: null, golge: false, simdi });
  assert.equal(s.dosya, "kararlar/2026-12-04-ayni-2.md");
});
test("proje kararı: karar dosyası yoksa oluşturulur, sonra yalnız satır eklenir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const a = kararYaz({ kok: k.kok, karar: "TypeScript", neden: "MCP SDK", kapsam: "proje", proje: "ornek", golge: false, simdi });
  const b = kararYaz({ kok: k.kok, karar: "Ayrı repo", neden: "Kasa temiz kalır", kapsam: "proje", proje: "ornek", golge: false, simdi });
  assert.equal(a.dosya, "projeler/ornek/process/kararlar.md");
  assert.equal(a.shalar.length, 2);
  assert.equal(b.shalar.length, 1);
  const metin = readFileSync(join(k.kok, a.dosya), "utf8");
  assert.match(metin, /- 2026-12-04 \*\*TypeScript\*\*: MCP SDK\n- 2026-12-04 \*\*Ayrı repo\*\*: Kasa temiz kalır\n$/);
  assert.equal(g(k.kok, "status", "--porcelain"), "");
});
test("proje kararı projesiz reddedilir; boş karar reddedilir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  assert.throws(() => kararYaz({ kok: k.kok, karar: "x", neden: "y", kapsam: "proje", proje: null, golge: false }), KararHatasi);
  assert.throws(() => kararYaz({ kok: k.kok, karar: " ", neden: "y", kapsam: "genel", proje: null, golge: false }), KararHatasi);
});
test("gölgede commit yok, gerçek dosya oluşmaz", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const s = kararYaz({ kok: k.kok, karar: "Gölge", neden: "deneme", kapsam: "genel", proje: null, golge: true, simdi });
  assert.deepEqual(s.shalar, []);
  assert.equal(existsSync(join(k.kok, s.dosya)), false);
  assert.ok(existsSync(join(k.kok, GOLGE_DIZINI, s.dosya)));
});
test("onBilgi.yazar genel ve proje kararlarının author alanına yazılır", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const yol = join(k.kok, "beyinexe.json");
  writeFileSync(yol, JSON.stringify({ ...JSON.parse(readFileSync(yol, "utf8")), onBilgi: { yazar: "claude" } }));
  g(k.kok, "commit", "-q", "-am", "yazar claude");
  const a = kararYaz({ kok: k.kok, karar: "Genel", neden: "n", kapsam: "genel", proje: null, golge: false, simdi });
  const b = kararYaz({ kok: k.kok, karar: "Proje", neden: "n", kapsam: "proje", proje: "ornek", golge: false, simdi });
  assert.match(readFileSync(join(k.kok, a.dosya), "utf8"), /\nauthor: claude\n/);
  assert.match(readFileSync(join(k.kok, b.dosya), "utf8"), /\nauthor: claude\n/);
});
