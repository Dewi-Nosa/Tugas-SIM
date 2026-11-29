# 🍳 SIM Kedai Ndrojos

**Sistem Informasi Manajemen** untuk **Kedai Ndrojos** — usaha kuliner yang berdiri 22 Oktober 2020 di Tegal Gentan VI, Dukuh, Margoagung, Kec. Seyegan, Kabupaten Sleman, DIY.

Tujuan proyek ini adalah menyatukan pengelolaan **transaksi penjualan, alur pesanan ke dapur, persediaan bahan makanan, pembelian bahan baku & pemasok, serta pencatatan keuangan** ke dalam satu sistem yang terintegrasi — menggantikan proses manual yang menyebabkan pelayanan lambat, salah hitung, pesanan terlewat, dan laporan keuangan yang belum rapi.

---

## 📌 Panduan Utama

> ### 👉 **[Baca `INSTRUKSI.md`](./INSTRUKSI.md) sebelum mulai bekerja**
>
> Berisi tujuan sistem, cakupan modul (ERP · SCM · CRM), **aturan tetap untuk AI**, dan **daftar cek sebelum selesai**.

---

## 🎯 Masalah yang Diselesaikan

| Masalah saat ini | Solusi di sistem |
|---|---|
| Pesanan & harga dihitung manual, lambat saat ramai | Modul **Kasir & Transaksi** otomatis |
| Risiko salah hitung harga & uang kembalian | Perhitungan **total & kembalian otomatis** |
| Pesanan bisa terlewat | Pesanan **otomatis diteruskan ke dapur** |
| Stok harus dicek langsung ke dapur | **Manajemen stok real-time + notifikasi** batas minimum |
| Keuangan (kasir, utang, kerugian) belum terintegrasi | **Pencatatan keuangan & laporan** terpadu |
| Pemasok belum dibandingkan secara optimal | **Manajemen pemasok & pembelian** bahan baku |

## 🧩 Cakupan Modul

- **ERP** — Kasir & Transaksi · Manajemen Stok · Notifikasi Stok · Pencatatan Keuangan · Laporan
- **SCM** — Manajemen Pemasok · Pembelian Bahan Baku
- **CRM** — Pesanan Pelanggan · Utang Pelanggan (Kasbon) · Riwayat & Pelayanan Pelanggan

Seluruh modul memakai **satu database terintegrasi** dan **hanya data tiruan (dummy)**.

## 📂 Struktur Repositori

```
Tugas-SIM/
├── INSTRUKSI.md                        # ⭐ panduan utama (wajib dibaca)
├── Kebutuhan.md                        # dokumen kebutuhan sistem (FR/NFR)
├── Proses Baru dan Target.md           # rancangan alur proses baru
├── mitra,masalah, dan proses saat ini.md  # analisis kondisi & masalah mitra
├── kedai-ndrojos/                      # 🌐 aplikasi web SIM Kedai Ndrojos
│   ├── index.html
│   ├── README.md
│   ├── css/style.css
│   └── js/ (data.js, store.js, app.js)
└── 17-November/                        # arsip tugas riset & dokumentasi
```

## 🌐 Menjalankan Web Kedai Ndrojos

Aplikasi web berada di folder [`kedai-ndrojos/`](./kedai-ndrojos/index.html) menggunakan HTML/CSS/JavaScript ES Module (tanpa backend atau library eksternal, data dummy tersimpan di `localStorage`).

```bash
# Jalankan lewat local HTTP server agar ES Module termuat tanpa kendala CORS
python -m http.server 8123
# Lalu buka http://localhost:8123/kedai-ndrojos/index.html
```

## 🌿 Alur Kerja Git

- Branch kerja tunggal: **`main`** — `git pull origin main` sebelum mulai, `git push origin main` setelah selesai.
- Branch `coba-web` dan `coba-aplikasi` sudah **dihapus** karena seluruh tim sepakat bekerja di `main`.
- Commit message format: `feat: ...`, `fix: ...`, `docs: ...`.

## ✅ Sebelum Push

Pastikan sudah melewati **Daftar Cek Sebelum Selesai** di [`INSTRUKSI.md`](./INSTRUKSI.md#4-daftar-cek-sebelum-selesai): fungsional, integrasi data, akurasi perhitungan, dummy data, tanpa credential, responsif, tanpa error, dan dokumentasi diperbarui.

---

**Mitra:** Kedai Ndrojos · **Repo:** [Dewi-Nosa/Tugas-SIM](https://github.com/Dewi-Nosa/Tugas-SIM)
