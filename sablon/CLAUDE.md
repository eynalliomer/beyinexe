---
title: Kasa yönlendiricisi
type: index
created: {{TARIH}}
updated: {{TARIH}}
tags: []
---

# Bu kasa nasıl kullanılır

Bu klasör, yapay zekâ asistanlarının (Claude Code, Codex, Cursor, Hermes…) ortak hafızasıdır. Notlar düz Markdown'dır;
Obsidian ya da herhangi bir metin editörüyle açılabilir. **beyinexe** motoru oturum başında kısa bağlam verir, iş bitince
yapılanı ve kararları buraya yazar.

## Klasörler

| Klasör | Ne var |
|---|---|
| `projeler/<ad>/` | Her iş kendi klasöründe: `INDEX.md` (`status: aktif \| beklemede \| bitti`) ve `CLAUDE.md` (projeye özel kurallar + **kısa** `## Durum`) |
| `kararlar/` | Genel kararlar, gerekçesiyle. Yalnız eklenir, eski karar değiştirilmez |
| `notlar/` | Öğrenilenler, konular, kaynak özetleri |
| `gelen/` | Henüz işlenmemiş notlar |
| `ham/` | Ham veri (dışa aktarımlar vb.). Silinmez |
| `oturumlar/` | beyinexe'nin yazdığı oturum kayıtları (ne yapıldı, kararlar, nerede takıldı, sırada ne var) |
| `kisisel/` | Yalnız senin yazdığın notlar; yapay zekâ buraya yazmaz |
| `hafiza.md` | Kısa çalışma hafızası: şu an ne üzerinde çalışılıyor, bekleyenler. 100 satırı geçmesin |

## Asistan için kurallar

1. **Oturum başında:** beyinexe açılış paketi geldiyse onu oku. Gelmediyse `baglam_getir` aracını çalışma klasörünle çağır.
   Başka bir şey aramadan önce ilgili klasörün `INDEX.md`'sine bak; bütün kasayı tarama.
2. **Önemli bir karar alındığında:** `karar_yaz` aracıyla gerekçesiyle kaydet (`kapsam: proje` ya da `genel`).
3. **İş bitince ya da büyük bir aşama sonunda:** `oturumu_kapat` aracını oturum kimliğiyle çağır: ne yapıldı, kararlar ve
   nedenleri, nerede takıldı, sırada ne var. Tekrar çağrılabilir; aynı kaydı günceller.
4. **Proje `## Durum` bölümünü kısa tut** (birkaç satır): açılış paketi onu aynen gösterir. Geçmiş oturum kayıtlarında durur.
5. Yeni dosya eklediğin klasörün `INDEX.md`'sini güncelle. Her notun başında `title` ve `type` olan front matter olsun.
6. `kisisel/` klasörüne yazma; `kararlar/` içindeki eski dosyaları değiştirme; `ham/` içinden silme. (beyinexe bunları zaten engeller.)
7. **Kasa yeniyse** (`hafiza.md`'de "Kendini tanıt" maddesi duruyorsa) ve kullanıcı istiyorsa tanışma yap: birkaç kısa soru sor
   (ne iş yapıyor, aktif projeleri, kullandığı araçlar, şu anki önceliği). Aktif her proje için `projeler/<ad>/` aç
   (`INDEX.md` + kısa `## Durum`'lu `CLAUDE.md`), `notlar/hakkimda.md`'ye kısa bir özet yaz, `hafiza.md`'yi güncelle ve
   "Kendini tanıt" maddesini kaldır. Sonra `oturumu_kapat` ile ilk kaydı yaz.
