# 📘 INSTRUKSI.md — Panduan Kerja SIM Kedai Ndrojos

> **Dokumen acuan utama untuk seluruh kontributor dan AI agent.**
> Diturunkan dari [`Kebutuhan.md`](./Kebutuhan.md), [`Proses Baru dan Target.md`](./Proses%20Baru%20dan%20Target.md), dan [`mitra,masalah, dan proses saat ini.md`](./mitra,masalah,%20dan%20proses%20saat%20ini.md).
> Branch kerja tunggal: **`main`**. Tidak ada lagi branch `coba-web` / `coba-aplikasi`.

---

## 1. Tujuan

Membangun **Sistem Informasi Manajemen (SIM) Kedai Ndrojos** — usaha kuliner yang berdiri 22 Oktober 2020 di Seyegan, Sleman, DIY — yang menyatukan seluruh operasional manual menjadi **satu sistem terintegrasi**:

1. **Pelayanan cepat & akurat** — pencatatan pesanan digital, total harga dan uang kembalian dihitung otomatis, pesanan diteruskan ke dapur tanpa terlewat.
2. **Stok terpantau tanpa cek fisik** — persediaan bahan makanan ter-update otomatis dari pemakaian dan pembelian, dengan peringatan batas minimum.
3. **Pengadaan bahan baku lebih hemat** — daftar kulakan otomatis dan perbandingan harga/layanan antar-pemasok.
4. **Keuangan transparan** — pemasukan, pengeluaran, utang pelanggan, dan laba/rugi tercatat rapi dan terintegrasi.

**Indikator keberhasilan:** tidak ada lagi salah hitung saat ramai, tidak ada pesanan terlewat, stok dapat diketahui real-time, dan laporan keuangan bisa dilihat sewaktu-waktu.

---

## 2. Cakupan Modul (ERP, SCM, CRM)

Sistem dibagi ke tiga pilar dengan **satu database terpusat**. Setiap modul wajib membaca/menulis ke sumber data yang sama — tidak boleh ada pencatatan ganda atau data terpisah.

### 🏢 ERP — Enterprise Resource Planning (inti operasional & keuangan)
| Kode | Modul | Fungsi utama |
|---|---|---|
| FR-01 | **Kasir & Transaksi** | Input pesanan, hitung total & kembalian otomatis, kirim pesanan ke dapur, simpan riwayat transaksi |
| FR-02 | **Manajemen Stok** | Input stok awal, tampilkan persediaan, catat pemakaian produksi, update otomatis dari pembelian, penyesuaian stock opname |
| FR-03 | **Notifikasi Stok** | Batas minimum per bahan, peringatan otomatis saat stok menyentuh/melampaui batas |
| FR-06 | **Pencatatan Keuangan** | Pemasukan otomatis dari penjualan, pengeluaran (bahan baku & operasional), utang pelanggan + status pelunasan, pencatatan kerugian |
| FR-07 | **Laporan** | Laporan penjualan, persediaan, pemasukan/pengeluaran, utang pelanggan, serta laba/rugi usaha |

### 🚚 SCM — Supply Chain Management (pengadaan & pemasok)
| Kode | Modul | Fungsi utama |
|---|---|---|
| FR-04 | **Manajemen Pemasok** | Data pemasok (kontak/alamat), daftar harga bahan per pemasok, info layanan antar, perbandingan harga & layanan |
| FR-05 | **Pembelian Bahan Baku** | Daftar kulakan berbasis stok minimum, pencatatan transaksi pembelian, integrasi otomatis ke penambahan stok dan pengeluaran keuangan |

### 🤝 CRM — Customer Relationship Management (pelanggan & pesanan)
| Aspek | Cakupan |
|---|---|
| **Pesanan pelanggan** | Pencatatan pesanan per pembeli, status pesanan dapur, riwayat transaksi pelanggan |
| **Utang pelanggan (kasbon)** | Pencatatan nama pelanggan, nominal utang, tanggal, status lunas/belum, pengingat pelunasan |
| **Pelayanan** | Mempercepat waktu layanan, mengurangi keluhan akibat salah hitung, konsistensi data pelanggan |

### 🔗 Aturan integrasi antar-modul
- Transaksi kasir selesai → **otomatis** menjadi pemasukan di keuangan.
- Pembelian bahan baku → **otomatis** menambah stok **dan** mencatat pengeluaran.
- Pemakaian bahan produksi → **otomatis** mengurangi stok dan memicu notifikasi bila di bawah batas minimum.
- Semua laporan menarik data dari **satu sumber data** yang sama, bukan salinan terpisah.

---

## 3. Aturan Tetap untuk AI

Aturan berikut **wajib dipatuhi** oleh setiap AI agent / kontributor, tanpa terkecuali:

1. **Satu database terintegrasi.** Seluruh modul memakai satu skema data dan satu sumber kebenaran (*single source of truth*). Perubahan pada satu modul harus otomatis konsisten di modul lain — tidak boleh membuat penyimpanan terpisah atau menyalin data manual.
2. **Hanya data tiruan (dummy).** Semua contoh, seed, dan pengujian memakai data fiktif. **Dilarang** memasukkan data pribadi asli pelanggan, pemasok, atau pemilik (nama asli, nomor HP, alamat, NIK, rekening).
3. **Tidak menulis kunci rahasia / credential di dalam kode.** Token, password, API key, dan sejenisnya tidak boleh di-hardcode maupun di-commit. Gunakan variabel lingkungan / file `.env` yang di-*ignore*.
4. **Tidak menghapus berkas tanpa konfirmasi.** Penghapusan file, tabel, data, atau branch harus disetujui pemilik repo terlebih dahulu.
5. **Setiap transaksi/perubahan diperiksa lewat Daftar Cek** (bagian 4) sebelum dinyatakan selesai. Jangan menandai tugas "selesai" hanya karena kode berjalan.
6. **Jangan merombak struktur data menu & harga yang sudah disepakati** tanpa persetujuan; perubahan skema harus didokumentasikan.
7. **Selalu perbarui dokumentasi** (`README.md`, `INSTRUKSI.md`) bila perilaku sistem berubah.

---

## 4. Daftar Cek Sebelum Selesai

Centang seluruh poin sebelum menyatakan pekerjaan selesai:

- [ ] **Fungsional** — fitur yang dikerjakan sesuai FR terkait di `Kebutuhan.md`; alur kasir → dapur → bayar → kembalian berjalan benar.
- [ ] **Integrasi data** — perubahan stok, pemasukan, pengeluaran, dan utang saling terhubung otomatis (tidak ada input ganda).
- [ ] **Perhitungan** — total harga, kembalian, laba/rugi, dan sisa stok akurat (uji dengan beberapa contoh angka).
- [ ] **Notifikasi stok** — peringatan muncul saat stok ≤ batas minimum.
- [ ] **Data** — hanya dummy data; tidak ada data pribadi asli.
- [ ] **Keamanan** — tidak ada token/password/API key di kode maupun commit; `.env` tidak ter-commit.
- [ ] **Tampilan** — responsif di laptop & HP; tombol nyaman disentuh; tabel bisa di-scroll horizontal; tidak ada elemen melebar keluar layar.
- [ ] **Tanpa error** — console browser bersih, tidak ada syntax error CSS/JS, semua path file relatif valid untuk hosting.
- [ ] **Dokumentasi** — `README.md` dan/atau `INSTRUKSI.md` diperbarui bila perlu.
- [ ] **Git** — hanya file relevan yang berubah, commit message jelas, dan sudah di-push ke `main`; tidak ada file sementara/uji yang tertinggal.
- [ ] **Konfirmasi** — tidak ada penghapusan berkas/data tanpa persetujuan pemilik repo.
