import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { baglamGetir } from "../src/motor/baglam.ts";
import { oturumuKapat, OturumBulunamadi } from "../src/motor/kapanis.ts";
import { GOLGE_DIZINI } from "../src/koruma/golge.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

const kapat = (kok: string, kimlik: string, golge: boolean, yapilan = "hafiza.md güncellendi") =>
  oturumuKapat({ kok, kimlik, yapilan, kararlar: [], takilan: "", siradaki: "devam", golge });

test("gerçek kapanış: kayıt dosyası + tek dosyalık commit; anılmayan değişiklik listelenir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const b = baglamGetir({ kok: k.kok, cwd: join(k.kok, "projeler/ornek"), istemci: "claude-code", makine: "m" });
  writeFileSync(join(k.kok, "hafiza.md"), "değişti\n");
  writeFileSync(join(k.kok, "projeler/ornek/gizli-is.md"), "x\n");
  g(k.kok, "add", "-A");
  g(k.kok, "commit", "-q", "-m", "Eşitleme (Stop kancası gibi)");
  const s = kapat(k.kok, b.kimlik, false);
  assert.ok(s.sha);
  assert.equal(g(k.kok, "show", "--name-only", "--format=", "HEAD"), s.kayit);
  assert.ok(s.kayit.startsWith("oturumlar/"));
  assert.deepEqual(s.anilmayanlar, ["projeler/ornek/gizli-is.md"]);
});
test("aynı kimlikle ikinci kapanış aynı dosyayı günceller", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const b = baglamGetir({ kok: k.kok, cwd: k.kok, istemci: "x", makine: "m" });
  const a = kapat(k.kok, b.kimlik, false, "ilk");
  const s = kapat(k.kok, b.kimlik, false, "ikinci");
  assert.equal(a.kayit, s.kayit);
  assert.match(readFileSync(join(k.kok, s.kayit), "utf8"), /ikinci/);
  assert.equal(readdirSync(join(k.kok, s.kayit, "..")).length, 1);
});
test("gölge kapanış: commit yok, kayıt yalnız gölgede", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const b = baglamGetir({ kok: k.kok, cwd: k.kok, istemci: "x", makine: "m" });
  const once = g(k.kok, "rev-parse", "HEAD");
  const s = kapat(k.kok, b.kimlik, true);
  assert.equal(s.sha, null);
  assert.equal(g(k.kok, "rev-parse", "HEAD"), once);
  assert.equal(existsSync(join(k.kok, s.kayit)), false);
  assert.ok(existsSync(join(k.kok, GOLGE_DIZINI, s.kayit)));
});
test("bilinmeyen oturum reddedilir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  assert.throws(() => kapat(k.kok, "ffffffffffff", false), OturumBulunamadi);
});

test("kapanıştaki kararlar karar dosyalarına da yazılır ve sonraki pakette görünür", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const b = baglamGetir({ kok: k.kok, cwd: join(k.kok, "projeler/ornek"), istemci: "x", makine: "m" });
  oturumuKapat({
    kok: k.kok, kimlik: b.kimlik, yapilan: "x", takilan: "", siradaki: "y", golge: false,
    kararlar: [{ karar: "Proje kararı A", neden: "n1", kapsam: "proje" }, { karar: "Genel karar B", neden: "n2", kapsam: "genel" }],
  });
  assert.match(readFileSync(join(k.kok, "projeler/ornek/process/kararlar.md"), "utf8"), /\*\*Proje kararı A\*\*: n1/);
  assert.match(readFileSync(join(k.kok, "kararlar/INDEX.md"), "utf8"), /Genel karar B/);
  const sonraki = baglamGetir({ kok: k.kok, cwd: join(k.kok, "projeler/ornek"), istemci: "x", makine: "m" });
  assert.match(sonraki.paket, /Proje kararı A/);
});
