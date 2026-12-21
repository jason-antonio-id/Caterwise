# CaterWise — Zero Waste, More Money

CaterWise adalah aplikasi web peramalan kebutuhan porsi makanan untuk membantu pelaku usaha katering prasmanan dan usaha makanan harian di Indonesia mengurangi sisa makanan (*food waste*) tanpa mengorbankan ketersediaan stok.

Seluruh perhitungan peramalan (regresi ridge multivariabel dengan interaksi per jenis event/hari, *cross-validation*, dan kuantil risiko stok) berjalan **100% di browser (client-side)** menggunakan TypeScript, dengan persistensi terpisah di `localStorage`.

---

## Mode Usaha yang Didukung

1. **Katering Event** (Wedding, Corporate, Ulang Tahun)
   - Memprediksi porsi per menu menggunakan jumlah tamu, durasi acara, jenis event, serta laju konsumsi khusus tiap jenis event (fitur interaksi `jumlah_tamu × jenis_event`).
   - Mendukung kolom opsional `waktu_acara` (`Siang`/`Malam`), `hari_acara` (`Hari Kerja`/`Akhir Pekan`, otomatis diturunkan dari tanggal bila kosong), dan `jumlah_undangan` (otomatis dikonversi ke perkiraan tamu hadir menggunakan rasio kehadiran historis atau asumsi standar 85%).
   - Menghitung margin risiko (*P50*, *P80*, *P95*) secara terpisah per jenis event bila tersedia minimal 8 data sejenis; jika kurang, margin diambil dari seluruh jenis event.
   - Menggunakan opsi **Safe (P95)** sebagai bawaan (*"Disarankan untuk acara"*) karena risiko kehabisan makanan di acara lebih merugikan daripada sisa kecil.
   - Menghasilkan alokasi awal 60% di buffet dan jadwal *refill* 2 tahap per stall.

2. **Usaha Makanan Harian** (Warteg, Kantin, Outlet)
   - Memprediksi porsi harian berdasarkan jumlah pembeli, hari dalam seminggu (Senin–Minggu, diturunkan otomatis dari tanggal beserta laju konsumsi per hari), jam operasional, serta flag opsional hari libur (`libur`) dan hujan (`hujan`).
   - Menggunakan opsi **Recommended (P80)** sebagai bawaan karena produksi tambahan dapat dimasak bertahap sepanjang jam buka.
   - Menyediakan jadwal masak awal (60%) dan 2 jadwal masak tambahan sesuai jam buka.

> Data untuk kedua mode disimpan pada kunci `localStorage` terpisah sehingga tidak pernah tercampur.

---

## Fitur Utama

- **Ringkasan & Mode Demo**: Pantau ringkasan performa, tren sisa makanan, dan jalankan tur demo interaktif untuk mencoba alur lengkap dalam sekali klik.
- **Data Historis & Pemetaan Kolom Fleksibel**:
  - Unduh template Excel (`.xlsx`) standar untuk mode Event (`waktu_acara`, `hari_acara`, `jumlah_undangan`, `kehabisan` opsional) maupun Harian (`jam_operasional`, `libur`, `hujan`, `kehabisan` opsional).
  - Muat data simulasi (30 event untuk mode Event / 90 hari untuk mode Harian) atau unggah file `.xlsx`/`.xls`/`.csv` milik usaha Anda sendiri.
  - Jika nama kolom file berbeda dengan template, **dialog pemetaan kolom otomatis** akan menyarankan pasangan kolom terbaik beserta pratinjau 5 baris sebelum impor.
- **Rekomendasi & Penanganan Permintaan Tersensor (`kehabisan`)**:
  - Pilihan tingkat layanan **Aggressive (P50)**, **Recommended (P80)**, dan **Safe (P95)** berbasis residual *out-of-sample cross-validation*, catatan sumber margin per menu, plus penyesuaian manual (*human-in-the-loop*).
  - Jika riwayat menu mencatat pernah kehabisan (`kehabisan = 1`), tingkat keyakinan diturunkan 1 level dan peringatan ditampilkan bahwa kebutuhan sebenarnya mungkin lebih tinggi.
  - Fitur opsional *"Jelaskan rekomendasi ini"* memakai Gemini API melalui backend `/api/ai/explain`. Jika endpoint AI tidak tersedia atau `GEMINI_API_KEY` belum diisi, tombol tetap tampil dalam kondisi **nonaktif** dengan tooltip *"Penjelasan AI tidak aktif di versi ini"*.
- **Catat Hasil Aktual & Laporan**:
  - Catat porsi disiapkan/masak awal, *refill*/tambahan, *leftovers*, dan penanda *"Makanan sempat habis"* (manual atau unggah Excel).
  - Laporan menampilkan biaya *waste*, penghematan vs formula tradisional, akurasi berbasis MAPE, jumlah kejadian kehabisan, ekspor Excel, ekspor PDF, serta tombol *"Tambahkan ke Dataset dan Latih Ulang Model"*.
- **Evaluasi Model (*Time-Based Backtest*)**:
  - Menguji model pada event/hari terbaru yang tidak pernah dilihat saat pelatihan (rasio data latih dapat diatur 50%–90%, bawaan 75%).
  - Menampilkan metrik **MAE**, **MAPE**, **Bias**, dan tingkat kehabisan opsi bawaan.
  - Menyajikan tabel perbandingan **trade-off 5 opsi** (*Manual*, *Formula Tradisional*, *Aggressive P50*, *Recommended P80*, *Safe P95*) lengkap dengan sorotan opsi paling seimbang (sisa terendah dengan kehabisan ≤ 5%) dan tooltip catatan *censored demand* pada Manual/Tradisional.
  - Menyajikan tabel **Evaluasi per Jenis Event** (atau per Hari pada mode Harian) lengkap dengan `MAPE`, rata-rata sisa (%), tingkat kehabisan *Aggressive*/*Recommended*/*Safe*, serta wawasan otomatis jenis event/hari dengan kesalahan terbesar.
  - Menampilkan kurva pembelajaran jujur, grafik sebaran prediksi vs aktual, kartu **Keterbatasan** (termasuk faktor eksternal di luar fitur model), dan ekspor **"Unduh Evaluasi (PDF)"**.

---

## Menjalankan Secara Lokal

### Prasyarat
- Node.js 22+ (diperlukan untuk menjalankan `node server.ts` secara langsung saat `npm start`) dan npm

### Instalasi & Menjalankan Server Pengembangan
```bash
npm install
npm run dev
```
Aplikasi akan berjalan pada port `3000` (`http://localhost:3000`).

### Pemeriksaan TypeScript & Build Produksi
```bash
npm run lint
npm run build
```

---

## Mengatur `GEMINI_API_KEY` (Opsional)

Untuk mengaktifkan tombol *"Jelaskan rekomendasi ini"*, salin `.env.example` menjadi `.env` lalu isi API key Anda:

```bash
cp .env.example .env
```

Ubah isi `.env`:
```env
GEMINI_API_KEY="API_KEY_GEMINI_ANDA"
GEMINI_MODEL="gemini-4-hydrogen"
```

Atau atur langsung melalui variabel lingkungan shell / panel secret platform hosting Anda:
```bash
GEMINI_API_KEY="API_KEY_GEMINI_ANDA" npm run dev
```

- `GEMINI_API_KEY`: API key Gemini untuk backend `/api/ai/explain`. Jangan commit file `.env` ke repositori.
- `GEMINI_MODEL`: Opsional, mengganti model Gemini (bawaan: `gemini-4-hydrogen`).

Jika `GEMINI_API_KEY` tidak diatur atau endpoint `/api/ai/status` tidak aktif, seluruh fitur peramalan, impor/ekspor Excel, laporan, dan evaluasi model tetap berjalan normal tanpa error, sementara tombol penjelasan AI ditampilkan nonaktif dengan tooltip *"Penjelasan AI tidak aktif di versi ini"*.

---

## Build & Deployment

### 1. Build Produksi
```bash
npm run build
```
Perintah ini menghasilkan folder statis `dist/`.

### 2. Opsi Deployment
- **Static Hosting (Netlify, Vercel Static, Cloudflare Pages, GitHub Pages)**:
  Unggah atau arahkan output direktori ke `dist/`. Semua fitur peramalan client-side berjalan penuh; tombol penjelasan AI akan otomatis tampil nonaktif dengan tooltip *"Penjelasan AI tidak aktif di versi ini"*.
- **Full-Stack Node.js Server (Express + API Gemini)**:
  Jalankan:
  ```bash
  npm run build
  NODE_ENV=production npm start
  ```
  Server otomatis membaca `process.env.PORT` (bawaan `3000`). Pastikan `GEMINI_API_KEY` (dan opsional `GEMINI_MODEL`) telah diatur pada environment server bila ingin mengaktifkan penjelasan AI.
