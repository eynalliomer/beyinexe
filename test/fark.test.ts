import { test } from "node:test";
import assert from "node:assert/strict";
import { utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { headSha, oturumFarki } from "../src/git/fark.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

test("commit'lenen, değişen ve yeni dosyalar birlikte gelir; yok sayılanlar gelmez", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const bas = headSha(k.kok);
  writeFileSync(join(k.kok, "projeler/ornek/CLAUDE.md"), "değişti\n");
  g(k.kok, "commit", "-q", "-a", "-m", "Stop kancası gibi toplu commit");
  writeFileSync(join(k.kok, "hafiza.md"), "değişti\n");
  writeFileSync(join(k.kok, "projeler/ornek/yeni.md"), "yeni\n");
  writeFileSync(join(k.kok, "._artik"), "x");
  assert.deepEqual(oturumFarki(k.kok, bas), [
    "hafiza.md",
    "projeler/ornek/CLAUDE.md",
    "projeler/ornek/yeni.md",
  ]);
});
test("değişiklik yoksa boş liste", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  assert.deepEqual(oturumFarki(k.kok, headSha(k.kok)), []);
});
test("yeniden adlandırmada yeni ad gelir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const bas = headSha(k.kok);
  g(k.kok, "mv", "projeler/ornek/crlf.md", "projeler/ornek/tasindi.md");
  assert.deepEqual(oturumFarki(k.kok, bas), ["projeler/ornek/tasindi.md"]);
});
test("adlar NFC döner", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  writeFileSync(join(k.kok, "çözüm.md".normalize("NFD")), "x\n");
  assert.deepEqual(oturumFarki(k.kok, headSha(k.kok)), ["çözüm.md".normalize("NFC")]);
});
test("başlangıç SHA'sı yoksa yalnız çalışma ağacı", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  writeFileSync(join(k.kok, "hafiza.md"), "değişti\n");
  assert.deepEqual(oturumFarki(k.kok, null), ["hafiza.md"]);
});

test("takip edilmeyen eski dosyalar oturum farkına girmez; oturumda oluşanlar girer", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  writeFileSync(join(k.kok, "eski-not.md"), "x\n");
  const gecmis = new Date(Date.now() - 3600_000);
  utimesSync(join(k.kok, "eski-not.md"), gecmis, gecmis);
  const bas = new Date(Date.now() - 1000);
  writeFileSync(join(k.kok, "yeni-not.md"), "y\n");
  assert.deepEqual(oturumFarki(k.kok, headSha(k.kok), bas), ["yeni-not.md"]);
});
