# beyinexe

**Yapay zekâ asistanların için ortak, kalıcı oturum hafızası.** · [English](README.en.md)

Bir asistanla bir işe başlıyorsun; ertesi gün başka bir asistan açıyorsun ya da başka bir bilgisayara geçiyorsun, ve
ne yaptığını, neye neden karar verdiğini, nerede kaldığını baştan anlatıyorsun. beyinexe bunu ortadan kaldırır:

- **Oturum başında** asistana kısa bir açılış paketi verir: aktif projenin durumu, son oturumda "sırada ne var" denen şey,
  uyarılar, bekleyenler, son kararlar (~1–2 bin token).
- **İş bitince** asistan ne yapıldığını, hangi kararın neden alındığını, nerede takıldığını ve sırada ne olduğunu yazar;
  beyinexe bunu kasanda doğru yere koyar.
- Hafıza **senin klasöründe, düz Markdown** olarak durur; Obsidian ya da herhangi bir editörle açarsın. Gizli veritabanı yok.
- Kasa bir git reposudur; istersen özel bir uzak repoyla **kendiliğinden eşitlenir**, başka bilgisayarda aynı hafıza olur.

Claude Code ile başladığın işe Codex'te kaldığın yerden devam edersin.

## Nasıl çalışır

```
asistan açılır ──► kanca ──► (uzaktan çek) ──► beyinexe: "nerede kalmıştık" paketi ──► asistan çalışır
                                                                                          │
kasan (Markdown + git) ◄── beyinexe: kayıt + karar (her biri ayrı commit) ◄── oturumu_kapat / karar_yaz
        └──► (arka planda uzağa gönder)
```

- **MCP sunucusu** üç araç sunar: `baglam_getir`, `oturumu_kapat`, `karar_yaz`.
- **Kancalar** (Claude Code, Codex) oturum başında paketi kendiliğinden verir. Kayıt yokken 3 dosya değiştiyse ya da bir
  commit atıldıysa asistanı oturum başına **bir kez** durdurup kaydı yazdırır; kayıttan sonra iş sürerse durdurmadan
  "kaydı güncelle" diye hatırlatır. Yine de kayıtsız kapanan oturum için commit'leri ve değişen dosyaları listeleyen
  bir taslak bırakır.
- Proje, çalıştığın klasörden bulunur: kasadaki proje klasörü ya da ayarda eşlediğin bir kod reposu.

## Güvenlik kuralları (kodda zorunlu)

- **Yasak bölgeler:** kişisel/günlük klasörlerine yazamaz; eski bir kararı değiştiremez (yalnız yeni karar ve INDEX satırı
  ekler); ham veri klasöründen silemez. Silme komutu hiç yok.
- **Sır taraması:** yazılacak ya da buluta gönderilecek metinde API anahtarı veya özel anahtar gibi bir şey varsa durur.
- **Her yazma ayrı bir commit** (`beyinexe: …`). Beğenmediğini `beyinexe geri-al --sha <commit>` ile geri alırsın;
  başka commit'lere dokunmaz.
- Eşitleme çakışırsa durur, hiçbir şey kaybetmez, yarım iş bırakmaz; 50 MB üstü dosyayı göndermez.
- Bozulursa ya da kasa (ör. harici disk) takılı değilse sessizce çekilir; asistan oturumu yine açılır.
- İstersen **gölge kipi** (`--golge`): beyinexe yazacaklarını yalnız git dışındaki `.beyinexe/golge/` klasörüne yazar;
  `beyinexe golge-rapor` ile ne yazacağını görürsün.

## Destek durumu

| | macOS | Windows |
|---|---|---|
| Claude Code (MCP + kancalar) | ✅ | ✅ |
| Codex (MCP + kancalar) | ✅ | ✅ |
| Cursor / Grok Build (MCP) | ✅ | ✅ |
| Hermes (MCP, elle kayıt) | ✅ | ✅ |
| ChatGPT / Claude web sohbeti | ❌ (yerel MCP sunucusuna erişemez) | ❌ |

Tablodaki ✅'ler gerçek oturumlarda denendi. Ayrıca 152 otomatik test (geçici kasalar, geçici git ve uzak repolarla).

## Kurulum

Gerekenler: **Node.js 24+**, **git**, en az bir istemci (Claude Code, Codex, Cursor…).

```bash
git clone https://github.com/eynalliomer/beyinexe.git
cd beyinexe
npm install
node bin/beyinexe.ts kur --kasa ~/beyin --dene   # önce ne yapacağını gör, hiçbir şey yazmaz
node bin/beyinexe.ts kur --kasa ~/beyin          # kur
```

Windows (PowerShell): `node bin\beyinexe.ts kur --kasa $HOME\beyin --dene`, sonra `--dene` olmadan.

**Var olan bir Obsidian kasan varsa** `--kasa` ile onu göster. beyinexe şablon klasörleri eklemez; kendi düzenini tanır
(proje klasörü, `MEMORY.md` gibi hafıza dosyası, günlük/kişisel klasörler korunan bölge olur), `CLAUDE.md`'nin sonuna
işaretli bir bölüm ekler (önce yedek alır) ve mevcut notlarını kendiliğinden commit'lemez.

**Buluta eşitleme:** özel bir git reposu oluştur (ör. GitHub'da private) ve kurulumda adresini ver:
`node bin/beyinexe.ts kur --kasa ~/beyin --uzak git@github.com:<kullanıcı>/beyin.git`. Kasa oturum başında çekilir,
oturum sonunda (ve `oturumu_kapat` sonrası) arka planda gönderilir. Elle: `node bin/beyinexe.ts esitle --kasa ~/beyin`.
Benimsenen (var olan) kasada eşitleme yalnız git'te izlenen dosyaları gönderir; mevcut notlarının da buluta gitmesini
istersen onları bir kez kendin ekle (`git add <dosyalar>` + `git commit`).

`kur` var olan hiçbir dosyanın üzerine yazmaz; ayar dosyalarını birleştirir ve ilk değişiklikten önce `.beyinexe-yedek`
kopyasını alır. Yaptıkları:

1. Kasayı kurar (boş klasöre şablon) ya da var olanı benimser; git reposu yapar.
2. Bulduğu istemcilere MCP kaydı ekler: Claude Code (`claude mcp add`), Codex (`codex mcp add`), Cursor (`~/.cursor/mcp.json`).
3. Kancaları ekler: `~/.claude/settings.json` ve `~/.codex/hooks.json`.
4. Elle yapılacakları yazar: Hermes için MCP ayarı; **Codex'te kanca onayı** (terminalde `codex` → `/hooks`,
   masaüstünde Ayarlar → Hooks).

Sonra asistanını yeniden başlat ve ilk oturumda asistanına **"beni tanı ve projelerimi aç"** yaz: asistan birkaç kısa
soru sorup projelerini `projeler/` altında açar ve ilk kaydı yazar. (Şablondaki `ornek-proje` yalnız örnek; silebilirsin.)

Notlar:
- `claude` ya da `codex` komutu bulunamazsa `kur` bunu söyler ve elle çalıştıracağın `mcp add` komutunu yazar.
- Kancalar ve MCP kaydı `node`'un, bu repo klasörünün ve kasanın **tam yolunu** içerir. Repoyu ya da kasayı taşırsan,
  Node'u değiştirirsen `node bin/beyinexe.ts kur --kasa <kasan> --guncelle` çalıştır (kur bunu gerektiğinde söyler).
- Oturum kayıtlarının dosya adında bilgisayarın adı geçer (`2026-12-05-0930-<bilgisayar>-<kimlik>.md`); kasanı paylaşırsan bunu bil.

### Asistanınla kurmak

Claude Code ya da Codex'e şunu yazabilirsin (asistan komutları senin onayınla çalıştırır):

```text
https://github.com/eynalliomer/beyinexe reposunu klonla, README'deki Kurulum bölümünü uygula.
Kasam: ~/beyin (yoksa oluştur). Önce `kur --dene` çıktısını bana göster, onaylarsam gerçek kurulumu yap,
sonra elle yapılacak adımları tek tek söyle.
```

## Kasa düzeni (yeni kasa)

```
beyin/
├── CLAUDE.md          asistan kuralları (tek kaynak) · AGENTS.md ona işaret eder
├── hafiza.md          kısa çalışma hafızası (100 satırı geçmesin)
├── beyinexe.json      klasör rolleri, yasak bölgeler, repo → proje eşlemesi, saat dilimi, eşitleme
├── projeler/<ad>/     INDEX.md (status: aktif|beklemede|bitti) + CLAUDE.md (kısa "## Durum")
├── kararlar/          genel kararlar, yalnız eklenir
├── notlar/  gelen/  ham/  kisisel/
└── oturumlar/YYYY-MM/ beyinexe'nin oturum kayıtları
```

`beyinexe.json`: kod reposunu projeye bağlamak için `"repolar": { "repo-klasor-adi": "proje-adi" }`; saat dilimi için
`"saatDilimi": "Europe/Berlin"` (yoksa sistemin); eşitleme için `"esitleme": true`. Kasanın kendi front matter kuralları
varsa motorun yazdığı notlar için `"onBilgi": { "yazar": "claude", "oturumTuru": "conversation" }` (varsayılan `beyinexe` / `oturum`).
Kasanı kendi betiğinle otomatik commit'liyorsan bu commit'lerin başlık ön eklerini `"otomatikCommitler": ["yedek:"]` ile
bildir: iş commit'i sayılmazlar, taslaklarda listelenmezler.

Asistanı betikle, etkileşimsiz çalıştırdığın görevlerde ortama `BEYINEXE_KAPALI=1` ver: kancalar sessiz kalır (paket,
durdurma ve taslak yok).

**Güncelleme:** `git pull` + `npm ci`, sonra kurulumu yeniden çalıştır (`node bin/beyinexe.ts kur --kasa <kasan>`); eksik
kancaları (0.2.0'da gelen `Stop` kancası gibi) ekler, var olanları çoğaltmaz. Codex'te `/hooks` ile yeniden onay gerekir.

## Komutlar

```
beyinexe kur          kasa + MCP + kancalar        beyinexe esitle        uzak repoyla eşitle
beyinexe baglam       açılış paketi                beyinexe saglik        ayar ve git durumu
beyinexe kapat        oturum kaydı                 beyinexe geri-al       beyinexe commit'ini geri al
beyinexe karar        karar kaydı                  beyinexe golge-rapor   gölge kipindeki yazmalar
beyinexe kanca        istemci kancası (kurulum ekler; elle çalıştırmak gerekmez)
```

Hepsi repo klasöründe `node bin/beyinexe.ts <komut> --kasa <kasan>` biçiminde çalışır (ya da `BEYINEXE_KASA` ortam
değişkeni). Örnekler aşağıda kısaca `beyinexe` diye yazıldı.

Normalde bunları asistan MCP araçlarıyla yapar; elle gerekirse:
- **Oturum kimliği**, açılış paketinin ilk satırındadır: `beyinexe açılış paketi · oturum 23f286ba1c1b`.
- **Kapatmak:** `beyinexe kapat --kimlik 23f286ba1c1b --girdi kayit.json` (ya da `--girdi -` ile stdin). JSON:
  `{"yapilan": "…", "kararlar": [{"karar": "…", "neden": "…", "kapsam": "proje"}], "takilan": "…", "siradaki": "…"}`.
  Kararlar oturum kaydına ve ayrıca karar dosyalarına yazılır (proje kararı `projeler/<ad>/process/kararlar.md`,
  genel karar `kararlar/`). Yalnız `siradaki` zorunludur: `yapilan` boşsa commit'lerden ve değişen dosyalardan
  özetlenir. Aynı kimlikle tekrar çağırırsan aynı kayıt güncellenir; boş bıraktığın alanlar korunur, kararlar birikir.
- **Tek karar:** `beyinexe karar --karar "…" --neden "…" --kapsam proje|genel [--proje <ad>]`.

## Kaldırma

`claude mcp remove beyinexe -s user` · `codex mcp remove beyinexe` · `~/.cursor/mcp.json` içinden `beyinexe` kaydını sil ·
`~/.claude/settings.json` ve `~/.codex/hooks.json` içinden komutunda `beyinexe` geçen kancaları sil (yedekler
`.beyinexe-yedek` uzantılı). Kasan olduğu gibi kalır.

## Geliştirme

```bash
npm test          # node --test, TypeScript derlemeden çalışır
npm run typecheck
```

Lisans: [MIT](LICENSE)
