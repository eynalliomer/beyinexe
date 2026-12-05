import { test } from "node:test";
import assert from "node:assert/strict";
import { notAyristir } from "../src/kasa/onbilgi.ts";

test("front matter ve gövde ayrılır", () => {
  const n = notAyristir("---\ntitle: a\nstatus: aktif\ntags: [x, y]\n---\ngövde\n");
  assert.deepEqual(n.onbilgi, { title: "a", status: "aktif", tags: ["x", "y"] });
  assert.equal(n.govde, "gövde\n");
});
test("front matter yoksa boş nesne, gövde aynen", () => {
  const n = notAyristir("# Başlık\n");
  assert.deepEqual(n.onbilgi, {});
  assert.equal(n.govde, "# Başlık\n");
});
test("geçersiz YAML'da üst düzey satırlar düz metin okunur", () => {
  const n = notAyristir("---\ntitle: Başlık: alt\ntype: concept\n---\nx\n");
  assert.equal(n.onbilgi.title, "Başlık: alt");
  assert.equal(n.onbilgi.type, "concept");
  assert.equal(n.govde, "x\n");
});
test("CRLF ve BOM'lu dosya ayrıştırılır, biçim hatırlanır", () => {
  const n = notAyristir("﻿---\r\ntitle: c\r\n---\r\ny\r\n");
  assert.equal(n.onbilgi.title, "c");
  assert.equal(n.govde, "y\n");
  assert.deepEqual(n.bicim, { bom: true, eol: "\r\n" });
});
test("kapanmayan front matter gövde sayılır", () => {
  const n = notAyristir("---\ntitle: a\n");
  assert.deepEqual(n.onbilgi, {});
  assert.equal(n.govde, "---\ntitle: a\n");
});
