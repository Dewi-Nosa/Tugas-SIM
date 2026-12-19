import {
  STORAGE_KEY,
  SESSION_STORAGE_KEY,
  PEMASOK_SEED,
  AKUN_SEED,
  createDefaultPengaturan,
  createInitialDatabase,
} from './data.js?v=20261201b';

const PASSWORD_AWAL = '123456';

export const roundQty = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Hash lokal sederhana untuk kata sandi & PIN yang diatur pengguna di browser. */
export function hashPinLocal(pin) {
  const clean = String(pin ?? '').trim();
  if (!clean) return '';
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const input = `ndrojos-local-v1:${clean}`;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/** Kata sandi akun memakai hash lokal yang sama dengan PIN. */
export function hashPasswordLocal(password) {
  return hashPinLocal(password);
}

/** Bersihkan label lama yang tidak relevan dari data yang tersimpan di browser. */
function bersihkanTeksAplikasi(value) {
  if (typeof value === 'string') {
    // Jangan pernah mengubah data URL (foto menu / QRIS): setiap karakter base64 berarti.
    if (/^data:[^,]*,/i.test(value)) return value;
    return value
      .replace(/0800-0000-\d{4}/g, '0812-xxxx-xxxx')
      .replace(/\s*\((?:dummy|demo|simulasi)\)\s*/gi, ' ')
      .replace(/\b(?:dummy|demo|simulasi)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  if (Array.isArray(value)) return value.map(bersihkanTeksAplikasi);
  if (value && typeof value === 'object') {
    Object.keys(value).forEach((key) => {
      value[key] = bersihkanTeksAplikasi(value[key]);
    });
  }
  return value;
}

/** Status stok tunggal agar badge & notifikasi selalu konsisten. */
export function getStatusStok(jumlah, minStok) {
  const qty = roundQty(jumlah);
  const min = roundQty(minStok);
  if (qty <= 0) return { key: 'habis', label: 'Habis', cls: 'badge-danger' };
  if (qty <= min) return { key: 'menipis', label: 'Menipis', cls: 'badge-warning' };
  return { key: 'aman', label: 'Aman', cls: 'badge-success' };
}

/**
 * Normalisasi status pembayaran ke kontrak kanonik repo:
 * `lunas`, `belum_bayar`, `menunggu_konfirmasi`, atau `kasbon`.
 * Nilai alias dari data lama/modul lain tetap aman dibaca tanpa mengubah alur kasir.
 */
export function normalizeStatusBayar(status) {
  const s = String(status || '').trim().toLowerCase();
  if (['lunas', 'paid', 'selesai_bayar', 'berhasil'].includes(s)) return 'lunas';
  if (['kasbon', 'utang', 'piutang', 'dp', 'down_payment', 'sebagian', 'partial'].includes(s)) {
    return 'kasbon';
  }
  if (
    ['menunggu_konfirmasi', 'menunggu konfirmasi', 'pending_confirmation', 'pending', 'menunggu'].includes(s)
  ) {
    return 'menunggu_konfirmasi';
  }
  return 'belum_bayar';
}

export function isStatusLunas(status) {
  return normalizeStatusBayar(status) === 'lunas';
}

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

function isInPeriod(iso, periode, opts = {}) {
  if (!periode || periode === 'semua') return true;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  if (periode === 'hari') {
    return d.toDateString() === now.toDateString();
  }
  if (periode === 'minggu') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return d >= start && d <= now;
  }
  if (periode === '30hari') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return d >= start && d <= now;
  }
  if (periode === 'bulan') {
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }
  if (periode === 'custom') {
    const dari = opts.dari ? new Date(`${opts.dari}T00:00:00`) : null;
    const sampai = opts.sampai ? new Date(`${opts.sampai}T23:59:59.999`) : null;
    if (dari && Number.isNaN(dari.getTime())) return true;
    if (sampai && Number.isNaN(sampai.getTime())) return true;
    if (dari && d < dari) return false;
    if (sampai && d > sampai) return false;
    return Boolean(dari || sampai) ? true : true;
  }
  return true;
}

/**
 * Klasifikasi entri arus kas yang boleh dikoreksi/dibatalkan dari modul Keuangan.
 * Entri otomatis dari Kasir, Utang, atau Supplier sengaja tidak termasuk karena
 * harus dikoreksi lewat modul asalnya (refund/transaksi/pembelian).
 */
function klasifikasiEntriKeuangan(entry) {
  if (!entry) return null;
  const kategori = String(entry.kategori || '').trim();
  const refId = String(entry.refId || '').trim();
  const jenisInput = String(entry.jenisInput || '').trim();

  if (jenisInput === 'refund' || kategori === 'Refund Transaksi') {
    return { key: 'refund', label: 'Refund Transaksi' };
  }
  if (
    jenisInput === 'manual' ||
    kategori === 'Pemasukan Manual' ||
    kategori === 'Pengeluaran Manual' ||
    refId.startsWith('MAN-')
  ) {
    return { key: 'manual', label: 'Transaksi Manual' };
  }
  if (
    jenisInput === 'operasional' ||
    kategori === 'Biaya Operasional' ||
    refId.startsWith('OPS-')
  ) {
    return { key: 'operasional', label: 'Pengeluaran Operasional' };
  }
  return null;
}

/** Nominal keuangan harus bilangan bulat positif yang wajar. */
function bacaNominalKeuangan(value, label) {
  const raw = String(value ?? '').trim();
  if (!raw) throw new Error(`${label} wajib diisi.`);
  const angka = Number(raw);
  if (!Number.isFinite(angka) || angka <= 0) {
    throw new Error(`${label} harus berupa angka lebih dari 0.`);
  }
  const bulat = Math.round(angka);
  if (bulat <= 0) throw new Error(`${label} harus lebih dari Rp0.`);
  if (bulat > 1_000_000_000_000) {
    throw new Error(`${label} terlalu besar. Periksa kembali nominal yang diketik.`);
  }
  return bulat;
}

function validasiAlasanKeuangan(value, aksi) {
  const alasan = String(value ?? '').trim();
  if (alasan.length < 5) {
    throw new Error(`Alasan ${aksi} wajib diisi dengan jelas (minimal 5 karakter).`);
  }
  return alasan;
}

/** Cek apakah sumber gambar QRIS berupa Data URL (PNG/JPG/WebP) atau URL HTTP(S). */
function isValidQrisImageSource(value) {
  const clean = String(value ?? '').trim();
  if (!clean) return false;
  if (/^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(clean)) return true;
  if (/^https?:\/\/\S+$/i.test(clean)) return true;
  return false;
}

/** Normalisasi konfigurasi QRIS agar data lama/import & URL Supabase tetap kompatibel. */
function normalizeQrisConfig(raw) {
  const source = typeof raw === 'string' ? { dataUrl: raw } : (raw && typeof raw === 'object' ? raw : {});
  const dataUrl = typeof source.dataUrl === 'string' ? source.dataUrl.trim() : '';
  const valid = isValidQrisImageSource(dataUrl);
  return {
    dataUrl: valid ? dataUrl : '',
    namaFile: valid && typeof source.namaFile === 'string' ? source.namaFile.trim().slice(0, 160) : '',
    diunggahPada: valid && source.diunggahPada ? String(source.diunggahPada) : null,
  };
}

/** Normalisasi daftar rekening dan pastikan hanya ada satu rekening utama. */
function normalizeRekeningList(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const namaBank = String(item.namaBank ?? item.bank ?? '').trim();
    const nomorRekening = String(item.nomorRekening ?? item.nomor ?? item.rekening ?? '').trim();
    const namaPemilik = String(item.namaPemilik ?? item.pemilik ?? item.atasNama ?? '').trim();
    if (!namaBank || !nomorRekening || !namaPemilik) continue;
    let id = Number(item.id);
    if (!Number.isFinite(id) || id <= 0 || seen.has(id)) id = out.length + 1;
    while (seen.has(id)) id += 1;
    seen.add(id);
    out.push({
      id,
      namaBank: namaBank.slice(0, 60),
      nomorRekening: nomorRekening.slice(0, 40),
      namaPemilik: namaPemilik.slice(0, 80),
      utama: Boolean(item.utama),
    });
  }
  let primaryFound = false;
  for (const rek of out) {
    if (rek.utama && !primaryFound) primaryFound = true;
    else if (rek.utama) rek.utama = false;
  }
  if (out.length > 0 && !primaryFound) out[0].utama = true;
  return out;
}

class KedaiStore {
  constructor() {
    this.data = null;
    this.listeners = new Set();
    this.dbListeners = new Set();
    this._persisted = null;
    this._syncQueue = Promise.resolve();
    this.dbStatus = {
      mode: 'local', // 'local' | 'd1'
      connected: false,
      syncing: false,
      storageConfigured: false,
      lastSyncedAt: null,
      error: null,
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onDbStatusChange(fn) {
    this.dbListeners.add(fn);
    return () => this.dbListeners.delete(fn);
  }

  _emitDbStatus() {
    for (const fn of this.dbListeners) {
      try {
        fn(this.dbStatus);
      } catch (err) {
        console.error('DB status listener error:', err);
      }
    }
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
    let rawData = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        rawData = JSON.parse(raw);
      }
    } catch {
      rawData = null;
    }

    const hadLocal = Boolean(rawData);
    this.data = this._normalizeData(rawData || createInitialDatabase());
    if (!hadLocal) {
      this._persistLocal();
    } else {
      this._persisted = JSON.stringify(this.data);
    }
    return this.data;
  }

  _persistLocal() {
    const serialized = JSON.stringify(this.data);
    localStorage.setItem(STORAGE_KEY, serialized);
    this._persisted = serialized;
  }

  _normalizeData(input) {
    const data = input && typeof input === 'object' ? input : createInitialDatabase();
    const template = createInitialDatabase();
    for (const key of Object.keys(template)) {
      if (!(key in data)) {
        data[key] = template[key];
      }
    }

    this.data = data;

    // Normalisasi struktur baru untuk data lama di localStorage / D1
    this.data.meta = this.data.meta || {};
    if (typeof this.data.meta.saldoAwalKas !== 'number') {
      // Modal awal agar saldo kas tidak negatif saat pertama kali dipakai.
      this.data.meta.saldoAwalKas = 500000;
    }

    const defSet = createDefaultPengaturan();
    const curSet = this.data.pengaturan && typeof this.data.pengaturan === 'object' ? this.data.pengaturan : {};
    const curPembayaran =
      curSet.pembayaran && typeof curSet.pembayaran === 'object' ? curSet.pembayaran : {};
    this.data.pengaturan = {
      profil: {
        ...defSet.profil,
        ...(curSet.profil || {}),
        namaKedai: (curSet.profil?.namaKedai || this.data.meta.namaKedai || defSet.profil.namaKedai).trim(),
      },
      struk: { ...defSet.struk, ...(curSet.struk || {}) },
      operasional: {
        ...defSet.operasional,
        ...(curSet.operasional || {}),
        saldoAwalKas:
          typeof curSet.operasional?.saldoAwalKas === 'number'
            ? curSet.operasional.saldoAwalKas
            : this.data.meta.saldoAwalKas,
      },
      aksesKaryawan: { ...defSet.aksesKaryawan, ...(curSet.aksesKaryawan || {}) },
      keamanan: { ...defSet.keamanan, ...(curSet.keamanan || {}) },
      pembayaran: {
        qris: normalizeQrisConfig(curPembayaran.qris || defSet.pembayaran.qris),
        rekening: normalizeRekeningList(curPembayaran.rekening || defSet.pembayaran.rekening),
      },
    };
    this.data.meta.namaKedai = this.data.pengaturan.profil.namaKedai;
    this.data.meta.saldoAwalKas = this.data.pengaturan.operasional.saldoAwalKas;

    if (!Array.isArray(this.data.akun) || this.data.akun.length === 0) {
      this.data.akun = JSON.parse(JSON.stringify(AKUN_SEED)).map((a) => ({
        ...a,
        passwordHash: hashPasswordLocal(PASSWORD_AWAL),
      }));
    } else {
      this.data.akun = this.data.akun.map((a, idx) => ({
        id: Number(a.id) || idx + 1,
        nama: (a.nama || `Pengguna ${idx + 1}`).trim(),
        username: (a.username || `user${idx + 1}`).trim().toLowerCase(),
        role: a.role === 'pemilik' ? 'pemilik' : 'karyawan',
        jabatan: (a.jabatan || (a.role === 'pemilik' ? 'Pemilik Usaha' : 'Staf Operasional')).trim(),
        shift: (a.shift || 'Reguler').trim(),
        aktif: typeof a.aktif === 'boolean' ? a.aktif : true,
        passwordHash: a.passwordHash || hashPasswordLocal(PASSWORD_AWAL),
      }));
    }
    this.data.menu = (this.data.menu || []).map((m) => ({
      ...m,
      jenis: m.jenis || (m.kategori === 'Minuman' ? 'Minuman' : 'Makanan'),
      foto: m.foto || '',
      stokBahan: Array.isArray(m.stokBahan) ? m.stokBahan : [],
    }));
    this.data.pelanggan = (this.data.pelanggan || []).map((p) => ({
      ...p,
      noHp: p.noHp || '',
    }));
    this.data.transaksi = (this.data.transaksi || []).map((t) => {
      const statusBayar = normalizeStatusBayar(t.statusBayar);
      return {
        ...t,
        noHp: t.noHp || '',
        statusBayar,
        metodeBayar: t.metodeBayar || (statusBayar === 'lunas' ? 'tunai' : statusBayar),
        // Data lama sebelum flag stokDipotong: pesanan non-batal dianggap sudah memotong stok
        // karena alur kasir lama memotong stok saat pesanan dibuat.
        stokDipotong:
          typeof t.stokDipotong === 'boolean' ? t.stokDipotong : t.statusDapur !== 'dibatalkan',
        refundTotal: Math.max(0, Math.round(Number(t.refundTotal) || 0)),
        refundRiwayat: Array.isArray(t.refundRiwayat) ? t.refundRiwayat : [],
      };
    });
    this.data.utang = (this.data.utang || []).map((u) => {
      const linkedTrx = u.trxId ? this.data.transaksi.find((t) => t.id === u.trxId) : null;
      const linkedPel = this.data.pelanggan.find(
        (p) => p.nama.toLowerCase() === (u.pelanggan || '').toLowerCase()
      );
      const rincian = u.rincianBarang || (linkedTrx
        ? linkedTrx.items.map((it) => `${it.nama} (${it.qty}x)`).join(', ')
        : (u.catatan || '-'));
      const jumlah = Math.max(0, Math.round(Number(u.jumlah) || 0));
      const dibayar = Math.max(0, Math.round(Number(u.dibayar) || 0));
      const sisaAngka = Number(u.sisa);
      const sisa = Number.isFinite(sisaAngka) ? Math.max(0, sisaAngka) : Math.max(0, jumlah - dibayar);
      const lunas =
        (typeof u.lunas === 'boolean' ? u.lunas : u.status === 'lunas') ||
        sisa <= 0 ||
        Boolean(linkedTrx && isStatusLunas(linkedTrx.statusBayar));
      return {
        ...u,
        noHp: u.noHp || linkedTrx?.noHp || linkedPel?.noHp || '',
        rincianBarang: rincian,
        jumlah,
        dibayar: lunas ? Math.max(dibayar, jumlah) : dibayar,
        sisa: lunas ? 0 : sisa,
        lunas,
        tanggalLunas: lunas ? (u.tanggalLunas || new Date().toISOString()) : null,
      };
    });
    this.data.pemasok = (this.data.pemasok || []).map((p) => {
      const seed = PEMASOK_SEED.find((x) => x.id === p.id);
      return {
        ...p,
        pic: p.pic || seed?.pic || 'Kontak Utama',
        kontak: p.kontak || seed?.kontak || '0812-xxxx-xxxx',
        jamOperasional: p.jamOperasional || seed?.jamOperasional || '06:00 – 16:00 WIB',
        alamat: p.alamat || seed?.alamat || '-',
        syaratAntar: p.syaratAntar || seed?.syaratAntar || '-',
        estimasiKirim: p.estimasiKirim || seed?.estimasiKirim || '-',
        catatanKontak: p.catatanKontak || seed?.catatanKontak || '',
        rating: Number(p.rating) || seed?.rating || 4.5,
        daftarHarga: Array.isArray(p.daftarHarga) ? p.daftarHarga : [],
      };
    });
    this.data.arusKas = (this.data.arusKas || []).map((a) => {
      const jenis = klasifikasiEntriKeuangan(a);
      return {
        ...a,
        tipe: a.tipe === 'pemasukan' ? 'pemasukan' : 'pengeluaran',
        jumlah: Math.max(0, Math.round(Number(a.jumlah) || 0)),
        jenisInput: a.jenisInput || jenis?.key || '',
      };
    });

    bersihkanTeksAplikasi(this.data);
    const normalized = this.data;
    this._persisted = JSON.stringify(normalized);
    return normalized;
  }

  save(emit = true, syncRemote = true) {
    try {
      this._persistLocal();
    } catch (err) {
      // Rollback penuh ke kondisi terakhir yang berhasil disimpan.
      if (this._persisted) {
        try {
          this.data = JSON.parse(this._persisted);
        } catch {
          /* biarkan data lama jika snapshot rusak */
        }
      }
      if (emit) this._emit();
      throw new Error(
        'Gagal menyimpan data ke penyimpanan lokal. Seluruh perubahan dibatalkan agar data tidak korup.'
      );
    }
    if (syncRemote && this.dbStatus.connected) {
      this._scheduleRemoteSync();
    }
    if (emit) this._emit();
  }

  async initRemoteSync() {
    if (typeof fetch !== 'function') return false;
    try {
      const healthRes = await fetch('./api/health', { cache: 'no-store' });
      const contentType = healthRes.headers.get('content-type') || '';
      if (!healthRes.ok || !contentType.includes('application/json')) {
        this.dbStatus = {
          mode: 'local',
          connected: false,
          syncing: false,
          storageConfigured: false,
          lastSyncedAt: null,
          error: null,
        };
        this._emitDbStatus();
        return false;
      }
      const health = await healthRes.json();
      const storageConfigured = Boolean(health?.storageConfigured);
      if (!health?.connected) {
        this.dbStatus = {
          mode: 'local',
          connected: false,
          syncing: false,
          storageConfigured,
          lastSyncedAt: null,
          error: health?.error || null,
        };
        this._emitDbStatus();
        return false;
      }

      this.dbStatus = {
        mode: 'd1',
        connected: true,
        syncing: true,
        storageConfigured,
        lastSyncedAt: null,
        error: null,
      };
      this._emitDbStatus();

      const stateRes = await fetch('./api/state', { cache: 'no-store' });
      const stateJson = await stateRes.json();
      if (!stateRes.ok || !stateJson?.ok) {
        throw new Error(stateJson?.error || 'Gagal membaca data dari D1.');
      }

      if (!stateJson.initialized || !stateJson.data) {
        // Database D1 masih kosong -> unggah data awal (seed) ke D1
        await this._pushStateToRemote(this.data);
        this.dbStatus = {
          mode: 'd1',
          connected: true,
          syncing: false,
          storageConfigured,
          lastSyncedAt: new Date().toISOString(),
          error: null,
        };
        this._emitDbStatus();
        return false;
      }

      this.data = this._normalizeData(stateJson.data);
      this._persistLocal();
      this.dbStatus = {
        mode: 'd1',
        connected: true,
        syncing: false,
        storageConfigured,
        lastSyncedAt: new Date().toISOString(),
        error: null,
      };
      this._emitDbStatus();
      this._emit();
      return true;
    } catch (err) {
      this.dbStatus = {
        mode: this.dbStatus.connected ? 'd1' : 'local',
        connected: false,
        syncing: false,
        storageConfigured: Boolean(this.dbStatus.storageConfigured),
        lastSyncedAt: this.dbStatus.lastSyncedAt,
        error: err?.message || 'Koneksi D1 belum tersedia',
      };
      this._emitDbStatus();
      return false;
    }
  }

  async uploadImage(fileOrBlob, folder = 'umum', filename = 'gambar.jpg') {
    if (!this.dbStatus.connected || !this.dbStatus.storageConfigured) {
      return { ok: false, fallback: true };
    }
    const formData = new FormData();
    const safeName = String(fileOrBlob?.name || filename || 'gambar.jpg');
    formData.append('file', fileOrBlob, safeName);
    formData.append('folder', folder);

    const res = await fetch('./api/upload', {
      method: 'POST',
      body: formData,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, fallback: true };
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.ok || !json?.url) {
      throw new Error(json?.error || `Gagal mengunggah gambar ke Supabase Storage (HTTP ${res.status}).`);
    }
    return { ok: true, url: json.url, path: json.path, storage: 'supabase' };
  }

  async deleteRemoteImage(url) {
    const clean = String(url || '').trim();
    if (!this.dbStatus.connected || !this.dbStatus.storageConfigured) return false;
    if (!clean.includes('/storage/v1/object/public/')) return false;
    try {
      const res = await fetch('./api/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clean }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async _pushStateToRemote(snapshot) {
    const res = await fetch('./api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: snapshot }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error || `Gagal sinkron ke D1 (HTTP ${res.status})`);
    }
    return json;
  }

  _scheduleRemoteSync() {
    const snapshot = JSON.parse(JSON.stringify(this.data));
    this.dbStatus = { ...this.dbStatus, syncing: true, error: null };
    this._emitDbStatus();

    this._syncQueue = this._syncQueue
      .then(async () => {
        await this._pushStateToRemote(snapshot);
        this.dbStatus = {
          ...this.dbStatus,
          mode: 'd1',
          connected: true,
          syncing: false,
          lastSyncedAt: new Date().toISOString(),
          error: null,
        };
        this._emitDbStatus();
      })
      .catch((err) => {
        console.error('D1 sync error:', err);
        this.dbStatus = {
          ...this.dbStatus,
          syncing: false,
          error: err?.message || 'Gagal sinkron ke D1',
        };
        this._emitDbStatus();
      });
  }

  resetDataAwal() {
    this.data = createInitialDatabase();
    this.data.akun = (this.data.akun || []).map((a) => ({
      ...a,
      passwordHash: hashPasswordLocal(PASSWORD_AWAL),
    }));
    this.save();
    return this.data;
  }

  // ── Queries ─────────────────────────────────────────────────────────────────

  getNotifikasiStok() {
    return this.data.stok
      .filter((s) => roundQty(s.jumlah) <= roundQty(s.minStok) || roundQty(s.jumlah) <= 0)
      .sort((a, b) => (a.jumlah - a.minStok) - (b.jumlah - b.minStok));
  }

  /** Saldo kas = modal awal + pemasukan lunas/pelunasan - pengeluaran. */
  getSaldoKas() {
    const modalAwal = Number(this.data?.meta?.saldoAwalKas) || 0;
    const arus = this.data.arusKas.reduce(
      (sum, a) => sum + (a.tipe === 'pemasukan' ? Number(a.jumlah) || 0 : -(Number(a.jumlah) || 0)),
      0
    );
    return Math.round(modalAwal + arus);
  }

  getPesananDapurAktif() {
    return this.data.transaksi.filter((t) => ['antrean', 'dimasak', 'siap'].includes(t.statusDapur));
  }

  getPesananBelumBayar() {
    return this.data.transaksi.filter(
      (t) =>
        ['belum_bayar', 'menunggu_konfirmasi'].includes(normalizeStatusBayar(t.statusBayar)) &&
        t.statusDapur !== 'dibatalkan'
    );
  }

  /** Total dana yang benar-benar sudah masuk kas untuk satu transaksi (termasuk DP/pelunasan). */
  _danaMasukTransaksi(trx) {
    if (!trx || !trx.kode) return 0;
    return this.data.arusKas
      .filter((a) => a.refId === trx.kode && a.tipe === 'pemasukan')
      .reduce((sum, a) => sum + Math.max(0, Math.round(Number(a.jumlah) || 0)), 0);
  }

  /** Daftar transaksi yang masih punya dana masuk kas dan bisa direfund. */
  getTransaksiRefundable() {
    return this.data.transaksi
      .map((trx) => {
        const danaMasuk = this._danaMasukTransaksi(trx);
        const sudahRefund = Math.max(0, Math.round(Number(trx.refundTotal) || 0));
        const sisa = Math.max(0, danaMasuk - sudahRefund);
        return { trx, danaMasuk, sudahRefund, sisa };
      })
      .filter((x) => x.sisa > 0)
      .sort((a, b) => new Date(b.trx.tanggal).getTime() - new Date(a.trx.tanggal).getTime());
  }

  /** Entri kas manual/operasional/refund yang aman dikoreksi atau dibatalkan. */
  getEntriKasBisaDikoreksi() {
    return this.data.arusKas
      .map((entry) => {
        const jenis = klasifikasiEntriKeuangan(entry);
        return jenis ? { entry, jenis: jenis.key, label: jenis.label } : null;
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.entry.tanggal).getTime() - new Date(a.entry.tanggal).getTime());
  }

  /** Riwayat audit koreksi/pembatalan keuangan, terbaru lebih dulu. */
  getAuditKeuangan(limit = 8) {
    const list = Array.isArray(this.data.auditKeuangan) ? this.data.auditKeuangan : [];
    return list.slice(0, Math.max(1, Math.round(Number(limit) || 8)));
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
            pic: p.pic || '-',
            kontak: p.kontak || '-',
            jamOperasional: p.jamOperasional || '-',
            alamat: p.alamat || '-',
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

  /**
   * Menghasilkan rekomendasi (suggestion) supplier berdasarkan stok menipis,
   * harga termurah, layanan antar, dan rating supplier.
   */
  getSupplierSuggestions() {
    const lowStok = this.getNotifikasiStok().map((s) => ({
      ...s,
      qtySaran: Math.max(1, Math.ceil((s.minStok * 2) - s.jumlah)),
    }));
    const perbandingan = this.getPerbandinganPemasok();

    const perBahanSuggestions = lowStok.map((bahan) => {
      const row = perbandingan.find((r) => r.bahan.id === bahan.id);
      const penawaran = row ? [...row.penawaran] : [];
      penawaran.sort((a, b) => {
        if (a.harga !== b.harga) return a.harga - b.harga;
        if (a.layananAntar !== b.layananAntar) return a.layananAntar ? -1 : 1;
        return b.rating - a.rating;
      });
      const best = penawaran[0] || null;
      const alt = penawaran[1] || null;
      const hematPerUnit = best && alt ? Math.max(0, alt.harga - best.harga) : 0;
      return {
        bahan,
        best,
        alternatif: alt,
        hematTotal: Math.round(hematPerUnit * bahan.qtySaran),
      };
    });

    const rankedSuppliers = this.data.pemasok.map((p) => {
      const itemsSaran = [];
      let estimasiTotal = 0;
      let estimasiHemat = 0;
      let jumlahTermurah = 0;

      for (const bahan of lowStok) {
        const offer = (p.daftarHarga || []).find((h) => h.bahanId === bahan.id);
        if (!offer) continue;
        const row = perbandingan.find((r) => r.bahan.id === bahan.id);
        const minHarga = row?.penawaran?.[0]?.harga ?? offer.harga;
        const maxHarga = row?.penawaran?.[row.penawaran.length - 1]?.harga ?? offer.harga;
        const isTermurah = offer.harga <= minHarga;
        if (isTermurah) jumlahTermurah += 1;
        const sub = Math.round(bahan.qtySaran * offer.harga);
        estimasiTotal += sub;
        estimasiHemat += Math.max(0, Math.round(bahan.qtySaran * (maxHarga - offer.harga)));
        itemsSaran.push({
          bahanId: bahan.id,
          namaBahan: bahan.nama,
          satuan: bahan.satuan,
          qty: bahan.qtySaran,
          hargaSatuan: offer.harga,
          subtotal: sub,
          isTermurah,
        });
      }

      const skor =
        itemsSaran.length * 40 +
        jumlahTermurah * 20 +
        (p.layananAntar ? 18 : 0) +
        (Number(p.rating) || 4) * 4 +
        Math.min(15, (p.daftarHarga || []).length);

      const alasanList = [];
      if (itemsSaran.length > 0) alasanList.push(`Tersedia ${itemsSaran.length} bahan menipis`);
      if (jumlahTermurah > 0) alasanList.push(`${jumlahTermurah} item harga termurah`);
      if (p.layananAntar) alasanList.push('Ada layanan antar');
      alasanList.push(`Rating ${Number(p.rating || 4.5).toFixed(1)}/5`);

      return {
        pemasok: p,
        itemsSaran,
        estimasiTotal,
        estimasiHemat,
        jumlahTermurah,
        skor,
        alasan: alasanList.join(' · '),
      };
    }).sort((a, b) => b.skor - a.skor);

    return {
      lowStok,
      topRecommendation: rankedSuppliers[0] || null,
      rankedSuppliers,
      perBahanSuggestions,
    };
  }

  getRingkasanKeuangan(periode = 'semua', opts = {}) {
    const arusFiltered = this.data.arusKas.filter((a) => isInPeriod(a.tanggal, periode, opts));
    const pemasukan = arusFiltered
      .filter((a) => a.tipe === 'pemasukan')
      .reduce((sum, a) => sum + a.jumlah, 0);
    const pengeluaran = arusFiltered
      .filter((a) => a.tipe === 'pengeluaran')
      .reduce((sum, a) => sum + a.jumlah, 0);
    const kerugianFiltered = this.data.kerugian.filter((k) => isInPeriod(k.tanggal, periode, opts));
    const totalKerugian = kerugianFiltered.reduce((sum, k) => sum + k.nilai, 0);

    const piutangAktif = this.data.utang
      .filter((u) => !u.lunas)
      .reduce((sum, u) => sum + u.sisa, 0);
    const utangPeriode = this.data.utang.filter((u) => isInPeriod(u.tanggal, periode, opts));

    const trxFiltered = this.data.transaksi.filter((t) => isInPeriod(t.tanggal, periode, opts));
    const trxAktif = trxFiltered.filter((t) => t.statusDapur !== 'dibatalkan');
    const omzetTransaksiLunas = trxAktif
      .filter((t) => isStatusLunas(t.statusBayar))
      .reduce((sum, t) => sum + t.total, 0);
    const pembelianFiltered = this.data.pembelian.filter((po) => isInPeriod(po.tanggal, periode, opts));

    return {
      pemasukan,
      pengeluaran,
      totalKerugian,
      labaRugi: pemasukan - pengeluaran - totalKerugian,
      piutangAktif,
      jumlahUtangAktif: this.data.utang.filter((u) => !u.lunas).length,
      jumlahTransaksi: trxAktif.length,
      omzetTransaksiLunas,
      arusFiltered,
      kerugianFiltered,
      utangPeriode,
      trxFiltered,
      trxAktif,
      pembelianFiltered,
    };
  }

  getTopMenus(limit = 5, periode = 'semua', opts = {}) {
    const lunasOnly = Boolean(opts?.lunasOnly);
    const trxList = this.data.transaksi.filter(
      (t) =>
        t.statusDapur !== 'dibatalkan' &&
        (!lunasOnly || isStatusLunas(t.statusBayar)) &&
        isInPeriod(t.tanggal, periode, opts)
    );
    const stats = new Map();
    for (const t of trxList) {
      for (const it of t.items || []) {
        const menuDef = this.data.menu.find((m) => m.id === it.id || m.nama === it.nama);
        const prev = stats.get(it.nama) || {
          id: it.id,
          nama: it.nama,
          qty: 0,
          omzet: 0,
          emoji: menuDef?.emoji || '🍽️',
          foto: menuDef?.foto || '',
          jenis: menuDef?.jenis || 'Makanan',
        };
        prev.qty += Number(it.qty) || 0;
        prev.omzet += Number(it.subtotal) || 0;
        stats.set(it.nama, prev);
      }
    }
    return Array.from(stats.values())
      .sort((a, b) => (b.qty - a.qty) || (b.omzet - a.omzet))
      .slice(0, limit);
  }

  getArusKasHarian(numDays = 7, opts = {}) {
    const now = new Date();
    let start;
    let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    if (opts && opts.mode === 'bulan') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (opts && opts.mode === 'semua') {
      const defaultStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      let earliest = defaultStart;
      const dates = [
        ...this.data.arusKas.map((a) => a.tanggal),
        ...this.data.transaksi.map((t) => t.tanggal),
      ];
      for (const iso of dates) {
        const dt = new Date(iso);
        if (!Number.isNaN(dt.getTime()) && dt < earliest) {
          earliest = dt;
        }
      }
      start = new Date(earliest.getFullYear(), earliest.getMonth(), earliest.getDate());
    } else if (opts && opts.mode === 'custom') {
      const dari = opts.dari ? new Date(`${opts.dari}T00:00:00`) : null;
      const sampai = opts.sampai ? new Date(`${opts.sampai}T23:59:59.999`) : null;
      start = (dari && !Number.isNaN(dari.getTime())) ? dari : new Date(now.getFullYear(), now.getMonth(), now.getDate() - (Number(numDays) || 7) + 1);
      end = (sampai && !Number.isNaN(sampai.getTime())) ? sampai : end;
      if (start > end) {
        const tmp = start;
        start = end;
        end = tmp;
      }
    } else {
      const days = Math.max(1, Number(numDays) || 7);
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
    }
    start.setHours(0, 0, 0, 0);

    const result = [];
    const cursor = new Date(start);
    let guard = 0;
    while (cursor <= end && guard < 370) {
      const d = new Date(cursor);
      const key = d.toDateString();
      const pemasukan = this.data.arusKas
        .filter((a) => a.tipe === 'pemasukan' && new Date(a.tanggal).toDateString() === key)
        .reduce((s, a) => s + a.jumlah, 0);
      const pengeluaran = this.data.arusKas
        .filter((a) => a.tipe === 'pengeluaran' && new Date(a.tanggal).toDateString() === key)
        .reduce((s, a) => s + a.jumlah, 0);
      const penjualan = this.data.transaksi
        .filter(
          (t) =>
            t.statusDapur !== 'dibatalkan' &&
            isStatusLunas(t.statusBayar) &&
            new Date(t.tanggal).toDateString() === key
        )
        .reduce((s, t) => s + t.total, 0);
      const totalDays = Math.round((end - start) / 86400000) + 1;
      const label = totalDays <= 14
        ? d.toLocaleDateString('id-ID', { weekday: 'short' })
        : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      result.push({
        label,
        tanggal: d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
        pemasukan,
        pengeluaran,
        penjualan,
      });
      cursor.setDate(cursor.getDate() + 1);
      guard += 1;
    }
    return result;
  }

  getStatistikUtang() {
    const belumLunasList = this.data.utang.filter((u) => !u.lunas);
    const totalBelumLunas = belumLunasList.reduce((sum, u) => sum + (Number(u.sisa) || 0), 0);
    const pelangganBelumLunasSet = new Set(
      belumLunasList.map((u) => (u.pelanggan || '').trim().toLowerCase()).filter(Boolean)
    );
    const totalBerhasilDitagih = this.data.utang.reduce((sum, u) => sum + (Number(u.dibayar) || 0), 0);
    return {
      totalBelumLunas,
      jumlahPelangganBelumLunas: pelangganBelumLunasSet.size,
      jumlahCatatanBelumLunas: belumLunasList.length,
      totalBerhasilDitagih,
    };
  }

  // ── Commands: Katalog Menu (Kasir) ──────────────────────────────────────────

  tambahMenu({ nama, harga, kategori = 'Makanan', emoji = '🍽️', foto = '', stokBahan = [] }) {
    const namaClean = (nama || '').trim();
    if (!namaClean) throw new Error('Nama menu wajib diisi.');
    const hargaNum = Math.round(Number(harga) || 0);
    if (hargaNum <= 0) throw new Error('Harga menu harus lebih dari Rp0.');
    const jenis = kategori === 'Minuman' ? 'Minuman' : 'Makanan';

    const item = {
      id: nextId(this.data.menu),
      nama: namaClean,
      harga: hargaNum,
      emoji: (emoji || (jenis === 'Minuman' ? '🥤' : '🍽️')).trim(),
      kategori: jenis,
      jenis,
      foto: (foto || '').trim(),
      stokBahan: Array.isArray(stokBahan) ? stokBahan : [],
    };
    this.data.menu.unshift(item);
    this.save();
    return item;
  }

  updateMenu(menuId, { nama, harga, kategori, emoji, foto, stokBahan }) {
    const m = this.data.menu.find((x) => x.id === Number(menuId));
    if (!m) throw new Error('Menu tidak ditemukan.');
    const namaClean = (nama || '').trim();
    if (!namaClean) throw new Error('Nama menu wajib diisi.');
    const hargaNum = Math.round(Number(harga) || 0);
    if (hargaNum <= 0) throw new Error('Harga menu harus lebih dari Rp0.');

    m.nama = namaClean;
    m.harga = hargaNum;
    if (kategori) {
      m.jenis = kategori === 'Minuman' ? 'Minuman' : 'Makanan';
      if (m.kategori === 'Minuman' || m.jenis === 'Minuman') {
        m.kategori = m.jenis;
      } else if (kategori === 'Makanan' && m.kategori === 'Minuman') {
        m.kategori = 'Makanan';
      }
    }
    const prevFoto = m.foto || '';
    if (emoji !== undefined) m.emoji = (emoji || '🍽️').trim();
    if (foto !== undefined) m.foto = (foto || '').trim();
    if (Array.isArray(stokBahan)) m.stokBahan = stokBahan;

    this.save();
    if (foto !== undefined && prevFoto && prevFoto !== m.foto) {
      this.deleteRemoteImage(prevFoto);
    }
    return m;
  }

  hapusMenu(menuId) {
    const idx = this.data.menu.findIndex((x) => Number(x.id) === Number(menuId));
    if (idx < 0) throw new Error('Menu tidak ditemukan.');
    const menu = this.data.menu[idx];
    const pesananAktif = this.data.transaksi.find(
      (t) =>
        ['antrean', 'dimasak', 'siap'].includes(t.statusDapur) &&
        (t.items || []).some((it) => Number(it.id) === Number(menuId))
    );
    if (pesananAktif) {
      throw new Error(
        `Menu "${menu.nama}" masih dipakai pesanan aktif ${pesananAktif.kode}. Selesaikan atau batalkan pesanan itu dulu.`
      );
    }
    this.data.menu.splice(idx, 1);
    this.save();
    if (menu?.foto) {
      this.deleteRemoteImage(menu.foto);
    }
    return menu;
  }

  // ── Commands: Kasir & Dapur (FR-01 & CRM) ───────────────────────────────────

  buatPesanan({
    items,
    namaPelanggan = 'Pelanggan Umum',
    noHp = '',
    catatan = '',
    modeBayar = 'lunas',
    metodeBayar = 'tunai',
    uangDiterima = 0,
    petugasNama = '',
    petugasRole = '',
    pembayaranTerverifikasi = false,
    rekeningId = null,
  }) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Keranjang pesanan masih kosong.');
    }

    const pelangganBersih = (namaPelanggan || '').trim() || 'Pelanggan Umum';
    const noHpBersih = (noHp || '').trim();
    // Samakan alias status dari modul lain (mis. `utang`, `piutang`, `dp`) tanpa mengubah alur kasir.
    const mode = String(modeBayar || '').trim().toLowerCase();
    const modeKanonik = normalizeStatusBayar(mode);
    const isKasbonMode = modeKanonik === 'kasbon';
    const isLunasMode = modeKanonik === 'lunas';
    if (isKasbonMode && pelangganBersih.toLowerCase() === 'pelanggan umum') {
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
    const metodeDiminta = ['tunai', 'qris', 'transfer'].includes(String(metodeBayar || '').toLowerCase())
      ? String(metodeBayar).toLowerCase()
      : 'tunai';

    if (isLunasMode && bayarNum < total) {
      throw new Error(`Uang dibayar (${formatRp(bayarNum)}) kurang dari total (${formatRp(total)}).`);
    }

    // Pembayaran non-tunai hanya boleh lunas jika datanya tersedia dan kasir sudah memverifikasi.
    if (isLunasMode && metodeDiminta === 'qris') {
      if (!this.getQrisToko().dataUrl) {
        throw new Error('QRIS belum diatur. Pemilik harus mengunggah gambar QRIS di Pengaturan Pembayaran.');
      }
      if (!pembayaranTerverifikasi) {
        throw new Error('Centang konfirmasi bahwa pembayaran QRIS sudah benar-benar diterima sebelum menyelesaikan transaksi.');
      }
    }
    if (isLunasMode && metodeDiminta === 'transfer') {
      if (this.getDaftarRekening().length === 0) {
        throw new Error('Rekening bank belum diatur. Pemilik harus menambahkan rekening di Pengaturan Pembayaran.');
      }
      if (!pembayaranTerverifikasi) {
        throw new Error('Centang konfirmasi bahwa dana transfer sudah benar-benar masuk sebelum menyelesaikan transaksi.');
      }
    }

    // Validasi stok SEBELUM data pesanan diubah agar tidak ada deduksi ganda/parsial.
    this._validasiStokPesanan(normalizedItems);

    this.data.meta.lastStrukNo += 1;
    const id = this.data.meta.lastStrukNo;
    const kode = padCode('TRX', id);
    const tanggal = new Date().toISOString();

    let statusBayar = 'belum_bayar';
    let metodeFinal = 'belum_bayar';
    let bayar = 0;
    let kembalian = 0;
    if (isLunasMode) {
      statusBayar = 'lunas';
      metodeFinal = metodeDiminta;
      bayar = bayarNum;
      kembalian = bayarNum - total;
    } else if (isKasbonMode) {
      statusBayar = 'kasbon';
      metodeFinal = 'kasbon';
      // DP kasbon tetap tercatat sebagai uang diterima, bukan sebagai pendapatan lunas otomatis.
      bayar = Math.min(total, Math.max(0, Math.round(bayarNum)));
      kembalian = 0;
    }

    const rekeningTerpilih = metodeFinal === 'transfer'
      ? (() => {
          const list = this.getDaftarRekening();
          return list.find((r) => r.id === Number(rekeningId)) || list.find((r) => r.utama) || list[0] || null;
        })()
      : null;
    const rekeningTujuan = rekeningTerpilih
      ? {
          id: rekeningTerpilih.id,
          namaBank: rekeningTerpilih.namaBank,
          nomorRekening: rekeningTerpilih.nomorRekening,
          namaPemilik: rekeningTerpilih.namaPemilik,
        }
      : null;

    const rincianBarang = normalizedItems.map((it) => `${it.nama} (${it.qty}x)`).join(', ');

    const trx = {
      id,
      kode,
      tanggal,
      namaPelanggan: pelangganBersih,
      noHp: noHpBersih,
      catatan: (catatan || '').trim(),
      items: normalizedItems,
      total,
      bayar,
      kembalian,
      statusDapur: 'antrean',
      statusBayar,
      metodeBayar: metodeFinal,
      rekeningTujuan,
      pembayaranDikonfirmasiOleh: statusBayar === 'lunas' ? (petugasNama || '').trim() : '',
      pembayaranDikonfirmasiPada: statusBayar === 'lunas' ? tanggal : null,
      stokDipotong: false,
      petugasNama: (petugasNama || '').trim(),
      petugasRole: (petugasRole || '').trim(),
    };

    this.data.transaksi.unshift(trx);

    // Daftarkan pelanggan baru / perbarui noHp ke CRM jika bukan Pelanggan Umum
    if (pelangganBersih.toLowerCase() !== 'pelanggan umum') {
      const existingPel = this.data.pelanggan.find(
        (p) => p.nama.toLowerCase() === pelangganBersih.toLowerCase()
      );
      if (!existingPel) {
        this.data.pelanggan.push({
          id: nextId(this.data.pelanggan),
          nama: pelangganBersih,
          noHp: noHpBersih,
          catatan: 'Ditambahkan otomatis dari transaksi',
        });
      } else if (noHpBersih && !existingPel.noHp) {
        existingPel.noHp = noHpBersih;
      }
    }

    // Kurangi stok bahan baku berdasarkan resep/bahan menu & catat mutasi
    this._potongStokPesanan(trx);

    const metodeLabel = metodeFinal === 'qris'
      ? 'QRIS'
      : metodeFinal === 'transfer'
        ? 'Transfer Bank'
        : 'Tunai';

    // Integrasi Keuangan / Utang
    if (statusBayar === 'lunas') {
      this.data.arusKas.unshift({
        id: nextId(this.data.arusKas),
        tanggal,
        tipe: 'pemasukan',
        kategori: 'Penjualan Kasir',
        deskripsi: `Penjualan ${kode} (${pelangganBersih} · ${metodeLabel})`,
        jumlah: total,
        refId: kode,
      });
    } else if (statusBayar === 'kasbon') {
      const dp = Math.min(total, Math.max(0, Math.round(bayarNum)));
      const sisa = total - dp;
      const lunas = sisa <= 0;
      if (lunas) {
        trx.statusBayar = 'lunas';
        trx.bayar = dp;
        trx.kembalian = 0;
        trx.pembayaranDikonfirmasiOleh = (petugasNama || '').trim();
        trx.pembayaranDikonfirmasiPada = tanggal;
      }
      this.data.utang.unshift({
        id: nextId(this.data.utang),
        trxId: trx.id,
        kodeTrx: kode,
        pelanggan: pelangganBersih,
        noHp: noHpBersih,
        rincianBarang,
        jumlah: total,
        dibayar: dp,
        sisa,
        tanggal,
        catatan: trx.catatan || `Kasbon pesanan ${kode}`,
        lunas,
        tanggalLunas: lunas ? tanggal : null,
        riwayatBayar: dp > 0 ? [{ tanggal, jumlah: dp }] : [],
      });
      if (dp > 0) {
        this.data.arusKas.unshift({
          id: nextId(this.data.arusKas),
          tanggal,
          tipe: 'pemasukan',
          kategori: 'Pelunasan Kasbon',
          deskripsi: `DP Kasbon ${pelangganBersih} (${kode})`,
          jumlah: dp,
          refId: kode,
        });
      }
    }

    this.save();
    return trx;
  }

  _hitungKebutuhanBahan(items) {
    const kebutuhan = new Map();
    for (const item of items || []) {
      const menuDef = this.data.menu.find((m) => m.id === Number(item.id));
      if (!menuDef || !Array.isArray(menuDef.stokBahan)) continue;
      for (const namaBahan of menuDef.stokBahan) {
        const stokItem = this.data.stok.find((s) => s.nama === namaBahan);
        if (!stokItem) continue;
        const porsi = Number(stokItem.pemakaianPerPorsi) || 0.1;
        const delta = roundQty(porsi * (Number(item.qty) || 0));
        if (delta <= 0) continue;
        kebutuhan.set(stokItem.id, roundQty((kebutuhan.get(stokItem.id) || 0) + delta));
      }
    }
    return kebutuhan;
  }

  _validasiStokPesanan(items) {
    const kebutuhan = this._hitungKebutuhanBahan(items);
    for (const [bahanId, delta] of kebutuhan.entries()) {
      const s = this.data.stok.find((x) => x.id === bahanId);
      if (!s) continue;
      const tersedia = roundQty(s.jumlah);
      if (tersedia < delta) {
        throw new Error(
          `Stok ${s.nama} tidak cukup: tersedia ${tersedia} ${s.satuan}, dibutuhkan ${delta} ${s.satuan}. Stok tidak boleh minus.`
        );
      }
    }
  }

  _potongStokPesanan(trx) {
    if (!trx || trx.stokDipotong) return false;
    // Pastikan semua bahan cukup dulu, baru potong, supaya tidak ada deduksi parsial.
    this._validasiStokPesanan(trx.items || []);
    const kebutuhan = this._hitungKebutuhanBahan(trx.items || []);

    for (const [bahanId, delta] of kebutuhan.entries()) {
      const s = this.data.stok.find((x) => x.id === bahanId);
      if (!s || delta <= 0) continue;
      const sebelum = roundQty(s.jumlah);
      const sesudah = roundQty(sebelum - delta);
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
    trx.stokDipotong = true;
    return true;
  }

  _kembalikanStokPesanan(trx) {
    if (!trx || !trx.stokDipotong) return false;
    const kebutuhan = this._hitungKebutuhanBahan(trx.items || []);
    const tanggal = new Date().toISOString();
    for (const [bahanId, delta] of kebutuhan.entries()) {
      const s = this.data.stok.find((x) => x.id === bahanId);
      if (!s || delta <= 0) continue;
      const sebelum = roundQty(s.jumlah);
      const sesudah = roundQty(sebelum + delta);
      s.jumlah = sesudah;
      this.data.mutasiStok.unshift({
        id: nextId(this.data.mutasiStok),
        tanggal,
        bahanId: s.id,
        namaBahan: s.nama,
        tipe: 'pembatalan',
        perubahan: roundQty(sesudah - sebelum),
        stokSebelum: sebelum,
        stokSesudah: sesudah,
        keterangan: `Pengembalian stok pesanan ${trx.kode} (batal sebelum dimasak)`,
      });
    }
    trx.stokDipotong = false;
    return true;
  }

  prosesPembayaran(
    trxId,
    uangDiterima,
    modeBayar = 'lunas',
    namaKasbon = '',
    metodeBayar = 'tunai',
    noHp = '',
    {
      pembayaranTerverifikasi = false,
      rekeningId = null,
      petugasNama = '',
    } = {}
  ) {
    const trx = this.data.transaksi.find((t) => t.id === Number(trxId));
    if (!trx) throw new Error('Transaksi tidak ditemukan.');
    if (trx.statusDapur === 'dibatalkan') {
      throw new Error('Pesanan sudah dibatalkan; pembayaran tidak dapat diproses.');
    }
    if (isStatusLunas(trx.statusBayar)) throw new Error('Transaksi ini sudah lunas.');

    // Jika pesanan memiliki kasbon aktif, tagihan yang harus dibayar adalah sisa utang,
    // bukan total pesanan (DP sudah dicatat sebelumnya).
    const utangTerkait = this.data.utang.find((u) => u.trxId === trx.id && !u.lunas) || null;
    const sudahDibayar = utangTerkait ? Math.max(0, Number(utangTerkait.dibayar) || 0) : 0;
    const sisaUtang = utangTerkait ? Math.max(0, (Number(utangTerkait.sisa) ?? (trx.total - sudahDibayar))) : trx.total;
    const tagihanSekarang = utangTerkait ? sisaUtang : trx.total;

    const tanggal = new Date().toISOString();
    const rincianBarang = (trx.items || []).map((it) => `${it.nama} (${it.qty}x)`).join(', ');
    const noHpBersih = (noHp || trx.noHp || '').trim();
    const mode = normalizeStatusBayar(modeBayar);

    if (mode === 'kasbon') {
      const nama = (namaKasbon || trx.namaPelanggan || '').trim();
      if (!nama || nama.toLowerCase() === 'pelanggan umum') {
        throw new Error('Nama pelanggan wajib diisi untuk mencatat kasbon.');
      }
      const sudahAdaUtang = this.data.utang.find((u) => u.trxId === trx.id && !u.lunas);
      if (sudahAdaUtang) {
        throw new Error(`Pesanan ${trx.kode} sudah tercatat sebagai kasbon aktif.`);
      }
      // DP opsional; hanya dana yang benar-benar diterima yang masuk kas.
      const dp = Math.min(trx.total, Math.max(0, Math.round(Number(uangDiterima) || 0)));
      const sisa = trx.total - dp;
      trx.namaPelanggan = nama;
      trx.noHp = noHpBersih;
      trx.statusBayar = sisa <= 0 ? 'lunas' : 'kasbon';
      trx.metodeBayar = 'kasbon';
      trx.bayar = dp;
      trx.kembalian = 0;
      this.data.utang.unshift({
        id: nextId(this.data.utang),
        trxId: trx.id,
        kodeTrx: trx.kode,
        pelanggan: nama,
        noHp: noHpBersih,
        rincianBarang,
        jumlah: trx.total,
        dibayar: dp,
        sisa,
        tanggal,
        catatan: trx.catatan || `Kasbon pesanan ${trx.kode}`,
        lunas: sisa <= 0,
        tanggalLunas: sisa <= 0 ? tanggal : null,
        riwayatBayar: dp > 0 ? [{ tanggal, jumlah: dp }] : [],
      });
      if (dp > 0) {
        this.data.arusKas.unshift({
          id: nextId(this.data.arusKas),
          tanggal,
          tipe: 'pemasukan',
          kategori: 'Pelunasan Kasbon',
          deskripsi: `DP Kasbon ${nama} (${trx.kode})`,
          jumlah: dp,
          refId: trx.kode,
        });
      }
      this.save();
      return trx;
    }

    const bayarNum = Number(uangDiterima) || 0;
    if (bayarNum < tagihanSekarang) {
      throw new Error(
        `Uang dibayar (${formatRp(bayarNum)}) kurang dari tagihan (${formatRp(tagihanSekarang)}).`
      );
    }

    const metodeFinal = ['tunai', 'qris', 'transfer'].includes(metodeBayar) ? metodeBayar : 'tunai';
    const metodeLabel = metodeFinal === 'qris'
      ? 'QRIS'
      : metodeFinal === 'transfer'
        ? 'Transfer Bank'
        : 'Tunai';

    // Validasi pembayaran non-tunai: data toko wajib ada dan kasir wajib memverifikasi dana masuk.
    if (metodeFinal === 'qris') {
      if (!this.getQrisToko().dataUrl) {
        throw new Error('QRIS belum diatur. Unggah gambar QRIS di Pengaturan Pembayaran terlebih dahulu.');
      }
      if (!pembayaranTerverifikasi) {
        throw new Error('Centang konfirmasi bahwa pembayaran QRIS sudah benar-benar diterima sebelum melunasi transaksi.');
      }
    }
    if (metodeFinal === 'transfer') {
      const daftar = this.getDaftarRekening();
      if (daftar.length === 0) {
        throw new Error('Rekening bank belum diatur. Tambahkan rekening di Pengaturan Pembayaran terlebih dahulu.');
      }
      if (!pembayaranTerverifikasi) {
        throw new Error('Centang konfirmasi bahwa dana transfer sudah benar-benar masuk sebelum melunasi transaksi.');
      }
    }

    const rekeningTerpilih = metodeFinal === 'transfer'
      ? (() => {
          const daftar = this.getDaftarRekening();
          return daftar.find((r) => r.id === Number(rekeningId)) || daftar.find((r) => r.utama) || daftar[0] || null;
        })()
      : null;

    const bayarSekarang = Math.min(bayarNum, tagihanSekarang);
    if (utangTerkait) {
      utangTerkait.dibayar = sudahDibayar + bayarSekarang;
      utangTerkait.sisa = Math.max(0, sisaUtang - bayarSekarang);
      utangTerkait.riwayatBayar = utangTerkait.riwayatBayar || [];
      utangTerkait.riwayatBayar.push({ tanggal, jumlah: bayarSekarang });
      if (utangTerkait.sisa <= 0) {
        utangTerkait.sisa = 0;
        utangTerkait.lunas = true;
        utangTerkait.tanggalLunas = tanggal;
      }
    }

    trx.statusBayar = 'lunas';
    trx.metodeBayar = metodeFinal;
    trx.bayar = sudahDibayar + bayarSekarang;
    trx.kembalian = Math.max(0, bayarNum - tagihanSekarang);
    trx.rekeningTujuan = rekeningTerpilih
      ? {
          id: rekeningTerpilih.id,
          namaBank: rekeningTerpilih.namaBank,
          nomorRekening: rekeningTerpilih.nomorRekening,
          namaPemilik: rekeningTerpilih.namaPemilik,
        }
      : null;
    trx.pembayaranDikonfirmasiOleh = (petugasNama || trx.petugasNama || '').trim();
    trx.pembayaranDikonfirmasiPada = tanggal;

    this.data.arusKas.unshift({
      id: nextId(this.data.arusKas),
      tanggal,
      tipe: 'pemasukan',
      kategori: utangTerkait ? 'Pelunasan Kasbon' : 'Penjualan Kasir',
      deskripsi: utangTerkait
        ? `Pelunasan ${trx.kode} (${trx.namaPelanggan} · ${metodeLabel})`
        : `Pembayaran ${trx.kode} (${trx.namaPelanggan} · ${metodeLabel})`,
      jumlah: bayarSekarang,
      refId: trx.kode,
    });

    this.save();
    return trx;
  }

  ubahStatusDapur(trxId, statusBaru) {
    const trx = this.data.transaksi.find((t) => t.id === Number(trxId));
    if (!trx) throw new Error('Pesanan tidak ditemukan.');

    const label = {
      antrean: 'Menunggu',
      dimasak: 'Diproses',
      siap: 'Diproses',
      selesai: 'Selesai',
      dibatalkan: 'Dibatalkan',
    };
    const nextMap = { antrean: 'dimasak', dimasak: 'selesai', siap: 'selesai' };
    const current = trx.statusDapur;

    if (current === 'selesai') {
      throw new Error(`Pesanan ${trx.kode} sudah Selesai dan tidak bisa diubah lagi.`);
    }
    if (current === 'dibatalkan') {
      throw new Error(`Pesanan ${trx.kode} sudah Dibatalkan dan tidak bisa diproses lagi.`);
    }
    const expected = nextMap[current];
    if (!expected) {
      throw new Error(`Status dapur "${current}" tidak dikenali.`);
    }
    if (statusBaru !== expected) {
      throw new Error(
        `Status tidak boleh dilompati. Dari "${label[current] || current}" hanya bisa ke "${label[expected]}".`
      );
    }

    trx.statusDapur = statusBaru;
    trx[`waktu_${statusBaru}`] = new Date().toISOString();
    this.save();
    return trx;
  }

  batalkanPesanan(trxId, { alasan = '', sudahDimasak = false } = {}) {
    const trx = this.data.transaksi.find((t) => t.id === Number(trxId));
    if (!trx) throw new Error('Pesanan tidak ditemukan.');
    if (trx.statusDapur === 'selesai') {
      throw new Error(`Pesanan ${trx.kode} sudah Selesai dan tidak bisa dibatalkan.`);
    }
    if (trx.statusDapur === 'dibatalkan') {
      throw new Error(`Pesanan ${trx.kode} sudah dibatalkan sebelumnya.`);
    }

    const alasanClean = (alasan || '').trim();
    if (!alasanClean) throw new Error('Alasan pembatalan wajib diisi.');

    // Pesanan yang sudah masuk dapur tidak boleh dianggap "belum dimasak".
    const sudahMasukDapur = ['dimasak', 'siap'].includes(trx.statusDapur);
    const batalSetelahMasak = Boolean(sudahDimasak) || sudahMasukDapur;

    if (!batalSetelahMasak) {
      // Batal sebelum dimasak: bahan yang sudah terlanjur dipotong dikembalikan sekali saja.
      // `stokKembali` hanya true jika benar-benar ada pemotongan yang dikembalikan.
      const restocked = this._kembalikanStokPesanan(trx);
      trx.stokKembali = restocked;
      trx.jenisBatal = 'sebelum_dimasak';
      if (!restocked) {
        trx.catatanBatal =
          'Tidak ada pemotongan stok tercatat; tidak ada restock yang dilakukan.';
      }
    } else {
      // Sudah dimasak / bahan rusak: stok TIDAK dikembalikan.
      trx.stokKembali = false;
      trx.jenisBatal = 'setelah_dimasak';
    }

    trx.statusDapur = 'dibatalkan';
    trx.alasanBatal = alasanClean;
    trx.tanggalBatal = new Date().toISOString();

    // Jika pesanan dicatat sebagai kasbon, sisa utangnya ikut dibatalkan agar tidak menagih pesanan yang batal.
    const utangTerkait = this.data.utang.find((u) => u.trxId === trx.id && !u.lunas);
    if (utangTerkait) {
      utangTerkait.sisa = 0;
      utangTerkait.lunas = true;
      utangTerkait.tanggalLunas = trx.tanggalBatal;
      utangTerkait.dibatalkan = true;
      utangTerkait.catatan = `${utangTerkait.catatan || ''}${utangTerkait.catatan ? ' | ' : ''}Dibatalkan: ${alasanClean}`;
      trx.utangDibatalkan = true;
    }

    this.save();
    return trx;
  }

  // ── Commands: Stok & Opname (FR-02 & FR-03) ─────────────────────────────────

  tambahBahan({ nama, satuan, jumlah, minStok, hargaBeli, pemakaianPerPorsi = 0.1 }) {
    const namaClean = (nama || '').trim();
    if (!namaClean) throw new Error('Nama bahan tidak boleh kosong.');
    const satuanClean = (satuan || '').trim();
    if (!satuanClean) throw new Error('Satuan bahan wajib diisi.');
    if (this.data.stok.some((s) => s.nama.toLowerCase() === namaClean.toLowerCase())) {
      throw new Error(`Bahan "${namaClean}" sudah ada di daftar stok.`);
    }

    const rawJumlah = String(jumlah ?? '').trim();
    if (!rawJumlah) throw new Error('Stok awal wajib diisi.');
    const jumlahNum = Number(rawJumlah);
    if (!Number.isFinite(jumlahNum) || jumlahNum <= 0) {
      throw new Error('Stok awal harus berupa angka lebih dari 0 (tidak boleh kosong/negatif).');
    }
    const jumlahAwal = roundQty(jumlahNum);

    const rawMin = String(minStok ?? '').trim();
    if (!rawMin) throw new Error('Batas minimum wajib diisi.');
    const minNum = Number(rawMin);
    if (!Number.isFinite(minNum) || minNum < 0) {
      throw new Error('Batas minimum tidak boleh negatif.');
    }
    const min = roundQty(minNum);

    const rawHarga = String(hargaBeli ?? '').trim();
    if (!rawHarga) throw new Error('Harga beli estimasi wajib diisi.');
    const hargaNum = Number(rawHarga);
    if (!Number.isFinite(hargaNum) || hargaNum < 0) {
      throw new Error('Harga beli estimasi tidak boleh negatif.');
    }
    const harga = Math.round(hargaNum);

    const rawPorsi = String(pemakaianPerPorsi ?? '').trim();
    if (!rawPorsi) throw new Error('Pemakaian per porsi wajib diisi.');
    const porsiNum = Number(rawPorsi);
    if (!Number.isFinite(porsiNum) || porsiNum <= 0) {
      throw new Error('Pemakaian per porsi harus berupa angka lebih dari 0.');
    }
    const porsi = roundQty(porsiNum);

    const item = {
      id: nextId(this.data.stok),
      nama: namaClean,
      satuan: satuanClean,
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

    const rawQty = String(qty ?? '').trim();
    if (!rawQty) throw new Error('Jumlah pemakaian wajib diisi.');
    const pakaiNum = Number(rawQty);
    if (!Number.isFinite(pakaiNum) || pakaiNum <= 0) {
      throw new Error('Jumlah pemakaian harus berupa angka lebih dari 0.');
    }
    const pakai = roundQty(pakaiNum);

    const sebelum = roundQty(s.jumlah);
    if (pakai > sebelum) {
      throw new Error(
        `Stok ${s.nama} hanya ${sebelum} ${s.satuan}. Pemakaian ${pakai} ${s.satuan} akan membuat stok minus.`
      );
    }
    const sesudah = roundQty(sebelum - pakai);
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

    const rawFisik = String(stokFisik ?? '').trim();
    if (!rawFisik) throw new Error('Stok fisik hasil hitung wajib diisi.');
    const fisikNum = Number(rawFisik);
    if (!Number.isFinite(fisikNum) || fisikNum < 0) {
      throw new Error('Jumlah stok fisik tidak valid (tidak boleh negatif).');
    }
    const fisik = roundQty(fisikNum);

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

    const rawMin = String(minBaru ?? '').trim();
    if (!rawMin) throw new Error('Batas minimum wajib diisi.');
    const valNum = Number(rawMin);
    if (!Number.isFinite(valNum) || valNum < 0) {
      throw new Error('Batas minimum tidak valid (tidak boleh negatif).');
    }
    const val = roundQty(valNum);

    s.minStok = val;
    this.save();
    return s;
  }

  /** Kumpulkan semua referensi bahan agar penghapusan tidak memutus relasi/resep/riwayat. */
  getReferensiBahan(bahanId) {
    const bahan = this.data.stok.find((x) => x.id === Number(bahanId));
    if (!bahan) return null;

    const pesananAktif = this.data.transaksi.filter((t) => {
      if (!['antrean', 'dimasak', 'siap'].includes(t.statusDapur)) return false;
      return (t.items || []).some((it) => {
        const menu = this.data.menu.find((m) => m.id === Number(it.id));
        return Array.isArray(menu?.stokBahan) && menu.stokBahan.includes(bahan.nama);
      });
    });
    const menuResep = this.data.menu.filter(
      (m) => Array.isArray(m.stokBahan) && m.stokBahan.includes(bahan.nama)
    );
    const pembelian = this.data.pembelian.filter((p) =>
      (p.items || []).some((it) => Number(it.bahanId) === bahan.id)
    );
    const mutasi = this.data.mutasiStok.filter(
      (m) => Number(m.bahanId) === bahan.id && m.tipe !== 'awal'
    );
    const kerugian = this.data.kerugian.filter((k) => Number(k.bahanId) === bahan.id);
    const pemasokHarga = this.data.pemasok.filter((p) =>
      (p.daftarHarga || []).some((h) => Number(h.bahanId) === bahan.id)
    );

    return { bahan, pesananAktif, menuResep, pembelian, mutasi, kerugian, pemasokHarga };
  }

  hapusBahan(bahanId) {
    const ref = this.getReferensiBahan(bahanId);
    if (!ref) throw new Error('Bahan tidak ditemukan.');
    const { bahan } = ref;

    // Cegah penghapusan bahan yang masih dipakai pesanan dapur aktif.
    if (ref.pesananAktif.length > 0) {
      throw new Error(
        `Bahan "${bahan.nama}" masih dipakai pesanan aktif ${ref.pesananAktif[0].kode}. Selesaikan atau batalkan pesanan itu dulu.`
      );
    }

    // Jangan hapus bahan yang masih menjadi resep menu aktif.
    if (ref.menuResep.length > 0) {
      const namaMenu = ref.menuResep
        .slice(0, 3)
        .map((m) => `"${m.nama}"`)
        .join(', ');
      throw new Error(
        `Bahan "${bahan.nama}" masih dipakai resep menu ${namaMenu}. Lepaskan dari resep menu dulu sebelum menghapus.`
      );
    }

    // Jangan hapus bahan yang masih dirujuk riwayat/data agar laporan & label tidak rusak.
    if (
      ref.pembelian.length > 0 ||
      ref.mutasi.length > 0 ||
      ref.kerugian.length > 0 ||
      ref.pemasokHarga.length > 0
    ) {
      const bagian = [];
      if (ref.pembelian.length) bagian.push(`${ref.pembelian.length} pembelian`);
      if (ref.mutasi.length) bagian.push(`${ref.mutasi.length} mutasi stok`);
      if (ref.kerugian.length) bagian.push(`${ref.kerugian.length} catatan kerugian`);
      if (ref.pemasokHarga.length) bagian.push(`${ref.pemasokHarga.length} daftar harga pemasok`);
      throw new Error(
        `Bahan "${bahan.nama}" masih dirujuk riwayat/data (${bagian.join(', ')}). Hapus referensinya dulu agar laporan tidak rusak.`
      );
    }

    const idx = this.data.stok.findIndex((x) => x.id === bahan.id);
    this.data.stok.splice(idx, 1);
    this.save();
    return bahan;
  }

  updateBahan(bahanId, { nama, satuan, minStok, hargaBeli, pemakaianPerPorsi }) {
    const bahan = this.data.stok.find((x) => Number(x.id) === Number(bahanId));
    if (!bahan) throw new Error('Bahan tidak ditemukan.');
    const namaClean = (nama || '').trim();
    if (!namaClean) throw new Error('Nama bahan wajib diisi.');
    const duplicate = this.data.stok.some(
      (s) => Number(s.id) !== bahan.id && s.nama.toLowerCase() === namaClean.toLowerCase()
    );
    if (duplicate) throw new Error(`Bahan "${namaClean}" sudah ada di daftar stok.`);

    const minNum = Number(minStok);
    const hargaNum = Number(hargaBeli);
    const porsiNum = Number(pemakaianPerPorsi);
    if (!Number.isFinite(minNum) || minNum < 0) throw new Error('Batas minimum tidak valid.');
    if (!Number.isFinite(hargaNum) || hargaNum < 0) throw new Error('Harga beli tidak valid.');
    if (!Number.isFinite(porsiNum) || porsiNum <= 0) throw new Error('Pemakaian per porsi harus lebih dari 0.');

    const namaLama = bahan.nama;
    bahan.nama = namaClean;
    bahan.satuan = (satuan || bahan.satuan || 'unit').trim();
    bahan.minStok = roundQty(minNum);
    bahan.hargaBeli = Math.round(hargaNum);
    bahan.pemakaianPerPorsi = roundQty(porsiNum);

    if (namaLama !== namaClean) {
      for (const m of this.data.menu) {
        if (Array.isArray(m.stokBahan)) {
          m.stokBahan = m.stokBahan.map((n) => (n === namaLama ? namaClean : n));
        }
      }
      for (const mut of this.data.mutasiStok) {
        if (Number(mut.bahanId) === bahan.id) {
          mut.namaBahan = namaClean;
        }
      }
    }

    this.save();
    return bahan;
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
      existing.pic = (payload.pic || '').trim() || existing.pic || 'Kontak Utama';
      existing.kontak = (payload.kontak || '').trim() || '0812-xxxx-xxxx';
      existing.jamOperasional = (payload.jamOperasional || '').trim() || existing.jamOperasional || '06:00 – 16:00 WIB';
      existing.alamat = (payload.alamat || '').trim() || '-';
      existing.layananAntar = Boolean(payload.layananAntar);
      existing.syaratAntar = (payload.syaratAntar || '').trim() || '-';
      existing.estimasiKirim = (payload.estimasiKirim || '').trim() || '-';
      existing.catatanKontak = (payload.catatanKontak || '').trim();
      existing.rating = Math.min(5, Math.max(1, Number(payload.rating) || 4.5));
      existing.daftarHarga = daftarHarga;
      this.save();
      return existing;
    }

    const baru = {
      id: nextId(this.data.pemasok),
      nama,
      pic: (payload.pic || '').trim() || 'Kontak Utama',
      kontak: (payload.kontak || '').trim() || '0812-xxxx-xxxx',
      jamOperasional: (payload.jamOperasional || '').trim() || '06:00 – 16:00 WIB',
      alamat: (payload.alamat || '').trim() || '-',
      layananAntar: Boolean(payload.layananAntar),
      syaratAntar: (payload.syaratAntar || '').trim() || '-',
      estimasiKirim: (payload.estimasiKirim || '').trim() || '-',
      catatanKontak: (payload.catatanKontak || '').trim(),
      rating: Math.min(5, Math.max(1, Number(payload.rating) || 4.5)),
      daftarHarga,
    };
    this.data.pemasok.push(baru);
    this.save();
    return baru;
  }

  hapusPemasok(pemasokId) {
    const idx = this.data.pemasok.findIndex((p) => Number(p.id) === Number(pemasokId));
    if (idx < 0) throw new Error('Supplier tidak ditemukan.');
    const [removed] = this.data.pemasok.splice(idx, 1);
    this.save();
    return removed;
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

    const saldoKas = Math.max(0, this.getSaldoKas());
    if (total > saldoKas) {
      throw new Error(
        `Pembelian ${formatRp(total)} melebihi saldo kas tersedia ${formatRp(saldoKas)}. Catat pemasukan/modal dulu atau kurangi jumlah pembelian.`
      );
    }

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
      deskripsi: `Kulakan ${kode} - ${pemasok.nama}`,
      jumlah: total,
      refId: kode,
    });

    this.save();
    return po;
  }

  hapusPembelian(poId) {
    const idx = this.data.pembelian.findIndex((p) => Number(p.id) === Number(poId));
    if (idx < 0) throw new Error('Riwayat pembelian tidak ditemukan.');
    const po = this.data.pembelian[idx];

    // Kembalikan (kurangi) stok yang ditambahkan dari PO ini
    for (const item of po.items || []) {
      const s = this.data.stok.find((x) => Number(x.id) === Number(item.bahanId));
      if (!s) continue;
      const sebelum = roundQty(s.jumlah);
      const sesudah = roundQty(Math.max(0, sebelum - (Number(item.qty) || 0)));
      s.jumlah = sesudah;
      this.data.mutasiStok.unshift({
        id: nextId(this.data.mutasiStok),
        tanggal: new Date().toISOString(),
        bahanId: s.id,
        namaBahan: s.nama,
        tipe: 'opname',
        perubahan: roundQty(sesudah - sebelum),
        stokSebelum: sebelum,
        stokSesudah: sesudah,
        keterangan: `Pembatalan/hapus pembelian ${po.kode}`,
      });
    }

    this.data.arusKas = this.data.arusKas.filter((a) => a.refId !== po.kode);
    this.data.pembelian.splice(idx, 1);
    this.save();
    return po;
  }

  // ── Commands: Keuangan, Utang Pelanggan & Kerugian (FR-06 & CRM) ────────────

  catatKasbonManual({ namaPelanggan, noHp = '', tanggal = '', rincianBarang = '', nominal = 0, catatan = '' }) {
    const nama = (namaPelanggan || '').trim();
    const hp = (noHp || '').trim();
    const rincian = (rincianBarang || '').trim();
    const jumlah = Math.round(Number(nominal) || 0);

    if (!nama) throw new Error('Nama pelanggan wajib diisi.');
    if (!rincian) throw new Error('Rincian barang yang dikasbon wajib diisi.');
    if (jumlah <= 0) throw new Error('Nominal kasbon harus lebih dari Rp0.');

    const tglIso = tanggal ? new Date(tanggal).toISOString() : new Date().toISOString();
    const id = nextId(this.data.utang);
    const kodeTrx = padCode('KBN', id);

    const existingPel = this.data.pelanggan.find(
      (p) => p.nama.toLowerCase() === nama.toLowerCase()
    );
    if (!existingPel) {
      this.data.pelanggan.push({
        id: nextId(this.data.pelanggan),
        nama,
        noHp: hp,
        catatan: 'Ditambahkan dari catatan Utang Pelanggan',
      });
    } else if (hp) {
      existingPel.noHp = hp;
    }

    const record = {
      id,
      trxId: null,
      kodeTrx,
      pelanggan: nama,
      noHp: hp,
      rincianBarang: rincian,
      jumlah,
      dibayar: 0,
      sisa: jumlah,
      tanggal: tglIso,
      catatan: (catatan || '').trim(),
      lunas: false,
      tanggalLunas: null,
      riwayatBayar: [],
    };
    this.data.utang.unshift(record);
    this.save();
    return record;
  }

  hapusUtang(utangId) {
    const idx = this.data.utang.findIndex((u) => Number(u.id) === Number(utangId));
    if (idx < 0) throw new Error('Catatan utang tidak ditemukan.');
    const u = this.data.utang[idx];
    const linkedTrx = u.trxId ? this.data.transaksi.find((t) => Number(t.id) === Number(u.trxId)) : null;
    if (linkedTrx && linkedTrx.statusDapur !== 'dibatalkan' && !u.lunas) {
      throw new Error(
        `Utang ${u.kodeTrx} terhubung ke pesanan kasbon ${linkedTrx.kode}. Batalkan pesanan tersebut dari Antrean Dapur atau lunasi pembayarannya.`
      );
    }
    this.data.utang.splice(idx, 1);
    this.save();
    return u;
  }

  bayarUtang(utangId, nominalBayar) {
    const u = this.data.utang.find((x) => x.id === Number(utangId));
    if (!u) throw new Error('Data utang pelanggan tidak ditemukan.');
    if (u.lunas) throw new Error('Utang ini sudah lunas.');

    // Cegah pencatatan kas ganda bila transaksi terkait sudah Lunas.
    const linkedTrx = u.trxId ? this.data.transaksi.find((t) => t.id === u.trxId) : null;
    if (linkedTrx && isStatusLunas(linkedTrx.statusBayar) && !u.lunas) {
      throw new Error(
        `Transaksi ${linkedTrx.kode} sudah Lunas; pelunasan tidak boleh dicatat dua kali.`
      );
    }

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
        if (trx && !isStatusLunas(trx.statusBayar)) {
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

  /**
   * Koreksi/refund atas dana yang sudah masuk kas.
   * Nominal dibatasi pada dana masuk yang belum direfund dan saldo kas tersedia.
   */
  catatRefund({ trxId, nominal, alasan = '' }) {
    const trx = this.data.transaksi.find((t) => t.id === Number(trxId));
    if (!trx) throw new Error('Transaksi untuk refund tidak ditemukan.');

    const alasanClean = validasiAlasanKeuangan(alasan, 'refund');

    const rawNominal = String(nominal ?? '').trim();
    if (!rawNominal) throw new Error('Nominal refund wajib diisi.');
    const nilai = Math.round(Number(rawNominal));
    if (!Number.isFinite(nilai) || nilai <= 0) {
      throw new Error('Nominal refund harus berupa angka lebih dari 0.');
    }

    const danaMasuk = this._danaMasukTransaksi(trx);
    const sudahRefund = Math.max(0, Math.round(Number(trx.refundTotal) || 0));
    const sisaRefund = Math.max(0, danaMasuk - sudahRefund);
    if (danaMasuk <= 0) {
      throw new Error(
        `Transaksi ${trx.kode} belum memiliki dana masuk kas; refund tidak dapat dicatat.`
      );
    }
    if (sisaRefund <= 0) {
      throw new Error(`Transaksi ${trx.kode} sudah direfund penuh (${formatRp(danaMasuk)}).`);
    }
    if (nilai > sisaRefund) {
      throw new Error(
        `Nominal refund melebihi sisa dana yang bisa direfund (${formatRp(sisaRefund)}).`
      );
    }

    const saldo = Math.max(0, this.getSaldoKas());
    if (nilai > saldo) {
      throw new Error(
        `Refund ${formatRp(nilai)} melebihi saldo kas tersedia ${formatRp(saldo)}. Catat pemasukan dulu atau kurangi nominal.`
      );
    }

    const tanggal = new Date().toISOString();
    const entryId = nextId(this.data.arusKas);
    const entry = {
      id: entryId,
      tanggal,
      tipe: 'pengeluaran',
      kategori: 'Refund Transaksi',
      deskripsi: `Refund ${trx.kode} - ${alasanClean}`,
      jumlah: nilai,
      refId: trx.kode,
      jenisInput: 'refund',
    };
    this.data.arusKas.unshift(entry);
    trx.refundTotal = sudahRefund + nilai;
    trx.refundRiwayat = Array.isArray(trx.refundRiwayat) ? trx.refundRiwayat : [];
    trx.refundRiwayat.push({
      entryId,
      tanggal,
      jumlah: nilai,
      alasan: alasanClean,
      dibatalkan: false,
    });
    trx.statusRefund = trx.refundTotal >= danaMasuk ? 'penuh' : 'sebagian';

    this.save();
    return { entry, trx };
  }

  catatTransaksiManual({ jenis, nominal, keterangan = '', kategori = '' }) {
    const tipe = String(jenis || '').trim().toLowerCase();
    if (!['pemasukan', 'pengeluaran'].includes(tipe)) {
      throw new Error('Jenis transaksi wajib dipilih: Pemasukan atau Pengeluaran.');
    }

    const ket = (keterangan || '').trim();
    if (!ket) throw new Error('Keterangan transaksi wajib diisi.');

    const rawNominal = String(nominal ?? '').trim();
    if (!rawNominal) throw new Error('Nominal transaksi wajib diisi.');
    const nilai = Math.round(Number(rawNominal));
    if (!Number.isFinite(nilai) || nilai <= 0) {
      throw new Error('Nominal harus berupa angka lebih dari 0.');
    }

    if (tipe === 'pengeluaran') {
      const saldo = Math.max(0, this.getSaldoKas());
      if (nilai > saldo) {
        throw new Error(
          `Pengeluaran ${formatRp(nilai)} melebihi saldo kas tersedia ${formatRp(saldo)}. Catat pemasukan/modal dulu atau kurangi nominal.`
        );
      }
    }

    const entry = {
      id: nextId(this.data.arusKas),
      tanggal: new Date().toISOString(),
      tipe,
      kategori:
        (kategori || '').trim() ||
        (tipe === 'pemasukan' ? 'Pemasukan Manual' : 'Pengeluaran Manual'),
      deskripsi: ket,
      jumlah: nilai,
      refId: `MAN-${Date.now().toString().slice(-6)}`,
      jenisInput: 'manual',
    };
    this.data.arusKas.unshift(entry);
    this.save();
    return entry;
  }

  catatPengeluaranOperasional({ nama, jumlah, kategori = 'Biaya Operasional', keterangan = '' }) {
    const deskripsi = (nama || '').trim();
    if (!deskripsi) throw new Error('Nama pengeluaran wajib diisi.');

    const rawJumlah = String(jumlah ?? '').trim();
    if (!rawJumlah) throw new Error('Nominal pengeluaran wajib diisi.');
    const nilai = Math.round(Number(rawJumlah));
    if (!Number.isFinite(nilai) || nilai <= 0) {
      throw new Error('Nominal pengeluaran harus berupa angka lebih dari 0.');
    }

    const saldo = Math.max(0, this.getSaldoKas());
    if (nilai > saldo) {
      throw new Error(
        `Pengeluaran ${formatRp(nilai)} melebihi saldo kas tersedia ${formatRp(saldo)}. Catat pemasukan/modal dulu atau kurangi nominal.`
      );
    }

    const entry = {
      id: nextId(this.data.arusKas),
      tanggal: new Date().toISOString(),
      tipe: 'pengeluaran',
      kategori,
      deskripsi: keterangan ? `${deskripsi} (${keterangan.trim()})` : deskripsi,
      jumlah: nilai,
      refId: `OPS-${Date.now().toString().slice(-4)}`,
      jenisInput: 'operasional',
    };
    this.data.arusKas.unshift(entry);
    this.save();
    return entry;
  }

  catatKerugian({ bahanId = null, namaItem = '', qty = 0, nilai = 0, keterangan = '' }) {
    let nama = (namaItem || '').trim();
    let satuan = 'unit';

    const rawNilai = String(nilai ?? '').trim();
    let estimasiNilai = rawNilai === '' ? 0 : Math.round(Number(rawNilai));
    if (!Number.isFinite(estimasiNilai) || estimasiNilai < 0) {
      throw new Error('Nilai kerugian tidak valid (tidak boleh negatif).');
    }

    const rawQty = String(qty ?? '').trim();
    const qtyNum = rawQty === '' ? 0 : Number(rawQty);
    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      throw new Error('Jumlah bahan rusak tidak valid (tidak boleh negatif).');
    }
    const jumlahRusak = roundQty(qtyNum);

    let bahan = null;
    if (bahanId) {
      bahan = this.data.stok.find((s) => s.id === Number(bahanId));
      if (!bahan) throw new Error('Bahan yang dipilih tidak ditemukan.');
      nama = nama || bahan.nama;
      satuan = bahan.satuan;
      if (estimasiNilai <= 0 && jumlahRusak > 0) {
        estimasiNilai = Math.round(jumlahRusak * (bahan.hargaBeli || 0));
      }
      const stokTersedia = roundQty(bahan.jumlah);
      if (jumlahRusak > stokTersedia) {
        throw new Error(
          `Jumlah bahan rusak ${jumlahRusak} ${bahan.satuan} melebihi stok ${bahan.nama} (${stokTersedia} ${bahan.satuan}).`
        );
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
      const sesudah = roundQty(sebelum - jumlahRusak);
      bahan.jumlah = sesudah;
      const mutasi = {
        id: nextId(this.data.mutasiStok),
        tanggal,
        bahanId: bahan.id,
        namaBahan: bahan.nama,
        tipe: 'kerugian',
        perubahan: roundQty(sesudah - sebelum),
        stokSebelum: sebelum,
        stokSesudah: sesudah,
        keterangan: record.keterangan,
        refKerugianId: record.id,
      };
      this.data.mutasiStok.unshift(mutasi);
      record.mutasiId = mutasi.id;
    }

    this.save();
    return record;
  }

  hapusArusKas(arusId) {
    const idx = this.data.arusKas.findIndex((a) => Number(a.id) === Number(arusId));
    if (idx < 0) throw new Error('Catatan arus kas tidak ditemukan.');
    const entry = this.data.arusKas[idx];
    const ref = String(entry.refId || '');
    if (ref.startsWith('TRX-') || ref.startsWith('PO-') || ref.startsWith('REF-')) {
      throw new Error(
        `Entri ${ref} berasal otomatis dari modul Kasir/Pembelian/Refund. Hapus atau batalkan dari modul asalnya agar laporan tetap sinkron.`
      );
    }
    this.data.arusKas.splice(idx, 1);
    this.save();
    return entry;
  }

  hapusKerugian(kerugianId) {
    const idx = this.data.kerugian.findIndex((k) => Number(k.id) === Number(kerugianId));
    if (idx < 0) throw new Error('Catatan kerugian tidak ditemukan.');
    const k = this.data.kerugian[idx];
    if (k.bahanId && Number(k.qty) > 0) {
      const bahan = this.data.stok.find((s) => Number(s.id) === Number(k.bahanId));
      if (bahan) {
        const sebelum = roundQty(bahan.jumlah);
        const sesudah = roundQty(sebelum + Number(k.qty));
        bahan.jumlah = sesudah;
        this.data.mutasiStok.unshift({
          id: nextId(this.data.mutasiStok),
          tanggal: new Date().toISOString(),
          bahanId: bahan.id,
          namaBahan: bahan.nama,
          tipe: 'opname',
          perubahan: roundQty(sesudah - sebelum),
          stokSebelum: sebelum,
          stokSesudah: sesudah,
          keterangan: `Pembatalan catatan kerugian: ${k.namaItem}`,
        });
      }
    }
    this.data.kerugian.splice(idx, 1);
    this.save();
    return k;
  }

  // ── Koreksi / Pembatalan entri Keuangan (audit + rollback penuh) ────────────

  _snapshotKeuangan() {
    return JSON.stringify(this.data);
  }

  _pulihkanSnapshotKeuangan(snapshot) {
    if (!snapshot) return;
    try {
      this.data = JSON.parse(snapshot);
      this._emit();
    } catch {
      /* biarkan kondisi yang sudah dipulihkan oleh save() */
    }
  }

  _denganRollbackKeuangan(fn) {
    const snapshot = this._snapshotKeuangan();
    try {
      return fn();
    } catch (err) {
      this._pulihkanSnapshotKeuangan(snapshot);
      throw err;
    }
  }

  _catatAuditKeuangan({ aksi, jenis = '', refId = '', ringkasan = '', alasan = '', sebelum = null, sesudah = null }) {
    if (!Array.isArray(this.data.auditKeuangan)) this.data.auditKeuangan = [];
    this.data.auditKeuangan.unshift({
      id: nextId(this.data.auditKeuangan),
      tanggal: new Date().toISOString(),
      aksi,
      jenis,
      refId,
      ringkasan,
      alasan,
      sebelum,
      sesudah,
    });
    if (this.data.auditKeuangan.length > 200) {
      this.data.auditKeuangan.length = 200;
    }
  }

  _sinkronRefundTransaksi(trx) {
    if (!trx || !trx.kode) return;
    const totalRefund = this.data.arusKas
      .filter(
        (a) =>
          a.tipe === 'pengeluaran' &&
          a.kategori === 'Refund Transaksi' &&
          a.refId === trx.kode
      )
      .reduce((sum, a) => sum + Math.max(0, Math.round(Number(a.jumlah) || 0)), 0);
    const danaMasuk = this._danaMasukTransaksi(trx);
    trx.refundTotal = totalRefund;
    trx.statusRefund =
      totalRefund <= 0 ? 'tidak_ada' : totalRefund >= danaMasuk ? 'penuh' : 'sebagian';
  }

  _riwayatRefundUntukEntri(trx, entry, nominalLama = entry.jumlah) {
    if (!trx || !Array.isArray(trx.refundRiwayat)) return null;
    return (
      trx.refundRiwayat.find((h) => Number(h.entryId) === Number(entry.id)) ||
      trx.refundRiwayat.find(
        (h) =>
          !h.dibatalkan &&
          Number(h.jumlah) === Number(nominalLama) &&
          h.tanggal === entry.tanggal
      ) ||
      null
    );
  }

  /**
   * Koreksi nominal/keterangan entri manual, operasional, atau refund.
   * Saldo kas dan total pemasukan/pengeluaran dihitung ulang dari data yang sama.
   */
  koreksiEntriKas({ id, nominal, keterangan = '', alasan = '' }) {
    const entry = this.data.arusKas.find((a) => a.id === Number(id));
    if (!entry) throw new Error('Entri keuangan tidak ditemukan.');

    const jenis = klasifikasiEntriKeuangan(entry);
    if (!jenis) {
      throw new Error(
        'Entri otomatis dari Kasir/Utang/Supplier tidak dapat dikoreksi di sini. Gunakan Refund Transaksi atau modul asalnya.'
      );
    }

    const alasanClean = validasiAlasanKeuangan(alasan, 'koreksi');
    const keteranganBaru = String(keterangan ?? '').trim();
    if (!keteranganBaru) throw new Error('Keterangan baru wajib diisi.');
    const nominalBaru = bacaNominalKeuangan(nominal, 'Nominal koreksi');
    const nominalLama = Math.max(0, Math.round(Number(entry.jumlah) || 0));

    const efekKas = (tipe, jumlah) => (tipe === 'pemasukan' ? jumlah : -jumlah);
    const saldoSebelum = this.getSaldoKas();
    const saldoSesudah =
      saldoSebelum - efekKas(entry.tipe, nominalLama) + efekKas(entry.tipe, nominalBaru);
    if (saldoSesudah < 0) {
      throw new Error(
        `Koreksi tidak dapat disimpan karena saldo kas akan minus (${formatRp(saldoSesudah)}). Kurangi nominal atau catat pemasukan dulu.`
      );
    }

    let trxTerkait = null;
    if (jenis.key === 'refund') {
      trxTerkait = this.data.transaksi.find((t) => t.kode === entry.refId);
      if (!trxTerkait) {
        throw new Error('Transaksi terkait refund tidak ditemukan. Koreksi dibatalkan demi keamanan.');
      }
      const danaMasuk = this._danaMasukTransaksi(trxTerkait);
      const refundLain = this.data.arusKas
        .filter(
          (a) =>
            a.id !== entry.id &&
            a.tipe === 'pengeluaran' &&
            a.kategori === 'Refund Transaksi' &&
            a.refId === trxTerkait.kode
        )
        .reduce((sum, a) => sum + Math.max(0, Math.round(Number(a.jumlah) || 0)), 0);
      const batasRefund = Math.max(0, danaMasuk - refundLain);
      if (nominalBaru > batasRefund) {
        throw new Error(
          `Nominal refund melebihi sisa dana yang bisa direfund (${formatRp(batasRefund)}).`
        );
      }
    }

    return this._denganRollbackKeuangan(() => {
      const tanggal = new Date().toISOString();
      const deskripsiLama = entry.deskripsi;
      entry.jumlah = nominalBaru;
      entry.deskripsi = keteranganBaru;
      entry.koreksiRiwayat = Array.isArray(entry.koreksiRiwayat) ? entry.koreksiRiwayat : [];
      entry.koreksiRiwayat.push({
        tanggal,
        nominalLama,
        nominalBaru,
        deskripsiLama,
        deskripsiBaru: keteranganBaru,
        alasan: alasanClean,
      });

      if (trxTerkait) {
        const riwayat = this._riwayatRefundUntukEntri(trxTerkait, entry, nominalLama);
        if (riwayat) {
          riwayat.jumlah = nominalBaru;
          riwayat.alasan = keteranganBaru;
          riwayat.dikoreksi = true;
          riwayat.tanggalKoreksi = tanggal;
        }
        this._sinkronRefundTransaksi(trxTerkait);
      }

      this._catatAuditKeuangan({
        aksi: 'koreksi',
        jenis: jenis.label,
        refId: entry.refId || '-',
        ringkasan: `${deskripsiLama} → ${keteranganBaru}`,
        alasan: alasanClean,
        sebelum: { nominal: nominalLama, saldoKas: saldoSebelum },
        sesudah: { nominal: nominalBaru, saldoKas: saldoSesudah },
      });

      this.save();
      return { entry, jenis: jenis.key, saldoSebelum, saldoSesudah };
    });
  }

  /** Batalkan (tarik) entri kas manual/operasional/refund beserta efek saldonya. */
  batalkanEntriKas({ id, alasan = '' }) {
    const entry = this.data.arusKas.find((a) => a.id === Number(id));
    if (!entry) throw new Error('Entri keuangan tidak ditemukan.');

    const jenis = klasifikasiEntriKeuangan(entry);
    if (!jenis) {
      throw new Error(
        'Entri otomatis dari Kasir/Utang/Supplier tidak dapat dibatalkan di sini. Gunakan Refund Transaksi atau modul asalnya.'
      );
    }

    const alasanClean = validasiAlasanKeuangan(alasan, 'pembatalan');
    const nominal = Math.max(0, Math.round(Number(entry.jumlah) || 0));
    const efekKas = entry.tipe === 'pemasukan' ? nominal : -nominal;
    const saldoSebelum = this.getSaldoKas();
    const saldoSesudah = saldoSebelum - efekKas;
    if (saldoSesudah < 0) {
      throw new Error(
        `Entri tidak dapat dibatalkan karena saldo kas akan minus (${formatRp(saldoSesudah)}). Catat pemasukan pengganti atau koreksi nominalnya saja.`
      );
    }

    const entriSnapshot = { ...entry };
    return this._denganRollbackKeuangan(() => {
      const tanggal = new Date().toISOString();
      let trxTerkait = null;

      if (jenis.key === 'refund') {
        trxTerkait = this.data.transaksi.find((t) => t.kode === entry.refId);
        if (!trxTerkait) {
          throw new Error(
            'Transaksi terkait refund tidak ditemukan. Pembatalan dibatalkan demi keamanan.'
          );
        }
        const riwayat = this._riwayatRefundUntukEntri(trxTerkait, entry, nominal);
        if (riwayat) {
          riwayat.dibatalkan = true;
          riwayat.tanggalBatal = tanggal;
          riwayat.alasanBatal = alasanClean;
        }
      }

      const idx = this.data.arusKas.findIndex((a) => a.id === entry.id);
      if (idx < 0) throw new Error('Entri keuangan sudah tidak ada.');
      this.data.arusKas.splice(idx, 1);
      if (trxTerkait) this._sinkronRefundTransaksi(trxTerkait);

      this._catatAuditKeuangan({
        aksi: 'pembatalan',
        jenis: jenis.label,
        refId: entriSnapshot.refId || '-',
        ringkasan: entriSnapshot.deskripsi,
        alasan: alasanClean,
        sebelum: { nominal, saldoKas: saldoSebelum },
        sesudah: { nominal: 0, saldoKas: saldoSesudah },
      });

      this.save();
      return { entri: entriSnapshot, jenis: jenis.key, saldoSebelum, saldoSesudah };
    });
  }

  /** Koreksi nilai/keterangan catatan kerugian tanpa mengubah stok. */
  koreksiKerugian({ id, nilai, keterangan = '', alasan = '' }) {
    const record = this.data.kerugian.find((k) => k.id === Number(id));
    if (!record) throw new Error('Catatan kerugian tidak ditemukan.');

    const alasanClean = validasiAlasanKeuangan(alasan, 'koreksi');
    const nilaiBaru = bacaNominalKeuangan(nilai, 'Nilai kerugian');
    const keteranganBaru = String(keterangan ?? '').trim();
    if (!keteranganBaru) throw new Error('Keterangan kerugian wajib diisi.');

    return this._denganRollbackKeuangan(() => {
      const tanggal = new Date().toISOString();
      const nilaiLama = Math.max(0, Math.round(Number(record.nilai) || 0));
      const keteranganLama = record.keterangan;
      record.nilai = nilaiBaru;
      record.keterangan = keteranganBaru;
      record.koreksiRiwayat = Array.isArray(record.koreksiRiwayat) ? record.koreksiRiwayat : [];
      record.koreksiRiwayat.push({
        tanggal,
        nilaiLama,
        nilaiBaru,
        keteranganLama,
        keteranganBaru,
        alasan: alasanClean,
      });

      this._catatAuditKeuangan({
        aksi: 'koreksi',
        jenis: 'Catatan Kerugian',
        refId: `RUG-${record.id}`,
        ringkasan: `${keteranganLama} → ${keteranganBaru}`,
        alasan: alasanClean,
        sebelum: { nominal: nilaiLama },
        sesudah: { nominal: nilaiBaru },
      });

      this.save();
      return record;
    });
  }

  /** Batalkan catatan kerugian dan kembalikan stok bila terkait bahan rusak. */
  batalkanKerugian({ id, alasan = '' }) {
    const record = this.data.kerugian.find((k) => k.id === Number(id));
    if (!record) throw new Error('Catatan kerugian tidak ditemukan.');

    const alasanClean = validasiAlasanKeuangan(alasan, 'pembatalan');
    const recordSnapshot = { ...record };

    return this._denganRollbackKeuangan(() => {
      const tanggal = new Date().toISOString();
      let stokDikembalikan = null;

      const mutasiTerkait =
        this.data.mutasiStok.find((m) => Number(m.id) === Number(record.mutasiId)) ||
        this.data.mutasiStok.find((m) => Number(m.refKerugianId) === Number(record.id)) ||
        this.data.mutasiStok.find(
          (m) =>
            m.tipe === 'kerugian' &&
            Number(m.bahanId) === Number(record.bahanId) &&
            Math.abs(Number(m.perubahan) + Number(record.qty)) < 0.001 &&
            m.tanggal === record.tanggal
        );

      const sudahDikembalikan = this.data.mutasiStok.some(
        (m) => m.tipe === 'koreksi_kerugian' && Number(m.refKerugianId) === Number(record.id)
      );

      if (mutasiTerkait && !sudahDikembalikan) {
        const bahan = this.data.stok.find((s) => s.id === Number(record.bahanId));
        if (bahan) {
          const qtyKembali = roundQty(
            Math.abs(Number(mutasiTerkait.perubahan) || Number(record.qty) || 0)
          );
          if (qtyKembali > 0) {
            const stokSebelum = roundQty(bahan.jumlah);
            const stokSesudah = roundQty(stokSebelum + qtyKembali);
            bahan.jumlah = stokSesudah;
            this.data.mutasiStok.unshift({
              id: nextId(this.data.mutasiStok),
              tanggal,
              bahanId: bahan.id,
              namaBahan: bahan.nama,
              tipe: 'koreksi_kerugian',
              perubahan: roundQty(stokSesudah - stokSebelum),
              stokSebelum,
              stokSesudah,
              keterangan: `Pembatalan catatan kerugian: ${record.namaItem}`,
              refKerugianId: record.id,
            });
            stokDikembalikan = {
              bahan: bahan.nama,
              qty: roundQty(stokSesudah - stokSebelum),
              satuan: bahan.satuan,
            };
          }
        }
      }

      this.data.kerugian = this.data.kerugian.filter((k) => k.id !== record.id);

      this._catatAuditKeuangan({
        aksi: 'pembatalan',
        jenis: 'Catatan Kerugian',
        refId: `RUG-${record.id}`,
        ringkasan: `${record.namaItem} - ${formatRp(record.nilai)}`,
        alasan: alasanClean,
        sebelum: { nominal: record.nilai, stokDikembalikan: null },
        sesudah: { nominal: 0, stokDikembalikan },
      });

      this.save();
      return { record: recordSnapshot, stokDikembalikan };
    });
  }

  // ── Autentikasi, Sesi & Hak Akses (Karyawan & Pemilik) ─────────────────────

  // Jadwal akses: Pemilik bebas kapan saja, karyawan hanya jam kerja.
  JAM_KERJA_AWAL = 9;
  JAM_KERJA_AKHIR = 22; // Akses berhenti tepat pada pukul 22.00
  LABEL_JAM_KERJA = '09.00–22.00';

  cekAksesWaktu(akun, now = new Date()) {
    if (akun?.role === 'pemilik') return { diizinkan: true, alasan: '' };
    const jam = Number(now.getHours()) + Number(now.getMinutes()) / 60;
    if (jam >= this.JAM_KERJA_AWAL && jam < this.JAM_KERJA_AKHIR) {
      return { diizinkan: true, alasan: '' };
    }
    return {
      diizinkan: false,
      alasan: `Karyawan hanya dapat mengakses website pada jam kerja ${this.LABEL_JAM_KERJA}. Silakan masuk kembali pada jam kerja.`,
    };
  }

  _buatTokenSesi() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `kn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }

  _hitungSigSesi(akun, token) {
    return hashPasswordLocal(`${akun.id}|${akun.username}|${akun.passwordHash}|${token}`);
  }

  getSession() {
    try {
      // Hapus sisa sesi localStorage lama agar setiap buka web baru wajib lewat halaman login.
      try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* abaikan */ }
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.token || !parsed.akunId || !['pemilik', 'karyawan'].includes(parsed.role)) {
        this.clearSession();
        return null;
      }
      if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) {
        this.clearSession();
        return null;
      }

      const akun = (this.data?.akun || []).find((a) => Number(a.id) === Number(parsed.akunId));
      if (!akun || !akun.aktif) {
        this.clearSession();
        return null;
      }

      const expectedRole = akun.role === 'pemilik' ? 'pemilik' : 'karyawan';
      const expectedSig = this._hitungSigSesi(akun, parsed.token);
      if (parsed.role !== expectedRole || parsed.authSig !== expectedSig) {
        this.clearSession();
        return null;
      }

      // Karyawan hanya boleh memakai sesi di dalam jam kerja.
      if (!this.cekAksesWaktu(akun, new Date()).diizinkan) {
        this.clearSession();
        return null;
      }

      return {
        ...parsed,
        nama: akun.nama,
        username: akun.username,
        role: expectedRole,
        jabatan: akun.jabatan,
        shift: akun.shift,
      };
    } catch {
      this.clearSession();
      return null;
    }
  }

  saveSession(session) {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* abaikan */ }
    return session;
  }

  clearSession() {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* abaikan */ }
  }

  hasPin(role) {
    const kem = this.data?.pengaturan?.keamanan || {};
    return role === 'pemilik' ? Boolean(kem.pinPemilikHash) : Boolean(kem.pinKaryawanHash);
  }

  login({ username = '', password = '' }) {
    const userBersih = String(username || '').trim().toLowerCase();
    if (!userBersih || !String(password || '').trim()) {
      throw new Error('Username dan kata sandi wajib diisi.');
    }

    const akun = (this.data.akun || []).find(
      (a) => a.aktif && String(a.username || '').toLowerCase() === userBersih
    );
    if (!akun || hashPasswordLocal(password) !== akun.passwordHash) {
      throw new Error('Username atau kata sandi tidak sesuai.');
    }

    const aksesWaktu = this.cekAksesWaktu(akun, new Date());
    if (!aksesWaktu.diizinkan) {
      throw new Error(aksesWaktu.alasan);
    }

    const token = this._buatTokenSesi();
    const now = Date.now();
    const session = {
      token,
      authSig: this._hitungSigSesi(akun, token),
      akunId: akun.id,
      username: akun.username,
      nama: akun.nama,
      role: akun.role === 'pemilik' ? 'pemilik' : 'karyawan',
      jabatan: akun.jabatan,
      shift: akun.shift,
      loginAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
    return this.saveSession(session);
  }

  ubahPasswordAkun({ akunId, passwordLama, passwordBaru, konfirmasiPassword }) {
    const akun = (this.data.akun || []).find((a) => a.id === Number(akunId));
    if (!akun) throw new Error('Akun tidak ditemukan.');
    if (hashPasswordLocal(passwordLama) !== akun.passwordHash) {
      throw new Error('Kata sandi lama tidak sesuai.');
    }
    return this.simpanPasswordAkun(akun, passwordBaru, konfirmasiPassword);
  }

  simpanPasswordAkun(akun, passwordBaru, konfirmasiPassword) {
    const p1 = String(passwordBaru || '');
    const p2 = String(konfirmasiPassword || '');
    if (p1.trim().length < 4 || p1.trim().length > 32) {
      throw new Error('Kata sandi harus terdiri dari 4 sampai 32 karakter.');
    }
    if (p1 !== p2) throw new Error('Konfirmasi kata sandi tidak cocok.');
    akun.passwordHash = hashPasswordLocal(p1);
    this.save();

    // Perbarui authSig sesi aktif bila pengguna mengubah sandinya sendiri
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && Number(parsed.akunId) === Number(akun.id) && parsed.token) {
        parsed.authSig = this._hitungSigSesi(akun, parsed.token);
        this.saveSession(parsed);
      }
    } catch {
      /* abaikan bila gagal perbarui token lokal */
    }

    return akun;
  }

  canAccessView(role, viewName) {
    if (role === 'pemilik') return true;
    const akses = this.data?.pengaturan?.aksesKaryawan || {};
    if (['dashboard', 'kasir', 'utang', 'dapur', 'stok', 'pengaturan'].includes(viewName)) {
      return true;
    }
    if (viewName === 'scm') return Boolean(akses.izinkanScm);
    if (viewName === 'keuangan') return Boolean(akses.izinkanKeuangan);
    if (viewName === 'laporan') return Boolean(akses.izinkanLaporan);
    return false;
  }

  getPermissionsForRole(role) {
    if (role === 'pemilik') {
      return {
        isPemilik: true,
        scm: true,
        keuangan: true,
        laporan: true,
        editMenu: true,
        hapusStok: true,
        lihatLabaDashboard: true,
        kelolaPengaturan: true,
      };
    }
    const akses = this.data?.pengaturan?.aksesKaryawan || {};
    return {
      isPemilik: false,
      scm: Boolean(akses.izinkanScm),
      keuangan: Boolean(akses.izinkanKeuangan),
      laporan: Boolean(akses.izinkanLaporan),
      editMenu: Boolean(akses.izinkanEditMenu),
      hapusStok: Boolean(akses.izinkanHapusStok),
      lihatLabaDashboard: Boolean(akses.izinkanLihatLabaDashboard),
      kelolaPengaturan: false,
    };
  }

  // ── Pengaturan Sistem & Akun ───────────────────────────────────────────────

  updatePengaturanSection(section, updates) {
    if (!['profil', 'struk', 'operasional', 'aksesKaryawan', 'keamanan'].includes(section)) {
      throw new Error('Bagian pengaturan tidak dikenali.');
    }

    if (section === 'profil') {
      const namaKedai = String(updates.namaKedai ?? '').trim();
      if (!namaKedai) throw new Error('Nama kedai wajib diisi.');
      this.data.pengaturan.profil = {
        ...this.data.pengaturan.profil,
        namaKedai,
        tagline: String(updates.tagline ?? '').trim() || 'Sistem Operasional Terintegrasi',
        alamat: String(updates.alamat ?? '').trim() || '-',
        kontak: String(updates.kontak ?? '').trim() || '-',
        jamBuka: String(updates.jamBuka ?? '').trim() || '09:00 – 21:00 WIB',
        fotoProfil: updates.fotoProfil !== undefined ? updates.fotoProfil : (this.data.pengaturan.profil.fotoProfil || ''),
      };
      this.data.meta.namaKedai = namaKedai;
    } else if (section === 'struk') {
      this.data.pengaturan.struk = {
        ...this.data.pengaturan.struk,
        headerCatatan: String(updates.headerCatatan ?? '').trim() || 'Struk Transaksi Operasional',
        footerCatatan: String(updates.footerCatatan ?? '').trim() || 'Terima kasih!',
        tampilkanKasir: Boolean(updates.tampilkanKasir),
        tampilkanPelanggan: Boolean(updates.tampilkanPelanggan),
        autoBukaStruk: Boolean(updates.autoBukaStruk),
      };
    } else if (section === 'operasional') {
      const saldoRaw = updates.saldoAwalKas;
      const saldoAwal = Number(saldoRaw);
      if (saldoRaw !== undefined && (!Number.isFinite(saldoAwal) || saldoAwal < 0)) {
        throw new Error('Saldo awal kas harus berupa angka 0 atau lebih.');
      }
      const minRaw = updates.batasMinDefault;
      const minDef = Number(minRaw);
      if (minRaw !== undefined && (!Number.isFinite(minDef) || minDef < 0)) {
        throw new Error('Batas minimum stok default tidak boleh negatif.');
      }
      this.data.pengaturan.operasional = {
        ...this.data.pengaturan.operasional,
        saldoAwalKas:
          saldoRaw !== undefined ? Math.round(saldoAwal) : this.data.pengaturan.operasional.saldoAwalKas,
        batasMinDefault:
          minRaw !== undefined ? roundQty(minDef) : this.data.pengaturan.operasional.batasMinDefault,
        peringatanStokToast:
          updates.peringatanStokToast !== undefined
            ? Boolean(updates.peringatanStokToast)
            : this.data.pengaturan.operasional.peringatanStokToast,
        tampilkanTipsCuaca:
          updates.tampilkanTipsCuaca !== undefined
            ? Boolean(updates.tampilkanTipsCuaca)
            : this.data.pengaturan.operasional.tampilkanTipsCuaca,
        modeTampilan: ['nyaman', 'padat'].includes(updates.modeTampilan)
          ? updates.modeTampilan
          : this.data.pengaturan.operasional.modeTampilan,
      };
      this.data.meta.saldoAwalKas = this.data.pengaturan.operasional.saldoAwalKas;
    } else if (section === 'aksesKaryawan') {
      this.data.pengaturan.aksesKaryawan = {
        izinkanScm: Boolean(updates.izinkanScm),
        izinkanKeuangan: Boolean(updates.izinkanKeuangan),
        izinkanLaporan: Boolean(updates.izinkanLaporan),
        izinkanEditMenu: Boolean(updates.izinkanEditMenu),
        izinkanHapusStok: Boolean(updates.izinkanHapusStok),
        izinkanLihatLabaDashboard: Boolean(updates.izinkanLihatLabaDashboard),
      };
    } else if (section === 'keamanan') {
      this.data.pengaturan.keamanan = {
        ...this.data.pengaturan.keamanan,
        wajibLogin: Boolean(updates.wajibLogin),
      };
    }

    this.save();
    return this.data.pengaturan;
  }

  // ── Pengaturan Pembayaran: QRIS & Rekening Bank ────────────────────────────

  getPembayaranConfig() {
    const cfg = this.data?.pengaturan?.pembayaran || {};
    return {
      qris: normalizeQrisConfig(cfg.qris),
      rekening: normalizeRekeningList(cfg.rekening),
    };
  }

  getQrisToko() {
    return this.getPembayaranConfig().qris;
  }

  getDaftarRekening() {
    return this.getPembayaranConfig().rekening;
  }

  getRekeningUtama() {
    const list = this.getDaftarRekening();
    return list.find((r) => r.utama) || list[0] || null;
  }

  _pastikanPembayaran() {
    if (!this.data.pengaturan.pembayaran || typeof this.data.pengaturan.pembayaran !== 'object') {
      this.data.pengaturan.pembayaran = {
        qris: normalizeQrisConfig(null),
        rekening: [],
      };
    }
    return this.data.pengaturan.pembayaran;
  }

  _validasiRekening({ namaBank, nomorRekening, namaPemilik } = {}) {
    const bank = String(namaBank ?? '').trim();
    const nomor = String(nomorRekening ?? '').replace(/\s+/g, ' ').trim();
    const pemilik = String(namaPemilik ?? '').trim();
    if (!bank) throw new Error('Nama bank wajib diisi.');
    if (!/^[0-9A-Za-z.\- ]{4,40}$/.test(nomor)) {
      throw new Error('Nomor rekening wajib diisi (4–40 karakter angka/huruf).');
    }
    if (!pemilik) throw new Error('Nama pemilik rekening wajib diisi.');
    return {
      namaBank: bank.slice(0, 60),
      nomorRekening: nomor.slice(0, 40),
      namaPemilik: pemilik.slice(0, 80),
    };
  }

  simpanQris({ dataUrl, namaFile = '' } = {}) {
    const clean = String(dataUrl ?? '').trim();
    if (!isValidQrisImageSource(clean)) {
      throw new Error('Format gambar QRIS harus JPG, JPEG, PNG, atau WebP.');
    }
    // Batas aman agar kuota localStorage (umumnya 5 MB) tidak habis bila memakai Data URL lokal.
    if (clean.startsWith('data:') && clean.length > 3_200_000) {
      throw new Error('Ukuran gambar QRIS terlalu besar. Gunakan gambar di bawah 2 MB.');
    }
    const cfg = this._pastikanPembayaran();
    const prevUrl = cfg.qris?.dataUrl || '';
    cfg.qris = {
      dataUrl: clean,
      namaFile: String(namaFile ?? '').trim().slice(0, 160),
      diunggahPada: new Date().toISOString(),
    };
    this.save();
    if (prevUrl && prevUrl !== clean) {
      this.deleteRemoteImage(prevUrl);
    }
    return cfg.qris;
  }

  hapusQris() {
    const cfg = this._pastikanPembayaran();
    const prevUrl = cfg.qris?.dataUrl || '';
    cfg.qris = normalizeQrisConfig(null);
    this.save();
    if (prevUrl) {
      this.deleteRemoteImage(prevUrl);
    }
    return cfg.qris;
  }

  tambahRekening({ namaBank, nomorRekening, namaPemilik, utama = false } = {}) {
    const cfg = this._pastikanPembayaran();
    const list = normalizeRekeningList(cfg.rekening);
    const clean = this._validasiRekening({ namaBank, nomorRekening, namaPemilik });
    const record = {
      id: nextId(list),
      ...clean,
      utama: list.length === 0 ? true : Boolean(utama),
    };
    if (record.utama) list.forEach((r) => { r.utama = false; });
    list.push(record);
    cfg.rekening = list;
    this.save();
    return record;
  }

  updateRekening(rekeningId, { namaBank, nomorRekening, namaPemilik, utama } = {}) {
    const cfg = this._pastikanPembayaran();
    const list = normalizeRekeningList(cfg.rekening);
    const idx = list.findIndex((r) => r.id === Number(rekeningId));
    if (idx < 0) throw new Error('Rekening bank tidak ditemukan.');
    const clean = this._validasiRekening({ namaBank, nomorRekening, namaPemilik });
    const record = {
      ...list[idx],
      ...clean,
      utama: utama !== undefined ? Boolean(utama) : list[idx].utama,
    };
    if (record.utama) list.forEach((r) => { r.utama = false; });
    list[idx] = record;
    if (list.length > 0 && !list.some((r) => r.utama)) list[0].utama = true;
    cfg.rekening = list;
    this.save();
    return list[idx];
  }

  hapusRekening(rekeningId) {
    const cfg = this._pastikanPembayaran();
    const list = normalizeRekeningList(cfg.rekening);
    const target = list.find((r) => r.id === Number(rekeningId));
    if (!target) throw new Error('Rekening bank tidak ditemukan.');
    const sisa = list.filter((r) => r.id !== target.id);
    if (target.utama && sisa.length > 0) sisa[0].utama = true;
    cfg.rekening = sisa;
    this.save();
    return sisa;
  }

  setRekeningUtama(rekeningId) {
    const cfg = this._pastikanPembayaran();
    const list = normalizeRekeningList(cfg.rekening);
    const target = list.find((r) => r.id === Number(rekeningId));
    if (!target) throw new Error('Rekening bank tidak ditemukan.');
    list.forEach((r) => { r.utama = r.id === target.id; });
    cfg.rekening = list;
    this.save();
    return list.find((r) => r.utama);
  }

  terapkanBatasMinDefaultKeSemua() {
    const defMin = roundQty(this.data.pengaturan?.operasional?.batasMinDefault ?? 3);
    this.data.stok.forEach((s) => {
      s.minStok = defMin;
    });
    this.save();
    return defMin;
  }

  setRolePin(role, { pinBaru = '', konfirmasiPin = '', nonaktifkan = false }) {
    const cleanRole = role === 'pemilik' ? 'pemilik' : 'karyawan';
    const key = cleanRole === 'pemilik' ? 'pinPemilikHash' : 'pinKaryawanHash';

    if (nonaktifkan) {
      this.data.pengaturan.keamanan[key] = '';
      this.save();
      return { role: cleanRole, aktif: false };
    }

    const p1 = String(pinBaru || '').trim();
    const p2 = String(konfirmasiPin || '').trim();
    if (p1.length < 4 || p1.length > 12) {
      throw new Error('PIN akses harus terdiri dari 4 sampai 12 karakter.');
    }
    if (p1 !== p2) {
      throw new Error('Konfirmasi PIN tidak cocok.');
    }

    this.data.pengaturan.keamanan[key] = hashPinLocal(p1);
    this.save();
    return { role: cleanRole, aktif: true };
  }

  simpanAkun({ id = null, nama, username = '', role = 'karyawan', jabatan = '', shift = '', aktif = true, password = '' }) {
    const namaBersih = String(nama || '').trim();
    if (!namaBersih) throw new Error('Nama akun wajib diisi.');

    const cleanRole = role === 'pemilik' ? 'pemilik' : 'karyawan';
    const userBersih =
      String(username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') ||
      namaBersih.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 18);
    const jabBersih =
      String(jabatan || '').trim() || (cleanRole === 'pemilik' ? 'Pemilik Usaha' : 'Staf Operasional');
    const shiftBersih = String(shift || '').trim() || 'Reguler';
    const statusAktif = Boolean(aktif);

    if (id) {
      const target = this.data.akun.find((a) => a.id === Number(id));
      if (!target) throw new Error('Akun tidak ditemukan.');

      const akanNonaktifPemilik = target.role === 'pemilik' && (cleanRole !== 'pemilik' || !statusAktif);
      if (akanNonaktifPemilik) {
        const pemilikAktifLain = this.data.akun.filter(
          (a) => a.id !== target.id && a.role === 'pemilik' && a.aktif
        );
        if (pemilikAktifLain.length === 0) {
          throw new Error('Minimal harus ada 1 akun Pemilik yang aktif.');
        }
      }

      target.nama = namaBersih;
      target.username = userBersih;
      target.role = cleanRole;
      target.jabatan = jabBersih;
      target.shift = shiftBersih;
      target.aktif = statusAktif;
      if (String(password || '').trim()) {
        this.simpanPasswordAkun(target, password, password);
      }
      this.save();
      return target;
    }

    if (!String(password || '').trim()) {
      throw new Error('Kata sandi wajib diisi untuk akun baru.');
    }
    const created = {
      id: nextId(this.data.akun),
      nama: namaBersih,
      username: userBersih,
      role: cleanRole,
      jabatan: jabBersih,
      shift: shiftBersih,
      aktif: statusAktif,
      passwordHash: '',
    };
    this.simpanPasswordAkun(created, password, password);
    this.data.akun.push(created);
    this.save();
    return created;
  }

  hapusAkun(id) {
    const target = this.data.akun.find((a) => a.id === Number(id));
    if (!target) throw new Error('Akun tidak ditemukan.');
    if (target.role === 'pemilik') {
      const pemilikAktifLain = this.data.akun.filter(
        (a) => a.id !== target.id && a.role === 'pemilik' && a.aktif
      );
      if (pemilikAktifLain.length === 0) {
        throw new Error('Akun Pemilik terakhir tidak dapat dihapus.');
      }
    }
    this.data.akun = this.data.akun.filter((a) => a.id !== Number(id));
    this.save();
    return target;
  }

  exportBackupJson() {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'Kedai Ndrojos SIM',
        data: this.data,
      },
      null,
      2
    );
  }

  importBackupJson(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error('File backup bukan format JSON yang valid.');
    }
    const payload = parsed && parsed.data ? parsed.data : parsed;
    if (!payload || !Array.isArray(payload.menu) || !Array.isArray(payload.stok)) {
      throw new Error('Struktur data backup tidak sesuai dengan skema Kedai Ndrojos.');
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    this.load();
    this.save();
    return this.data;
  }
}

export const Store = new KedaiStore();
