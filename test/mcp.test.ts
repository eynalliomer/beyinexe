import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { sunucuKur } from "../src/mcp.ts";
import { gitKasaKur, g } from "./yardimci/gecici-git.ts";

async function bagla(ortam: Record<string, string | undefined>) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const sunucu = sunucuKur(ortam);
  await sunucu.connect(a);
  const istemci = new Client({ name: "test", version: "0" });
  await istemci.connect(b);
  return { istemci, kapat: async () => { await istemci.close(); await sunucu.close(); } };
}
const yazi = (r: unknown) => ((r as { content: Array<{ text: string }> }).content[0].text);

test("üç araç listelenir", async (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const m = await bagla({ BEYINEXE_KASA: k.kok }); t.after(m.kapat);
  const adlar = (await m.istemci.listTools()).tools.map((x) => x.name).sort();
  assert.deepEqual(adlar, ["baglam_getir", "karar_yaz", "oturumu_kapat"]);
});
test("baglam_getir → oturumu_kapat uçtan uca (gölge kapalı: commit)", async (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const m = await bagla({ BEYINEXE_KASA: k.kok, BEYINEXE_GOLGE: "0" }); t.after(m.kapat);
  const paket = yazi(await m.istemci.callTool({ name: "baglam_getir", arguments: { cwd: join(k.kok, "projeler/ornek"), istemci: "test" } }));
  const kimlik = /oturum ([a-f0-9]{12})/.exec(paket)![1];
  const r = await m.istemci.callTool({ name: "oturumu_kapat", arguments: { kimlik, yapilan: "MCP denemesi", siradaki: "P3c" } });
  assert.equal((r as { isError?: boolean }).isError, undefined);
  const s = JSON.parse(yazi(r));
  assert.ok(s.sha);
  assert.equal(g(k.kok, "log", "-1", "--format=%s"), "beyinexe: oturum kaydı (test, ornek)");
});
test("BEYINEXE_GOLGE=1 ile karar_yaz commit üretmez", async (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const m = await bagla({ BEYINEXE_KASA: k.kok, BEYINEXE_GOLGE: "1" }); t.after(m.kapat);
  const s = JSON.parse(yazi(await m.istemci.callTool({ name: "karar_yaz", arguments: { karar: "MCP gölge", neden: "deneme", kapsam: "genel" } })));
  assert.equal(s.golge, true);
  assert.deepEqual(s.shalar, []);
});
test("kasa yoksa araç hata döner, sunucu çökmez", async (t) => {
  const m = await bagla({}); t.after(m.kapat);
  const r = await m.istemci.callTool({ name: "baglam_getir", arguments: { cwd: "/", istemci: "x" } });
  assert.equal((r as { isError?: boolean }).isError, true);
  assert.match(yazi(r), /kasa bulunamadı/);
  assert.equal((await m.istemci.listTools()).tools.length, 3);
});
test("bilinmeyen oturum hata olarak döner", async (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const m = await bagla({ BEYINEXE_KASA: k.kok, BEYINEXE_GOLGE: "0" }); t.after(m.kapat);
  const r = await m.istemci.callTool({ name: "oturumu_kapat", arguments: { kimlik: "ffffffffffff", yapilan: "x", siradaki: "y" } });
  assert.equal((r as { isError?: boolean }).isError, true);
  assert.match(yazi(r), /oturum bulunamadı/);
});
test("oturumu_kapat yalnız kimlik ve siradaki ile çağrılabilir", async (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const m = await bagla({ BEYINEXE_KASA: k.kok, BEYINEXE_GOLGE: "0" }); t.after(m.kapat);
  const paket = yazi(await m.istemci.callTool({ name: "baglam_getir", arguments: { cwd: k.kok, istemci: "test" } }));
  const kimlik = /oturum ([a-f0-9]{12})/.exec(paket)![1];
  const r = await m.istemci.callTool({ name: "oturumu_kapat", arguments: { kimlik, siradaki: "devam" } });
  assert.equal((r as { isError?: boolean }).isError, undefined);
  assert.ok(JSON.parse(yazi(r)).sha);
});
