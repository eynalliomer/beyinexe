import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { gitKasaKur } from "./yardimci/gecici-git.ts";

const BIN = fileURLToPath(new URL("../bin/beyinexe-mcp.ts", import.meta.url));

test("ayrı süreç olarak stdio üzerinden çalışır, stdout'u kirletmez", async (t) => {
  const k = gitKasaKur(); t.after(k.temizle);
  const tasima = new StdioClientTransport({ command: process.execPath, args: [BIN], env: { ...process.env, BEYINEXE_KASA: k.kok } as Record<string, string>, stderr: "pipe" });
  const istemci = new Client({ name: "test", version: "0" });
  await istemci.connect(tasima);
  t.after(() => istemci.close());
  const r = await istemci.callTool({ name: "baglam_getir", arguments: { cwd: k.kok, istemci: "test" } });
  assert.match((r as { content: Array<{ text: string }> }).content[0].text, /açılış paketi/);
});
