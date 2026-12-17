import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { headSha, oturumCommitMesajlari, oturumFarki } from "../src/git/fark.ts";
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

/** origin'e bağlı kasa + uzağa başka bir makinenin gönderdiği bir not (henüz çekilmemiş). */
function uzakliKasa(t: { after(f: () => void): void }) {
  const k = gitKasaKur(); t.after(k.temizle);
  const dis = mkdtempSync(join(tmpdir(), "uzak-"));
  t.after(() => rmSync(dis, { recursive: true, force: true }));
  g(dis, "init", "-q", "--bare", "-b", "main", join(dis, "u.git"));
  g(k.kok, "remote", "add", "origin", join(dis, "u.git"));
  g(k.kok, "push", "-q", "-u", "origin", "main");
  const bas = headSha(k.kok);
  g(dis, "clone", "-q", join(dis, "u.git"), join(dis, "b"));
  g(join(dis, "b"), "config", "user.email", "t@ornek.invalid");
  g(join(dis, "b"), "config", "user.name", "t");
  writeFileSync(join(dis, "b", "uzaktan.md"), "uzaktan\n");
  g(join(dis, "b"), "add", "-A");
  g(join(dis, "b"), "commit", "-q", "-m", "başka makineden");
  g(join(dis, "b"), "push", "-q");
  return { k, bas };
}

test("oturum içinde uzaktan çekilen commit'ler farka girmez, bu oturumun commit'leri girer", (t) => {
  const { k, bas } = uzakliKasa(t);
  g(k.kok, "pull", "-q", "--ff-only");
  writeFileSync(join(k.kok, "yerel.md"), "yerel\n");
  g(k.kok, "add", "-A");
  g(k.kok, "commit", "-q", "-m", "yerel not");
  assert.deepEqual(oturumFarki(k.kok, bas), ["yerel.md"]);
});
test("pull --rebase sonrası oturumun kendi commit'i farkta kalır, uzaktan gelen girmez", (t) => {
  const { k, bas } = uzakliKasa(t);
  writeFileSync(join(k.kok, "yerel.md"), "yerel\n");
  g(k.kok, "add", "-A");
  g(k.kok, "commit", "-q", "-m", "yerel not");
  g(k.kok, "pull", "-q", "--rebase");
  assert.deepEqual(oturumFarki(k.kok, bas), ["yerel.md"]);
  assert.deepEqual(oturumCommitMesajlari(k.kok, bas), ["yerel not"]);
});
test("commit'lenmiş yeniden adlandırmada yalnız yeni ad gelir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const bas = headSha(k.kok);
  g(k.kok, "mv", "projeler/ornek/crlf.md", "projeler/ornek/tasindi.md");
  g(k.kok, "commit", "-q", "-m", "taşındı");
  assert.deepEqual(oturumFarki(k.kok, bas), ["projeler/ornek/tasindi.md"]);
});
test("çok commit'li oturumda fark tek tek değil toplu okunur ve eksiksizdir", (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const bas = headSha(k.kok);
  const beklenen: string[] = [];
  for (let i = 0; i < 12; i++) {
    const ad = `not-${String(i).padStart(2, "0")}.md`;
    writeFileSync(join(k.kok, ad), "x\n");
    g(k.kok, "add", "-A");
    g(k.kok, "commit", "-q", "-m", `not ${i}`);
    beklenen.push(ad);
  }
  assert.deepEqual(oturumFarki(k.kok, bas), beklenen);
});
test("yalnız uzaktan çekme yapıldıysa oturum farkı boş", (t) => {
  const { k, bas } = uzakliKasa(t);
  g(k.kok, "pull", "-q", "--ff-only");
  assert.deepEqual(oturumFarki(k.kok, bas), []);
});
