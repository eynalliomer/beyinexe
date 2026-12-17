import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { esitle } from "../git/esitle.ts";

/** beyinexe kurulumu: kasa (şablondan, var olana dokunmadan), MCP kayıtları ve istemci kancaları. */

export interface KurSecenekleri {
  kasa: string;
  ev?: string; // kullanıcı ev klasörü (test için değiştirilebilir)
  dene?: boolean; // önizleme: hiçbir şey yazmaz
  golge?: boolean; // isteğe bağlı: motor yazmaları yalnız .beyinexe/golge/ altına (deneme için)
  node?: string; // node yürütülebilir dosyası (varsayılan: bu süreç)
  tarih?: string; // şablondaki {{TARIH}} için
  guncelle?: boolean; // var olan MCP kayıtlarını ve kancaları yeni ayarlarla değiştir
  uzak?: string; // özel git reposu adresi: origin olarak eklenir, eşitleme açılır
  komutVarMi?: (ad: string) => boolean;
  calistir?: (komut: string, args: string[]) => void;
}

export interface KurAdimi {
  ne: string;
  durum: "yapildi" | "zaten" | "atlandi" | "elle";
  ayrinti?: string;
}

const PAKET_KOKU = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ISARET = "beyinexe"; // kanca ve MCP kaydını tanımak için

function varsayilanKomutVarMi(ad: string): boolean {
  try {
    execFileSync(process.platform === "win32" ? "where" : "which", [ad], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function varsayilanCalistir(komut: string, args: string[]): void {
  execFileSync(komut, args, { stdio: "pipe", shell: process.platform === "win32" });
}

export function kur(s: KurSecenekleri): KurAdimi[] {
  const kasa = resolve(s.kasa);
  const ev = s.ev ?? homedir();
  const node = s.node ?? process.execPath;
  const golge = s.golge ?? false;
  const komutVarMi = s.komutVarMi ?? varsayilanKomutVarMi;
  const calistir = s.calistir ?? varsayilanCalistir;
  const adimlar: KurAdimi[] = [];
  const bin = join(PAKET_KOKU, "bin", "beyinexe.ts");
  const mcpBin = join(PAKET_KOKU, "bin", "beyinexe-mcp.ts");
  const mcpOrtam = { BEYINEXE_KASA: kasa, BEYINEXE_GOLGE: golge ? "1" : "0" };

  kasaHazirla(kasa, s.tarih ?? new Date().toISOString().slice(0, 10), !!s.dene, adimlar);
  bulutHazirla(kasa, s.uzak, !!s.dene, adimlar);

  // --- MCP kayıtları ---
  const komutlaKaydet = (ad: string, getArgs: string[], addArgs: string[], etiket: string) => {
    if (!komutVarMi(ad)) {
      const elle = [ad, ...addArgs].map((x) => (/[\s"]/.test(x) ? `"${x}"` : x)).join(" ");
      adimlar.push({ ne: `${etiket} MCP kaydı`, durum: "elle", ayrinti: `\`${ad}\` komutu bulunamadı; ${etiket} kuruluysa şunu çalıştır: ${elle}` });
      return;
    }
    let kayitli = false;
    try { calistir(ad, getArgs); kayitli = true; } catch { /* kayıtlı değil */ }
    if (kayitli && !s.guncelle) { adimlar.push({ ne: `${etiket} MCP kaydı`, durum: "zaten" }); return; }
    if (kayitli && !s.dene) {
      try { calistir(ad, ad === "claude" ? ["mcp", "remove", ISARET, "-s", "user"] : ["mcp", "remove", ISARET]); } catch { /* yok sayılır */ }
    }
    if (s.dene) { adimlar.push({ ne: `${etiket} MCP kaydı`, durum: "yapildi", ayrinti: "(önizleme)" }); return; }
    try {
      calistir(ad, addArgs);
      adimlar.push({ ne: `${etiket} MCP kaydı`, durum: "yapildi" });
    } catch (e) {
      adimlar.push({ ne: `${etiket} MCP kaydı`, durum: "atlandi", ayrinti: (e as Error).message.split("\n")[0] });
    }
  };
  komutlaKaydet("claude", ["mcp", "get", ISARET],
    ["mcp", "add", "--scope", "user", ISARET, "-e", `BEYINEXE_KASA=${kasa}`, "-e", `BEYINEXE_GOLGE=${mcpOrtam.BEYINEXE_GOLGE}`, "--", node, mcpBin],
    "Claude Code");
  komutlaKaydet("codex", ["mcp", "get", ISARET],
    ["mcp", "add", ISARET, "--env", `BEYINEXE_KASA=${kasa}`, "--env", `BEYINEXE_GOLGE=${mcpOrtam.BEYINEXE_GOLGE}`, "--", node, mcpBin],
    "Codex");

  const cursorDizini = join(ev, ".cursor");
  if (existsSync(cursorDizini) || komutVarMi("cursor")) {
    adimlar.push(jsonGuncelle(join(cursorDizini, "mcp.json"), "Cursor MCP kaydı", !!s.dene, (d) => {
      const sunucular = (d.mcpServers ??= {}) as Record<string, unknown>;
      const istenen = { command: node, args: [mcpBin], env: mcpOrtam };
      if (JSON.stringify(sunucular[ISARET]) === JSON.stringify(istenen)) return false;
      sunucular[ISARET] = istenen;
      return true;
    }));
  }
  adimlar.push({
    ne: "Hermes ve diğer MCP istemcileri",
    durum: "elle",
    ayrinti: `stdio sunucusu ekle: komut "${node}", argüman "${mcpBin}", ortam BEYINEXE_KASA="${kasa}" BEYINEXE_GOLGE=${mcpOrtam.BEYINEXE_GOLGE}`,
  });

  // --- Kancalar ---
  const kanca = (olay: string, istemci: string) =>
    `"${node}" "${bin}" kanca ${olay} --istemci ${istemci} --kasa "${kasa}"${golge ? " --golge" : ""}`;
  farkliKancalar = [];
  if (existsSync(join(ev, ".claude")) || komutVarMi("claude")) {
    adimlar.push(jsonGuncelle(join(ev, ".claude", "settings.json"), "Claude Code kancaları", !!s.dene, (d) =>
      kancalariEkle(d, !!s.guncelle, [
        ["SessionStart", { type: "command", command: kanca("oturum-basi", "claude-code"), timeout: 10 }, undefined],
        ["UserPromptSubmit", { type: "command", command: kanca("hatirlat", "claude-code"), timeout: 5 }, undefined],
        ["Stop", { type: "command", command: kanca("dur", "claude-code"), timeout: 5 }, undefined],
        ["SessionEnd", { type: "command", command: kanca("oturum-sonu", "claude-code"), timeout: 5 }, undefined],
      ])));
  }
  if (existsSync(join(ev, ".codex")) || komutVarMi("codex")) {
    adimlar.push(jsonGuncelle(join(ev, ".codex", "hooks.json"), "Codex kancaları", !!s.dene, (d) =>
      kancalariEkle(d, !!s.guncelle, [
        ["SessionStart", { type: "command", command: kanca("oturum-basi", "codex"), timeout: 10 }, "startup|resume"],
        ["UserPromptSubmit", { type: "command", command: kanca("hatirlat", "codex"), timeout: 5 }, undefined],
        ["Stop", { type: "command", command: kanca("dur", "codex"), timeout: 5 }, undefined],
        ["SessionEnd", { type: "command", command: kanca("oturum-sonu", "codex"), timeout: 3 }, undefined],
      ])));
    adimlar.push({ ne: "Codex kanca onayı", durum: "elle", ayrinti: "Codex güvenilmemiş kancayı çalıştırmaz: terminalde `codex` → `/hooks` (masaüstünde Ayarlar → Hooks) ile beyinexe kancalarına güven ver" });
  }
  if (farkliKancalar.length) {
    adimlar.push({
      ne: "Var olan kancalar",
      durum: "elle",
      ayrinti: `kancalar başka bir kasayı ya da yolu gösteriyor (${[...new Set(farkliKancalar)].join(", ")}); bu kasaya geçirmek için aynı komutu --guncelle ile çalıştır`,
    });
  }
  return adimlar;
}

/** Yeni/boş klasöre şablon kurar; notları olan bir klasörü (ör. Obsidian kasası) kendi düzeniyle benimser. */
function kasaHazirla(kasa: string, tarih: string, dene: boolean, adimlar: KurAdimi[]): void {
  if (benimsenecekMi(kasa)) return kasaBenimse(kasa, tarih, dene, adimlar);
  const sablon = join(PAKET_KOKU, "sablon");
  let eklenen = 0;
  let olan = 0;
  const gez = (goreli: string) => {
    for (const e of readdirSync(join(sablon, goreli), { withFileTypes: true })) {
      const g = goreli ? `${goreli}/${e.name}` : e.name;
      if (e.isDirectory()) { gez(g); continue; }
      const hedef = join(kasa, g);
      if (existsSync(hedef)) { olan++; continue; }
      eklenen++;
      if (dene) continue;
      mkdirSync(dirname(hedef), { recursive: true });
      writeFileSync(hedef, readFileSync(join(sablon, g), "utf8").replaceAll("{{TARIH}}", tarih));
    }
  };
  gez("");
  adimlar.push({ ne: "Kasa", durum: eklenen ? "yapildi" : "zaten", ayrinti: `${kasa} — ${eklenen} dosya eklendi, ${olan} zaten vardı${dene ? " (önizleme)" : ""}` });

  if (existsSync(join(kasa, ".git"))) { adimlar.push({ ne: "Kasa git reposu", durum: "zaten" }); return; }
  if (dene) { adimlar.push({ ne: "Kasa git reposu", durum: "yapildi", ayrinti: "(önizleme)" }); return; }
  try {
    const git = (...a: string[]) => execFileSync("git", a, { cwd: kasa, stdio: "pipe" });
    git("init", "-q", "-b", "main");
    git("add", "-A");
    let kimlik: string[] = [];
    try { execFileSync("git", ["config", "user.email"], { cwd: kasa, stdio: "pipe" }); } catch { kimlik = ["-c", "user.name=beyinexe", "-c", "user.email=beyinexe@localhost"]; }
    git(...kimlik, "commit", "-q", "-m", "beyinexe: kasa kuruldu");
    adimlar.push({ ne: "Kasa git reposu", durum: "yapildi", ayrinti: "buluta yedek için özel bir GitHub reposuna gönder (README)" });
  } catch (e) {
    adimlar.push({ ne: "Kasa git reposu", durum: "elle", ayrinti: `git kurulamadı: ${(e as Error).message.split("\n")[0]}` });
  }
}

type Kanca = { type: "command"; command: string; timeout: number };

/** Olaylara beyinexe kancasını ekler; zaten varsa eklemez. Değişiklik olduysa true. */
/** Kurulumun sonunda raporlanır: var olan kanca başka bir kasayı/yolu gösteriyor ve --guncelle verilmedi. */
let farkliKancalar: string[] = [];

function kancalariEkle(d: Record<string, unknown>, guncelle: boolean, ekler: Array<[string, Kanca, string | undefined]>): boolean {
  const hooks = (d.hooks ??= {}) as Record<string, Array<{ matcher?: string; hooks: Kanca[] }>>;
  let degisti = false;
  for (const [olay, k, matcher] of ekler) {
    const gruplar = (hooks[olay] ??= []);
    const isaret = k.command.split(" kanca ")[1].split(" ")[0]; // oturum-basi / hatirlat / oturum-sonu
    const bizim = (h: Kanca) => h.command?.includes(ISARET) && h.command.includes(`kanca ${isaret}`);
    const mevcut = gruplar.flatMap((g) => g.hooks ?? []).find(bizim);
    if (mevcut) {
      if (mevcut.command !== k.command) {
        if (guncelle) { mevcut.command = k.command; mevcut.timeout = k.timeout; degisti = true; }
        else farkliKancalar.push(olay);
      }
      continue;
    }
    gruplar.push(matcher ? { matcher, hooks: [k] } : { hooks: [k] });
    degisti = true;
  }
  return degisti;
}

/** JSON ayar dosyasını güvenle günceller: bozuksa dokunmaz, ilk değişiklikten önce yedek alır. */
function jsonGuncelle(yol: string, ne: string, dene: boolean, degistir: (d: Record<string, unknown>) => boolean): KurAdimi {
  let d: Record<string, unknown> = {};
  if (existsSync(yol)) {
    try {
      d = JSON.parse(readFileSync(yol, "utf8")) as Record<string, unknown>;
    } catch {
      return { ne, durum: "atlandi", ayrinti: `${yol} okunamadı (geçersiz JSON); dokunulmadı` };
    }
  }
  if (!degistir(d)) return { ne, durum: "zaten", ayrinti: yol };
  if (dene) return { ne, durum: "yapildi", ayrinti: `${yol} (önizleme)` };
  mkdirSync(dirname(yol), { recursive: true });
  if (existsSync(yol) && !existsSync(yol + ".beyinexe-yedek")) copyFileSync(yol, yol + ".beyinexe-yedek");
  writeFileSync(yol, JSON.stringify(d, null, 2) + "\n");
  return { ne, durum: "yapildi", ayrinti: yol };
}

/** Uzak repo verildiyse origin olarak ekler, eşitlemeyi açar ve ilk gönderimi yapar; yoksa ne yapılacağını söyler. */
function bulutHazirla(kasa: string, uzak: string | undefined, dene: boolean, adimlar: KurAdimi[]): void {
  const ne = "Bulut eşitlemesi";
  const git = (...a: string[]) => execFileSync("git", a, { cwd: kasa, stdio: "pipe", encoding: "utf8" }).trim();
  let origin = "";
  try { if (!dene || existsSync(join(kasa, ".git"))) origin = git("remote", "get-url", "origin"); } catch { /* origin yok */ }
  if (!uzak && !origin) {
    adimlar.push({ ne, durum: "elle", ayrinti: "başka bilgisayarlarla eşitlemek için özel bir git reposu (GitHub vb.) oluştur ve `kur --uzak <url>` çalıştır" });
    return;
  }
  if (dene) { adimlar.push({ ne, durum: "yapildi", ayrinti: "(önizleme)" }); return; }
  try {
    if (!origin && uzak) git("remote", "add", "origin", uzak);
    const ayarYolu = join(kasa, "beyinexe.json");
    const ayar = JSON.parse(readFileSync(ayarYolu, "utf8")) as Record<string, unknown>;
    if (ayar.esitleme !== true) {
      ayar.esitleme = true;
      writeFileSync(ayarYolu, JSON.stringify(ayar, null, 2) + "\n");
    }
    const r = esitle(kasa, "ikisi");
    adimlar.push({ ne, durum: r.durum === "tamam" ? "yapildi" : "elle", ayrinti: `${origin || uzak} — ${r.mesaj}; oturum başında çekilir, sonunda gönderilir` });
  } catch (e) {
    adimlar.push({ ne, durum: "elle", ayrinti: (e as Error).message.split("\n")[0] });
  }
}

// ---------------------------------------------------------------------------
// Var olan kasayı benimseme
// ---------------------------------------------------------------------------

const BLOK_BAS = "<!-- beyinexe:başla -->";
const BLOK_SON = "<!-- beyinexe:bitir -->";

/** beyinexe.json yoksa ve klasörde not varsa ya da önceki kurulum benimsemeyse: benimse. */
function benimsenecekMi(kasa: string): boolean {
  const ayarYolu = join(kasa, "beyinexe.json");
  if (existsSync(ayarYolu)) {
    try { return (JSON.parse(readFileSync(ayarYolu, "utf8")) as { kaynak?: string }).kaynak === "benimseme"; } catch { return false; }
  }
  if (!existsSync(kasa)) return false;
  const notVar = (d: string, derinlik: number): boolean => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith(".")) continue;
      if (e.isFile() && e.name.endsWith(".md")) return true;
      if (e.isDirectory() && derinlik < 3 && notVar(join(d, e.name), derinlik + 1)) return true;
    }
    return false;
  };
  return notVar(kasa, 0);
}

const sade = (ad: string) => ad.toLocaleLowerCase("tr").normalize("NFC").replace(/^[\d\s._-]+/, "");

/** Kasanın kendi düzeninden rolleri çıkarır. Bulamadığını yeni bir klasör adıyla önerir. */
function rolleriBul(kasa: string): { roller: Record<string, string>; korunan: string[]; yeni: string[] } {
  const girdiler = readdirSync(kasa, { withFileTypes: true }).filter((e) => !e.name.startsWith("."));
  const klasorler = girdiler.filter((e) => e.isDirectory()).map((e) => e.name);
  const dosyalar = girdiler.filter((e) => e.isFile()).map((e) => e.name);
  const bul = (desen: RegExp) => klasorler.find((k) => desen.test(sade(k)));
  const yeni: string[] = [];
  const sec = (desen: RegExp, varsayilan: string) => {
    const k = bul(desen);
    if (k) return k;
    yeni.push(varsayilan);
    return varsayilan;
  };
  const hafiza = dosyalar.find((f) => /^(memory|hafiza|hafıza)\.md$/i.test(f)) ?? "hafiza.md";
  const roller = {
    hafiza,
    projeler: sec(/^(proje|project)/, "projeler"),
    kararlar: sec(/^(karar|decision)/, "kararlar"),
    oturumlar: sec(/^(oturum|session)/, "oturumlar"),
    ham: sec(/^(ham|raw|arşiv|arsiv|archive)/, "ham"),
  };
  const korunan = klasorler.filter((k) => /^(kişisel|kisisel|personal|private|daily|günlük|gunluk|journal)/.test(sade(k)));
  return { roller, korunan, yeni };
}

function kuralBlogu(r: Record<string, string>, korunan: string[]): string {
  return [
    BLOK_BAS,
    "## beyinexe",
    "",
    "Bu kasa beyinexe ile yapay zekâ asistanlarının ortak hafızası olarak kullanılıyor.",
    "",
    "- Oturum başında beyinexe açılış paketini oku; gelmediyse `baglam_getir` aracını çalışma klasörünle çağır.",
    "- Önemli bir kararı `karar_yaz` ile gerekçesiyle kaydet (`kapsam: proje` ya da `genel`).",
    "- İş bitince ya da büyük bir aşama sonunda `oturumu_kapat` ile yaz: ne yapıldı, kararlar ve nedenleri, nerede takıldı, sırada ne var.",
    `- Projeler: \`${r.projeler}/<ad>/\`; her projenin \`CLAUDE.md\`'sinde kısa bir \`## Durum\` bölümü tut (açılış paketi onu gösterir).`,
    `- Çalışma hafızası: \`${r.hafiza}\` (kısa tut). Genel kararlar: \`${r.kararlar}/\`. Oturum kayıtları: \`${r.oturumlar}/\`.`,
    `- beyinexe şuralara yazmaz: ${[...korunan, r.ham + " (silme)", r.kararlar + " (eski karar)"].map((k) => `\`${k}\``).join(", ")}.`,
    "- Kasa yeni benimsendiyse ve kullanıcı istiyorsa: kendini tanıtması için birkaç kısa soru sor (ne iş yapıyor, aktif projeleri, araçları),",
    `  cevaplarla \`${r.projeler}/\` altında eksik projeleri aç ve \`${r.hafiza}\`'yı güncelle.`,
    BLOK_SON,
    "",
  ].join("\n");
}

function kasaBenimse(kasa: string, tarih: string, dene: boolean, adimlar: KurAdimi[]): void {
  const ayarYolu = join(kasa, "beyinexe.json");
  let ayar: Record<string, unknown>;
  let roller: Record<string, string>;
  let korunan: string[];
  let yeni: string[] = [];
  if (existsSync(ayarYolu)) {
    ayar = JSON.parse(readFileSync(ayarYolu, "utf8")) as Record<string, unknown>;
    roller = ayar.roller as Record<string, string>;
    korunan = ((ayar.yasak as { yazilamaz: string[] }).yazilamaz) ?? [];
  } else {
    ({ roller, korunan, yeni } = rolleriBul(kasa));
    ayar = {
      sema: 1,
      kaynak: "benimseme",
      roller,
      yasak: { yazilamaz: korunan, yalnizEkleme: [roller.kararlar], silinemez: [roller.ham] },
      repolar: {},
    };
  }
  const yazilacak: string[] = [];
  const yaz = (goreli: string, icerik: string) => {
    yazilacak.push(goreli);
    if (dene) return;
    mkdirSync(dirname(join(kasa, goreli)), { recursive: true });
    writeFileSync(join(kasa, goreli), icerik);
  };
  if (!existsSync(ayarYolu)) yaz("beyinexe.json", JSON.stringify(ayar, null, 2) + "\n");
  for (const rol of ["projeler", "kararlar", "oturumlar"] as const) {
    const indeks = `${roller[rol]}/INDEX.md`;
    if (!existsSync(join(kasa, indeks)) && (yeni.includes(roller[rol]) || rol === "kararlar")) {
      yaz(indeks, `---\ntitle: ${roller[rol]}\ntype: index\ncreated: ${tarih}\nupdated: ${tarih}\ntags: []\n---\n\n# ${roller[rol]}\n`);
    }
  }
  if (!existsSync(join(kasa, roller.hafiza))) {
    yaz(roller.hafiza, `---\ntitle: Çalışma hafızası\ntype: memory\ncreated: ${tarih}\nupdated: ${tarih}\ntags: []\n---\n\n# Çalışma hafızası\n\n## Şu an\n\n- beyinexe kuruldu.\n\n## Bekleyen\n\n- Kendini tanıt: asistan birkaç kısa soru sorup projelerini açsın.\n`);
  }
  // Kurallar: CLAUDE.md / AGENTS.md — varsa sona işaretli blok (bir kez), yoksa yeni dosya
  const blok = kuralBlogu(roller, korunan);
  for (const ad of ["CLAUDE.md", "AGENTS.md"]) {
    const yol = join(kasa, ad);
    if (!existsSync(yol)) {
      yaz(ad, ad === "CLAUDE.md" ? `# Kasa kuralları\n\n${blok}` : "# AGENTS\n\nBu kasanın kuralları **CLAUDE.md** dosyasındadır; önce onu oku.\n");
      continue;
    }
    const metin = readFileSync(yol, "utf8");
    if (metin.includes(BLOK_BAS)) continue;
    yazilacak.push(`${ad} (sona beyinexe bölümü)`);
    if (dene) continue;
    if (!existsSync(yol + ".beyinexe-yedek")) copyFileSync(yol, yol + ".beyinexe-yedek");
    writeFileSync(yol, metin + (metin.endsWith("\n") ? "\n" : "\n\n") + blok);
  }
  // .gitignore
  const gi = join(kasa, ".gitignore");
  const giMetin = existsSync(gi) ? readFileSync(gi, "utf8") : "";
  if (!giMetin.split("\n").includes(".beyinexe/")) {
    yazilacak.push(".gitignore (.beyinexe/)");
    if (!dene) writeFileSync(gi, giMetin + (giMetin && !giMetin.endsWith("\n") ? "\n" : "") + ".beyinexe/\n*.beyinexe-yedek\n");
  }
  adimlar.push({
    ne: "Var olan kasa benimsendi",
    durum: yazilacak.length ? "yapildi" : "zaten",
    ayrinti: `${kasa} — projeler: ${roller.projeler}, hafıza: ${roller.hafiza}, kararlar: ${roller.kararlar}` +
      (korunan.length ? `, korunan: ${korunan.join(", ")}` : "") +
      (yazilacak.length ? ` · eklenen/güncellenen: ${yazilacak.join(", ")}` : "") + (dene ? " (önizleme)" : ""),
  });

  // Git: yoksa kur, ama kişinin mevcut notlarını kendiliğinden commit'leme
  if (existsSync(join(kasa, ".git"))) {
    adimlar.push({ ne: "Kasa git reposu", durum: "zaten" });
    return;
  }
  if (dene) { adimlar.push({ ne: "Kasa git reposu", durum: "yapildi", ayrinti: "(önizleme)" }); return; }
  try {
    const git = (...a: string[]) => execFileSync("git", a, { cwd: kasa, stdio: "pipe" });
    git("init", "-q", "-b", "main");
    const izlenecek = ["beyinexe.json", ".gitignore", ...yazilacak.filter((y) => !y.includes(" ")).filter((y) => existsSync(join(kasa, y)))];
    git("add", "--", ...[...new Set(izlenecek)]);
    let kimlik: string[] = [];
    try { execFileSync("git", ["config", "user.email"], { cwd: kasa, stdio: "pipe" }); } catch { kimlik = ["-c", "user.name=beyinexe", "-c", "user.email=beyinexe@localhost"]; }
    git(...kimlik, "commit", "-q", "-m", "beyinexe: kasa benimsendi");
    adimlar.push({ ne: "Kasa git reposu", durum: "yapildi", ayrinti: "mevcut notların commit'lenmedi; inceleyip kendin ekle (`git status`), büyük ya da özel dosyaları .gitignore'a yaz" });
  } catch (e) {
    adimlar.push({ ne: "Kasa git reposu", durum: "elle", ayrinti: `git kurulamadı: ${(e as Error).message.split("\n")[0]}` });
  }
}
