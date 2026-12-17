# Radio MY & SG

Aplikasi mudah alih untuk mendengar **semua stesen radio Malaysia dan Singapura** secara langsung melalui data internet (4G/5G/Wi-Fi).

## Ciri-ciri
- Tab **Malaysia**, **Singapura** dan **Kegemaran**
- **Stesen utama** disusun ikut rangkaian: RTM, Astro Radio, Media Prima, Mediacorp, SPH Media dan lain-lain
- **Semua stesen**: senarai penuh dari direktori terbuka [radio-browser.info](https://www.radio-browser.info), dikemas kini automatik (disimpan 24 jam)
- Carian, kegemaran, kelantangan, pemasa tidur
- **Anggaran penggunaan data** (MB) dan bitrate setiap stesen
- **Main di latar belakang** (APK): servis foreground Android dengan notifikasi media — radio terus berbunyi walaupun skrin dikunci atau aplikasi lain dibuka
- Kawalan skrin kunci / notifikasi / fon kepala Bluetooth: main, jeda, stesen seterusnya/sebelumnya
- **Sambung semula automatik** jika talian data terputus (contohnya semasa bergerak)
- Sokong strim MP3/AAC dan HLS (.m3u8)
- Tambah URL strim sendiri
- Boleh dipasang ke skrin utama (PWA) dan dibina sebagai APK Android

URL strim tidak ditulis tetap: ia dicari secara langsung dari direktori, jadi apabila stesen menukar URL, aplikasi masih berfungsi.

## Cara 1: PWA (paling cepat, Android & iPhone)
1. Muat naik folder `www/` ke mana-mana hos HTTPS (GitHub Pages, Netlify, Cloudflare Pages).
2. Buka pautan di telefon → **Tambah ke Skrin Utama**.

Nota: di hos HTTPS, pelayar menyekat strim yang hanya ada dalam `http://`. Aplikasi mengutamakan strim `https`; untuk stesen yang hanya `http`, guna APK (Cara 2).

Uji di komputer: `npm run serve` dan buka http://localhost:8080

## Cara 2: APK Android
**Muat turun terus:** https://github.com/azrenomar91-sketch/radio-my-sg/releases/latest/download/radio-my-sg.apk

Setiap kali kod ditolak, aliran kerja `.github/workflows/android.yml` membina APK baru dan menerbitkannya di halaman *Releases*.

**Manual (Android Studio):**
```
npm install
npm run android:init
npm run android:sync
npm run android:open   # bina & jalankan dari Android Studio
```
APK membenarkan strim `http` (cleartext) supaya semua stesen boleh dimainkan.

## Penggunaan data
| Bitrate | Anggaran sejam |
|---|---|
| 32 kbps | ~14 MB |
| 64 kbps | ~29 MB |
| 128 kbps | ~58 MB |

Hak siaran dan logo milik stesen masing-masing.

## Kalkulator (gaya iPhone)
Folder `kalkulator/` ialah PWA berasingan: kalkulator asas & saintifik, sejarah, dan mod **Convert** untuk tukar mata wang (kadar langsung, disimpan untuk luar talian) serta unit ukuran (panjang, berat, suhu, luas, isi padu, laju, data, masa, tenaga, kuasa, tekanan, daya, sudut, bahan api).
**APK Android:** https://github.com/azrenomar91-sketch/radio-my-sg/releases/download/kalkulator/kalkulator.apk (dibina oleh `.github/workflows/kalkulator.yml`).
PWA: hoskan `kalkulator/www/` melalui HTTPS → **Tambah ke Skrin Utama**.
