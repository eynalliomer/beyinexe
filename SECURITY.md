# Güvenlik

## Açık bildirme

Bir güvenlik açığı bulduysan **herkese açık issue açma**. Reponun **Security** sekmesindeki
**Report a vulnerability** düğmesiyle özel olarak bildir. Bildirim yalnız bakımcıya görünür;
düzeltme yayımlanana kadar ayrıntılar paylaşılmaz.

Desteklenen sürüm: `main` dalındaki en son sürüm.

## beyinexe ne yapar, ne yapmaz

- **Açık port yok.** MCP sunucusu yalnız stdio üzerinden, aynı bilgisayardaki asistanla konuşur.
- **Veri göndermez.** Kodda dış bir servise HTTP isteği yok. Tek ağ işlemi, eşitleme açıksa
  `git fetch` / `git push`; bunlar da yalnız senin kendi kasa reponla, senin git kimliğinle yapılır.
- **Yalnız kasana yazar.** Yazmalar tek bir girişten geçer: yasak bölgeler korunur, gizli anahtar
  deseni içeren içerik yazılmaz ve commit'lenmez.
- **Anahtar saklamaz.** Yeni token ya da parola istemez, kaydetmez.

## Kullanıcı için öneriler

- Kurulumdan sonra motoru **otomatik güncelleme**; yeni sürümü çekmeden önce değişiklikleri gözden geçir.
- Bağımlılıkları `npm ci` ile kur (kilit dosyasındaki sürümler aynen kurulur).
- Kasa repon **gizli** olsun; GitHub hesabında iki adımlı doğrulama açık olsun.

---

## Security (English)

Please **do not open a public issue** for a vulnerability. Report it privately with the
**Report a vulnerability** button on the repository's **Security** tab. Supported version: latest `main`.

beyinexe opens no network port (MCP over stdio only), sends no data to external services (its only
network operations are `git fetch` / `git push` to your own vault repository), writes only inside your
vault through a single guarded entry point, and stores no tokens or passwords.
