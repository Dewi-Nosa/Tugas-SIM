/**
 * KEDAI NDROJOS — Data & Seed Layer (Single Source of Truth)
 * Struktur menu & harga dipertahankan sesuai kesepakatan tim.
 */

export const STORAGE_KEY = 'kedaiNdrojosSimV1';
export const SESSION_STORAGE_KEY = 'kedaiNdrojosSessionV1';

/**
 * Akun awal Pemilik & Karyawan. Kata sandi disimpan sebagai hash lokal.
 */
export const AKUN_SEED = [
  {
    id: 1,
    nama: 'Pemilik Kedai',
    username: 'pemilik',
    role: 'pemilik',
    jabatan: 'Pemilik Usaha',
    shift: 'Full Day',
    aktif: true,
    passwordHash: '',
  },
  {
    id: 2,
    nama: 'Karyawan Kasir',
    username: 'kasir',
    role: 'karyawan',
    jabatan: 'Kasir & Pelayanan',
    shift: 'Pagi (09:00–16:00)',
    aktif: true,
    passwordHash: '',
  },
  {
    id: 3,
    nama: 'Karyawan Dapur',
    username: 'dapur',
    role: 'karyawan',
    jabatan: 'Bagian Dapur',
    shift: 'Sore (14:00–21:00)',
    aktif: true,
    passwordHash: '',
  },
];

export function createDefaultPengaturan() {
  return {
    profil: {
      namaKedai: 'Kedai Ndrojos',
      tagline: 'Sistem Operasional Terintegrasi',
      alamat: 'Tegal Gentan VI, Seyegan, Sleman, D.I. Yogyakarta',
      kontak: '0812-xxxx-xxxx',
      jamBuka: '09:00 – 21:00 WIB',
      fotoProfil: '',
    },
    struk: {
      headerCatatan: 'Struk Transaksi Operasional',
      footerCatatan: 'Terima kasih telah berkunjung ke Kedai Ndrojos!',
      tampilkanKasir: true,
      tampilkanPelanggan: true,
      autoBukaStruk: true,
    },
    operasional: {
      saldoAwalKas: 500000,
      batasMinDefault: 3,
      peringatanStokToast: true,
      tampilkanTipsCuaca: true,
      modeTampilan: 'nyaman', // 'nyaman' | 'padat'
    },
    aksesKaryawan: {
      izinkanScm: true,
      izinkanKeuangan: false,
      izinkanLaporan: false,
      izinkanEditMenu: false,
      izinkanHapusStok: false,
      izinkanLihatLabaDashboard: false,
    },
    keamanan: {
      wajibLogin: true,
      pinPemilikHash: '',
      pinKaryawanHash: '',
    },
    pembayaran: {
      // Gambar QRIS asli milik toko disimpan sebagai data URL di database lokal.
      qris: {
        dataUrl: '',
        namaFile: '',
        diunggahPada: null,
      },
      // Daftar rekening bank toko. Satu rekening ditandai `utama` sebagai default kasir.
      rekening: [],
    },
  };
}

export const MENU_SEED = [
  // 1. Ayam Geprek (Dengan Nasi)
  { id: 1,  nama: 'Ayam Geprek + Nasi',                  harga: 20000, emoji: '🍗', kategori: 'Ayam Geprek',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Sayuran'] },
  { id: 2,  nama: 'Prekkar + Nasi',                      harga: 23000, emoji: '🔥', kategori: 'Ayam Geprek',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Sayuran'] },
  { id: 3,  nama: 'Prekju + Nasi',                       harga: 26000, emoji: '🧀', kategori: 'Ayam Geprek',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Keju Parut', 'Sayuran'] },
  { id: 4,  nama: 'Mie Goreng Ayam Geprek + Nasi',       harga: 27000, emoji: '🍜', kategori: 'Ayam Geprek',          stokBahan: ['Nasi', 'Ayam', 'Mie', 'Minyak Goreng', 'Sayuran'] },
  { id: 5,  nama: 'Prekju Mozarrella + Nasi',            harga: 30000, emoji: '🍕', kategori: 'Ayam Geprek',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Keju Mozarella', 'Sayuran'] },

  // 2. Ayam Penyet (Dengan Nasi & Paket)
  { id: 6,  nama: 'Pehu Penyet + Nasi',                  harga: 17000, emoji: '🫘', kategori: 'Ayam Penyet',          stokBahan: ['Nasi', 'Tahu', 'Tempe', 'Minyak Goreng', 'Sayuran'] },
  { id: 7,  nama: 'Ayam Penyet Kecil + Nasi',            harga: 23000, emoji: '🍗', kategori: 'Ayam Penyet',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Sayuran'] },
  { id: 8,  nama: 'Ayam Penyet Besar + Nasi',            harga: 25000, emoji: '🍖', kategori: 'Ayam Penyet',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Sayuran'] },
  { id: 9,  nama: 'Ayam Penyet Kecil + Teh',             harga: 26000, emoji: '🧋', kategori: 'Ayam Penyet',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Teh', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 10, nama: 'Ayam Penyet Besar + Teh',             harga: 29000, emoji: '🧋', kategori: 'Ayam Penyet',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Teh', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 11, nama: 'Ayam Penyet Besar + Nutrisari',       harga: 29000, emoji: '🍊', kategori: 'Ayam Penyet',          stokBahan: ['Nasi', 'Ayam', 'Tahu', 'Tempe', 'Minyak Goreng', 'Nutrisari', 'Gula', 'Es Batu', 'Sayuran'] },

  // 3. Ayam Rempah, Kremes, Bakar & Steak (Dengan Nasi)
  { id: 12, nama: 'Pehu Rempah + Nasi',                  harga: 18000, emoji: '🌿', kategori: 'Ayam Rempah & Kremes', stokBahan: ['Nasi', 'Tahu', 'Tempe', 'Rempah & Kremesan', 'Minyak Goreng', 'Sayuran'] },
  { id: 13, nama: 'Ayam Rempah Kecil + Nasi',            harga: 24000, emoji: '🌿', kategori: 'Ayam Rempah & Kremes', stokBahan: ['Nasi', 'Ayam', 'Rempah & Kremesan', 'Minyak Goreng', 'Sayuran'] },
  { id: 14, nama: 'Ayam Rempah Besar + Nasi',            harga: 27000, emoji: '🌿', kategori: 'Ayam Rempah & Kremes', stokBahan: ['Nasi', 'Ayam', 'Rempah & Kremesan', 'Minyak Goreng', 'Sayuran'] },
  { id: 15, nama: 'Pehu Kremes + Nasi',                  harga: 18000, emoji: '✨', kategori: 'Ayam Rempah & Kremes', stokBahan: ['Nasi', 'Tahu', 'Tempe', 'Rempah & Kremesan', 'Minyak Goreng', 'Sayuran'] },
  { id: 16, nama: 'Ayam Kremes Kecil + Nasi',            harga: 24000, emoji: '✨', kategori: 'Ayam Rempah & Kremes', stokBahan: ['Nasi', 'Ayam', 'Tahu', 'Tempe', 'Rempah & Kremesan', 'Minyak Goreng', 'Sayuran'] },
  { id: 17, nama: 'Ayam Kremes Besar + Nasi',            harga: 27000, emoji: '✨', kategori: 'Ayam Rempah & Kremes', stokBahan: ['Nasi', 'Ayam', 'Tahu', 'Tempe', 'Rempah & Kremesan', 'Minyak Goreng', 'Sayuran'] },
  { id: 18, nama: 'Ayam Bakar + Nasi',                   harga: 24000, emoji: '🍖', kategori: 'Bakar & Steak',        stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Sayuran'] },
  { id: 19, nama: 'Steak Ayam+Nasi',                     harga: 24000, emoji: '🍽️', kategori: 'Bakar & Steak',        stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Sayuran'] },

  // 4. Paket Hemat & Paket Nutrisari
  { id: 20, nama: 'Paket Teh',                           harga: 25000, emoji: '🍱', kategori: 'Paket Hemat',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Teh', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 21, nama: 'Paket Jeruk',                         harga: 25000, emoji: '🍱', kategori: 'Paket Hemat',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Jeruk', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 22, nama: 'Prekkar + Minum',                     harga: 28000, emoji: '🍱', kategori: 'Paket Hemat',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Teh', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 23, nama: 'Paket Keju Teh',                      harga: 30000, emoji: '🧀', kategori: 'Paket Hemat',          stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Keju Parut', 'Teh', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 24, nama: 'Paket Mie Teh',                       harga: 31000, emoji: '🍜', kategori: 'Paket Hemat',          stokBahan: ['Nasi', 'Ayam', 'Mie', 'Minyak Goreng', 'Teh', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 25, nama: 'Pehu Penyet + Nutrisari',             harga: 21000, emoji: '🥤', kategori: 'Paket Nutrisari',      stokBahan: ['Nasi', 'Tahu', 'Tempe', 'Minyak Goreng', 'Nutrisari', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 26, nama: 'Ayam Geprek + Nutrisari',             harga: 25000, emoji: '🥤', kategori: 'Paket Nutrisari',      stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Nutrisari', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 27, nama: 'Prekkar + Nutrisari',                 harga: 28000, emoji: '🥤', kategori: 'Paket Nutrisari',      stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Nutrisari', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 28, nama: 'Ayam Penyet + Nutrisari',             harga: 30000, emoji: '🥤', kategori: 'Paket Nutrisari',      stokBahan: ['Nasi', 'Ayam', 'Tahu', 'Tempe', 'Minyak Goreng', 'Nutrisari', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 29, nama: 'Mie Goreng Ayam Geprek + Nutrisari',  harga: 31000, emoji: '🥤', kategori: 'Paket Nutrisari',      stokBahan: ['Nasi', 'Ayam', 'Mie', 'Minyak Goreng', 'Nutrisari', 'Gula', 'Es Batu', 'Sayuran'] },
  { id: 30, nama: 'Ayam Rempah Besar + Nutrisari',       harga: 31000, emoji: '🥤', kategori: 'Paket Nutrisari',      stokBahan: ['Nasi', 'Ayam', 'Rempah & Kremesan', 'Tahu', 'Tempe', 'Minyak Goreng', 'Nutrisari', 'Gula', 'Es Batu'] },
  { id: 31, nama: 'Prekju Mozarella + Nutrisari',        harga: 35000, emoji: '🥤', kategori: 'Paket Nutrisari',      stokBahan: ['Nasi', 'Ayam', 'Minyak Goreng', 'Keju Mozarella', 'Nutrisari', 'Gula', 'Es Batu', 'Sayuran'] },

  // 5. Tanpa Nasi (Lauk Saja)
  { id: 32, nama: 'Ayam Geprek',                         harga: 18000, emoji: '🍗', kategori: 'Tanpa Nasi',           stokBahan: ['Ayam', 'Minyak Goreng', 'Sayuran'] },
  { id: 33, nama: 'Ayam Geprek Bakar',                   harga: 20000, emoji: '🔥', kategori: 'Tanpa Nasi',           stokBahan: ['Ayam', 'Minyak Goreng', 'Sayuran'] },
  { id: 34, nama: 'Ayam Geprek Keju',                    harga: 23000, emoji: '🧀', kategori: 'Tanpa Nasi',           stokBahan: ['Ayam', 'Minyak Goreng', 'Keju Parut', 'Sayuran'] },
  { id: 35, nama: 'Ayam Penyet Besar',                   harga: 23000, emoji: '🍖', kategori: 'Tanpa Nasi',           stokBahan: ['Ayam', 'Tahu', 'Tempe', 'Minyak Goreng', 'Sayuran'] },
  { id: 36, nama: 'Ayam Rempah Besar',                   harga: 24000, emoji: '🌿', kategori: 'Tanpa Nasi',           stokBahan: ['Ayam', 'Rempah & Kremesan', 'Tahu', 'Tempe', 'Minyak Goreng'] },
  { id: 37, nama: 'Mie Goreng Ayam Geprek',              harga: 24000, emoji: '🍜', kategori: 'Tanpa Nasi',           stokBahan: ['Ayam', 'Mie', 'Minyak Goreng', 'Sayuran'] },
  { id: 38, nama: 'Ayam Geprek Mozarella',               harga: 28000, emoji: '🍕', kategori: 'Tanpa Nasi',           stokBahan: ['Ayam', 'Minyak Goreng', 'Keju Mozarella'] },

  // 6. Menu Tambahan
  { id: 39, nama: 'Nasi Putih',                          harga: 5500,  emoji: '🍚', kategori: 'Tambahan',             stokBahan: ['Nasi'] },
  { id: 40, nama: 'Terong Goreng',                       harga: 8000,  emoji: '🍆', kategori: 'Tambahan',             stokBahan: ['Terong', 'Minyak Goreng'] },
  { id: 41, nama: 'Mie Goreng',                          harga: 9000,  emoji: '🍜', kategori: 'Tambahan',             stokBahan: ['Mie', 'Minyak Goreng'] },

  // 7. Minuman (Panas / Dingin)
  { id: 42, nama: 'Nutrisari (Panas / Dingin)',          harga: 6000,  emoji: '🍊', kategori: 'Minuman',              stokBahan: ['Nutrisari', 'Gula', 'Es Batu'] },
  { id: 43, nama: 'Teh (Panas / Dingin)',                harga: 6000,  emoji: '🍵', kategori: 'Minuman',              stokBahan: ['Teh', 'Gula', 'Es Batu'] },
  { id: 44, nama: 'Jeruk (Panas / Dingin)',              harga: 6000,  emoji: '🍋', kategori: 'Minuman',              stokBahan: ['Jeruk', 'Gula', 'Es Batu'] },
  { id: 45, nama: 'Hi - Lo (Panas / Dingin)',            harga: 7500,  emoji: '🥛', kategori: 'Minuman',              stokBahan: ['Hi-Lo', 'Gula', 'Es Batu'] },
  { id: 46, nama: 'Kopi (Panas / Dingin)',               harga: 7500,  emoji: '☕', kategori: 'Minuman',              stokBahan: ['Kopi', 'Gula', 'Es Batu'] },
  { id: 47, nama: 'Susu Putih / Coklat (Panas / Dingin)', harga: 7500, emoji: '🍫', kategori: 'Minuman',              stokBahan: ['Susu', 'Gula', 'Es Batu'] },
  { id: 48, nama: 'Jeruk Nipis (Panas / Dingin)',        harga: 8000,  emoji: '🍈', kategori: 'Minuman',              stokBahan: ['Jeruk Nipis', 'Gula', 'Es Batu'] },
  { id: 49, nama: 'Lemon Tea (Panas / Dingin)',          harga: 9000,  emoji: '🧊', kategori: 'Minuman',              stokBahan: ['Teh', 'Jeruk Nipis', 'Gula', 'Es Batu'] },
];

export const STOK_SEED = [
  { id: 1,  nama: 'Nasi',              satuan: 'kg',      jumlah: 18,   minStok: 5,  hargaBeli: 12500, pemakaianPerPorsi: 0.15 },
  { id: 2,  nama: 'Ayam',              satuan: 'kg',      jumlah: 2.5,  minStok: 3,  hargaBeli: 36000, pemakaianPerPorsi: 0.2 },
  { id: 3,  nama: 'Minyak Goreng',     satuan: 'liter',   jumlah: 8,    minStok: 3,  hargaBeli: 16500, pemakaianPerPorsi: 0.05 },
  { id: 4,  nama: 'Sayuran',           satuan: 'kg',      jumlah: 1,    minStok: 1.5,hargaBeli: 8000,  pemakaianPerPorsi: 0.05 },
  { id: 5,  nama: 'Tahu',              satuan: 'potong',  jumlah: 28,   minStok: 10, hargaBeli: 900,   pemakaianPerPorsi: 1 },
  { id: 6,  nama: 'Tempe',             satuan: 'papan',   jumlah: 10,   minStok: 4,  hargaBeli: 4500,  pemakaianPerPorsi: 0.25 },
  { id: 7,  nama: 'Mie',               satuan: 'bungkus', jumlah: 25,   minStok: 10, hargaBeli: 2800,  pemakaianPerPorsi: 1 },
  { id: 8,  nama: 'Terong',            satuan: 'kg',      jumlah: 3,    minStok: 1,  hargaBeli: 8000,  pemakaianPerPorsi: 0.15 },
  { id: 9,  nama: 'Keju Parut',        satuan: 'pack',    jumlah: 4,    minStok: 2,  hargaBeli: 13500, pemakaianPerPorsi: 0.1 },
  { id: 10, nama: 'Keju Mozarella',    satuan: 'pack',    jumlah: 1,    minStok: 1,  hargaBeli: 27000, pemakaianPerPorsi: 0.1 },
  { id: 11, nama: 'Rempah & Kremesan', satuan: 'pack',    jumlah: 7,    minStok: 2,  hargaBeli: 9500,  pemakaianPerPorsi: 0.1 },
  { id: 12, nama: 'Teh',               satuan: 'bungkus', jumlah: 14,   minStok: 5,  hargaBeli: 2000,  pemakaianPerPorsi: 0.2 },
  { id: 13, nama: 'Jeruk',             satuan: 'kg',      jumlah: 2.5,  minStok: 1,  hargaBeli: 14000, pemakaianPerPorsi: 0.15 },
  { id: 14, nama: 'Jeruk Nipis',       satuan: 'kg',      jumlah: 1.5,  minStok: 1,  hargaBeli: 13000, pemakaianPerPorsi: 0.05 },
  { id: 15, nama: 'Nutrisari',         satuan: 'sachet',  jumlah: 35,   minStok: 10, hargaBeli: 1400,  pemakaianPerPorsi: 1 },
  { id: 16, nama: 'Hi-Lo',             satuan: 'sachet',  jumlah: 18,   minStok: 5,  hargaBeli: 2400,  pemakaianPerPorsi: 1 },
  { id: 17, nama: 'Kopi',              satuan: 'sachet',  jumlah: 22,   minStok: 8,  hargaBeli: 1900,  pemakaianPerPorsi: 1 },
  { id: 18, nama: 'Susu',              satuan: 'kaleng',  jumlah: 5,    minStok: 2,  hargaBeli: 11500, pemakaianPerPorsi: 0.15 },
  { id: 19, nama: 'Gula',              satuan: 'kg',      jumlah: 4,    minStok: 2,  hargaBeli: 14500, pemakaianPerPorsi: 0.04 },
  { id: 20, nama: 'Es Batu',           satuan: 'bungkus', jumlah: 8,    minStok: 3,  hargaBeli: 2000,  pemakaianPerPorsi: 0.1 },
];

/**
 * Data pemasok & pelanggan yang dipakai aplikasi.
 */
export const PEMASOK_SEED = [
  {
    id: 1,
    nama: 'Pemasok Sayur Sejahtera',
    pic: 'Pak Budi',
    kontak: '0812-3400-0101',
    jamOperasional: '05:00 – 13:00 WIB',
    alamat: 'Area Pasar Pagi Contoh',
    layananAntar: true,
    syaratAntar: 'Gratis antar min. belanja Rp50.000',
    estimasiKirim: 'Pagi hari (06:00–08:00)',
    catatanKontak: 'Fast response pagi hari untuk order sayur segar',
    rating: 4.8,
    daftarHarga: [
      { bahanId: 4,  harga: 7800 },
      { bahanId: 5,  harga: 900 },
      { bahanId: 6,  harga: 4300 },
      { bahanId: 8,  harga: 7500 },
      { bahanId: 13, harga: 14000 },
      { bahanId: 14, harga: 13000 },
    ],
  },
  {
    id: 2,
    nama: 'Pemasok Sembako Hemat',
    pic: 'Ibu Sari',
    kontak: '0812-3400-0202',
    jamOperasional: '07:00 – 17:00 WIB',
    alamat: 'Area Grosir Contoh',
    layananAntar: true,
    syaratAntar: 'Antar langsung, ongkir Rp5.000 (gratis > Rp150.000)',
    estimasiKirim: 'Same day (1–3 jam)',
    catatanKontak: 'Bisa kirim daftar belanja via pesan sebelum jam 15:00',
    rating: 4.6,
    daftarHarga: [
      { bahanId: 1,  harga: 12200 },
      { bahanId: 3,  harga: 16200 },
      { bahanId: 7,  harga: 2700 },
      { bahanId: 12, harga: 1900 },
      { bahanId: 15, harga: 1350 },
      { bahanId: 16, harga: 2300 },
      { bahanId: 17, harga: 1850 },
      { bahanId: 18, harga: 11200 },
      { bahanId: 19, harga: 14200 },
    ],
  },
  {
    id: 3,
    nama: 'Pemasok Unggas Segar',
    pic: 'Mas Rian',
    kontak: '0812-3400-0303',
    jamOperasional: '04:30 – 11:00 WIB',
    alamat: 'Area Sentra Ternak Contoh',
    layananAntar: true,
    syaratAntar: 'Gratis antar min. 5 kg (pesan H-1)',
    estimasiKirim: 'Pagi hari (05:30–07:00)',
    catatanKontak: 'Konfirmasi stok ayam potong malam sebelumnya',
    rating: 4.7,
    daftarHarga: [
      { bahanId: 2,  harga: 35500 },
      { bahanId: 11, harga: 9200 },
    ],
  },
  {
    id: 4,
    nama: 'Pemasok Pasar Tradisional',
    pic: 'Pak Slamet',
    kontak: '0812-3400-0404',
    jamOperasional: '04:00 – 12:00 WIB',
    alamat: 'Area Kios Contoh',
    layananAntar: false,
    syaratAntar: 'Ambil langsung di tempat',
    estimasiKirim: 'Ambil sendiri',
    catatanKontak: 'Alternatif lengkap saat bahan mendadak habis',
    rating: 4.2,
    daftarHarga: [
      { bahanId: 1,  harga: 12500 },
      { bahanId: 2,  harga: 37000 },
      { bahanId: 3,  harga: 16800 },
      { bahanId: 4,  harga: 8200 },
      { bahanId: 9,  harga: 13200 },
      { bahanId: 10, harga: 26800 },
      { bahanId: 20, harga: 1800 },
    ],
  },
];

export function createInitialDatabase() {
  const now = new Date();
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const daysAgo = (d) => new Date(now.getTime() - d * 24 * 3600 * 1000).toISOString();

  // Transaksi awal terhubung dengan keuangan & utang
  const trx1 = {
    id: 1,
    kode: 'TRX-001',
    tanggal: hoursAgo(3),
    namaPelanggan: 'Pelanggan A',
    noHp: '0812-3400-0101',
    catatan: 'Sambal level sedang',
    items: [
      { id: 1, nama: 'Ayam Geprek + Nasi', harga: 20000, qty: 2, subtotal: 40000 },
      { id: 43, nama: 'Teh (Panas / Dingin)', harga: 6000, qty: 2, subtotal: 12000 },
    ],
    total: 52000,
    bayar: 100000,
    kembalian: 48000,
    statusDapur: 'selesai',
    statusBayar: 'lunas',
    metodeBayar: 'tunai',
    stokDipotong: true,
  };

  const trx2 = {
    id: 2,
    kode: 'TRX-002',
    tanggal: hoursAgo(1.5),
    namaPelanggan: 'Pelanggan B',
    noHp: '0812-3400-0202',
    catatan: 'Tanpa timun, sambal pisah',
    items: [
      { id: 5, nama: 'Prekju Mozarrella + Nasi', harga: 30000, qty: 1, subtotal: 30000 },
      { id: 42, nama: 'Nutrisari (Panas / Dingin)', harga: 6000, qty: 1, subtotal: 6000 },
    ],
    total: 36000,
    bayar: 0,
    kembalian: 0,
    statusDapur: 'selesai',
    statusBayar: 'kasbon',
    metodeBayar: 'kasbon',
    stokDipotong: true,
  };

  const trx3 = {
    id: 3,
    kode: 'TRX-003',
    tanggal: hoursAgo(0.3),
    namaPelanggan: 'Pelanggan C',
    noHp: '0812-3400-0303',
    catatan: 'Ayam goreng kering, es teh manis',
    items: [
      { id: 10, nama: 'Ayam Penyet Besar + Teh', harga: 29000, qty: 1, subtotal: 29000 },
      { id: 40, nama: 'Terong Goreng', harga: 8000, qty: 1, subtotal: 8000 },
    ],
    total: 37000,
    bayar: 0,
    kembalian: 0,
    statusDapur: 'dimasak',
    statusBayar: 'belum_bayar',
    metodeBayar: 'belum_bayar',
    stokDipotong: true,
  };

  return {
    meta: {
      namaKedai: 'Kedai Ndrojos',
      versi: '2.2.0',
      lastStrukNo: 3,
      saldoAwalKas: 500000,
    },
    pengaturan: createDefaultPengaturan(),
    akun: JSON.parse(JSON.stringify(AKUN_SEED)),
    menu: MENU_SEED.map((m) => ({
      ...m,
      jenis: m.kategori === 'Minuman' ? 'Minuman' : 'Makanan',
      foto: m.foto || '',
      stokBahan: [...(m.stokBahan || [])],
    })),
    stok: JSON.parse(JSON.stringify(STOK_SEED)),
    pemasok: JSON.parse(JSON.stringify(PEMASOK_SEED)),
    pelanggan: [
      { id: 1, nama: 'Pelanggan A', noHp: '0812-3400-0101', catatan: 'Suka sambal sedang' },
      { id: 2, nama: 'Pelanggan B', noHp: '0812-3400-0202', catatan: 'Pelanggan tetap sekitar kedai' },
      { id: 3, nama: 'Pelanggan C', noHp: '0812-3400-0303', catatan: 'Sering pesan paket penyet' },
    ],
    transaksi: [trx3, trx2, trx1],
    utang: [
      {
        id: 101,
        trxId: 2,
        kodeTrx: 'TRX-002',
        pelanggan: 'Pelanggan B',
        noHp: '0812-3400-0202',
        rincianBarang: 'Prekju Mozarrella + Nasi (1x), Nutrisari (Panas / Dingin) (1x)',
        jumlah: 36000,
        dibayar: 0,
        sisa: 36000,
        tanggal: hoursAgo(1.5),
        catatan: 'Kasbon makan siang',
        lunas: false,
        tanggalLunas: null,
        riwayatBayar: [],
      },
    ],
    pembelian: [
      {
        id: 201,
        kode: 'PO-001',
        tanggal: daysAgo(1),
        pemasokId: 2,
        namaPemasok: 'Pemasok Sembako Hemat',
        layananAntar: true,
        items: [
          { bahanId: 3, namaBahan: 'Minyak Goreng', qty: 5, satuan: 'liter', hargaSatuan: 16200, subtotal: 81000 },
          { bahanId: 19, namaBahan: 'Gula', qty: 3, satuan: 'kg', hargaSatuan: 14200, subtotal: 42600 },
        ],
        total: 123600,
        catatan: 'Kulakan rutin mingguan',
      },
    ],
    arusKas: [
      {
        id: 301,
        tanggal: hoursAgo(3),
        tipe: 'pemasukan',
        kategori: 'Penjualan Kasir',
        deskripsi: 'Penjualan TRX-001 (Pelanggan A)',
        jumlah: 52000,
        refId: 'TRX-001',
      },
      {
        id: 302,
        tanggal: daysAgo(1),
        tipe: 'pengeluaran',
        kategori: 'Pembelian Bahan Baku',
        deskripsi: 'Kulakan PO-001 — Pemasok Sembako Hemat',
        jumlah: 123600,
        refId: 'PO-001',
      },
      {
        id: 303,
        tanggal: hoursAgo(5),
        tipe: 'pengeluaran',
        kategori: 'Biaya Operasional',
        deskripsi: 'Gas LPG & kebersihan dapur',
        jumlah: 24000,
        refId: 'OPS-001',
      },
    ],
    kerugian: [
      {
        id: 401,
        tanggal: daysAgo(1),
        bahanId: 4,
        namaItem: 'Sayuran layu',
        qty: 0.5,
        satuan: 'kg',
        nilai: 4000,
        keterangan: 'Sisa stok harian tidak layak pakai',
      },
    ],
    mutasiStok: [
      {
        id: 501,
        tanggal: daysAgo(1),
        bahanId: 3,
        namaBahan: 'Minyak Goreng',
        tipe: 'pembelian',
        perubahan: 5,
        stokSebelum: 3,
        stokSesudah: 8,
        keterangan: 'Pembelian PO-001 dari Pemasok Sembako Hemat',
      },
      {
        id: 502,
        tanggal: hoursAgo(0.3),
        bahanId: 2,
        namaBahan: 'Ayam',
        tipe: 'produksi',
        perubahan: -0.2,
        stokSebelum: 2.7,
        stokSesudah: 2.5,
        keterangan: 'Pemakaian pesanan TRX-003',
      },
    ],
  };
}
