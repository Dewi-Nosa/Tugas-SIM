-- Skema Database Cloudflare D1 — SIM Kedai Ndrojos (Single Source of Truth)
-- Seluruh modul (ERP, SCM, CRM, Login, Pengaturan) terhubung ke satu database ini.

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pengaturan (
  section TEXT PRIMARY KEY,
  data_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS akun (
  id INTEGER PRIMARY KEY,
  nama TEXT NOT NULL,
  username TEXT NOT NULL,
  role TEXT NOT NULL,
  jabatan TEXT DEFAULT '',
  shift TEXT DEFAULT '',
  aktif INTEGER NOT NULL DEFAULT 1,
  password_hash TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS menu (
  id INTEGER PRIMARY KEY,
  nama TEXT NOT NULL,
  harga INTEGER NOT NULL,
  emoji TEXT DEFAULT '🍽️',
  kategori TEXT NOT NULL,
  jenis TEXT NOT NULL,
  foto TEXT DEFAULT '',
  stok_bahan_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS stok (
  id INTEGER PRIMARY KEY,
  nama TEXT NOT NULL,
  satuan TEXT NOT NULL,
  jumlah REAL NOT NULL DEFAULT 0,
  min_stok REAL NOT NULL DEFAULT 0,
  harga_beli INTEGER NOT NULL DEFAULT 0,
  pemakaian_per_porsi REAL NOT NULL DEFAULT 0.1
);

CREATE TABLE IF NOT EXISTS pemasok (
  id INTEGER PRIMARY KEY,
  nama TEXT NOT NULL,
  pic TEXT DEFAULT '',
  kontak TEXT DEFAULT '',
  jam_operasional TEXT DEFAULT '',
  alamat TEXT DEFAULT '',
  layanan_antar INTEGER NOT NULL DEFAULT 0,
  syarat_antar TEXT DEFAULT '',
  estimasi_kirim TEXT DEFAULT '',
  catatan_kontak TEXT DEFAULT '',
  rating REAL NOT NULL DEFAULT 4.5,
  daftar_harga_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS pelanggan (
  id INTEGER PRIMARY KEY,
  nama TEXT NOT NULL,
  no_hp TEXT DEFAULT '',
  catatan TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS transaksi (
  id INTEGER PRIMARY KEY,
  kode TEXT NOT NULL,
  tanggal TEXT NOT NULL,
  nama_pelanggan TEXT NOT NULL,
  no_hp TEXT DEFAULT '',
  catatan TEXT DEFAULT '',
  items_json TEXT NOT NULL DEFAULT '[]',
  total INTEGER NOT NULL DEFAULT 0,
  bayar INTEGER NOT NULL DEFAULT 0,
  kembalian INTEGER NOT NULL DEFAULT 0,
  status_dapur TEXT NOT NULL DEFAULT 'antrean',
  status_bayar TEXT NOT NULL DEFAULT 'lunas',
  metode_bayar TEXT NOT NULL DEFAULT 'tunai',
  stok_dipotong INTEGER NOT NULL DEFAULT 1,
  refund_total INTEGER NOT NULL DEFAULT 0,
  refund_riwayat_json TEXT NOT NULL DEFAULT '[]',
  extra_json TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS utang (
  id INTEGER PRIMARY KEY,
  trx_id INTEGER,
  kode_trx TEXT DEFAULT '',
  pelanggan TEXT NOT NULL,
  no_hp TEXT DEFAULT '',
  rincian_barang TEXT DEFAULT '',
  jumlah INTEGER NOT NULL DEFAULT 0,
  dibayar INTEGER NOT NULL DEFAULT 0,
  sisa INTEGER NOT NULL DEFAULT 0,
  tanggal TEXT NOT NULL,
  catatan TEXT DEFAULT '',
  lunas INTEGER NOT NULL DEFAULT 0,
  tanggal_lunas TEXT,
  riwayat_bayar_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS pembelian (
  id INTEGER PRIMARY KEY,
  kode TEXT NOT NULL,
  tanggal TEXT NOT NULL,
  pemasok_id INTEGER,
  nama_pemasok TEXT NOT NULL,
  layanan_antar INTEGER NOT NULL DEFAULT 0,
  items_json TEXT NOT NULL DEFAULT '[]',
  total INTEGER NOT NULL DEFAULT 0,
  catatan TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS arus_kas (
  id INTEGER PRIMARY KEY,
  tanggal TEXT NOT NULL,
  tipe TEXT NOT NULL,
  kategori TEXT NOT NULL,
  deskripsi TEXT NOT NULL,
  jumlah INTEGER NOT NULL DEFAULT 0,
  ref_id TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS kerugian (
  id INTEGER PRIMARY KEY,
  tanggal TEXT NOT NULL,
  bahan_id INTEGER,
  nama_item TEXT NOT NULL,
  qty REAL NOT NULL DEFAULT 0,
  satuan TEXT DEFAULT 'unit',
  nilai INTEGER NOT NULL DEFAULT 0,
  keterangan TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS mutasi_stok (
  id INTEGER PRIMARY KEY,
  tanggal TEXT NOT NULL,
  bahan_id INTEGER,
  nama_bahan TEXT NOT NULL,
  tipe TEXT NOT NULL,
  perubahan REAL NOT NULL DEFAULT 0,
  stok_sebelum REAL NOT NULL DEFAULT 0,
  stok_sesudah REAL NOT NULL DEFAULT 0,
  keterangan TEXT DEFAULT ''
);
