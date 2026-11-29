import { STORAGE_KEY, createInitialDatabase } from './data.js';

export const roundQty = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function formatRp(angka) {
  const n = Math.round(Number(angka) || 0);
  const abs = Math.abs(n).toLocaleString('id-ID');
  return n < 0 ? `-Rp${abs}` : `Rp${abs}`;
}

export function formatTanggal(iso, withTime = true) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const opts = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  };
  return d.toLocaleDateString('id-ID', opts);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nextId(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return 1;
  return Math.max(...arr.map((x) => Number(x.id) || 0)) + 1;
}

function padCode(prefix, num) {
  return `${prefix}-${String(num).padStart(3, '0')}`;
}

function isInPeriod(iso, periode) {
  if (!periode || periode === 'semua') return true;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  if (periode === 'hari') {
    return d.toDateString() === now.toDateString();
  }
  if (periode === 'minggu') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    return d >= start;
  }
  if (periode === 'bulan') {
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }
  return true;
}

class KedaiStore {
  constructor() {
    this.data = null;
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    for (const fn of this.listeners) {
      try {
        fn(this.data);
      } catch (err) {
        console.error('Store listener error:', err);
      }
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.data = JSON.parse(raw);
      } else {
        this.data = createInitialDatabase();
        this.save(false);
      }
    } catch {
      this.data = createInitialDatabase();
    }

    const template = createInitialDatabase();
    for (const key of Object.keys(template)) {
      if (!(key in this.data)) {
        this.data[key] = template[key];
      }
    }
    return this.data;
  }

  save(emit = true) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    if (emit) this._emit();
  }

  resetDummyData() {
    this.data = createInitialDatabase();
    this.save();
    return this.data;
  }

  // ── Queries ─────────────────────────────────────────────────────────────────

  getNotifikasiStok() {
    return this.data.stok
      .filter((s) => roundQty(s.jumlah) <= roundQty(s.minStok))
      .sort((a, b) => (a.jumlah - a.minStok) - (b.jumlah - b.minStok));
  }

  getPesananDapurAktif() {
    return this.data.transaksi.filter((t) => t.statusDapur !== 'selesai');
  }

  getPesananBelumBayar() {
    return this.data.transaksi.filter((t) => t.statusBayar === 'belum_bayar');
  }

  getPelangganList() {
    const map = new Map();
    for (const p of this.data.pelanggan) {
      map.set(p.nama.toLowerCase(), {
        ...p,
        totalTransaksi: 0,
        totalBelanja: 0,
        utangAktif: 0,
      });
    }
    for (const t of this.data.transaksi) {
      const key = (t.namaPelanggan || 'Pelanggan Umum').toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: 0,
          nama: t.namaPelanggan || 'Pelanggan Umum',
          catatan: '',
          totalTransaksi: 0,
          totalBelanja: 0,
          utangAktif: 0,
        });
      }
      const rec = map.get(key);
      rec.totalTransaksi += 1;
      rec.totalBelanja += t.total;
    }
    for (const u of this.data.utang) {
      if (u.lunas) continue;
      const key = (u.pelanggan || '').toLowerCase();
      if (map.has(key)) {
        map.get(key).utangAktif += u.sisa;
      }
    }
    return Array.from(map.values());
  }

  getPerbandinganPemasok() {
    return this.data.stok.map((bahan) => {
      const penawaran = [];
      for (const p of this.data.pemasok) {
        const entry = (p.daftarHarga || []).find((h) => h.bahanId === bahan.id);
        if (entry) {
          penawaran.push({
            pemasokId: p.id,
            namaPemasok: p.nama,
            harga: entry.harga,
            layananAntar: Boolean(p.layananAntar),
            syaratAntar: p.syaratAntar || '-',
            estimasiKirim: p.estimasiKirim || '-',
            rating: p.rating || 4,
          });
        }
      }
      penawaran.sort((a, b) => a.harga - b.harga);
      const hargaTermurah = penawaran.length > 0 ? penawaran[0].harga : null;
      return {
        bahan,
        penawaran: penawaran.map((item) => ({
          ...item,
          isTermurah: hargaTermurah !== null && item.harga === hargaTermurah,
        })),
      };
    }).filter((row) => row.penawaran.length > 0);
  }

  getRingkasanKeuangan(periode = 'semua') {
    const arusFiltered = this.data.arusKas.filter((a) => isInPeriod(a.tanggal, periode));
    const pemasukan = arusFiltered
      .filter((a) => a.tipe === 'pemasukan')
      .reduce((sum, a) => sum + a.jumlah, 0);
    const pengeluaran = arusFiltered
      .filter((a) => a.tipe === 'pengeluaran')
      .reduce((sum, a) => sum + a.jumlah, 0);
    const kerugianFiltered = this.data.kerugian.filter((k) => isInPeriod(k.tanggal, periode));
    const totalKerugian = kerugianFiltered.reduce((sum, k) => sum + k.nilai, 0);

    const piutangAktif = this.data.utang
      .filter((u) => !u.lunas)
      .reduce((sum, u) => sum + u.sisa, 0);
    const utangPeriode = this.data.utang.filter((u) => isInPeriod(u.tanggal, periode));

    const trxFiltered = this.data.transaksi.filter((t) => isInPeriod(t.tanggal, periode));
    const omzetTransaksiLunas = trxFiltered
      .filter((t) => t.statusBayar === 'lunas')
      .reduce((sum, t) => sum + t.total, 0);

    return {
      pemasukan,
      pengeluaran,
      totalKerugian,
      labaRugi: pemasukan - pengeluaran - totalKerugian,
      piutangAktif,
      jumlahUtangAktif: this.data.utang.filter((u) => !u.lunas).length,
      jumlahTransaksi: trxFiltered.length,
      omzetTransaksiLunas,
      arusFiltered,
      kerugianFiltered,
      utangPeriode,
      trxFiltered,
    };
  }

  // ── Commands: Kasir & Dapur (FR-01 & CRM) ───────────────────────────────────

  buatPesanan({ items, namaPelanggan = 'Pelanggan Umum', catatan = '', modeBayar = 'lunas', uangDiterima = 0 }) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Keranjang pesanan masih kosong.');
    }

    const pelangganBersih = (namaPelanggan || '').trim() || 'Pelanggan Umum';
    if (modeBayar === 'kasbon' && pelangganBersih.toLowerCase() === 'pelanggan umum') {
      throw new Error('Masukkan nama pelanggan untuk mencatat kasbon/utang.');
    }

    const normalizedItems = items.map((item) => {
      const menuDef = this.data.menu.find((m) => m.id === item.id);
      const harga = menuDef ? menuDef.harga : Number(item.harga) || 0;
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      return {
        id: item.id,
        nama: menuDef ? menuDef.nama : item.nama,
        harga,
        qty,
        subtotal: harga * qty,
      };
    });

    const total = normalizedItems.reduce((sum, i) => sum + i.subtotal, 0);
    const bayarNum = Number(uangDiterima) || 0;

    if (modeBayar === 'lunas' && bayarNum < total) {
      throw new Error(`Uang dibayar (${formatRp(bayarNum)}) kurang dari total (${formatRp(total)}).`);
    }

    this.data.meta.lastStrukNo += 1;
    const id = this.data.meta.lastStrukNo;
    const kode = padCode('TRX', id);
    const tanggal = new Date().toISOString();

    let statusBayar = 'belum_bayar';
    let bayar = 0;
    let kembalian = 0;
    if (modeBayar === 'lunas') {
      statusBayar = 'lunas';
      bayar = bayarNum;
      kembalian = bayarNum - total;
    } else if (modeBayar === 'kasbon') {
      statusBayar = 'kasbon';
    }

    const trx = {
      id,
      kode,
      tanggal,
      namaPelanggan: pelangganBersih,
      catatan: (catatan || '').trim(),
      items: normalizedItems,
      total,
      bayar,
      kembalian,
      statusDapur: 'antrean',
      statusBayar,
      stokDipotong: true,
    };

    this.data.transaksi.unshift(trx);

    // Daftarkan pelanggan baru ke CRM jika bukan Pelanggan Umum
    if (pelangganBersih.toLowerCase() !== 'pelanggan umum') {
      const exists = this.data.pelanggan.some(
        (p) => p.nama.toLowerCase() === pelangganBersih.toLowerCase()
      );
      if (!exists) {
        this.data.pelanggan.push({
          id: nextId(this.data.pelanggan),
          nama: pelangganBersih,
          catatan: 'Ditambahkan otomatis dari transaksi',
        });
      }
    }

    // Kurangi stok bahan baku berdasarkan resep/bahan menu & catat mutasi
    this._potongStokPesanan(trx);

    // Integrasi Keuangan / Utang
    if (statusBayar === 'lunas') {
      this.data.arusKas.unshift({
        id: nextId(this.data.arusKas),
        tanggal,
        tipe: 'pemasukan',
        kategori: 'Penjualan Kasir',
        deskripsi: `Penjualan ${kode} (${pelangganBersih})`,
        jumlah: total,
        refId: kode,
      });
    } else if (statusBayar === 'kasbon') {
      this.data.utang.unshift({
        id: nextId(this.data.utang),
        trxId: trx.id,
        kodeTrx: kode,
        pelanggan: pelangganBersih,
        jumlah: total,
        dibayar: 0,
        sisa: total,
        tanggal,
        catatan: trx.catatan || `Kasbon pesanan ${kode}`,
        lunas: false,
        tanggalLunas: null,
        riwayatBayar: [],
      });
    }

    this.save();
    return trx;
  }

  _potongStokPesanan(trx) {
    const kebutuhanBahan = new Map();
    for (const item of trx.items) {
      const menuDef = this.data.menu.find((m) => m.id === item.id);
      if (!menuDef || !Array.isArray(menuDef.stokBahan)) continue;
      for (const namaBahan of menuDef.stokBahan) {
        const stokItem = this.data.stok.find((s) => s.nama === namaBahan);
        if (!stokItem) continue;
        const porsi = Number(stokItem.pemakaianPerPorsi) || 0.1;
        const delta = roundQty(porsi * item.qty);
        kebutuhanBahan.set(stokItem.id, roundQty((kebutuhanBahan.get(stokItem.id) || 0) + delta));
      }
    }

    for (const [bahanId, delta] of kebutuhanBahan.entries()) {
      const s = this.data.stok.find((x) => x.id === bahanId);
      if (!s || delta <= 0) continue;
      const sebelum = roundQty(s.jumlah);
      const sesudah = roundQty(Math.max(0, sebelum - delta));
      s.jumlah = sesudah;
      this.data.mutasiStok.unshift({
        id: nextId(this.data.mutasiStok),
        tanggal: trx.tanggal,
        bahanId: s.id,
        namaBahan: s.nama,
        tipe: 'produksi',
        perubahan: roundQty(sesudah - sebelum),
        stokSebelum: sebelum,
        stokSesudah: sesudah,
        keterangan: `Pemakaian pesanan ${trx.kode}`,
      });
    }
  }

  prosesPembayaran(trxId, uangDiterima, modeBayar = 'lunas', namaKasbon = '') {
    const trx = this.data.transaksi.find((t) => t.id === Number(trxId));
    if (!trx) throw new Error('Transaksi tidak ditemukan.');
    if (trx.statusBayar === 'lunas') throw new Error('Transaksi ini sudah lunas.');

    const tanggal = new Date().toISOString();

    if (modeBayar === 'kasbon') {
      const nama = (namaKasbon || trx.namaPelanggan || '').trim();
      if (!nama || nama.toLowerCase() === 'pelanggan umum') {
        throw new Error('Nama pelanggan wajib diisi untuk mencatat kasbon.');
      }
      trx.namaPelanggan = nama;
      trx.statusBayar = 'kasbon';
      this.data.utang.unshift({
        id: nextId(this.data.utang),
        trxId: trx.id,
        kodeTrx: trx.kode,
        pelanggan: nama,
        jumlah: trx.total,
        dibayar: 0,
        sisa: trx.total,
        tanggal,
        catatan: trx.catatan || `Kasbon pesanan ${trx.kode}`,
        lunas: false,
        tanggalLunas: null,
        riwayatBayar: [],
      });
      this.save();
      return trx;
    }

    const bayarNum = Number(uangDiterima) || 0;
    if (bayarNum < trx.total) {
      throw new Error(`Uang dibayar (${formatRp(bayarNum)}) kurang dari total (${formatRp(trx.total)}).`);
    }

    trx.statusBayar = 'lunas';
    trx.bayar = bayarNum;
    trx.kembalian = bayarNum - trx.total;
    if (trx.statusDapur === 'siap') {
      trx.statusDapur = 'selesai';
    }

    this.data.arusKas.unshift({
      id: nextId(this.data.arusKas),
      tanggal,
      tipe: 'pemasukan',
      kategori: 'Penjualan Kasir',
      deskripsi: `Pembayaran ${trx.kode} (${trx.namaPelanggan})`,
      jumlah: trx.total,
      refId: trx.kode,
    });

    this.save();
    return trx;
  }

  ubahStatusDapur(trxId, statusBaru) {
    const allowed = ['antrean', 'dimasak', 'siap', 'selesai'];
    if (!allowed.includes(statusBaru)) throw new Error('Status dapur tidak valid.');
    const trx = this.data.transaksi.find((t) => t.id === Number(trxId));
    if (!trx) throw new Error('Pesanan tidak ditemukan.');
    trx.statusDapur = statusBaru;
    this.save();
    return trx;
  }

  // ── Commands: Stok & Opname (FR-02 & FR-03) ─────────────────────────────────

  tambahBahan({ nama, satuan, jumlah, minStok, hargaBeli, pemakaianPerPorsi = 0.1 }) {
    const namaClean = (nama || '').trim();
    if (!namaClean) throw new Error('Nama bahan tidak boleh kosong.');
    if (this.data.stok.some((s) => s.nama.toLowerCase() === namaClean.toLowerCase())) {
      throw new Error(`Bahan "${namaClean}" sudah ada di daftar stok.`);
    }
    const jumlahAwal = roundQty(Math.max(0, Number(jumlah) || 0));
    const min = roundQty(Math.max(0, Number(minStok) || 0));
    const harga = Math.max(0, Number(hargaBeli) || 0);
    const porsi = roundQty(Math.max(0.01, Number(pemakaianPerPorsi) || 0.1));

    const item = {
      id: nextId(this.data.stok),
      nama: namaClean,
      satuan: (satuan || 'unit').trim(),
      jumlah: jumlahAwal,
      minStok: min,
      hargaBeli: harga,
      pemakaianPerPorsi: porsi,
    };
    this.data.stok.push(item);

    this.data.mutasiStok.unshift({
      id: nextId(this.data.mutasiStok),
      tanggal: new Date().toISOString(),
      bahanId: item.id,
      namaBahan: item.nama,
      tipe: 'awal',
      perubahan: jumlahAwal,
      stokSebelum: 0,
      stokSesudah: jumlahAwal,
      keterangan: 'Input stok awal bahan baru',
    });

    this.save();
    return item;
  }

  catatPemakaianProduksi(bahanId, qty, keterangan = '') {
    const s = this.data.stok.find((x) => x.id === Number(bahanId));
    if (!s) throw new Error('Bahan tidak ditemukan.');
    const pakai = roundQty(Number(qty) || 0);
    if (pakai <= 0) throw new Error('Jumlah pemakaian harus lebih dari 0.');

    const sebelum = roundQty(s.jumlah);
    const sesudah = roundQty(Math.max(0, sebelum - pakai));
    s.jumlah = sesudah;

    this.data.mutasiStok.unshift({
      id: nextId(this.data.mutasiStok),
      tanggal: new Date().toISOString(),
      bahanId: s.id,
      namaBahan: s.nama,
      tipe: 'produksi',
      perubahan: roundQty(sesudah - sebelum),
      stokSebelum: sebelum,
      stokSesudah: sesudah,
      keterangan: (keterangan || '').trim() || 'Pemakaian produksi dapur',
    });

    this.save();
    return s;
  }

  simpanStockOpname(bahanId, stokFisik, keterangan = '') {
    const s = this.data.stok.find((x) => x.id === Number(bahanId));
    if (!s) throw new Error('Bahan tidak ditemukan.');
    const fisik = roundQty(Number(stokFisik));
    if (Number.isNaN(fisik) || fisik < 0) throw new Error('Jumlah stok fisik tidak valid.');

    const sebelum = roundQty(s.jumlah);
    const selisih = roundQty(fisik - sebelum);
    s.jumlah = fisik;

    this.data.mutasiStok.unshift({
      id: nextId(this.data.mutasiStok),
      tanggal: new Date().toISOString(),
      bahanId: s.id,
      namaBahan: s.nama,
      tipe: 'opname',
      perubahan: selisih,
      stokSebelum: sebelum,
      stokSesudah: fisik,
      keterangan: (keterangan || '').trim() || 'Penyesuaian stock opname berkala',
    });

    this.save();
    return s;
  }

  updateBatasMinimum(bahanId, minBaru) {
    const s = this.data.stok.find((x) => x.id === Number(bahanId));
    if (!s) throw new Error('Bahan tidak ditemukan.');
    const val = roundQty(Number(minBaru));
    if (Number.isNaN(val) || val < 0) throw new Error('Batas minimum tidak valid.');
    s.minStok = val;
    this.save();
    return s;
  }

  // ── Commands: Pemasok & Pembelian Bahan Baku (FR-04 & FR-05) ────────────────

  simpanPemasok(payload) {
    const nama = (payload.nama || '').trim();
    if (!nama) throw new Error('Nama pemasok wajib diisi.');

    const daftarHarga = (payload.daftarHarga || [])
      .filter((h) => Number(h.bahanId) > 0 && Number(h.harga) > 0)
      .map((h) => ({ bahanId: Number(h.bahanId), harga: Math.round(Number(h.harga)) }));

    if (payload.id) {
      const existing = this.data.pemasok.find((p) => p.id === Number(payload.id));
      if (!existing) throw new Error('Pemasok tidak ditemukan.');
      existing.nama = nama;
      existing.kontak = (payload.kontak || '').trim() || '0800-0000-0000 (Dummy)';
      existing.alamat = (payload.alamat || '').trim() || '-';
      existing.layananAntar = Boolean(payload.layananAntar);
      existing.syaratAntar = (payload.syaratAntar || '').trim() || '-';
      existing.estimasiKirim = (payload.estimasiKirim || '').trim() || '-';
      existing.rating = Math.min(5, Math.max(1, Number(payload.rating) || 4.5));
      existing.daftarHarga = daftarHarga;
      this.save();
      return existing;
    }

    const baru = {
      id: nextId(this.data.pemasok),
      nama,
      kontak: (payload.kontak || '').trim() || '0800-0000-0000 (Dummy)',
      alamat: (payload.alamat || '').trim() || '-',
      layananAntar: Boolean(payload.layananAntar),
      syaratAntar: (payload.syaratAntar || '').trim() || '-',
      estimasiKirim: (payload.estimasiKirim || '').trim() || '-',
      rating: Math.min(5, Math.max(1, Number(payload.rating) || 4.5)),
      daftarHarga,
    };
    this.data.pemasok.push(baru);
    this.save();
    return baru;
  }

  catatPembelian({ pemasokId, items, catatan = '' }) {
    const pemasok = this.data.pemasok.find((p) => p.id === Number(pemasokId));
    if (!pemasok) throw new Error('Pilih pemasok terlebih dahulu.');
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Tambahkan minimal 1 bahan yang dibeli.');
    }

    const tanggal = new Date().toISOString();
    const id = nextId(this.data.pembelian);
    const kode = padCode('PO', id);

    const normalized = items.map((it) => {
      const bahan = this.data.stok.find((s) => s.id === Number(it.bahanId));
      if (!bahan) throw new Error('Bahan tidak valid.');
      const qty = roundQty(Number(it.qty) || 0);
      const hargaSatuan = Math.round(Number(it.hargaSatuan) || 0);
      if (qty <= 0 || hargaSatuan <= 0) {
        throw new Error(`Jumlah dan harga satuan untuk ${bahan.nama} harus lebih dari 0.`);
      }
      return {
        bahanId: bahan.id,
        namaBahan: bahan.nama,
        qty,
        satuan: bahan.satuan,
        hargaSatuan,
        subtotal: Math.round(qty * hargaSatuan),
      };
    });

    const total = normalized.reduce((sum, i) => sum + i.subtotal, 0);

    const po = {
      id,
      kode,
      tanggal,
      pemasokId: pemasok.id,
      namaPemasok: pemasok.nama,
      layananAntar: Boolean(pemasok.layananAntar),
      items: normalized,
      total,
      catatan: (catatan || '').trim(),
    };
    this.data.pembelian.unshift(po);

    // Integrasi otomatis: tambah stok + mutasi stok + pengeluaran keuangan
    for (const item of normalized) {
      const s = this.data.stok.find((x) => x.id === item.bahanId);
      if (!s) continue;
      const sebelum = roundQty(s.jumlah);
      const sesudah = roundQty(sebelum + item.qty);
      s.jumlah = sesudah;
      s.hargaBeli = item.hargaSatuan;

      this.data.mutasiStok.unshift({
        id: nextId(this.data.mutasiStok),
        tanggal,
        bahanId: s.id,
        namaBahan: s.nama,
        tipe: 'pembelian',
        perubahan: item.qty,
        stokSebelum: sebelum,
        stokSesudah: sesudah,
        keterangan: `Pembelian ${kode} dari ${pemasok.nama}`,
      });
    }

    this.data.arusKas.unshift({
      id: nextId(this.data.arusKas),
      tanggal,
      tipe: 'pengeluaran',
      kategori: 'Pembelian Bahan Baku',
      deskripsi: `Kulakan ${kode} — ${pemasok.nama}`,
      jumlah: total,
      refId: kode,
    });

    this.save();
    return po;
  }

  // ── Commands: Keuangan, Kasbon & Kerugian (FR-06 & CRM) ─────────────────────

  bayarUtang(utangId, nominalBayar) {
    const u = this.data.utang.find((x) => x.id === Number(utangId));
    if (!u) throw new Error('Data utang pelanggan tidak ditemukan.');
    if (u.lunas) throw new Error('Utang ini sudah lunas.');

    const bayar = Math.round(Number(nominalBayar) || 0);
    if (bayar <= 0 || bayar > u.sisa) {
      throw new Error(`Nominal pelunasan harus antara Rp1 s.d. ${formatRp(u.sisa)}.`);
    }

    const tanggal = new Date().toISOString();
    u.dibayar += bayar;
    u.sisa -= bayar;
    u.riwayatBayar = u.riwayatBayar || [];
    u.riwayatBayar.push({ tanggal, jumlah: bayar });

    if (u.sisa <= 0) {
      u.sisa = 0;
      u.lunas = true;
      u.tanggalLunas = tanggal;
      if (u.trxId) {
        const trx = this.data.transaksi.find((t) => t.id === u.trxId);
        if (trx && trx.statusBayar === 'kasbon') {
          trx.statusBayar = 'lunas';
          trx.bayar = trx.total;
          trx.kembalian = 0;
        }
      }
    }

    // Catat sebagai pemasukan di Arus Kas
    this.data.arusKas.unshift({
      id: nextId(this.data.arusKas),
      tanggal,
      tipe: 'pemasukan',
      kategori: 'Pelunasan Kasbon',
      deskripsi: `Pembayaran kasbon ${u.pelanggan} (${u.kodeTrx || 'Kasbon'})`,
      jumlah: bayar,
      refId: u.kodeTrx || `UTG-${u.id}`,
    });

    this.save();
    return u;
  }

  catatPengeluaranOperasional({ nama, jumlah, kategori = 'Biaya Operasional', keterangan = '' }) {
    const deskripsi = (nama || '').trim();
    const nilai = Math.round(Number(jumlah) || 0);
    if (!deskripsi) throw new Error('Nama pengeluaran wajib diisi.');
    if (nilai <= 0) throw new Error('Nominal pengeluaran harus lebih dari 0.');

    const entry = {
      id: nextId(this.data.arusKas),
      tanggal: new Date().toISOString(),
      tipe: 'pengeluaran',
      kategori,
      deskripsi: keterangan ? `${deskripsi} (${keterangan.trim()})` : deskripsi,
      jumlah: nilai,
      refId: `OPS-${Date.now().toString().slice(-4)}`,
    };
    this.data.arusKas.unshift(entry);
    this.save();
    return entry;
  }

  catatKerugian({ bahanId = null, namaItem = '', qty = 0, nilai = 0, keterangan = '' }) {
    let nama = (namaItem || '').trim();
    let satuan = 'unit';
    let estimasiNilai = Math.round(Number(nilai) || 0);
    const jumlahRusak = roundQty(Math.max(0, Number(qty) || 0));

    let bahan = null;
    if (bahanId) {
      bahan = this.data.stok.find((s) => s.id === Number(bahanId));
      if (bahan) {
        nama = nama || bahan.nama;
        satuan = bahan.satuan;
        if (estimasiNilai <= 0 && jumlahRusak > 0) {
          estimasiNilai = Math.round(jumlahRusak * (bahan.hargaBeli || 0));
        }
      }
    }

    if (!nama) throw new Error('Nama item kerugian wajib diisi.');
    if (estimasiNilai <= 0) throw new Error('Nilai kerugian harus lebih dari 0.');

    const tanggal = new Date().toISOString();
    const record = {
      id: nextId(this.data.kerugian),
      tanggal,
      bahanId: bahan ? bahan.id : null,
      namaItem: nama,
      qty: jumlahRusak,
      satuan,
      nilai: estimasiNilai,
      keterangan: (keterangan || '').trim() || 'Kerugian / bahan rusak',
    };
    this.data.kerugian.unshift(record);

    if (bahan && jumlahRusak > 0) {
      const sebelum = roundQty(bahan.jumlah);
      const sesudah = roundQty(Math.max(0, sebelum - jumlahRusak));
      bahan.jumlah = sesudah;
      this.data.mutasiStok.unshift({
        id: nextId(this.data.mutasiStok),
        tanggal,
        bahanId: bahan.id,
        namaBahan: bahan.nama,
        tipe: 'kerugian',
        perubahan: roundQty(sesudah - sebelum),
        stokSebelum: sebelum,
        stokSesudah: sesudah,
        keterangan: record.keterangan,
      });
    }

    this.save();
    return record;
  }
}

export const Store = new KedaiStore();
