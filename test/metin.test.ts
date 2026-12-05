import { test } from "node:test";
import assert from "node:assert/strict";
import { bicimBul, govdeAl, satirEkle } from "../src/kasa/metin.ts";

test("LF dosyaya satır ekler", () => {
  assert.equal(satirEkle("a\nb\n", "c"), "a\nb\nc\n");
});
test("sonda yeni satır yoksa önce ekler", () => {
  assert.equal(satirEkle("a", "b"), "a\nb\n");
});
test("boş dosyaya ekler", () => {
  assert.equal(satirEkle("", "a"), "a\n");
});
test("CRLF korunur", () => {
  assert.equal(satirEkle("a\r\nb\r\n", "c"), "a\r\nb\r\nc\r\n");
});
test("BOM korunur", () => {
  assert.equal(satirEkle("﻿a\n", "b"), "﻿a\nb\n");
});
test("biçim bulunur ve gövde LF'ye iner", () => {
  assert.deepEqual(bicimBul("﻿x\r\ny\r\n"), { bom: true, eol: "\r\n" });
  assert.equal(govdeAl("﻿x\r\ny\r\n"), "x\ny\n");
});
