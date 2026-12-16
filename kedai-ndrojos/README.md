# 🍳 Aplikasi Web SIM Kedai Ndrojos

Aplikasi web terintegrasi (**ERP · SCM · CRM**) untuk menjawab seluruh permasalahan operasional **Kedai Ndrojos** berdasarkan `INSTRUKSI.md`, `Kebutuhan.md`, `Proses Baru dan Target.md`, dan `mitra,masalah, dan proses saat ini.md`.

## 🚀 Cara Menjalankan

Karena aplikasi menggunakan JavaScript ES Module (`type="module"`), jalankan melalui server HTTP statis lokal (atau GitHub Pages / VS Code Live Server):

```bash
# Dari folder root Tugas-SIM
python -m http.server 8123
# Buka di browser:
# http://localhost:8123/kedai-ndrojos/index.html
```

## ⏰ Jadwal Akses Akun

- **Pemilik:** dapat mengakses aplikasi kapan saja (24 jam / full day).
- **Karyawan (termasuk Kasir & Dapur):** hanya dapat mengakses aplikasi pada jam kerja **09.00–22.00** (waktu lokal perangkat). Login di luar jam tersebut ditolak, dan sesi yang sedang aktif otomatis diakhiri pada pukul 22.00.

Aturan ini dijaga di `js/store.js` (`cekAksesWaktu`, dipakai oleh `login()` dan `getSession()`) dan dipantau oleh `js/app.js` (`enforceJamKerja`).

## 🧩 Modul & Integrasi Data (Single Source of Truth)

Seluruh modul membaca dan menulis ke satu store terpusat (`STORAGE_KEY = 'kedaiNdrojosSimV1'` di `localStorage`) yang otomatis tersinkron ke **Cloudflare D1** lewat `_worker.js` (`/api/health` dan `/api/state`, dengan binding `env.DB`) saat dijalankan di Cloudflare Pages, serta token sesi login tersimpan di `sessionStorage` (`SESSION_STORAGE_KEY = 'kedaiNdrojosSessionV1'`) sehingga pembukaan tab/browser baru selalu dimulai dari halaman Login sambil tetap aman saat halaman di-*refresh*. Upload gambar (**Foto Menu** dan **QRIS**) otomatis dikirim ke **Supabase Object Storage** (bucket `kedai-ndrojos-object`) melalui `/api/upload` menggunakan `SUPABASE_URL`, `SUPABASE_BUCKET`, dan secret `SUPABASE_SERVICE_ROLE_KEY` pada environment Cloudflare Pages (dengan fallback lokal saat dijalankan offline di localhost):

0. **Halaman Login (Karyawan & Pemilik)** — Halaman awal saat membuka web hanya berisi **username** dan **kata sandi**. Peran ditentukan dari akun yang masuk. Kata sandi awal untuk akun bawaan (`pemilik`, `kasir`, `dapur`) adalah `123456` dan dapat diubah melalui menu **Pengaturan → Sesi Saya → Ubah Kata Sandi**.
1. **Dashboard** — Ringkasan pemasukan hari ini, laba/rugi bersih total (khusus Pemilik atau bila diizinkan), antrean dapur aktif, kasbon belum lunas, grafik 7 hari, dan peringatan stok minimum.
2. **Kasir & Pesanan (`FR-01` & CRM)** — Katalog 49 menu sesuai struktur & harga yang disepakati, perhitungan total & kembalian otomatis, opsi *Bayar Langsung*, *Kirim ke Dapur Dulu (Bayar Nanti)*, atau *Catat Kasbon*, serta cetak struk sesuai profil kedai.
3. **Antrean Dapur (`FR-01.3`)** — Papan status (`Antrean Baru` → `Sedang Disiapkan` → `Siap Disajikan` → `Selesai`) agar tidak ada pesanan yang terlewat saat ramai.
4. **Stok & Stock Opname (`FR-02`, `FR-03`)** — Pemakaian bahan otomatis saat pesanan masuk dapur, catat pemakaian produksi manual, stock opname berkala, edit batas minimum, notifikasi stok menipis, dan riwayat mutasi stok.
5. **Supplier & Pembelian (`FR-04`, `FR-05` — SCM)** — Akses cepat dari topbar, dashboard, bottom bar HP, dan halaman stok; **Suggestion Supplier Otomatis** berdasarkan stok menipis, harga termurah, layanan antar, dan rating; direktori kontak PIC & nomor telepon dengan tombol salin dan template pesan order otomatis; perbandingan harga antar-supplier; serta pencatatan pembelian yang otomatis menambah stok dan mencatat pengeluaran.
6. **Keuangan & Kasbon (`FR-06` & CRM)** - Buku arus kas terpadu (pemasukan otomatis dari kasir & pelunasan kasbon, pengeluaran kulakan & operasional), pencatatan kerugian, koreksi/pembatalan salah input dengan audit dan penyesuaian saldo otomatis, serta pengelolaan utang & riwayat pelanggan.
7. **Laporan Terintegrasi (`FR-07`)** — Disajikan dalam beberapa *section* yang simpel dan mudah diakses (**Laba Rugi & Arus Kas**, **Penjualan & Menu**, **Persediaan & Pembelian**, **Utang Pelanggan**, dan **Semua Section**) lengkap dengan **diagram garis** tren arus kas & penjualan, ringkasan per kategori, filter periode, cetak laporan, serta ekspor CSV.
8. **Pengaturan Sistem & Akun** — Edit halaman/identitas kedai & struk, preferensi tampilan & parameter kas/stok, kontrol hak akses karyawan per modul, ubah kata sandi, tambah/edit/hapus akun Pemilik & Karyawan, serta ekspor/impor backup JSON dan reset data awal.

## 📂 Struktur Berkas

```
kedai-ndrojos/
├── index.html      # Kerangka halaman SPA responsif
├── _worker.js      # Worker Cloudflare Pages (API D1 /api/state & Supabase Storage /api/upload)
├── schema.sql      # Skema tabel SQL Cloudflare D1 (Single Source of Truth)
├── css/style.css   # Tema & tata letak responsif (laptop & HP)
├── js/data.js      # Struktur menu yang disepakati + data awal
├── js/store.js     # State manager & sinkronisasi terpusat (D1 + fallback localStorage)
├── js/app.js       # Renderer modul & handler interaksi UI
└── README.md       # Dokumentasi modul web
```
