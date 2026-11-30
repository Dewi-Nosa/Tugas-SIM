/**
 * Cloudflare Pages Advanced Mode Worker (_worker.js)
 * Menghubungkan SIM Kedai Ndrojos ke Cloudflare D1 (binding: env.DB)
 * serta upload gambar ke Supabase Object Storage.
 * Mendukung Dashboard Upload Assets maupun Wrangler/Git Pages.
 */

const MAX_PARAMS_PER_STMT = 90;
const DEFAULT_SUPABASE_URL = 'https://ihlxnhqimskuyxexajmz.supabase.co';
const DEFAULT_SUPABASE_BUCKET = 'kedai-ndrojos-object';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

function getSupabaseConfig(env) {
  const url = String(env.SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, '');
  const bucket = String(env.SUPABASE_BUCKET || DEFAULT_SUPABASE_BUCKET).trim();
  const serviceKey = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return {
    url,
    bucket,
    serviceKey,
    configured: Boolean(url && bucket && serviceKey),
  };
}

function sanitizeSegment(input, fallback = 'file', maxLen = 48) {
  const cleaned = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
  return cleaned || fallback;
}

function detectImageFormat(file) {
  const rawMime = String(file?.type || '').toLowerCase().split(';')[0].trim();
  if (ALLOWED_IMAGE_MIME[rawMime]) {
    return { mime: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime, ext: ALLOWED_IMAGE_MIME[rawMime] };
  }
  const name = String(file?.name || '').toLowerCase();
  if (name.endsWith('.png')) return { mime: 'image/png', ext: 'png' };
  if (name.endsWith('.webp')) return { mime: 'image/webp', ext: 'webp' };
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return { mime: 'image/jpeg', ext: 'jpg' };
  return null;
}

function extractSupabaseObjectPath(urlOrPath, storage) {
  const raw = String(urlOrPath || '').trim();
  if (!raw) return '';
  const publicPrefix = `${storage.url}/storage/v1/object/public/${encodeURIComponent(storage.bucket)}/`;
  const plainPrefix = `${storage.url}/storage/v1/object/public/${storage.bucket}/`;
  let path = raw;
  if (raw.startsWith(publicPrefix)) path = decodeURIComponent(raw.slice(publicPrefix.length));
  else if (raw.startsWith(plainPrefix)) path = decodeURIComponent(raw.slice(plainPrefix.length));
  else if (/^https?:\/\//i.test(raw)) return '';
  const safePath = path.replace(/^\/+/, '');
  return /^(menu|qris|umum)\/[a-z0-9._-]+$/i.test(safePath) ? safePath : '';
}

async function handleUploadImage(request, env) {
  const storage = getSupabaseConfig(env);
  if (!storage.configured) {
    return jsonResponse(
      { ok: false, error: 'Supabase Storage belum dikonfigurasi (SUPABASE_SERVICE_ROLE_KEY belum diisi).' },
      503
    );
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return jsonResponse({ ok: false, error: 'Gunakan multipart/form-data untuk unggah file.' }, 400);
  }

  const formData = await request.formData();
  const file = formData.get('file');
  if (!file || typeof file.arrayBuffer !== 'function') {
    return jsonResponse({ ok: false, error: 'Field file gambar tidak ditemukan.' }, 400);
  }

  const format = detectImageFormat(file);
  if (!format) {
    return jsonResponse({ ok: false, error: 'Format gambar harus JPG, JPEG, PNG, atau WebP.' }, 400);
  }

  if (!file.size || file.size > MAX_UPLOAD_BYTES) {
    return jsonResponse({ ok: false, error: 'Ukuran gambar maksimal 2 MB.' }, 400);
  }

  const rawFolder = String(formData.get('folder') || 'umum').toLowerCase();
  const folder = ['menu', 'qris', 'umum'].includes(rawFolder) ? rawFolder : 'umum';
  const origName = String(file.name || 'gambar').replace(/\.[^.]+$/, '');
  const slug = sanitizeSegment(origName, 'gambar', 36);
  const rand = crypto.randomUUID().slice(0, 8);
  const objectPath = `${folder}/${Date.now()}-${rand}-${slug}.${format.ext}`;
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  const uploadUrl = `${storage.url}/storage/v1/object/${encodeURIComponent(storage.bucket)}/${encodedPath}`;

  const buffer = await file.arrayBuffer();
  const upstream = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${storage.serviceKey}`,
      apikey: storage.serviceKey,
      'Content-Type': format.mime,
      'x-upsert': 'true',
      'cache-control': '31536000',
    },
    body: buffer,
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    let errMsg = `Gagal mengunggah ke Supabase Storage (HTTP ${upstream.status}).`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.message || parsed?.error) {
        errMsg = `Supabase Storage: ${parsed.message || parsed.error}`;
      }
    } catch {
      if (errText) errMsg = `Supabase Storage: ${errText.slice(0, 180)}`;
    }
    return jsonResponse({ ok: false, error: errMsg }, 502);
  }

  const publicUrl = `${storage.url}/storage/v1/object/public/${encodeURIComponent(storage.bucket)}/${encodedPath}`;
  return jsonResponse({
    ok: true,
    url: publicUrl,
    path: objectPath,
    bucket: storage.bucket,
  });
}

async function handleDeleteImage(request, env) {
  const storage = getSupabaseConfig(env);
  if (!storage.configured) {
    return jsonResponse({ ok: false, error: 'Supabase Storage belum dikonfigurasi.' }, 503);
  }
  const body = await request.json().catch(() => ({}));
  const objectPath = extractSupabaseObjectPath(body?.path || body?.url, storage);
  if (!objectPath) {
    return jsonResponse({ ok: true, deleted: false, skipped: true });
  }
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  const deleteUrl = `${storage.url}/storage/v1/object/${encodeURIComponent(storage.bucket)}/${encodedPath}`;
  const upstream = await fetch(deleteUrl, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${storage.serviceKey}`,
      apikey: storage.serviceKey,
    },
  });
  return jsonResponse({ ok: true, deleted: upstream.ok, path: objectPath });
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function parseJsonSafe(str, fallback) {
  if (typeof str !== 'string' || !str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function buildBatchInserts(db, table, columns, rows, rowMapper) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const maxRowsPerChunk = Math.max(1, Math.floor(MAX_PARAMS_PER_STMT / columns.length));
  const stmts = [];
  const placeholdersRow = `(${columns.map(() => '?').join(', ')})`;

  for (let i = 0; i < rows.length; i += maxRowsPerChunk) {
    const chunk = rows.slice(i, i + maxRowsPerChunk);
    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${chunk.map(() => placeholdersRow).join(', ')}`;
    const params = [];
    for (const row of chunk) {
      params.push(...rowMapper(row));
    }
    stmts.push(db.prepare(sql).bind(...params));
  }
  return stmts;
}

async function readAllState(db) {
  const [
    metaRes,
    pengaturanRes,
    akunRes,
    menuRes,
    stokRes,
    pemasokRes,
    pelangganRes,
    transaksiRes,
    utangRes,
    pembelianRes,
    arusKasRes,
    kerugianRes,
    mutasiRes,
  ] = await db.batch([
    db.prepare('SELECT key, value FROM app_meta'),
    db.prepare('SELECT section, data_json FROM pengaturan'),
    db.prepare('SELECT id, nama, username, role, jabatan, shift, aktif, password_hash FROM akun ORDER BY id ASC'),
    db.prepare('SELECT id, nama, harga, emoji, kategori, jenis, foto, stok_bahan_json FROM menu ORDER BY id ASC'),
    db.prepare('SELECT id, nama, satuan, jumlah, min_stok, harga_beli, pemakaian_per_porsi FROM stok ORDER BY id ASC'),
    db.prepare('SELECT id, nama, pic, kontak, jam_operasional, alamat, layanan_antar, syarat_antar, estimasi_kirim, catatan_kontak, rating, daftar_harga_json FROM pemasok ORDER BY id ASC'),
    db.prepare('SELECT id, nama, no_hp, catatan FROM pelanggan ORDER BY id ASC'),
    db.prepare('SELECT id, kode, tanggal, nama_pelanggan, no_hp, catatan, items_json, total, bayar, kembalian, status_dapur, status_bayar, metode_bayar, stok_dipotong, refund_total, refund_riwayat_json, extra_json FROM transaksi ORDER BY id DESC'),
    db.prepare('SELECT id, trx_id, kode_trx, pelanggan, no_hp, rincian_barang, jumlah, dibayar, sisa, tanggal, catatan, lunas, tanggal_lunas, riwayat_bayar_json FROM utang ORDER BY id DESC'),
    db.prepare('SELECT id, kode, tanggal, pemasok_id, nama_pemasok, layanan_antar, items_json, total, catatan FROM pembelian ORDER BY id DESC'),
    db.prepare('SELECT id, tanggal, tipe, kategori, deskripsi, jumlah, ref_id FROM arus_kas ORDER BY id DESC'),
    db.prepare('SELECT id, tanggal, bahan_id, nama_item, qty, satuan, nilai, keterangan FROM kerugian ORDER BY id DESC'),
    db.prepare('SELECT id, tanggal, bahan_id, nama_bahan, tipe, perubahan, stok_sebelum, stok_sesudah, keterangan FROM mutasi_stok ORDER BY id DESC'),
  ]);

  const metaMap = new Map((metaRes.results || []).map((r) => [r.key, r.value]));
  if (metaMap.get('initialized') !== '1') {
    return { initialized: false, data: null };
  }

  const meta = {
    namaKedai: metaMap.get('namaKedai') || 'Kedai Ndrojos',
    versi: metaMap.get('versi') || '2.2.0',
    lastStrukNo: Number(metaMap.get('lastStrukNo')) || 0,
    saldoAwalKas: Number(metaMap.get('saldoAwalKas')) || 500000,
  };

  const pengaturan = {};
  for (const row of pengaturanRes.results || []) {
    pengaturan[row.section] = parseJsonSafe(row.data_json, {});
  }

  const akun = (akunRes.results || []).map((r) => ({
    id: r.id,
    nama: r.nama,
    username: r.username,
    role: r.role,
    jabatan: r.jabatan || '',
    shift: r.shift || '',
    aktif: Boolean(r.aktif),
    passwordHash: r.password_hash || '',
  }));

  const menu = (menuRes.results || []).map((r) => ({
    id: r.id,
    nama: r.nama,
    harga: r.harga,
    emoji: r.emoji || '🍽️',
    kategori: r.kategori,
    jenis: r.jenis,
    foto: r.foto || '',
    stokBahan: parseJsonSafe(r.stok_bahan_json, []),
  }));

  const stok = (stokRes.results || []).map((r) => ({
    id: r.id,
    nama: r.nama,
    satuan: r.satuan,
    jumlah: r.jumlah,
    minStok: r.min_stok,
    hargaBeli: r.harga_beli,
    pemakaianPerPorsi: r.pemakaian_per_porsi,
  }));

  const pemasok = (pemasokRes.results || []).map((r) => ({
    id: r.id,
    nama: r.nama,
    pic: r.pic || '',
    kontak: r.kontak || '',
    jamOperasional: r.jam_operasional || '',
    alamat: r.alamat || '',
    layananAntar: Boolean(r.layanan_antar),
    syaratAntar: r.syarat_antar || '',
    estimasiKirim: r.estimasi_kirim || '',
    catatanKontak: r.catatan_kontak || '',
    rating: r.rating,
    daftarHarga: parseJsonSafe(r.daftar_harga_json, []),
  }));

  const pelanggan = (pelangganRes.results || []).map((r) => ({
    id: r.id,
    nama: r.nama,
    noHp: r.no_hp || '',
    catatan: r.catatan || '',
  }));

  const transaksi = (transaksiRes.results || []).map((r) => {
    const extra = parseJsonSafe(r.extra_json, {});
    return {
      ...extra,
      id: r.id,
      kode: r.kode,
      tanggal: r.tanggal,
      namaPelanggan: r.nama_pelanggan,
      noHp: r.no_hp || '',
      catatan: r.catatan || '',
      items: parseJsonSafe(r.items_json, []),
      total: r.total,
      bayar: r.bayar,
      kembalian: r.kembalian,
      statusDapur: r.status_dapur,
      statusBayar: r.status_bayar,
      metodeBayar: r.metode_bayar,
      stokDipotong: Boolean(r.stok_dipotong),
      refundTotal: r.refund_total || 0,
      refundRiwayat: parseJsonSafe(r.refund_riwayat_json, []),
    };
  });

  const utang = (utangRes.results || []).map((r) => ({
    id: r.id,
    trxId: r.trx_id,
    kodeTrx: r.kode_trx || '',
    pelanggan: r.pelanggan,
    noHp: r.no_hp || '',
    rincianBarang: r.rincian_barang || '',
    jumlah: r.jumlah,
    dibayar: r.dibayar,
    sisa: r.sisa,
    tanggal: r.tanggal,
    catatan: r.catatan || '',
    lunas: Boolean(r.lunas),
    tanggalLunas: r.tanggal_lunas || null,
    riwayatBayar: parseJsonSafe(r.riwayat_bayar_json, []),
  }));

  const pembelian = (pembelianRes.results || []).map((r) => ({
    id: r.id,
    kode: r.kode,
    tanggal: r.tanggal,
    pemasokId: r.pemasok_id,
    namaPemasok: r.nama_pemasok,
    layananAntar: Boolean(r.layanan_antar),
    items: parseJsonSafe(r.items_json, []),
    total: r.total,
    catatan: r.catatan || '',
  }));

  const arusKas = (arusKasRes.results || []).map((r) => ({
    id: r.id,
    tanggal: r.tanggal,
    tipe: r.tipe,
    kategori: r.kategori,
    deskripsi: r.deskripsi,
    jumlah: r.jumlah,
    refId: r.ref_id || '',
  }));

  const kerugian = (kerugianRes.results || []).map((r) => ({
    id: r.id,
    tanggal: r.tanggal,
    bahanId: r.bahan_id,
    namaItem: r.nama_item,
    qty: r.qty,
    satuan: r.satuan || 'unit',
    nilai: r.nilai,
    keterangan: r.keterangan || '',
  }));

  const mutasiStok = (mutasiRes.results || []).map((r) => ({
    id: r.id,
    tanggal: r.tanggal,
    bahanId: r.bahan_id,
    namaBahan: r.nama_bahan,
    tipe: r.tipe,
    perubahan: r.perubahan,
    stokSebelum: r.stok_sebelum,
    stokSesudah: r.stok_sesudah,
    keterangan: r.keterangan || '',
  }));

  return {
    initialized: true,
    data: {
      meta,
      pengaturan,
      akun,
      menu,
      stok,
      pemasok,
      pelanggan,
      transaksi,
      utang,
      pembelian,
      arusKas,
      kerugian,
      mutasiStok,
    },
  };
}

async function writeAllState(db, data) {
  const metaRows = [
    ['initialized', '1'],
    ['namaKedai', String(data.meta?.namaKedai || 'Kedai Ndrojos')],
    ['versi', String(data.meta?.versi || '2.2.0')],
    ['lastStrukNo', String(Number(data.meta?.lastStrukNo) || 0)],
    ['saldoAwalKas', String(Number(data.meta?.saldoAwalKas) || 500000)],
    ['updatedAt', new Date().toISOString()],
  ];

  const pengaturanRows = Object.entries(data.pengaturan || {}).map(([section, val]) => ({
    section,
    data_json: JSON.stringify(val || {}),
  }));

  const stmts = [
    db.prepare('DELETE FROM app_meta'),
    db.prepare('DELETE FROM pengaturan'),
    db.prepare('DELETE FROM akun'),
    db.prepare('DELETE FROM menu'),
    db.prepare('DELETE FROM stok'),
    db.prepare('DELETE FROM pemasok'),
    db.prepare('DELETE FROM pelanggan'),
    db.prepare('DELETE FROM transaksi'),
    db.prepare('DELETE FROM utang'),
    db.prepare('DELETE FROM pembelian'),
    db.prepare('DELETE FROM arus_kas'),
    db.prepare('DELETE FROM kerugian'),
    db.prepare('DELETE FROM mutasi_stok'),

    ...buildBatchInserts(db, 'app_meta', ['key', 'value'], metaRows, (r) => r),

    ...buildBatchInserts(db, 'pengaturan', ['section', 'data_json'], pengaturanRows, (r) => [
      r.section,
      r.data_json,
    ]),

    ...buildBatchInserts(
      db,
      'akun',
      ['id', 'nama', 'username', 'role', 'jabatan', 'shift', 'aktif', 'password_hash'],
      data.akun || [],
      (a) => [
        Number(a.id),
        String(a.nama || ''),
        String(a.username || ''),
        String(a.role || 'karyawan'),
        String(a.jabatan || ''),
        String(a.shift || ''),
        a.aktif === false ? 0 : 1,
        String(a.passwordHash || ''),
      ]
    ),

    ...buildBatchInserts(
      db,
      'menu',
      ['id', 'nama', 'harga', 'emoji', 'kategori', 'jenis', 'foto', 'stok_bahan_json'],
      data.menu || [],
      (m) => [
        Number(m.id),
        String(m.nama || ''),
        Math.round(Number(m.harga) || 0),
        String(m.emoji || '🍽️'),
        String(m.kategori || 'Makanan'),
        String(m.jenis || 'Makanan'),
        String(m.foto || ''),
        JSON.stringify(m.stokBahan || []),
      ]
    ),

    ...buildBatchInserts(
      db,
      'stok',
      ['id', 'nama', 'satuan', 'jumlah', 'min_stok', 'harga_beli', 'pemakaian_per_porsi'],
      data.stok || [],
      (s) => [
        Number(s.id),
        String(s.nama || ''),
        String(s.satuan || 'unit'),
        Number(s.jumlah) || 0,
        Number(s.minStok) || 0,
        Math.round(Number(s.hargaBeli) || 0),
        Number(s.pemakaianPerPorsi) || 0.1,
      ]
    ),

    ...buildBatchInserts(
      db,
      'pemasok',
      [
        'id',
        'nama',
        'pic',
        'kontak',
        'jam_operasional',
        'alamat',
        'layanan_antar',
        'syarat_antar',
        'estimasi_kirim',
        'catatan_kontak',
        'rating',
        'daftar_harga_json',
      ],
      data.pemasok || [],
      (p) => [
        Number(p.id),
        String(p.nama || ''),
        String(p.pic || ''),
        String(p.kontak || ''),
        String(p.jamOperasional || ''),
        String(p.alamat || ''),
        p.layananAntar ? 1 : 0,
        String(p.syaratAntar || ''),
        String(p.estimasiKirim || ''),
        String(p.catatanKontak || ''),
        Number(p.rating) || 4.5,
        JSON.stringify(p.daftarHarga || []),
      ]
    ),

    ...buildBatchInserts(
      db,
      'pelanggan',
      ['id', 'nama', 'no_hp', 'catatan'],
      data.pelanggan || [],
      (c) => [Number(c.id), String(c.nama || ''), String(c.noHp || ''), String(c.catatan || '')]
    ),

    ...buildBatchInserts(
      db,
      'transaksi',
      [
        'id',
        'kode',
        'tanggal',
        'nama_pelanggan',
        'no_hp',
        'catatan',
        'items_json',
        'total',
        'bayar',
        'kembalian',
        'status_dapur',
        'status_bayar',
        'metode_bayar',
        'stok_dipotong',
        'refund_total',
        'refund_riwayat_json',
        'extra_json',
      ],
      data.transaksi || [],
      (t) => {
        const extra = {};
        if (t.alasanBatal) extra.alasanBatal = t.alasanBatal;
        if (t.dibatalkanPada) extra.dibatalkanPada = t.dibatalkanPada;
        if (t.stokKembali !== undefined) extra.stokKembali = t.stokKembali;
        if (t.uangMuka !== undefined) extra.uangMuka = t.uangMuka;
        return [
          Number(t.id),
          String(t.kode || ''),
          String(t.tanggal || ''),
          String(t.namaPelanggan || 'Pelanggan Umum'),
          String(t.noHp || ''),
          String(t.catatan || ''),
          JSON.stringify(t.items || []),
          Math.round(Number(t.total) || 0),
          Math.round(Number(t.bayar) || 0),
          Math.round(Number(t.kembalian) || 0),
          String(t.statusDapur || 'antrean'),
          String(t.statusBayar || 'lunas'),
          String(t.metodeBayar || 'tunai'),
          t.stokDipotong === false ? 0 : 1,
          Math.round(Number(t.refundTotal) || 0),
          JSON.stringify(t.refundRiwayat || []),
          JSON.stringify(extra),
        ];
      }
    ),

    ...buildBatchInserts(
      db,
      'utang',
      [
        'id',
        'trx_id',
        'kode_trx',
        'pelanggan',
        'no_hp',
        'rincian_barang',
        'jumlah',
        'dibayar',
        'sisa',
        'tanggal',
        'catatan',
        'lunas',
        'tanggal_lunas',
        'riwayat_bayar_json',
      ],
      data.utang || [],
      (u) => [
        Number(u.id),
        u.trxId ? Number(u.trxId) : null,
        String(u.kodeTrx || ''),
        String(u.pelanggan || ''),
        String(u.noHp || ''),
        String(u.rincianBarang || ''),
        Math.round(Number(u.jumlah) || 0),
        Math.round(Number(u.dibayar) || 0),
        Math.round(Number(u.sisa) || 0),
        String(u.tanggal || ''),
        String(u.catatan || ''),
        u.lunas ? 1 : 0,
        u.tanggalLunas || null,
        JSON.stringify(u.riwayatBayar || []),
      ]
    ),

    ...buildBatchInserts(
      db,
      'pembelian',
      ['id', 'kode', 'tanggal', 'pemasok_id', 'nama_pemasok', 'layanan_antar', 'items_json', 'total', 'catatan'],
      data.pembelian || [],
      (po) => [
        Number(po.id),
        String(po.kode || ''),
        String(po.tanggal || ''),
        po.pemasokId ? Number(po.pemasokId) : null,
        String(po.namaPemasok || ''),
        po.layananAntar ? 1 : 0,
        JSON.stringify(po.items || []),
        Math.round(Number(po.total) || 0),
        String(po.catatan || ''),
      ]
    ),

    ...buildBatchInserts(
      db,
      'arus_kas',
      ['id', 'tanggal', 'tipe', 'kategori', 'deskripsi', 'jumlah', 'ref_id'],
      data.arusKas || [],
      (a) => [
        Number(a.id),
        String(a.tanggal || ''),
        String(a.tipe || 'pemasukan'),
        String(a.kategori || ''),
        String(a.deskripsi || ''),
        Math.round(Number(a.jumlah) || 0),
        String(a.refId || ''),
      ]
    ),

    ...buildBatchInserts(
      db,
      'kerugian',
      ['id', 'tanggal', 'bahan_id', 'nama_item', 'qty', 'satuan', 'nilai', 'keterangan'],
      data.kerugian || [],
      (k) => [
        Number(k.id),
        String(k.tanggal || ''),
        k.bahanId ? Number(k.bahanId) : null,
        String(k.namaItem || ''),
        Number(k.qty) || 0,
        String(k.satuan || 'unit'),
        Math.round(Number(k.nilai) || 0),
        String(k.keterangan || ''),
      ]
    ),

    ...buildBatchInserts(
      db,
      'mutasi_stok',
      ['id', 'tanggal', 'bahan_id', 'nama_bahan', 'tipe', 'perubahan', 'stok_sebelum', 'stok_sesudah', 'keterangan'],
      data.mutasiStok || [],
      (m) => [
        Number(m.id),
        String(m.tanggal || ''),
        m.bahanId ? Number(m.bahanId) : null,
        String(m.namaBahan || ''),
        String(m.tipe || ''),
        Number(m.perubahan) || 0,
        Number(m.stokSebelum) || 0,
        Number(m.stokSesudah) || 0,
        String(m.keterangan || ''),
      ]
    ),
  ];

  await db.batch(stmts);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      try {
        if (url.pathname === '/api/upload' && request.method === 'POST') {
          return await handleUploadImage(request, env);
        }

        if (url.pathname === '/api/upload' && request.method === 'DELETE') {
          return await handleDeleteImage(request, env);
        }

        if (!env.DB) {
          return jsonResponse(
            { ok: false, connected: false, error: 'Binding D1 (env.DB) belum terpasang di Pages.' },
            503
          );
        }

        if (url.pathname === '/api/health' && request.method === 'GET') {
          await env.DB.prepare('SELECT 1 AS ok').first();
          const storage = getSupabaseConfig(env);
          return jsonResponse({
            ok: true,
            connected: true,
            database: 'db-kedai-ndrojos-v2',
            storageConfigured: storage.configured,
            bucket: storage.bucket,
          });
        }

        if (url.pathname === '/api/state' && request.method === 'GET') {
          const result = await readAllState(env.DB);
          return jsonResponse({ ok: true, ...result });
        }

        if (url.pathname === '/api/state' && request.method === 'PUT') {
          const body = await request.json();
          const data = body?.data;
          if (!data || typeof data !== 'object' || !Array.isArray(data.menu) || !Array.isArray(data.stok)) {
            return jsonResponse({ ok: false, error: 'Payload state tidak valid.' }, 400);
          }
          await writeAllState(env.DB, data);
          return jsonResponse({ ok: true, savedAt: new Date().toISOString() });
        }

        return jsonResponse({ ok: false, error: 'Endpoint API tidak ditemukan.' }, 404);
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err?.message || 'Terjadi kesalahan pada koneksi database D1.' },
          500
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};
