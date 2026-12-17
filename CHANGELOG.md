# Değişiklikler

## 0.2.0

Oturum kayıtlarının gerçekten yazılması ve gürültünün azalması üzerine.

- **Bir kez durdurma (`Stop` kancası):** kayıt yokken 3 iş dosyası değiştiyse ya da bir iş commit'i atıldıysa asistan
  oturum başına bir kez durdurulur ve `oturumu_kapat` çağırması istenir. Claude Code ve Codex. Döngüye girmez.
- **Eskiyen kayıt hatırlatması:** kayıttan sonra 5 yeni dosya değişirse durdurmadan "kaydı güncelle" notu (en çok 2 kez).
- **Ucuz kapatma:** `oturumu_kapat` yalnız `siradaki` ile çağrılabilir; `yapilan` boşsa commit'lerden ve değişen
  dosyalardan özetlenir. Yeniden kapatmada boş bırakılan alanlar korunur, kararlar birikir.
- **Oturum farkı yalnız bu klasörde yapılan işi sayar:** oturum içinde `git pull` ile gelen commit'ler sayılmaz;
  `pull --rebase` sonrası oturumun kendi commit'leri korunur.
- **Motorun kendi dosyaları tek tanımda:** hatırlatma, taslak ve "anılmayan dosya" denetimi aynı listeyi kullanır; yalnız
  motor dosyaları değiştiyse taslak yazılmaz.
- **`BEYINEXE_KAPALI=1`:** etkileşimsiz görevlerde kancalar sessiz kalır.
- **`otomatikCommitler` ayarı:** kasanın otomatik yedek/eşitleme commit'leri iş commit'i sayılmaz.
- Otomatik taslak, oturumdaki commit mesajlarını da yazar.

Güncelleme: `git pull` + `npm ci`, sonra `node bin/beyinexe.ts kur --kasa <kasan>` (yeni `Stop` kancasını ekler); Codex'te
`/hooks` ile yeniden onay.

## 0.1.0

İlk sürüm.
