# Pengalaman Cerita (PWA + GitHub + Google Apps Script)

## Isi Paket
- `index.html` — Antarmuka beranda ala Netflix dan halaman baca per lembar.
- `manifest.json` & `sw.js` — Konfigurasi PWA dan cache memori lokal.
- `css/style.css` — Gaya minimalis modern dan animasi balik lembaran buku.
- `js/app.js` — Logika frontend terhubung ke Google Apps Script Web App.
- `Code.gs` — Skrip backend Google Apps Script (login founder, ubah username/password, tambah episode + auto-cut + perwakilan gambar aman, hapus halaman, dan penyimpanan Google Sheets).

## Langkah Singkat
1. Salin `Code.gs` ke proyek Google Apps Script kamu, pastikan properti `MASTER_PASSWORD` (dan opsional `FOUNDER_USER` / `FOUNDER_PASS`) ada di Properti Skrip, lalu deploy sebagai Web App (*Execute as: Me*, *Who has access: Anyone*).
2. Upload file frontend (`index.html`, `manifest.json`, `sw.js`, `css/style.css`, `js/app.js`) ke repository GitHub dan aktifkan **GitHub Pages**.
