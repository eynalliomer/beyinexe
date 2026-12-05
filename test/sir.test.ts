import { test } from "node:test";
import assert from "node:assert/strict";
import { sirTara, sirYoksaGec, SirBulundu } from "../src/koruma/sir.ts";

const ANTHROPIC = "sk-ant-" + "a".repeat(30);
const GITHUB = "ghp_" + "b".repeat(36);

test("temiz metinde bulgu yok", () => {
  assert.deepEqual(sirTara("Bugün P2b planını yazdık.\nsk- ile başlayan kısa şey: sk-abc\n"), []);
});
test("anahtar bulunur, satır numarası doğru", () => {
  assert.deepEqual(sirTara(`ilk satır\nanahtar: ${ANTHROPIC}\n`), [{ satir: 2, desen: "anthropic-anahtari" }]);
});
test("birden çok desen ayrı ayrı bulunur", () => {
  const b = sirTara(`${GITHUB}\nx\nAKIA${"C".repeat(16)}`);
  assert.deepEqual(b.map((x) => x.desen), ["github-token", "aws-erisim-anahtari"]);
});
test("PEM başlığını yalnızca anlatan metin yakalanmaz", () => {
  // Dizeler bölünür ki sır tarayıcılar bu test dosyasının kendisini "anahtar" sanmasın.
  assert.deepEqual(sirTara("Desen: -----BEGIN RSA PRIVATE" + " KEY----- satırını yakalar.\n"), []);
});
test("gövdeli PEM anahtarı yakalanır", () => {
  const pem = "-----BEGIN PRIVATE" + " KEY-----\n" + "M".repeat(64) + "\n-----END PRIVATE" + " KEY-----\n";
  assert.equal(sirTara(pem)[0]?.desen, "ozel-anahtar");
});
test("hata mesajı sırrın kendisini içermez", () => {
  try {
    sirYoksaGec(`x\n${ANTHROPIC}\n`);
    assert.fail("hata bekleniyordu");
  } catch (e) {
    assert.ok(e instanceof SirBulundu);
    assert.match(e.message, /satır 2: anthropic-anahtari/);
    assert.ok(!e.message.includes(ANTHROPIC));
  }
});
