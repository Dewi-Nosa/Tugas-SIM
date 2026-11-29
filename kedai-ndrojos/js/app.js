import { Store, formatRp, formatTanggal, escapeHtml, roundQty } from './store.js';

const VIEW_META = {
  dashboard: {
    title: 'Dashboard Operasional',
    subtitle: 'Ringkasan ERP, SCM, dan CRM Kedai Ndrojos dalam satu sumber data',
  },
  kasir: {
    title: 'Kasir & Pesanan (POS + CRM)',
    subtitle: 'Catat pesanan, hitung total & kembalian otomatis, dan teruskan ke dapur',
  },
  dapur: {
    title: 'Antrean Dapur',
    subtitle: 'Pantau pesanan masuk agar tidak ada makanan yang terlewat saat ramai',
  },
  stok: {
    title: 'Stok & Stock Opname',
    subtitle: 'Pantau persediaan real-time, pemakaian produksi, opname, dan notifikasi minimum',
  },
  scm: {
    title: 'Pemasok & Kulakan (SCM)',
    subtitle: 'Bandingkan harga & layanan antar pemasok serta catat pembelian bahan baku',
  },
  keuangan: {
    title: 'Keuangan & Kasbon (ERP + CRM)',
    subtitle: 'Pemasukan otomatis, pengeluaran, kerugian, serta pengelolaan utang pelanggan',
  },
  laporan: {
    title: 'Laporan Terintegrasi',
    subtitle: 'Laporan penjualan, persediaan, arus kas, utang pelanggan, dan laba/rugi usaha',
  },
};

const state = {
  view: 'dashboard',
  kasirKategori: 'Semua',
  kasirCari: '',
  cart: [],
  kasirPelanggan: '',
  kasirCatatan: '',
  kasirModeBayar: 'lunas', // 'lunas' | 'bayar_nanti' | 'kasbon'
  kasirUangBayar: '',
  stokTab: 'persediaan', // 'persediaan' | 'mutasi'
  scmTab: 'kulakan',     // 'kulakan' | 'pemasok'
  poPemasokId: 1,
  poItems: [],           // [{ bahanId, qty, hargaSatuan }]
  poCatatan: '',
  keuanganTab: 'aruskas', // 'aruskas' | 'kasbon'
  arusFilter: 'semua',
  laporanPeriode: 'semua',
};

// ── DOM References ────────────────────────────────────────────────────────────
const elContent = document.getElementById('app-content');
const elPageTitle = document.getElementById('page-title');
const elPageSubtitle = document.getElementById('page-subtitle');
const elSidebar = document.getElementById('sidebar');
const elBackdrop = document.getElementById('sidebar-backdrop');
const elModalOverlay = document.getElementById('modal-overlay');
const elModalTitle = document.getElementById('modal-title');
const elModalBody = document.getElementById('modal-body');
const elToastContainer = document.getElementById('toast-container');

// ── UI Helpers ────────────────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const div = document.createElement('div');
  div.className = `toast ${type}`;
  div.textContent = msg;
  elToastContainer.appendChild(div);
  setTimeout(() => {
    div.remove();
  }, 3600);
}

function openModal(title, html) {
  elModalTitle.textContent = title;
  elModalBody.innerHTML = html;
  elModalOverlay.classList.remove('hidden');
}

function closeModal() {
  elModalOverlay.classList.add('hidden');
  elModalBody.innerHTML = '';
}

function toggleSidebar(open) {
  elSidebar.classList.toggle('open', open);
  elBackdrop.classList.toggle('hidden', !open);
}

function setView(viewName) {
  if (!VIEW_META[viewName]) return;
  state.view = viewName;
  elPageTitle.textContent = VIEW_META[viewName].title;
  elPageSubtitle.textContent = VIEW_META[viewName].subtitle;

  document.querySelectorAll('.nav-item, .mbn-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  toggleSidebar(false);
  render();
}

function updateBadges() {
  const lowStok = Store.getNotifikasiStok().length;
  const dapurAktif = Store.getPesananDapurAktif().length;
  const belumBayar = Store.getPesananBelumBayar().length;
  const utangAktif = Store.data.utang.filter((u) => !u.lunas).length;

  const setBadge = (id, count) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = count;
    el.classList.toggle('hidden', count <= 0);
  };

  setBadge('badge-stok', lowStok);
  setBadge('badge-dapur', dapurAktif);
  setBadge('badge-belum-bayar', belumBayar);
  setBadge('badge-utang', utangAktif);

  const topAlert = document.getElementById('topbar-stok-alert');
  const topAlertText = document.getElementById('topbar-stok-text');
  if (topAlert && topAlertText) {
    topAlert.classList.toggle('hidden', lowStok <= 0);
    topAlertText.textContent = `${lowStok} Bahan Menipis`;
  }
}

function getLabelStatusDapur(status) {
  const map = {
    antrean: { text: 'Antrean', cls: 'badge-warning' },
    dimasak: { text: 'Sedang Disiapkan', cls: 'badge-info' },
    siap:    { text: 'Siap Disajikan', cls: 'badge-success' },
    selesai: { text: 'Selesai', cls: 'badge-muted' },
  };
  return map[status] || { text: status, cls: 'badge-muted' };
}

function getLabelStatusBayar(status) {
  const map = {
    lunas:       { text: 'Lunas', cls: 'badge-success' },
    belum_bayar: { text: 'Belum Bayar', cls: 'badge-danger' },
    kasbon:      { text: 'Kasbon', cls: 'badge-warning' },
  };
  return map[status] || { text: status, cls: 'badge-muted' };
}

function initPoDefaults() {
  if (state.poItems.length > 0) return;
  const low = Store.getNotifikasiStok();
  const pemasok = Store.data.pemasok.find((p) => p.id === Number(state.poPemasokId)) || Store.data.pemasok[0];
  if (pemasok) state.poPemasokId = pemasok.id;
  if (low.length > 0) {
    state.poItems = low.map((s) => {
      const offer = pemasok?.daftarHarga?.find((h) => h.bahanId === s.id);
      return {
        bahanId: s.id,
        qty: Math.max(1, Math.ceil((s.minStok * 2) - s.jumlah)),
        hargaSatuan: offer ? offer.harga : (s.hargaBeli || 10000),
      };
    });
  } else if (Store.data.stok.length > 0) {
    const first = Store.data.stok[0];
    const offer = pemasok?.daftarHarga?.find((h) => h.bahanId === first.id);
    state.poItems = [{
      bahanId: first.id,
      qty: 1,
      hargaSatuan: offer ? offer.harga : (first.hargaBeli || 10000),
    }];
  }
}

function muatKulakanOtomatis() {
  const low = Store.getNotifikasiStok();
  if (low.length === 0) {
    showToast('Semua stok bahan saat ini masih di atas batas minimum.', 'warning');
    return;
  }
  const perbandingan = Store.getPerbandinganPemasok();
  // Pilih pemasok yang paling banyak menyediakan item termurah
  const scoreMap = new Map();
  for (const s of low) {
    const row = perbandingan.find((r) => r.bahan.id === s.id);
    const best = row?.penawaran?.[0];
    if (best) {
      scoreMap.set(best.pemasokId, (scoreMap.get(best.pemasokId) || 0) + 1);
    }
  }
  let chosenPemasokId = state.poPemasokId;
  let maxScore = -1;
  for (const [pid, sc] of scoreMap.entries()) {
    if (sc > maxScore) {
      maxScore = sc;
      chosenPemasokId = pid;
    }
  }
  const pemasok = Store.data.pemasok.find((p) => p.id === chosenPemasokId) || Store.data.pemasok[0];
  state.poPemasokId = pemasok.id;
  state.poItems = low.map((s) => {
    const offer = pemasok.daftarHarga?.find((h) => h.bahanId === s.id);
    return {
      bahanId: s.id,
      qty: Math.max(1, Math.ceil((s.minStok * 2) - s.jumlah)),
      hargaSatuan: offer ? offer.harga : (s.hargaBeli || 10000),
    };
  });
  state.scmTab = 'kulakan';
  setView('scm');
  showToast(`Daftar kulakan otomatis dimuat (${low.length} bahan menipis).`, 'success');
}

// ── Modals ────────────────────────────────────────────────────────────────────
function showStrukModal(trxId) {
  const trx = Store.data.transaksi.find((t) => t.id === Number(trxId));
  if (!trx) return;
  const bayarBadge = getLabelStatusBayar(trx.statusBayar);
  const html = `
    <div class="receipt-box">
      <div style="text-align:center;font-weight:700;font-size:1rem;">🍳 KEDAI NDROJOS</div>
      <div style="text-align:center;font-size:0.78rem;color:#6b6258;">Seyegan, Sleman · Est. 2020</div>
      <hr class="receipt-hr" />
      <div class="receipt-line"><span>Kode</span><strong>${escapeHtml(trx.kode)}</strong></div>
      <div class="receipt-line"><span>Waktu</span><span>${escapeHtml(formatTanggal(trx.tanggal))}</span></div>
      <div class="receipt-line"><span>Pelanggan</span><span>${escapeHtml(trx.namaPelanggan)}</span></div>
      <div class="receipt-line"><span>Status</span><span>${escapeHtml(bayarBadge.text)}</span></div>
      ${trx.catatan ? `<div class="receipt-line"><span>Catatan</span><span>${escapeHtml(trx.catatan)}</span></div>` : ''}
      <hr class="receipt-hr" />
      ${trx.items.map((it) => `
        <div class="receipt-line">
          <span>${escapeHtml(it.nama)} × ${it.qty}</span>
          <span>${formatRp(it.subtotal)}</span>
        </div>
      `).join('')}
      <hr class="receipt-hr" />
      <div class="receipt-line"><strong>Total</strong><strong>${formatRp(trx.total)}</strong></div>
      ${trx.statusBayar === 'lunas' ? `
        <div class="receipt-line"><span>Dibayar</span><span>${formatRp(trx.bayar)}</span></div>
        <div class="receipt-line"><span>Kembalian</span><span>${formatRp(trx.kembalian)}</span></div>
      ` : ''}
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
      <button class="btn btn-outline" data-action="close-modal">Tutup</button>
      <button class="btn btn-primary" data-action="print-page">🖨️ Cetak Struk</button>
    </div>
  `;
  openModal(`Struk Pesanan ${trx.kode}`, html);
}

function showBayarTagihanModal(trxId) {
  const trx = Store.data.transaksi.find((t) => t.id === Number(trxId));
  if (!trx) return;
  const html = `
    <form id="form-bayar-tagihan" class="form-grid" data-trx-id="${trx.id}">
      <div class="total-box">
        <div class="total-row"><span>Kode Pesanan</span><span>${escapeHtml(trx.kode)}</span></div>
        <div class="total-row"><span>Pelanggan</span><span>${escapeHtml(trx.namaPelanggan)}</span></div>
        <div class="total-row" style="margin-top:6px;">
          <span>Total Tagihan</span>
          <span class="total-big">${formatRp(trx.total)}</span>
        </div>
      </div>

      <div class="field">
        <label for="modal-uang-bayar">Nominal Uang Dibayar (Rp)</label>
        <input id="modal-uang-bayar" class="input" type="number" min="0" value="${trx.total}" required />
        <div class="quick-cash">
          <button type="button" data-quick-cash="${trx.total}">Uang Pas</button>
          <button type="button" data-quick-cash="20000">20rb</button>
          <button type="button" data-quick-cash="50000">50rb</button>
          <button type="button" data-quick-cash="100000">100rb</button>
        </div>
      </div>

      <div class="total-box">
        <div class="total-row">
          <span>Kembalian Otomatis</span>
          <strong id="modal-kembalian-preview" class="kpi-value success" style="font-size:1.15rem;">Rp0</strong>
        </div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;">
        <button type="button" class="btn btn-warning" id="btn-ubah-kasbon" data-trx-id="${trx.id}">
          Catat Sebagai Kasbon
        </button>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-success">✓ Lunasi &amp; Simpan</button>
        </div>
      </div>
    </form>
  `;
  openModal(`Proses Pembayaran ${trx.kode}`, html);

  const input = document.getElementById('modal-uang-bayar');
  const preview = document.getElementById('modal-kembalian-preview');
  const updatePreview = () => {
    const val = Number(input.value) || 0;
    const diff = val - trx.total;
    preview.textContent = diff >= 0 ? formatRp(diff) : `Kurang ${formatRp(Math.abs(diff))}`;
    preview.className = `kpi-value ${diff >= 0 ? 'success' : 'danger'}`;
  };
  input.addEventListener('input', updatePreview);
  elModalBody.querySelectorAll('[data-quick-cash]').forEach((b) => {
    b.addEventListener('click', () => {
      input.value = b.dataset.quickCash;
      updatePreview();
    });
  });
  updatePreview();
}

function showTambahBahanModal() {
  openModal('Tambah Bahan Baku Baru', `
    <form id="form-tambah-bahan" class="form-grid">
      <div class="field">
        <label for="tb-nama">Nama Bahan</label>
        <input id="tb-nama" class="input" required placeholder="Contoh: Cabai Rawit" />
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="tb-satuan">Satuan</label>
          <input id="tb-satuan" class="input" required placeholder="kg / liter / pack" />
        </div>
        <div class="field">
          <label for="tb-jumlah">Stok Awal</label>
          <input id="tb-jumlah" class="input" type="number" step="0.01" min="0" value="0" required />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="tb-min">Batas Minimum</label>
          <input id="tb-min" class="input" type="number" step="0.01" min="0" value="2" required />
        </div>
        <div class="field">
          <label for="tb-harga">Harga Beli Estimasi (Rp)</label>
          <input id="tb-harga" class="input" type="number" min="0" value="10000" required />
        </div>
      </div>
      <div class="field">
        <label for="tb-porsi">Pemakaian per Porsi Menu (opsional)</label>
        <input id="tb-porsi" class="input" type="number" step="0.01" min="0.01" value="0.1" required />
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Bahan</button>
      </div>
    </form>
  `);
}

function showPemakaianProduksiModal(selectedBahanId = '') {
  const options = Store.data.stok.map((s) =>
    `<option value="${s.id}" ${Number(selectedBahanId) === s.id ? 'selected' : ''}>${escapeHtml(s.nama)} (Sisa: ${s.jumlah} ${escapeHtml(s.satuan)})</option>`
  ).join('');

  openModal('Catat Pemakaian Bahan Produksi', `
    <form id="form-pemakaian-produksi" class="form-grid">
      <div class="field">
        <label for="pp-bahan">Pilih Bahan</label>
        <select id="pp-bahan" class="select" required>${options}</select>
      </div>
      <div class="field">
        <label for="pp-qty">Jumlah Terpakai</label>
        <input id="pp-qty" class="input" type="number" step="0.01" min="0.01" value="1" required />
      </div>
      <div class="field">
        <label for="pp-ket">Keterangan</label>
        <input id="pp-ket" class="input" placeholder="Contoh: Pemakaian masak batch siang" />
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Pemakaian</button>
      </div>
    </form>
  `);
}

function showStockOpnameModal(selectedBahanId = '') {
  const firstId = selectedBahanId || Store.data.stok[0]?.id || '';
  const selected = Store.data.stok.find((s) => s.id === Number(firstId));
  const options = Store.data.stok.map((s) =>
    `<option value="${s.id}" ${Number(firstId) === s.id ? 'selected' : ''}>${escapeHtml(s.nama)} (Sistem: ${s.jumlah} ${escapeHtml(s.satuan)})</option>`
  ).join('');

  openModal('Input Stock Opname Berkala', `
    <form id="form-stock-opname" class="form-grid">
      <div class="field">
        <label for="so-bahan">Pilih Bahan</label>
        <select id="so-bahan" class="select" required>${options}</select>
      </div>
      <div class="field">
        <label for="so-fisik">Stok Fisik Hasil Hitung</label>
        <input id="so-fisik" class="input" type="number" step="0.01" min="0" value="${selected ? selected.jumlah : 0}" required />
      </div>
      <div class="field">
        <label for="so-ket">Catatan Opname</label>
        <input id="so-ket" class="input" placeholder="Contoh: Cek fisik dapur sore hari" />
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Penyesuaian</button>
      </div>
    </form>
  `);

  document.getElementById('so-bahan')?.addEventListener('change', (e) => {
    const b = Store.data.stok.find((x) => x.id === Number(e.target.value));
    if (b) document.getElementById('so-fisik').value = b.jumlah;
  });
}

function showPemasokModal(pemasokId = null) {
  const p = pemasokId ? Store.data.pemasok.find((x) => x.id === Number(pemasokId)) : null;
  const hargaRows = Store.data.stok.map((s) => {
    const existing = p?.daftarHarga?.find((h) => h.bahanId === s.id);
    return `
      <tr>
        <td>${escapeHtml(s.nama)} <small class="badge badge-muted">${escapeHtml(s.satuan)}</small></td>
        <td>
          <input type="number" min="0" class="input pemasok-harga-input" data-bahan-id="${s.id}"
            value="${existing ? existing.harga : ''}" placeholder="Kosong jika tdk jual" />
        </td>
      </tr>
    `;
  }).join('');

  openModal(p ? `Edit Pemasok: ${p.nama}` : 'Tambah Pemasok Baru (Dummy)', `
    <form id="form-pemasok" class="form-grid" data-pemasok-id="${p ? p.id : ''}">
      <div class="field">
        <label for="pm-nama">Nama Pemasok</label>
        <input id="pm-nama" class="input" value="${escapeHtml(p?.nama || '')}" required placeholder="Contoh: Pemasok Demo Grosir" />
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="pm-kontak">Kontak (Dummy)</label>
          <input id="pm-kontak" class="input" value="${escapeHtml(p?.kontak || '0800-0000-0000 (Dummy)')}" />
        </div>
        <div class="field">
          <label for="pm-alamat">Area / Alamat (Dummy)</label>
          <input id="pm-alamat" class="input" value="${escapeHtml(p?.alamat || '')}" placeholder="Area contoh" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="pm-antar">Layanan Antar</label>
          <select id="pm-antar" class="select">
            <option value="true" ${p?.layananAntar !== false ? 'selected' : ''}>Ya — Ada Layanan Antar</option>
            <option value="false" ${p?.layananAntar === false ? 'selected' : ''}>Tidak — Ambil Sendiri</option>
          </select>
        </div>
        <div class="field">
          <label for="pm-estimasi">Estimasi Kirim</label>
          <input id="pm-estimasi" class="input" value="${escapeHtml(p?.estimasiKirim || 'Same day')}" />
        </div>
      </div>
      <div class="field">
        <label for="pm-syarat">Syarat &amp; Ongkos Antar</label>
        <input id="pm-syarat" class="input" value="${escapeHtml(p?.syaratAntar || '')}" placeholder="Contoh: Gratis antar min Rp50.000" />
      </div>
      <div class="field">
        <label>Daftar Harga Bahan Baku yang Ditawarkan (Rp)</label>
        <div class="table-wrap" style="max-height:220px;overflow-y:auto;">
          <table style="min-width:420px;">
            <thead><tr><th>Bahan</th><th>Harga Penawaran (Rp)</th></tr></thead>
            <tbody>${hargaRows}</tbody>
          </table>
        </div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Pemasok</button>
      </div>
    </form>
  `);
}

function showBayarUtangModal(utangId) {
  const u = Store.data.utang.find((x) => x.id === Number(utangId));
  if (!u) return;
  openModal(`Pelunasan Kasbon — ${u.pelanggan}`, `
    <form id="form-bayar-utang" class="form-grid" data-utang-id="${u.id}">
      <div class="total-box">
        <div class="total-row"><span>Pelanggan</span><span>${escapeHtml(u.pelanggan)}</span></div>
        <div class="total-row"><span>Total Awal</span><span>${formatRp(u.jumlah)}</span></div>
        <div class="total-row"><span>Sudah Dibayar</span><span>${formatRp(u.dibayar)}</span></div>
        <div class="total-row" style="margin-top:6px;">
          <span>Sisa Kasbon</span>
          <strong class="total-big">${formatRp(u.sisa)}</strong>
        </div>
      </div>
      <div class="field">
        <label for="bu-nominal">Nominal Pembayaran (bisa penuh atau cicil)</label>
        <input id="bu-nominal" class="input" type="number" min="1" max="${u.sisa}" value="${u.sisa}" required />
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-success">✓ Catat Pembayaran</button>
      </div>
    </form>
  `);
}

// ── Views ─────────────────────────────────────────────────────────────────────
function renderDashboard() {
  const ringkasHari = Store.getRingkasanKeuangan('hari');
  const ringkasTotal = Store.getRingkasanKeuangan('semua');
  const lowStok = Store.getNotifikasiStok();
  const dapurAktif = Store.getPesananDapurAktif();

  // Data grafik penjualan 7 hari terakhir
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = d.toDateString();
    const total = Store.data.transaksi
      .filter((t) => new Date(t.tanggal).toDateString() === key && t.statusBayar === 'lunas')
      .reduce((s, t) => s + t.total, 0);
    days.push({
      label: d.toLocaleDateString('id-ID', { weekday: 'short' }),
      total,
    });
  }
  const maxChart = Math.max(1, ...days.map((d) => d.total));

  return `
    ${lowStok.length > 0 ? `
      <div class="banner banner-danger">
        <div>
          <strong>⚠️ Peringatan Stok Minimum (${lowStok.length} bahan):</strong>
          ${lowStok.map((s) => `${escapeHtml(s.nama)} (${s.jumlah} ${escapeHtml(s.satuan)})`).join(', ')}
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-outline btn-sm" data-nav="stok">Lihat Stok</button>
          <button class="btn btn-danger btn-sm" data-action="muat-kulakan">Buat Daftar Kulakan</button>
        </div>
      </div>
    ` : ''}

    <div class="grid grid-kpi">
      <div class="kpi-card">
        <span class="kpi-label">Pemasukan Hari Ini</span>
        <span class="kpi-value primary">${formatRp(ringkasHari.pemasukan)}</span>
        <span class="kpi-foot">${ringkasHari.jumlahTransaksi} pesanan tercatat hari ini</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Laba / Rugi Bersih (Total)</span>
        <span class="kpi-value ${ringkasTotal.labaRugi >= 0 ? 'success' : 'danger'}">${formatRp(ringkasTotal.labaRugi)}</span>
        <span class="kpi-foot">Pemasukan − Pengeluaran − Kerugian</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Antrean Dapur Aktif</span>
        <span class="kpi-value warning">${dapurAktif.length} Pesanan</span>
        <span class="kpi-foot">${Store.getPesananBelumBayar().length} pesanan menunggu pembayaran</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Kasbon Belum Lunas</span>
        <span class="kpi-value danger">${formatRp(ringkasTotal.piutangAktif)}</span>
        <span class="kpi-foot">${ringkasTotal.jumlahUtangAktif} pelanggan aktif</span>
      </div>
    </div>

    <div class="grid grid-2" style="margin-top:18px;">
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📈 Tren Pemasukan Penjualan (7 Hari)</h2>
          <button class="btn btn-outline btn-sm" data-nav="laporan">Buka Laporan</button>
        </div>
        <div class="chart-bars">
          ${days.map((d) => {
            const pct = Math.round((d.total / maxChart) * 100);
            return `
              <div class="chart-col" title="${d.label}: ${formatRp(d.total)}">
                <div class="chart-bar-wrap">
                  <div class="chart-bar" style="height:${Math.max(4, pct)}%;"></div>
                </div>
                <div class="chart-label">${escapeHtml(d.label)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🔥 Antrean Dapur Saat Ini</h2>
          <button class="btn btn-primary btn-sm" data-nav="dapur">Kelola Dapur</button>
        </div>
        ${dapurAktif.length === 0 ? `
          <p style="color:var(--text-muted);">Belum ada pesanan aktif di dapur. Buka Kasir untuk mencatat pesanan.</p>
        ` : `
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${dapurAktif.slice(0, 4).map((t) => {
              const sd = getLabelStatusDapur(t.statusDapur);
              const sb = getLabelStatusBayar(t.statusBayar);
              return `
                <div class="cart-item">
                  <div>
                    <strong>${escapeHtml(t.kode)} · ${escapeHtml(t.namaPelanggan)}</strong>
                    <div style="font-size:0.8rem;color:var(--text-muted);">
                      ${t.items.map((i) => `${escapeHtml(i.nama)} (${i.qty})`).join(', ')}
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <span class="badge ${sd.cls}">${sd.text}</span>
                    <span class="badge ${sb.cls}">${sb.text}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>
    </div>

    <section class="card" style="margin-top:18px;">
      <div class="card-header">
        <h2 class="card-title">💳 Aktivitas Keuangan Terbaru (Single Source of Truth)</h2>
        <button class="btn btn-outline btn-sm" data-nav="keuangan">Lihat Semua</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Tipe</th>
              <th>Kategori</th>
              <th>Keterangan</th>
              <th class="num">Nominal</th>
            </tr>
          </thead>
          <tbody>
            ${Store.data.arusKas.slice(0, 6).map((a) => `
              <tr>
                <td>${escapeHtml(formatTanggal(a.tanggal))}</td>
                <td><span class="badge ${a.tipe === 'pemasukan' ? 'badge-success' : 'badge-danger'}">${a.tipe === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}</span></td>
                <td>${escapeHtml(a.kategori)}</td>
                <td>${escapeHtml(a.deskripsi)}</td>
                <td class="num"><strong>${a.tipe === 'pemasukan' ? '+' : '-'}${formatRp(a.jumlah)}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderKasir() {
  const categories = ['Semua', ...new Set(Store.data.menu.map((m) => m.kategori))];
  const searchLower = state.kasirCari.trim().toLowerCase();
  const filteredMenu = Store.data.menu.filter((m) => {
    const matchCat = state.kasirKategori === 'Semua' || m.kategori === state.kasirKategori;
    const matchSearch = !searchLower || m.nama.toLowerCase().includes(searchLower);
    return matchCat && matchSearch;
  });

  const totalCart = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
  const bayarNum = Number(state.kasirUangBayar) || 0;
  const kembalian = bayarNum - totalCart;
  const pelangganList = Store.getPelangganList();
  const pendingBayar = Store.getPesananBelumBayar();

  return `
    <div class="pos-layout">
      <!-- Katalog Menu -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🍽️ Daftar Menu Kedai Ndrojos (${filteredMenu.length})</h2>
          <input id="kasir-search" class="input" style="max-width:260px;" type="search"
            placeholder="Cari ayam geprek, paket, teh..." value="${escapeHtml(state.kasirCari)}" />
        </div>

        <div class="tabs" style="margin-bottom:8px;">
          ${categories.map((cat) => `
            <button class="tab-btn ${state.kasirKategori === cat ? 'active' : ''}" data-kasir-cat="${escapeHtml(cat)}">
              ${escapeHtml(cat)}
            </button>
          `).join('')}
        </div>

        <div class="menu-grid">
          ${filteredMenu.map((m) => `
            <button class="menu-card" data-add-menu="${m.id}">
              <span class="menu-emoji">${escapeHtml(m.emoji)}</span>
              <span class="menu-name">${escapeHtml(m.nama)}</span>
              <span class="menu-cat">${escapeHtml(m.kategori)}</span>
              <span class="menu-price">${formatRp(m.harga)}</span>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Keranjang & Pembayaran -->
      <section class="card cart-panel">
        <div class="card-header">
          <h2 class="card-title">🛒 Keranjang Pesanan</h2>
          ${state.cart.length > 0 ? `<button class="btn btn-outline btn-sm" id="btn-clear-cart">Kosongkan</button>` : ''}
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="kasir-pelanggan">Nama Pelanggan (CRM)</label>
            <input id="kasir-pelanggan" class="input" list="crm-pelanggan-list"
              placeholder="Pelanggan Umum / isi nama untuk kasbon" value="${escapeHtml(state.kasirPelanggan)}" />
            <datalist id="crm-pelanggan-list">
              ${pelangganList.map((p) => `<option value="${escapeHtml(p.nama)}"></option>`).join('')}
            </datalist>
          </div>
          <div class="field">
            <label for="kasir-catatan">Catatan Dapur (opsional)</label>
            <input id="kasir-catatan" class="input" placeholder="Contoh: Pedas sedang, nasi pisah"
              value="${escapeHtml(state.kasirCatatan)}" />
          </div>
        </div>

        <div class="cart-list">
          ${state.cart.length === 0 ? `
            <div style="text-align:center;color:var(--text-muted);padding:18px 8px;">
              Pilih menu di sebelah kiri untuk mulai mencatat pesanan.
            </div>
          ` : state.cart.map((item) => `
            <div class="cart-item">
              <div style="min-width:0;">
                <div style="font-weight:700;font-size:0.86rem;">${escapeHtml(item.nama)}</div>
                <div style="font-size:0.78rem;color:var(--text-muted);">${formatRp(item.harga)} × ${item.qty} = <strong>${formatRp(item.harga * item.qty)}</strong></div>
              </div>
              <div class="qty-controls">
                <button class="qty-btn" data-cart-dec="${item.id}" aria-label="Kurangi">−</button>
                <strong>${item.qty}</strong>
                <button class="qty-btn" data-cart-inc="${item.id}" aria-label="Tambah">+</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="total-box">
          <div class="total-row">
            <span>Total Harga Otomatis</span>
            <span class="total-big">${formatRp(totalCart)}</span>
          </div>
        </div>

        <div class="tabs" style="margin-bottom:10px;">
          <button class="tab-btn ${state.kasirModeBayar === 'lunas' ? 'active' : ''}" data-mode-bayar="lunas">Bayar Langsung</button>
          <button class="tab-btn ${state.kasirModeBayar === 'bayar_nanti' ? 'active' : ''}" data-mode-bayar="bayar_nanti">Kirim ke Dapur Dulu</button>
          <button class="tab-btn ${state.kasirModeBayar === 'kasbon' ? 'active' : ''}" data-mode-bayar="kasbon">Catat Kasbon</button>
        </div>

        ${state.kasirModeBayar === 'lunas' ? `
          <div class="field" style="margin-bottom:10px;">
            <label for="kasir-uang-bayar">Uang Dibayar (Rp)</label>
            <input id="kasir-uang-bayar" class="input" type="number" min="0" placeholder="Masukkan nominal bayar"
              value="${escapeHtml(state.kasirUangBayar)}" />
            <div class="quick-cash">
              <button type="button" data-pos-cash="${totalCart}">Uang Pas</button>
              <button type="button" data-pos-cash="20000">20rb</button>
              <button type="button" data-pos-cash="50000">50rb</button>
              <button type="button" data-pos-cash="100000">100rb</button>
            </div>
          </div>
          <div class="total-box" style="margin-top:0;">
            <div class="total-row">
              <span>Uang Kembalian</span>
              <strong id="kasir-kembalian-text" class="kpi-value ${totalCart > 0 && bayarNum >= totalCart ? 'success' : (bayarNum > 0 && kembalian < 0 ? 'danger' : '')}" style="font-size:1.1rem;">
                ${totalCart === 0 ? 'Rp0' : (bayarNum >= totalCart ? formatRp(kembalian) : (bayarNum > 0 ? `Kurang ${formatRp(Math.abs(kembalian))}` : 'Rp0'))}
              </strong>
            </div>
          </div>
        ` : state.kasirModeBayar === 'bayar_nanti' ? `
          <div class="banner banner-info" style="margin-bottom:10px;">
            <small>Pesanan langsung diteruskan ke bagian dapur. Pembayaran diproses setelah makanan siap.</small>
          </div>
        ` : `
          <div class="banner banner-danger" style="margin-bottom:10px;">
            <small>Pesanan diteruskan ke dapur dan otomatis dicatat ke daftar Utang Pelanggan (wajib isi nama pelanggan).</small>
          </div>
        `}

        <button class="btn btn-primary btn-full" id="btn-submit-pesanan" ${state.cart.length === 0 ? 'disabled' : ''}>
          ${state.kasirModeBayar === 'lunas'
            ? '✓ Bayar &amp; Kirim ke Dapur'
            : state.kasirModeBayar === 'bayar_nanti'
              ? '🔥 Kirim Pesanan ke Dapur'
              : '📝 Simpan Kasbon &amp; Kirim ke Dapur'}
        </button>
      </section>
    </div>

    <!-- Daftar Pesanan Menunggu Pembayaran -->
    <section class="card" style="margin-top:18px;">
      <div class="card-header">
        <h2 class="card-title">⏳ Pesanan Menunggu Pembayaran (${pendingBayar.length})</h2>
        <button class="btn btn-outline btn-sm" data-nav="dapur">Buka Papan Dapur</button>
      </div>
      ${pendingBayar.length === 0 ? `
        <p style="color:var(--text-muted);margin:0;">Tidak ada pesanan yang menunggu pembayaran.</p>
      ` : `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Pelanggan</th>
                <th>Pesanan</th>
                <th>Status Dapur</th>
                <th class="num">Total</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${pendingBayar.map((t) => {
                const sd = getLabelStatusDapur(t.statusDapur);
                return `
                  <tr>
                    <td><strong>${escapeHtml(t.kode)}</strong></td>
                    <td>${escapeHtml(t.namaPelanggan)}</td>
                    <td>${t.items.map((i) => `${escapeHtml(i.nama)} ×${i.qty}`).join(', ')}</td>
                    <td><span class="badge ${sd.cls}">${sd.text}</span></td>
                    <td class="num"><strong>${formatRp(t.total)}</strong></td>
                    <td>
                      <button class="btn btn-success btn-sm" data-open-bayar="${t.id}">Proses Bayar</button>
                      <button class="btn btn-outline btn-sm" data-open-struk="${t.id}">Struk</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </section>
  `;
}

function renderDapur() {
  const cols = [
    { key: 'antrean', label: '🟡 Antrean Baru', next: 'dimasak', nextLabel: 'Mulai Masak' },
    { key: 'dimasak', label: '🔥 Sedang Disiapkan', next: 'siap', nextLabel: 'Tandai Siap' },
    { key: 'siap',    label: '✅ Siap Disajikan', next: 'selesai', nextLabel: 'Tandai Selesai' },
    { key: 'selesai', label: '📦 Selesai', next: null, nextLabel: '' },
  ];

  return `
    <div class="banner banner-info">
      <div><strong>Alur Dapur Terintegrasi:</strong> Setiap pesanan dari Kasir otomatis masuk ke kolom Antrean agar tidak ada pesanan yang terlewat saat kedai ramai.</div>
      <button class="btn btn-primary btn-sm" data-nav="kasir">+ Catat Pesanan Baru</button>
    </div>

    <div class="kitchen-grid">
      ${cols.map((col) => {
        const list = Store.data.transaksi
          .filter((t) => t.statusDapur === col.key)
          .slice(0, col.key === 'selesai' ? 6 : 25);
        return `
          <div class="kitchen-col">
            <div class="kitchen-col-head">
              <span>${col.label}</span>
              <span class="badge badge-muted">${list.length}</span>
            </div>
            ${list.length === 0 ? `<div style="color:var(--text-muted);font-size:0.84rem;">Tidak ada pesanan.</div>` : list.map((t) => {
              const sb = getLabelStatusBayar(t.statusBayar);
              return `
                <article class="order-ticket">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <strong>${escapeHtml(t.kode)} · ${escapeHtml(t.namaPelanggan)}</strong>
                    <span class="badge ${sb.cls}">${sb.text}</span>
                  </div>
                  <div style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(formatTanggal(t.tanggal))}</div>
                  <ul class="ticket-items">
                    ${t.items.map((i) => `<li><strong>${i.qty}×</strong> ${escapeHtml(i.nama)}</li>`).join('')}
                  </ul>
                  ${t.catatan ? `<div class="ticket-note">Catatan: ${escapeHtml(t.catatan)}</div>` : ''}
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                    ${col.next ? `<button class="btn btn-primary btn-sm" data-dapur-next="${t.id}" data-status="${col.next}">${col.nextLabel}</button>` : ''}
                    ${t.statusBayar === 'belum_bayar' ? `<button class="btn btn-success btn-sm" data-open-bayar="${t.id}">Bayar (${formatRp(t.total)})</button>` : ''}
                    <button class="btn btn-outline btn-sm" data-open-struk="${t.id}">Struk</button>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderStok() {
  const lowStok = Store.getNotifikasiStok();

  return `
    ${lowStok.length > 0 ? `
      <div class="banner banner-danger">
        <div>
          <strong>🚨 Notifikasi Stok Minimum (${lowStok.length} bahan):</strong>
          ${lowStok.map((s) => `${escapeHtml(s.nama)} (${s.jumlah}/${s.minStok} ${escapeHtml(s.satuan)})`).join(' · ')}
        </div>
        <button class="btn btn-danger btn-sm" data-action="muat-kulakan">Buat Daftar Kulakan Otomatis</button>
      </div>
    ` : ''}

    <div class="card">
      <div class="card-header">
        <div class="tabs" style="margin:0;">
          <button class="tab-btn ${state.stokTab === 'persediaan' ? 'active' : ''}" data-stok-tab="persediaan">📦 Persediaan Saat Ini (${Store.data.stok.length})</button>
          <button class="tab-btn ${state.stokTab === 'mutasi' ? 'active' : ''}" data-stok-tab="mutasi">📜 Riwayat Mutasi Stok (${Store.data.mutasiStok.length})</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" id="btn-open-pemakaian">− Pemakaian Produksi</button>
          <button class="btn btn-outline btn-sm" id="btn-open-opname">📋 Stock Opname</button>
          <button class="btn btn-primary btn-sm" id="btn-open-tambah-bahan">+ Bahan Baru</button>
        </div>
      </div>

      ${state.stokTab === 'persediaan' ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama Bahan</th>
                <th class="num">Stok Saat Ini</th>
                <th class="num">Batas Minimum</th>
                <th>Status</th>
                <th class="num">Harga Beli Terakhir</th>
                <th>Aksi Cepat</th>
              </tr>
            </thead>
            <tbody>
              ${Store.data.stok.map((s) => {
                const isHabis = s.jumlah <= 0;
                const isLow = s.jumlah <= s.minStok;
                const badge = isHabis
                  ? '<span class="badge badge-danger">Habis</span>'
                  : isLow
                    ? '<span class="badge badge-warning">Menipis</span>'
                    : '<span class="badge badge-success">Aman</span>';
                return `
                  <tr>
                    <td><strong>${escapeHtml(s.nama)}</strong> <small style="color:var(--text-muted);">(${escapeHtml(s.satuan)})</small></td>
                    <td class="num"><strong>${s.jumlah}</strong> ${escapeHtml(s.satuan)}</td>
                    <td class="num">
                      <input type="number" step="0.1" min="0" class="input" style="width:84px;display:inline-block;padding:4px 8px;min-height:32px;"
                        value="${s.minStok}" data-edit-minstok="${s.id}" aria-label="Batas minimum ${escapeHtml(s.nama)}" />
                    </td>
                    <td>${badge}</td>
                    <td class="num">${formatRp(s.hargaBeli)}</td>
                    <td>
                      <button class="btn btn-outline btn-sm" data-quick-pakai="${s.id}">Pakai</button>
                      <button class="btn btn-outline btn-sm" data-quick-opname="${s.id}">Opname</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Bahan</th>
                <th>Jenis</th>
                <th class="num">Perubahan</th>
                <th class="num">Sebelum → Sesudah</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${Store.data.mutasiStok.slice(0, 60).map((m) => `
                <tr>
                  <td>${escapeHtml(formatTanggal(m.tanggal))}</td>
                  <td><strong>${escapeHtml(m.namaBahan)}</strong></td>
                  <td><span class="badge ${m.perubahan >= 0 ? 'badge-success' : 'badge-warning'}">${escapeHtml(m.tipe)}</span></td>
                  <td class="num"><strong>${m.perubahan >= 0 ? '+' : ''}${m.perubahan}</strong></td>
                  <td class="num">${m.stokSebelum} → ${m.stokSesudah}</td>
                  <td>${escapeHtml(m.keterangan)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderScm() {
  initPoDefaults();
  const lowStok = Store.getNotifikasiStok();
  const perbandingan = Store.getPerbandinganPemasok();
  const selectedPemasok = Store.data.pemasok.find((p) => p.id === Number(state.poPemasokId)) || Store.data.pemasok[0];
  const totalPo = state.poItems.reduce((sum, it) => sum + Math.round((Number(it.qty) || 0) * (Number(it.hargaSatuan) || 0)), 0);

  return `
    <div class="tabs">
      <button class="tab-btn ${state.scmTab === 'kulakan' ? 'active' : ''}" data-scm-tab="kulakan">🛒 Daftar Kulakan &amp; Pembelian</button>
      <button class="tab-btn ${state.scmTab === 'pemasok' ? 'active' : ''}" data-scm-tab="pemasok">🚚 Perbandingan &amp; Data Pemasok (${Store.data.pemasok.length})</button>
    </div>

    ${state.scmTab === 'kulakan' ? `
      <div class="grid grid-2">
        <!-- Daftar Rekomendasi Kulakan -->
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">📋 Rekomendasi Belanja Bahan (${lowStok.length})</h2>
            <button class="btn btn-warning btn-sm" data-action="muat-kulakan">Muat ke Form Pembelian</button>
          </div>
          ${lowStok.length === 0 ? `
            <p style="color:var(--text-muted);margin:0;">Semua stok bahan masih aman di atas batas minimum.</p>
          ` : `
            <div class="table-wrap">
              <table style="min-width:440px;">
                <thead>
                  <tr><th>Bahan</th><th class="num">Sisa / Min</th><th>Rekomendasi Pemasok Termurah</th></tr>
                </thead>
                <tbody>
                  ${lowStok.map((s) => {
                    const row = perbandingan.find((r) => r.bahan.id === s.id);
                    const best = row?.penawaran?.[0];
                    return `
                      <tr>
                        <td><strong>${escapeHtml(s.nama)}</strong></td>
                        <td class="num"><span class="badge badge-danger">${s.jumlah} / ${s.minStok} ${escapeHtml(s.satuan)}</span></td>
                        <td>
                          ${best
                            ? `<strong>${escapeHtml(best.namaPemasok)}</strong> (${formatRp(best.harga)}/${escapeHtml(s.satuan)}) ${best.layananAntar ? '🚚' : ''}`
                            : 'Belum ada penawaran'}
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `}
        </section>

        <!-- Form Pembelian Bahan Baku -->
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">🧾 Catat Pembelian ke Pemasok</h2>
          </div>
          <form id="form-pembelian" class="form-grid">
            <div class="field">
              <label for="po-pemasok">Pilih Pemasok</label>
              <select id="po-pemasok" class="select">
                ${Store.data.pemasok.map((p) => `
                  <option value="${p.id}" ${Number(state.poPemasokId) === p.id ? 'selected' : ''}>
                    ${escapeHtml(p.nama)} — ${p.layananAntar ? '🚚 Ada Antar' : '🏪 Ambil Sendiri'}
                  </option>
                `).join('')}
              </select>
              ${selectedPemasok ? `<small style="color:var(--text-muted);">Info antar: ${escapeHtml(selectedPemasok.syaratAntar)} (${escapeHtml(selectedPemasok.estimasiKirim)})</small>` : ''}
            </div>

            <div class="table-wrap">
              <table style="min-width:460px;">
                <thead>
                  <tr><th>Bahan</th><th>Qty</th><th>Harga Satuan</th><th class="num">Subtotal</th><th></th></tr>
                </thead>
                <tbody>
                  ${state.poItems.map((it, idx) => {
                    const sub = Math.round((Number(it.qty) || 0) * (Number(it.hargaSatuan) || 0));
                    return `
                      <tr>
                        <td>
                          <select class="select" data-po-bahan="${idx}" style="min-width:140px;">
                            ${Store.data.stok.map((s) => `<option value="${s.id}" ${Number(it.bahanId) === s.id ? 'selected' : ''}>${escapeHtml(s.nama)} (${escapeHtml(s.satuan)})</option>`).join('')}
                          </select>
                        </td>
                        <td><input type="number" step="0.1" min="0.1" class="input" style="width:76px;" data-po-qty="${idx}" value="${it.qty}" /></td>
                        <td><input type="number" min="0" class="input" style="width:105px;" data-po-harga="${idx}" value="${it.hargaSatuan}" /></td>
                        <td class="num"><strong>${formatRp(sub)}</strong></td>
                        <td><button type="button" class="btn btn-outline btn-sm" data-po-remove="${idx}">✕</button></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-po-add-row">+ Tambah Baris Bahan</button>
              <strong>Total Pembelian: <span style="color:var(--primary);font-size:1.15rem;">${formatRp(totalPo)}</span></strong>
            </div>

            <div class="field">
              <label for="po-catatan">Catatan Pembelian</label>
              <input id="po-catatan" class="input" value="${escapeHtml(state.poCatatan)}" placeholder="Contoh: Kulakan mingguan / diantar pagi" />
            </div>

            <button type="submit" class="btn btn-primary btn-full">
              ✓ Simpan Pembelian (Otomatis Tambah Stok &amp; Catat Pengeluaran)
            </button>
          </form>
        </section>
      </div>

      <section class="card" style="margin-top:18px;">
        <div class="card-header">
          <h2 class="card-title">📜 Riwayat Pembelian Bahan Baku (${Store.data.pembelian.length})</h2>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Kode</th><th>Waktu</th><th>Pemasok</th><th>Rincian Bahan</th><th class="num">Total Biaya</th></tr>
            </thead>
            <tbody>
              ${Store.data.pembelian.map((po) => `
                <tr>
                  <td><strong>${escapeHtml(po.kode)}</strong></td>
                  <td>${escapeHtml(formatTanggal(po.tanggal))}</td>
                  <td>${escapeHtml(po.namaPemasok)} ${po.layananAntar ? '<span class="badge badge-success">Antar</span>' : ''}</td>
                  <td>${po.items.map((i) => `${escapeHtml(i.namaBahan)} (${i.qty} ${escapeHtml(i.satuan)})`).join(', ')}</td>
                  <td class="num"><strong>${formatRp(po.total)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    ` : `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">⚖️ Perbandingan Harga &amp; Layanan Antar-Pemasok</h2>
          <button class="btn btn-primary btn-sm" id="btn-open-tambah-pemasok">+ Tambah Pemasok</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Bahan Baku</th>
                <th>Pemasok &amp; Harga Penawaran</th>
                <th>Rekomendasi Termurah</th>
              </tr>
            </thead>
            <tbody>
              ${perbandingan.map((row) => {
                const best = row.penawaran[0];
                return `
                  <tr>
                    <td><strong>${escapeHtml(row.bahan.nama)}</strong> <small>(${escapeHtml(row.bahan.satuan)})</small></td>
                    <td>
                      <div style="display:flex;flex-direction:column;gap:4px;">
                        ${row.penawaran.map((o) => `
                          <div>
                            ${escapeHtml(o.namaPemasok)}: <strong>${formatRp(o.harga)}</strong>
                            ${o.isTermurah ? '<span class="badge badge-success">Termurah</span>' : ''}
                            ${o.layananAntar ? '<span class="badge badge-info">🚚 Antar</span>' : '<span class="badge badge-muted">Ambil Sendiri</span>'}
                          </div>
                        `).join('')}
                      </div>
                    </td>
                    <td>
                      <strong>${escapeHtml(best.namaPemasok)}</strong><br/>
                      <small style="color:var(--text-muted);">${formatRp(best.harga)}/${escapeHtml(row.bahan.satuan)} · ${escapeHtml(best.syaratAntar)}</small>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <div class="grid grid-2" style="margin-top:18px;">
        ${Store.data.pemasok.map((p) => `
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">${escapeHtml(p.nama)}</h3>
                <small style="color:var(--text-muted);">${escapeHtml(p.kontak)} · ${escapeHtml(p.alamat)}</small>
              </div>
              <button class="btn btn-outline btn-sm" data-edit-pemasok="${p.id}">Edit Harga</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
              <span class="badge ${p.layananAntar ? 'badge-success' : 'badge-muted'}">${p.layananAntar ? '🚚 Layanan Antar Tersedia' : '🏪 Ambil Sendiri'}</span>
              <span class="badge badge-info">⏱️ ${escapeHtml(p.estimasiKirim)}</span>
            </div>
            <p style="margin:0 0 8px;font-size:0.86rem;color:var(--text-muted);">Syarat antar: ${escapeHtml(p.syaratAntar)}</p>
            <div style="font-size:0.84rem;">
              <strong>Komoditas (${(p.daftarHarga || []).length}):</strong>
              ${(p.daftarHarga || []).map((h) => {
                const b = Store.data.stok.find((s) => s.id === h.bahanId);
                return b ? `${escapeHtml(b.nama)} (${formatRp(h.harga)})` : '';
              }).filter(Boolean).join(', ') || 'Belum ada daftar harga'}
            </div>
          </section>
        `).join('')}
      </div>
    `}
  `;
}

function renderKeuangan() {
  const r = Store.getRingkasanKeuangan('semua');
  const arusList = r.arusFiltered.filter((a) => state.arusFilter === 'semua' || a.tipe === state.arusFilter);
  const pelangganList = Store.getPelangganList();

  return `
    <div class="grid grid-kpi">
      <div class="kpi-card">
        <span class="kpi-label">Total Pemasukan</span>
        <span class="kpi-value success">${formatRp(r.pemasukan)}</span>
        <span class="kpi-foot">Otomatis dari penjualan &amp; pelunasan kasbon</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total Pengeluaran</span>
        <span class="kpi-value danger">${formatRp(r.pengeluaran)}</span>
        <span class="kpi-foot">Pembelian bahan baku &amp; operasional</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total Kerugian</span>
        <span class="kpi-value warning">${formatRp(r.totalKerugian)}</span>
        <span class="kpi-foot">Bahan rusak / terbuang</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Piutang / Kasbon Aktif</span>
        <span class="kpi-value primary">${formatRp(r.piutangAktif)}</span>
        <span class="kpi-foot">${r.jumlahUtangAktif} kasbon belum lunas</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Laba / Rugi Bersih</span>
        <span class="kpi-value ${r.labaRugi >= 0 ? 'success' : 'danger'}">${formatRp(r.labaRugi)}</span>
        <span class="kpi-foot">Pemasukan − Pengeluaran − Kerugian</span>
      </div>
    </div>

    <div class="tabs" style="margin-top:18px;">
      <button class="tab-btn ${state.keuanganTab === 'aruskas' ? 'active' : ''}" data-keu-tab="aruskas">💵 Arus Kas, Biaya &amp; Kerugian</button>
      <button class="tab-btn ${state.keuanganTab === 'kasbon' ? 'active' : ''}" data-keu-tab="kasbon">🤝 Utang Pelanggan (Kasbon) &amp; CRM</button>
    </div>

    ${state.keuanganTab === 'aruskas' ? `
      <div class="grid grid-2" style="margin-bottom:18px;">
        <section class="card">
          <div class="card-header"><h2 class="card-title">➕ Catat Pengeluaran Operasional</h2></div>
          <form id="form-pengeluaran-ops" class="form-grid">
            <div class="field">
              <label for="ops-nama">Nama Pengeluaran</label>
              <input id="ops-nama" class="input" required placeholder="Contoh: Isi ulang Gas LPG / Listrik" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="ops-jumlah">Nominal (Rp)</label>
                <input id="ops-jumlah" class="input" type="number" min="1" required placeholder="25000" />
              </div>
              <div class="field">
                <label for="ops-kat">Kategori</label>
                <select id="ops-kat" class="select">
                  <option value="Biaya Operasional">Biaya Operasional</option>
                  <option value="Utilitas & Gas">Utilitas &amp; Gas</option>
                  <option value="Perawatan Alat">Perawatan Alat</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Simpan Pengeluaran</button>
          </form>
        </section>

        <section class="card">
          <div class="card-header"><h2 class="card-title">📉 Catat Kerugian / Bahan Rusak</h2></div>
          <form id="form-kerugian" class="form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="rug-bahan">Terkait Bahan (opsional)</label>
                <select id="rug-bahan" class="select">
                  <option value="">— Kerugian Non-Stok —</option>
                  ${Store.data.stok.map((s) => `<option value="${s.id}">${escapeHtml(s.nama)} (${formatRp(s.hargaBeli)}/${escapeHtml(s.satuan)})</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="rug-qty">Jumlah Bahan Rusak</label>
                <input id="rug-qty" class="input" type="number" step="0.1" min="0" value="0" />
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="rug-nama">Nama Item / Kejadian</label>
                <input id="rug-nama" class="input" placeholder="Otomatis jika pilih bahan" />
              </div>
              <div class="field">
                <label for="rug-nilai">Nilai Kerugian (Rp)</label>
                <input id="rug-nilai" class="input" type="number" min="1" required placeholder="10000" />
              </div>
            </div>
            <div class="field">
              <label for="rug-ket">Keterangan</label>
              <input id="rug-ket" class="input" placeholder="Contoh: Basi / tumpah saat proses masak" />
            </div>
            <button type="submit" class="btn btn-danger">Catat Kerugian</button>
          </form>
        </section>
      </div>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📒 Buku Arus Kas Terintegrasi</h2>
          <div class="tabs" style="margin:0;">
            <button class="tab-btn ${state.arusFilter === 'semua' ? 'active' : ''}" data-arus-filter="semua">Semua</button>
            <button class="tab-btn ${state.arusFilter === 'pemasukan' ? 'active' : ''}" data-arus-filter="pemasukan">Pemasukan</button>
            <button class="tab-btn ${state.arusFilter === 'pengeluaran' ? 'active' : ''}" data-arus-filter="pengeluaran">Pengeluaran</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Waktu</th><th>Referensi</th><th>Tipe</th><th>Kategori</th><th>Deskripsi</th><th class="num">Nominal</th></tr>
            </thead>
            <tbody>
              ${arusList.map((a) => `
                <tr>
                  <td>${escapeHtml(formatTanggal(a.tanggal))}</td>
                  <td><code>${escapeHtml(a.refId || '-')}</code></td>
                  <td><span class="badge ${a.tipe === 'pemasukan' ? 'badge-success' : 'badge-danger'}">${a.tipe === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}</span></td>
                  <td>${escapeHtml(a.kategori)}</td>
                  <td>${escapeHtml(a.deskripsi)}</td>
                  <td class="num"><strong>${a.tipe === 'pemasukan' ? '+' : '-'}${formatRp(a.jumlah)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <section class="card" style="margin-top:18px;">
        <div class="card-header"><h2 class="card-title">⚠️ Daftar Catatan Kerugian (${Store.data.kerugian.length})</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Waktu</th><th>Item</th><th class="num">Qty</th><th>Keterangan</th><th class="num">Nilai Kerugian</th></tr></thead>
            <tbody>
              ${Store.data.kerugian.map((k) => `
                <tr>
                  <td>${escapeHtml(formatTanggal(k.tanggal))}</td>
                  <td><strong>${escapeHtml(k.namaItem)}</strong></td>
                  <td class="num">${k.qty > 0 ? `${k.qty} ${escapeHtml(k.satuan)}` : '-'}</td>
                  <td>${escapeHtml(k.keterangan)}</td>
                  <td class="num"><strong>${formatRp(k.nilai)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    ` : `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📝 Daftar Utang Pelanggan / Kasbon (${Store.data.utang.length})</h2>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pelanggan</th>
                <th>Ref Pesanan</th>
                <th>Tanggal</th>
                <th class="num">Total Utang</th>
                <th class="num">Dibayar</th>
                <th class="num">Sisa</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${Store.data.utang.map((u) => `
                <tr>
                  <td><strong>${escapeHtml(u.pelanggan)}</strong><br/><small style="color:var(--text-muted);">${escapeHtml(u.catatan || '')}</small></td>
                  <td><code>${escapeHtml(u.kodeTrx || '-')}</code></td>
                  <td>${escapeHtml(formatTanggal(u.tanggal))}</td>
                  <td class="num">${formatRp(u.jumlah)}</td>
                  <td class="num">${formatRp(u.dibayar)}</td>
                  <td class="num"><strong>${formatRp(u.sisa)}</strong></td>
                  <td>${u.lunas ? '<span class="badge badge-success">Lunas</span>' : '<span class="badge badge-warning">Belum Lunas</span>'}</td>
                  <td>
                    ${!u.lunas
                      ? `<button class="btn btn-success btn-sm" data-open-bayar-utang="${u.id}">Bayar / Lunasi</button>`
                      : `<small style="color:var(--text-muted);">Lunas ${escapeHtml(formatTanggal(u.tanggalLunas, false))}</small>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <section class="card" style="margin-top:18px;">
        <div class="card-header"><h2 class="card-title">🤝 Riwayat Pelanggan (CRM)</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nama Pelanggan</th><th>Catatan</th><th class="num">Jml Pesanan</th><th class="num">Total Belanja</th><th class="num">Kasbon Aktif</th></tr></thead>
            <tbody>
              ${pelangganList.map((p) => `
                <tr>
                  <td><strong>${escapeHtml(p.nama)}</strong></td>
                  <td>${escapeHtml(p.catatan || '-')}</td>
                  <td class="num">${p.totalTransaksi}</td>
                  <td class="num">${formatRp(p.totalBelanja)}</td>
                  <td class="num">${p.utangAktif > 0 ? `<span class="badge badge-warning">${formatRp(p.utangAktif)}</span>` : 'Rp0'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `}
  `;
}

function renderLaporan() {
  const r = Store.getRingkasanKeuangan(state.laporanPeriode);
  const lowStok = Store.getNotifikasiStok();

  // Menu terlaris
  const menuStats = new Map();
  for (const t of r.trxFiltered) {
    for (const it of t.items) {
      const prev = menuStats.get(it.nama) || { nama: it.nama, qty: 0, omzet: 0 };
      prev.qty += it.qty;
      prev.omzet += it.subtotal;
      menuStats.set(it.nama, prev);
    }
  }
  const topMenus = Array.from(menuStats.values()).sort((a, b) => b.qty - a.qty);

  const nilaiAsetStok = Store.data.stok.reduce((s, b) => s + (b.jumlah * (b.hargaBeli || 0)), 0);

  return `
    <div class="card no-print" style="margin-bottom:18px;">
      <div class="card-header" style="margin:0;">
        <div class="tabs" style="margin:0;">
          <button class="tab-btn ${state.laporanPeriode === 'hari' ? 'active' : ''}" data-lap-periode="hari">Hari Ini</button>
          <button class="tab-btn ${state.laporanPeriode === 'minggu' ? 'active' : ''}" data-lap-periode="minggu">7 Hari Terakhir</button>
          <button class="tab-btn ${state.laporanPeriode === 'bulan' ? 'active' : ''}" data-lap-periode="bulan">Bulan Ini</button>
          <button class="tab-btn ${state.laporanPeriode === 'semua' ? 'active' : ''}" data-lap-periode="semua">Semua Data</button>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-outline btn-sm" id="btn-export-csv">⬇️ Ekspor CSV</button>
          <button class="btn btn-primary btn-sm" data-action="print-page">🖨️ Cetak Laporan</button>
        </div>
      </div>
    </div>

    <!-- 1. Laporan Kondisi Keuangan (Laba / Rugi) -->
    <section class="card" style="margin-bottom:18px;">
      <div class="card-header"><h2 class="card-title">1. Laporan Laba / Rugi &amp; Kondisi Keuangan</h2></div>
      <div class="grid grid-kpi">
        <div class="kpi-card">
          <span class="kpi-label">Pemasukan</span>
          <span class="kpi-value success">${formatRp(r.pemasukan)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Pengeluaran</span>
          <span class="kpi-value danger">${formatRp(r.pengeluaran)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Kerugian</span>
          <span class="kpi-value warning">${formatRp(r.totalKerugian)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Laba / Rugi Bersih</span>
          <span class="kpi-value ${r.labaRugi >= 0 ? 'success' : 'danger'}">${formatRp(r.labaRugi)}</span>
        </div>
      </div>
    </section>

    <div class="grid grid-2" style="margin-bottom:18px;">
      <!-- 2. Laporan Penjualan -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">2. Laporan Penjualan &amp; Menu Terlaris</h2>
          <span class="badge badge-info">${r.jumlahTransaksi} Transaksi</span>
        </div>
        <div class="table-wrap">
          <table style="min-width:380px;">
            <thead><tr><th>Menu</th><th class="num">Terjual</th><th class="num">Nilai</th></tr></thead>
            <tbody>
              ${topMenus.length === 0 ? `<tr><td colspan="3" style="color:var(--text-muted);">Belum ada penjualan pada periode ini.</td></tr>` : topMenus.map((m) => `
                <tr>
                  <td><strong>${escapeHtml(m.nama)}</strong></td>
                  <td class="num">${m.qty} porsi</td>
                  <td class="num">${formatRp(m.omzet)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <!-- 3. Laporan Persediaan -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">3. Laporan Persediaan Bahan Baku</h2>
          <span class="badge ${lowStok.length > 0 ? 'badge-danger' : 'badge-success'}">${lowStok.length} Menipis</span>
        </div>
        <p style="margin:0 0 10px;font-size:0.86rem;color:var(--text-muted);">
          Estimasi total nilai stok tersimpan: <strong>${formatRp(nilaiAsetStok)}</strong>
        </p>
        <div class="table-wrap" style="max-height:260px;overflow-y:auto;">
          <table style="min-width:380px;">
            <thead><tr><th>Bahan</th><th class="num">Sisa</th><th class="num">Min</th><th>Status</th></tr></thead>
            <tbody>
              ${Store.data.stok.map((s) => `
                <tr>
                  <td>${escapeHtml(s.nama)}</td>
                  <td class="num">${s.jumlah} ${escapeHtml(s.satuan)}</td>
                  <td class="num">${s.minStok}</td>
                  <td>${s.jumlah <= s.minStok ? '<span class="badge badge-danger">Menipis</span>' : '<span class="badge badge-success">Aman</span>'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <div class="grid grid-2">
      <!-- 4. Laporan Pemasukan & Pengeluaran -->
      <section class="card">
        <div class="card-header"><h2 class="card-title">4. Rincian Pemasukan &amp; Pengeluaran</h2></div>
        <div class="table-wrap" style="max-height:280px;overflow-y:auto;">
          <table style="min-width:420px;">
            <thead><tr><th>Waktu</th><th>Kategori</th><th>Deskripsi</th><th class="num">Nominal</th></tr></thead>
            <tbody>
              ${r.arusFiltered.map((a) => `
                <tr>
                  <td>${escapeHtml(formatTanggal(a.tanggal))}</td>
                  <td>${escapeHtml(a.kategori)}</td>
                  <td>${escapeHtml(a.deskripsi)}</td>
                  <td class="num"><strong>${a.tipe === 'pemasukan' ? '+' : '-'}${formatRp(a.jumlah)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <!-- 5. Laporan Utang Pelanggan -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">5. Laporan Utang Pelanggan</h2>
          <span class="badge badge-warning">Aktif: ${formatRp(r.piutangAktif)}</span>
        </div>
        <div class="table-wrap" style="max-height:280px;overflow-y:auto;">
          <table style="min-width:400px;">
            <thead><tr><th>Pelanggan</th><th>Tanggal</th><th class="num">Sisa</th><th>Status</th></tr></thead>
            <tbody>
              ${Store.data.utang.map((u) => `
                <tr>
                  <td><strong>${escapeHtml(u.pelanggan)}</strong></td>
                  <td>${escapeHtml(formatTanggal(u.tanggal, false))}</td>
                  <td class="num">${formatRp(u.sisa)}</td>
                  <td>${u.lunas ? '<span class="badge badge-success">Lunas</span>' : '<span class="badge badge-warning">Belum Lunas</span>'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

// ── Main Render & Event Binding ───────────────────────────────────────────────
function render() {
  updateBadges();
  const views = {
    dashboard: renderDashboard,
    kasir: renderKasir,
    dapur: renderDapur,
    stok: renderStok,
    scm: renderScm,
    keuangan: renderKeuangan,
    laporan: renderLaporan,
  };
  elContent.innerHTML = (views[state.view] || renderDashboard)();
}

function bindGlobalEvents() {
  // Navigation
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });
  document.getElementById('btn-open-sidebar')?.addEventListener('click', () => toggleSidebar(true));
  document.getElementById('btn-close-sidebar')?.addEventListener('click', () => toggleSidebar(false));
  elBackdrop?.addEventListener('click', () => toggleSidebar(false));
  document.getElementById('topbar-stok-alert')?.addEventListener('click', () => setView('stok'));

  // Modal close
  document.getElementById('btn-close-modal')?.addEventListener('click', closeModal);
  elModalOverlay?.addEventListener('click', (e) => {
    if (e.target === elModalOverlay) closeModal();
  });

  // Reset dummy data
  document.getElementById('btn-reset-data')?.addEventListener('click', () => {
    Store.resetDummyData();
    state.cart = [];
    state.poItems = [];
    showToast('Data simulasi (dummy) berhasil direset ke kondisi awal.', 'info');
    render();
  });

  // Event delegation on main content
  elContent.addEventListener('click', (e) => {
    const target = e.target.closest('button, [data-nav]');
    if (!target) return;

    if (target.dataset.nav) {
      setView(target.dataset.nav);
      return;
    }
    if (target.dataset.action === 'muat-kulakan') {
      muatKulakanOtomatis();
      return;
    }
    if (target.dataset.kasirCat !== undefined) {
      state.kasirKategori = target.dataset.kasirCat;
      render();
      return;
    }
    if (target.dataset.addMenu) {
      const id = Number(target.dataset.addMenu);
      const m = Store.data.menu.find((x) => x.id === id);
      if (!m) return;
      const existing = state.cart.find((c) => c.id === id);
      if (existing) existing.qty += 1;
      else state.cart.push({ id: m.id, nama: m.nama, harga: m.harga, qty: 1 });
      render();
      return;
    }
    if (target.dataset.cartInc) {
      const c = state.cart.find((x) => x.id === Number(target.dataset.cartInc));
      if (c) c.qty += 1;
      render();
      return;
    }
    if (target.dataset.cartDec) {
      const id = Number(target.dataset.cartDec);
      const idx = state.cart.findIndex((x) => x.id === id);
      if (idx >= 0) {
        if (state.cart[idx].qty > 1) state.cart[idx].qty -= 1;
        else state.cart.splice(idx, 1);
      }
      render();
      return;
    }
    if (target.id === 'btn-clear-cart') {
      state.cart = [];
      state.kasirUangBayar = '';
      render();
      return;
    }
    if (target.dataset.modeBayar) {
      state.kasirModeBayar = target.dataset.modeBayar;
      render();
      return;
    }
    if (target.dataset.posCash !== undefined) {
      state.kasirUangBayar = String(target.dataset.posCash);
      render();
      return;
    }
    if (target.id === 'btn-submit-pesanan') {
      try {
        const trx = Store.buatPesanan({
          items: state.cart,
          namaPelanggan: state.kasirPelanggan,
          catatan: state.kasirCatatan,
          modeBayar: state.kasirModeBayar,
          uangDiterima: state.kasirUangBayar,
        });
        state.cart = [];
        state.kasirPelanggan = '';
        state.kasirCatatan = '';
        state.kasirUangBayar = '';
        showToast(`Pesanan ${trx.kode} masuk ke dapur (${trx.statusBayar === 'lunas' ? 'Lunas' : trx.statusBayar === 'kasbon' ? 'Kasbon' : 'Bayar Nanti'}).`, 'success');
        const lowCount = Store.getNotifikasiStok().length;
        if (lowCount > 0) {
          showToast(`Perhatian: ${lowCount} bahan baku menyentuh batas minimum.`, 'warning');
        }
        render();
        showStrukModal(trx.id);
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }
    if (target.dataset.openBayar) {
      showBayarTagihanModal(target.dataset.openBayar);
      return;
    }
    if (target.dataset.openStruk) {
      showStrukModal(target.dataset.openStruk);
      return;
    }
    if (target.dataset.dapurNext) {
      try {
        const trx = Store.ubahStatusDapur(target.dataset.dapurNext, target.dataset.status);
        showToast(`${trx.kode} diperbarui ke status: ${getLabelStatusDapur(trx.statusDapur).text}.`, 'info');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }
    if (target.dataset.stokTab) {
      state.stokTab = target.dataset.stokTab;
      render();
      return;
    }
    if (target.id === 'btn-open-tambah-bahan') {
      showTambahBahanModal();
      return;
    }
    if (target.id === 'btn-open-pemakaian') {
      showPemakaianProduksiModal();
      return;
    }
    if (target.id === 'btn-open-opname') {
      showStockOpnameModal();
      return;
    }
    if (target.dataset.quickPakai) {
      showPemakaianProduksiModal(target.dataset.quickPakai);
      return;
    }
    if (target.dataset.quickOpname) {
      showStockOpnameModal(target.dataset.quickOpname);
      return;
    }
    if (target.dataset.scmTab) {
      state.scmTab = target.dataset.scmTab;
      render();
      return;
    }
    if (target.id === 'btn-po-add-row') {
      const first = Store.data.stok[0];
      const pem = Store.data.pemasok.find((p) => p.id === Number(state.poPemasokId));
      const offer = pem?.daftarHarga?.find((h) => h.bahanId === first.id);
      state.poItems.push({
        bahanId: first.id,
        qty: 1,
        hargaSatuan: offer ? offer.harga : (first.hargaBeli || 10000),
      });
      render();
      return;
    }
    if (target.dataset.poRemove !== undefined) {
      state.poItems.splice(Number(target.dataset.poRemove), 1);
      render();
      return;
    }
    if (target.id === 'btn-open-tambah-pemasok') {
      showPemasokModal(null);
      return;
    }
    if (target.dataset.editPemasok) {
      showPemasokModal(target.dataset.editPemasok);
      return;
    }
    if (target.dataset.keuTab) {
      state.keuanganTab = target.dataset.keuTab;
      render();
      return;
    }
    if (target.dataset.arusFilter) {
      state.arusFilter = target.dataset.arusFilter;
      render();
      return;
    }
    if (target.dataset.openBayarUtang) {
      showBayarUtangModal(target.dataset.openBayarUtang);
      return;
    }
    if (target.dataset.lapPeriode) {
      state.laporanPeriode = target.dataset.lapPeriode;
      render();
      return;
    }
    if (target.dataset.action === 'print-page') {
      window.print();
      return;
    }
    if (target.id === 'btn-export-csv') {
      const r = Store.getRingkasanKeuangan(state.laporanPeriode);
      const rows = [
        ['Waktu', 'Referensi', 'Tipe', 'Kategori', 'Deskripsi', 'Nominal'],
        ...r.arusFiltered.map((a) => [
          formatTanggal(a.tanggal),
          a.refId || '',
          a.tipe,
          a.kategori,
          a.deskripsi,
          a.tipe === 'pemasukan' ? a.jumlah : -a.jumlah,
        ]),
      ];
      const csv = rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'laporan-kedai-ndrojos.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('File CSV laporan berhasil diunduh.', 'success');
    }
  });

  // Input events inside main content
  elContent.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'kasir-search') {
      const pos = t.selectionStart;
      state.kasirCari = t.value;
      render();
      const restored = document.getElementById('kasir-search');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(pos, pos);
      }
      return;
    }
    if (t.id === 'kasir-pelanggan') {
      state.kasirPelanggan = t.value;
      return;
    }
    if (t.id === 'kasir-catatan') {
      state.kasirCatatan = t.value;
      return;
    }
    if (t.id === 'kasir-uang-bayar') {
      state.kasirUangBayar = t.value;
      const totalCart = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
      const bayarNum = Number(t.value) || 0;
      const diff = bayarNum - totalCart;
      const lbl = document.getElementById('kasir-kembalian-text');
      if (lbl) {
        lbl.textContent = totalCart === 0 ? 'Rp0' : (diff >= 0 ? formatRp(diff) : (bayarNum > 0 ? `Kurang ${formatRp(Math.abs(diff))}` : 'Rp0'));
        lbl.className = `kpi-value ${totalCart > 0 && diff >= 0 ? 'success' : (bayarNum > 0 && diff < 0 ? 'danger' : '')}`;
      }
      return;
    }
    if (t.dataset.poQty !== undefined) {
      const idx = Number(t.dataset.poQty);
      if (state.poItems[idx]) state.poItems[idx].qty = Number(t.value) || 0;
      return;
    }
    if (t.dataset.poHarga !== undefined) {
      const idx = Number(t.dataset.poHarga);
      if (state.poItems[idx]) state.poItems[idx].hargaSatuan = Number(t.value) || 0;
      return;
    }
    if (t.id === 'po-catatan') {
      state.poCatatan = t.value;
    }
  });

  elContent.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.editMinstok) {
      try {
        Store.updateBatasMinimum(t.dataset.editMinstok, t.value);
        showToast('Batas minimum stok diperbarui.', 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }
    if (t.id === 'po-pemasok') {
      state.poPemasokId = Number(t.value);
      const pem = Store.data.pemasok.find((p) => p.id === state.poPemasokId);
      state.poItems = state.poItems.map((it) => {
        const offer = pem?.daftarHarga?.find((h) => h.bahanId === Number(it.bahanId));
        const stokDef = Store.data.stok.find((s) => s.id === Number(it.bahanId));
        return {
          ...it,
          hargaSatuan: offer ? offer.harga : (stokDef?.hargaBeli || it.hargaSatuan),
        };
      });
      render();
      return;
    }
    if (t.dataset.poBahan !== undefined) {
      const idx = Number(t.dataset.poBahan);
      const bahanId = Number(t.value);
      const pem = Store.data.pemasok.find((p) => p.id === Number(state.poPemasokId));
      const offer = pem?.daftarHarga?.find((h) => h.bahanId === bahanId);
      const stokDef = Store.data.stok.find((s) => s.id === bahanId);
      if (state.poItems[idx]) {
        state.poItems[idx].bahanId = bahanId;
        state.poItems[idx].hargaSatuan = offer ? offer.harga : (stokDef?.hargaBeli || 10000);
      }
      render();
      return;
    }
    if (t.id === 'rug-bahan') {
      const bahan = Store.data.stok.find((s) => s.id === Number(t.value));
      if (bahan) {
        const namaInput = document.getElementById('rug-nama');
        const qtyInput = document.getElementById('rug-qty');
        const nilaiInput = document.getElementById('rug-nilai');
        if (namaInput && !namaInput.value) namaInput.value = bahan.nama;
        const qty = roundQty(Number(qtyInput?.value) || 1);
        if (qtyInput && Number(qtyInput.value) === 0) qtyInput.value = 1;
        if (nilaiInput) nilaiInput.value = Math.round(qty * (bahan.hargaBeli || 0));
      }
    }
  });

  // Form submissions inside main content
  elContent.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;

    if (form.id === 'form-pembelian') {
      try {
        const po = Store.catatPembelian({
          pemasokId: state.poPemasokId,
          items: state.poItems,
          catatan: state.poCatatan,
        });
        state.poItems = [];
        state.poCatatan = '';
        showToast(`Pembelian ${po.kode} disimpan! Stok & Pengeluaran otomatis diperbarui.`, 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-pengeluaran-ops') {
      try {
        Store.catatPengeluaranOperasional({
          nama: document.getElementById('ops-nama').value,
          jumlah: document.getElementById('ops-jumlah').value,
          kategori: document.getElementById('ops-kat').value,
        });
        showToast('Pengeluaran operasional berhasil dicatat.', 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-kerugian') {
      try {
        Store.catatKerugian({
          bahanId: document.getElementById('rug-bahan').value || null,
          qty: document.getElementById('rug-qty').value,
          namaItem: document.getElementById('rug-nama').value,
          nilai: document.getElementById('rug-nilai').value,
          keterangan: document.getElementById('rug-ket').value,
        });
        showToast('Catatan kerugian berhasil disimpan.', 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    }
  });

  // Modal clicks & form submits
  elModalBody.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.action === 'close-modal') {
      closeModal();
      return;
    }
    if (btn.dataset.action === 'print-page') {
      window.print();
      return;
    }
    if (btn.id === 'btn-ubah-kasbon') {
      const trxId = btn.dataset.trxId;
      const trx = Store.data.transaksi.find((t) => t.id === Number(trxId));
      const nama = trx && trx.namaPelanggan !== 'Pelanggan Umum'
        ? trx.namaPelanggan
        : prompt('Masukkan nama pelanggan untuk dicatat sebagai kasbon:', '');
      if (nama === null) return;
      try {
        Store.prosesPembayaran(trxId, 0, 'kasbon', nama);
        closeModal();
        showToast(`Pesanan ${trx.kode} dicatat sebagai kasbon (${nama}).`, 'warning');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    }
  });

  elModalBody.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;

    if (form.id === 'form-bayar-tagihan') {
      try {
        const trx = Store.prosesPembayaran(
          form.dataset.trxId,
          document.getElementById('modal-uang-bayar').value,
          'lunas'
        );
        closeModal();
        showToast(`Pembayaran ${trx.kode} lunas! Kembalian: ${formatRp(trx.kembalian)}.`, 'success');
        render();
        showStrukModal(trx.id);
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-tambah-bahan') {
      try {
        const item = Store.tambahBahan({
          nama: document.getElementById('tb-nama').value,
          satuan: document.getElementById('tb-satuan').value,
          jumlah: document.getElementById('tb-jumlah').value,
          minStok: document.getElementById('tb-min').value,
          hargaBeli: document.getElementById('tb-harga').value,
          pemakaianPerPorsi: document.getElementById('tb-porsi').value,
        });
        closeModal();
        showToast(`Bahan "${item.nama}" ditambahkan ke persediaan.`, 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-pemakaian-produksi') {
      try {
        const s = Store.catatPemakaianProduksi(
          document.getElementById('pp-bahan').value,
          document.getElementById('pp-qty').value,
          document.getElementById('pp-ket').value
        );
        closeModal();
        showToast(`Pemakaian ${s.nama} dicatat. Sisa stok: ${s.jumlah} ${s.satuan}.`, s.jumlah <= s.minStok ? 'warning' : 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-stock-opname') {
      try {
        const s = Store.simpanStockOpname(
          document.getElementById('so-bahan').value,
          document.getElementById('so-fisik').value,
          document.getElementById('so-ket').value
        );
        closeModal();
        showToast(`Stock opname ${s.nama} disimpan (${s.jumlah} ${s.satuan}).`, 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-pemasok') {
      try {
        const daftarHarga = Array.from(form.querySelectorAll('.pemasok-harga-input'))
          .map((inp) => ({
            bahanId: Number(inp.dataset.bahanId),
            harga: Number(inp.value) || 0,
          }))
          .filter((h) => h.harga > 0);
        const pem = Store.simpanPemasok({
          id: form.dataset.pemasokId ? Number(form.dataset.pemasokId) : null,
          nama: document.getElementById('pm-nama').value,
          kontak: document.getElementById('pm-kontak').value,
          alamat: document.getElementById('pm-alamat').value,
          layananAntar: document.getElementById('pm-antar').value === 'true',
          estimasiKirim: document.getElementById('pm-estimasi').value,
          syaratAntar: document.getElementById('pm-syarat').value,
          daftarHarga,
        });
        closeModal();
        showToast(`Data pemasok "${pem.nama}" berhasil disimpan.`, 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-bayar-utang') {
      try {
        const u = Store.bayarUtang(form.dataset.utangId, document.getElementById('bu-nominal').value);
        closeModal();
        showToast(u.lunas ? `Kasbon ${u.pelanggan} telah LUNAS.` : `Pembayaran cicilan kasbon ${u.pelanggan} dicatat.`, 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    }
  });
}

function startClock() {
  const elClock = document.getElementById('live-clock');
  const tick = () => {
    if (!elClock) return;
    const now = new Date();
    elClock.textContent = now.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };
  tick();
  setInterval(tick, 15000);
}

// ── Boot ──────────────────────────────────────────────────────────────────────
Store.load();
bindGlobalEvents();
startClock();
render();
