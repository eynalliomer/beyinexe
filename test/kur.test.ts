import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { kur, type KurSecenekleri } from "../src/kurulum/kur.ts";
import { calistir as cli } from "../src/cli.ts";

function ortam(t: { after(f: () => void): void }) {
  const kok = mkdtempSync(join(tmpdir(), "kur-"));
  t.after(() => rmSync(kok, { recursive: true, force: true }));
  const ev = join(kok, "ev");
  mkdirSync(join(ev, ".claude"), { recursive: true });
  mkdirSync(join(ev, ".codex"), { recursive: true });
  const cagrilar: string[][] = [];
  const s: KurSecenekleri = {
    kasa: join(kok, "kasa"), ev, node: "/yol/node", tarih: "2026-12-05",
    komutVarMi: () => false, calistir: (k, a) => { cagrilar.push([k, ...a]); },
  };
  return { kok, ev, s, cagrilar };
}
const oku = (y: string) => JSON.parse(readFileSync(y, "utf8"));

test("yeni kasa: şablon kurulur, tarih yazılır, git reposu oluşur", (t) => {
  const o = ortam(t);
  kur(o.s);
  for (const f of ["CLAUDE.md", "AGENTS.md", "hafiza.md", "beyinexe.json", "projeler/ornek-proje/CLAUDE.md", "kisisel/hedefler.md"]) {
    assert.ok(existsSync(join(o.s.kasa, f)), f);
  }
  assert.match(readFileSync(join(o.s.kasa, "hafiza.md"), "utf8"), /created: 2026-12-05/);
  assert.ok(existsSync(join(o.s.kasa, ".git")));
});
test("var olan kasada yalnız eksik dosyalar eklenir, mevcut dosyaya dokunulmaz", (t) => {
  const o = ortam(t);
  mkdirSync(o.s.kasa, { recursive: true });
  writeFileSync(join(o.s.kasa, "hafiza.md"), "benim hafızam\n");
  kur(o.s);
  assert.equal(readFileSync(join(o.s.kasa, "hafiza.md"), "utf8"), "benim hafızam\n");
  assert.ok(existsSync(join(o.s.kasa, "CLAUDE.md")));
});
test("deneme kipinde hiçbir şey yazılmaz", (t) => {
  const o = ortam(t);
  const adimlar = kur({ ...o.s, dene: true });
  assert.equal(existsSync(o.s.kasa), false);
  assert.equal(existsSync(join(o.ev, ".claude", "settings.json")), false);
  assert.ok(adimlar.length > 0);
});
test("Claude Code ve Codex kancaları eklenir; mevcut ayarlar korunur, yedek alınır", (t) => {
  const o = ortam(t);
  const ayar = join(o.ev, ".claude", "settings.json");
  writeFileSync(ayar, JSON.stringify({ model: "x", hooks: { Stop: [{ hooks: [{ type: "command", command: "benim-kancam" }] }] } }));
  kur(o.s);
  const d = oku(ayar);
  assert.equal(d.model, "x");
  assert.equal(d.hooks.Stop[0].hooks[0].command, "benim-kancam");
  assert.match(JSON.stringify(d.hooks.SessionStart), /kanca oturum-basi --istemci claude-code --kasa/);
  assert.match(JSON.stringify(d.hooks.UserPromptSubmit), /kanca hatirlat/);
  assert.match(JSON.stringify(d.hooks.SessionEnd), /kanca oturum-sonu/);
  assert.equal(d.hooks.Stop.length, 2);
  assert.match(JSON.stringify(d.hooks.Stop[1]), /kanca dur --istemci claude-code/);
  assert.ok(existsSync(ayar + ".beyinexe-yedek"));
  const cx = oku(join(o.ev, ".codex", "hooks.json"));
  assert.equal(cx.hooks.SessionStart[0].matcher, "startup|resume");
  assert.match(JSON.stringify(cx.hooks), /--istemci codex/);
  assert.equal(cx.hooks.SessionEnd[0].hooks[0].timeout, 3);
  assert.match(JSON.stringify(cx.hooks.Stop), /kanca dur --istemci codex/);
});
test("ikinci kurulum hiçbir şeyi çoğaltmaz", (t) => {
  const o = ortam(t);
  kur(o.s);
  kur(o.s);
  const d = oku(join(o.ev, ".claude", "settings.json"));
  assert.equal(d.hooks.SessionStart.length, 1);
  assert.equal(oku(join(o.ev, ".codex", "hooks.json")).hooks.SessionStart.length, 1);
});
test("0.1.0'dan güncelleme: yeniden kurulum eksik Stop kancasını ekler, diğerlerini çoğaltmaz", (t) => {
  const o = ortam(t);
  kur(o.s);
  for (const yol of [join(o.ev, ".claude", "settings.json"), join(o.ev, ".codex", "hooks.json")]) {
    const d = oku(yol);
    delete d.hooks.Stop; // 0.1.0 kurulumunda Stop kancası yoktu
    writeFileSync(yol, JSON.stringify(d));
  }
  kur(o.s);
  for (const yol of [join(o.ev, ".claude", "settings.json"), join(o.ev, ".codex", "hooks.json")]) {
    const d = oku(yol);
    assert.equal(d.hooks.Stop.length, 1, yol);
    assert.match(JSON.stringify(d.hooks.Stop), /kanca dur/);
    assert.equal(d.hooks.SessionStart.length, 1, yol);
    assert.equal(d.hooks.UserPromptSubmit.length, 1, yol);
    assert.equal(d.hooks.SessionEnd.length, 1, yol);
  }
});
test("Cursor: mcp.json'a eklenir, diğer sunucular korunur", (t) => {
  const o = ortam(t);
  mkdirSync(join(o.ev, ".cursor"));
  writeFileSync(join(o.ev, ".cursor", "mcp.json"), JSON.stringify({ mcpServers: { baska: { command: "x" } } }));
  kur(o.s);
  const m = oku(join(o.ev, ".cursor", "mcp.json"));
  assert.equal(m.mcpServers.baska.command, "x");
  assert.equal(m.mcpServers.beyinexe.command, "/yol/node");
  assert.equal(m.mcpServers.beyinexe.env.BEYINEXE_KASA, o.s.kasa);
  assert.equal(m.mcpServers.beyinexe.env.BEYINEXE_GOLGE, "0");
});
test("claude ve codex komutu varsa MCP kaydı komutla yapılır, kayıtlıysa tekrar eklenmez", (t) => {
  const o = ortam(t);
  kur({ ...o.s, komutVarMi: () => true, calistir: (k, a) => { o.cagrilar.push([k, ...a]); if (a[1] === "get") throw new Error("yok"); } });
  const ekle = o.cagrilar.filter((c) => c[2] === "add");
  assert.equal(ekle.length, 2);
  assert.deepEqual(ekle[0].slice(0, 5), ["claude", "mcp", "add", "--scope", "user"]);
  assert.equal(ekle[1][0], "codex");
  o.cagrilar.length = 0;
  kur({ ...o.s, komutVarMi: () => true, calistir: (k, a) => { o.cagrilar.push([k, ...a]); } });
  assert.equal(o.cagrilar.filter((c) => c[2] === "add").length, 0);
});
test("bozuk ayar dosyasına dokunulmaz, adım atlandı olarak raporlanır", (t) => {
  const o = ortam(t);
  writeFileSync(join(o.ev, ".claude", "settings.json"), "{ bozuk");
  const adimlar = kur(o.s);
  assert.equal(readFileSync(join(o.ev, ".claude", "settings.json"), "utf8"), "{ bozuk");
  assert.ok(adimlar.some((a) => a.durum === "atlandi" && /Claude Code kancaları/.test(a.ne)));
});
test("kurulan kasada sağlık ve kanca çalışır", (t) => {
  const o = ortam(t);
  kur(o.s);
  const s = cli(["saglik", "--kasa", o.s.kasa], {});
  assert.equal(JSON.parse(s.cikti).ayar, "tamam");
  const girdi = join(o.kok, "g.json");
  writeFileSync(girdi, JSON.stringify({ session_id: "s", cwd: join(o.s.kasa, "projeler/ornek-proje") }));
  const k = cli(["kanca", "oturum-basi", "--kasa", o.s.kasa, "--girdi", girdi], {});
  assert.match(JSON.parse(k.cikti).hookSpecificOutput.additionalContext, /ornek-proje/);
});

test("--guncelle ile gölge açılır: kancalar değişir, MCP yeniden kaydedilir, çoğalma yok", (t) => {
  const o = ortam(t);
  kur(o.s);
  o.cagrilar.length = 0;
  kur({ ...o.s, golge: true, guncelle: true, komutVarMi: () => true, calistir: (k, a) => { o.cagrilar.push([k, ...a]); } });
  const d = oku(join(o.ev, ".claude", "settings.json"));
  assert.equal(d.hooks.SessionStart.length, 1);
  assert.match(d.hooks.SessionStart[0].hooks[0].command, /--golge/);
  assert.match(oku(join(o.ev, ".codex", "hooks.json")).hooks.SessionEnd[0].hooks[0].command, /--golge/);
  const ekle = o.cagrilar.filter((c) => c[2] === "add" || c[3] === "add");
  assert.ok(o.cagrilar.some((c) => c[1] === "mcp" && c[2] === "remove"));
  assert.ok(o.cagrilar.some((c) => c.includes("BEYINEXE_GOLGE=1")));
  assert.ok(ekle.length >= 2);
});

test("--uzak: origin eklenir, eşitleme açılır, kasa uzağa gönderilir", (t) => {
  const o = ortam(t);
  const uzak = join(o.kok, "uzak.git");
  mkdirSync(uzak);
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", uzak]);
  const adimlar = kur({ ...o.s, uzak });
  assert.equal(JSON.parse(readFileSync(join(o.s.kasa, "beyinexe.json"), "utf8")).esitleme, true);
  assert.ok(adimlar.some((a) => /Bulut eşitlemesi/.test(a.ne) && a.durum === "yapildi"), JSON.stringify(adimlar));
  assert.ok(Number(execFileSync("git", ["rev-list", "--count", "main"], { cwd: uzak, encoding: "utf8" })) >= 1);
});

function mevcutKasa(kasa: string) {
  mkdirSync(join(kasa, "1 Projects", "Uygulama"), { recursive: true });
  mkdirSync(join(kasa, "Daily"), { recursive: true });
  mkdirSync(join(kasa, ".obsidian"), { recursive: true });
  writeFileSync(join(kasa, "1 Projects", "Uygulama", "fikir.md"), "# Fikir\n");
  writeFileSync(join(kasa, "Daily", "2026-12-01.md"), "günlük\n");
  writeFileSync(join(kasa, "MEMORY.md"), "# Hafızam\n");
  writeFileSync(join(kasa, "CLAUDE.md"), "# Benim kurallarım\n\nDokunma.\n");
}

test("var olan kasa benimsenir: kendi düzeni tanınır, şablon klasörleri eklenmez", (t) => {
  const o = ortam(t);
  mevcutKasa(o.s.kasa);
  kur(o.s);
  const ayar = JSON.parse(readFileSync(join(o.s.kasa, "beyinexe.json"), "utf8"));
  assert.equal(ayar.roller.projeler, "1 Projects");
  assert.equal(ayar.roller.hafiza, "MEMORY.md");
  assert.ok(ayar.yasak.yazilamaz.includes("Daily"));
  assert.equal(existsSync(join(o.s.kasa, "projeler")), false);
  assert.equal(existsSync(join(o.s.kasa, "hafiza.md")), false);
  assert.ok(existsSync(join(o.s.kasa, ayar.roller.kararlar, "INDEX.md")));
  const claude = readFileSync(join(o.s.kasa, "CLAUDE.md"), "utf8");
  assert.ok(claude.startsWith("# Benim kurallarım\n\nDokunma.\n"));
  assert.match(claude, /<!-- beyinexe:başla -->[\s\S]*1 Projects[\s\S]*<!-- beyinexe:bitir -->/);
  assert.ok(existsSync(join(o.s.kasa, "CLAUDE.md.beyinexe-yedek")));
});
test("benimsenen kasada mevcut notlar commit'lenmez; ikinci kurulum bloğu çoğaltmaz", (t) => {
  const o = ortam(t);
  mevcutKasa(o.s.kasa);
  kur(o.s);
  kur(o.s);
  const izlenen = execFileSync("git", ["ls-files"], { cwd: o.s.kasa, encoding: "utf8" });
  assert.doesNotMatch(izlenen, /fikir\.md|2026-12-01\.md/);
  assert.match(izlenen, /beyinexe\.json/);
  const claude = readFileSync(join(o.s.kasa, "CLAUDE.md"), "utf8");
  assert.equal(claude.split("<!-- beyinexe:başla -->").length - 1, 1);
  assert.equal(existsSync(join(o.s.kasa, "projeler")), false);
});
test("benimsenen kasada proje klasöründen açılış paketi gelir", (t) => {
  const o = ortam(t);
  mevcutKasa(o.s.kasa);
  kur(o.s);
  const girdi = join(o.kok, "g.json");
  writeFileSync(girdi, JSON.stringify({ session_id: "b", cwd: join(o.s.kasa, "1 Projects", "Uygulama") }));
  const k = cli(["kanca", "oturum-basi", "--kasa", o.s.kasa, "--girdi", girdi], {});
  assert.match(JSON.parse(k.cikti).hookSpecificOutput.additionalContext, /\*\*Uygulama\*\*/);
});

test("claude/codex bulunamazsa MCP adımı açıkça 'elle' raporlanır ve komut verilir", (t) => {
  const o = ortam(t);
  const adimlar = kur(o.s);
  const cl = adimlar.find((a) => a.ne === "Claude Code MCP kaydı");
  assert.equal(cl?.durum, "elle");
  assert.match(cl?.ayrinti ?? "", /claude mcp add --scope user beyinexe/);
  assert.equal(adimlar.find((a) => a.ne === "Codex MCP kaydı")?.durum, "elle");
});

test("benimsenen kasada eşitleme yalnız izlenen dosyaları gönderir; mevcut notlar gitmez", (t) => {
  const o = ortam(t);
  mevcutKasa(o.s.kasa);
  const uzak = join(o.kok, "uzak.git");
  mkdirSync(uzak);
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", uzak]);
  kur({ ...o.s, uzak });
  const uzaktaki = execFileSync("git", ["ls-tree", "-r", "--name-only", "main"], { cwd: uzak, encoding: "utf8" });
  assert.doesNotMatch(uzaktaki, /fikir\.md|2026-12-01\.md/);
  assert.match(uzaktaki, /beyinexe\.json/);
});
test("kancalar başka bir kasayı gösteriyorsa kur uyarır (--guncelle olmadan değiştirmez)", (t) => {
  const o = ortam(t);
  kur(o.s);
  const adimlar = kur({ ...o.s, kasa: join(o.kok, "baska-kasa") });
  assert.ok(adimlar.some((a) => a.durum === "elle" && /başka bir kasayı/.test(a.ayrinti ?? "")), JSON.stringify(adimlar.map((a) => a.ne + ":" + a.durum)));
  assert.match(JSON.stringify(oku(join(o.ev, ".claude", "settings.json")).hooks.SessionStart), /kur-[^"]*(\/|\\\\)kasa/); // Windows yolunda ayraç ters bölü (JSON'da çift)
});
