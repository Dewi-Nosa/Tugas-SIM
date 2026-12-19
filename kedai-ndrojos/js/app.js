import { Store, formatRp, formatTanggal, escapeHtml, roundQty, getStatusStok, normalizeStatusBayar, isStatusLunas } from './store.js?v=20261216a';
import { buildDecisionBundle, renderDecisionECharts, disposeDecisionCharts } from './analytics.js?v=20261218';

const VIEW_META = {
  dashboard: {
    title: 'Dashboard Operasional',
  },
  kasir: {
    title: 'Kasir & Pesanan',
  },
  utang: {
    title: 'Utang Pelanggan (Piutang & Kasbon)',
  },
  dapur: {
    title: 'Antrean Dapur',
  },
  stok: {
    title: 'Manajemen Stok',
  },
  scm: {
    title: 'Supplier & Pembelian',
  },
  keuangan: {
    title: 'Keuangan & Arus Kas',
  },
  laporan: {
    title: 'Laporan Terintegrasi',
  },
  pengaturan: {
    title: 'Pengaturan Sistem & Akun',
  },
};

const state = {
  view: 'dashboard',
  session: null,
  loginError: '',
  pengaturanTab: 'profil', // 'profil' | 'pembayaran' | 'operasional' | 'akses' | 'cadangan' | 'akun_saya'
  editRekeningId: null,
  kasirKategori: 'Semua', // 'Semua' | 'Makanan' | 'Minuman'
  kasirCari: '',
  cart: [],
  kasirPelanggan: '',
  kasirNoHp: '',
  kasirCatatan: '',
  kasirMetodeBayar: 'tunai', // 'tunai' | 'qris' | 'transfer' | 'kasbon'
  kasirUangBayar: '',
  kasirPembayaranTerverifikasi: false,
  kasirRekeningId: '',
  utangCari: '',
  utangFilter: 'semua', // 'semua' | 'lunas' | 'belum_lunas'
  stokTab: 'persediaan', // 'persediaan' | 'mutasi'
  scmTab: 'supplier',    // 'supplier' | 'kulakan' | 'perbandingan'
  supplierSearch: '',
  supplierFilterAntar: 'semua', // 'semua' | 'antar'
  poPemasokId: 1,
  poItems: [],           // [{ bahanId, qty, hargaSatuan }]
  poCatatan: '',
  arusFilter: 'semua',
  laporanArusFilter: 'semua',
  laporanPeriode: 'semua',
  laporanSection: 'laba_rugi', // 'laba_rugi' | 'penjualan' | 'persediaan' | 'utang' | 'semua'
  laporanDari: '',
  laporanSampai: '',
  dashboardPeriode: '7hari', // '7hari' | '30hari' | 'bulan' | 'custom'
  dashboardDari: '',
  dashboardSampai: '',
  dashboardCrowdMode: 'hari', // 'hari' | 'jam'
  dapurRiwayatTab: 'semua', // 'semua' | 'selesai' | 'dibatalkan'
  dapurRiwayatCari: '',
  dapurRiwayatTanggal: '',
  notifOpen: false,
  weather: {
    status: 'loading', // 'loading' | 'ready' | 'error'
    temp: null,
    humidity: null,
    windSpeed: null,
    code: null,
    label: 'Memuat data cuaca...',
    iconKey: 'cloud',
    locationName: 'Sleman, D.I. Yogyakarta',
    updatedAt: null,
    isLive: false,
  },
};

// ── Monochrome Professional SVG Icons ─────────────────────────────────────────
function svgIcon(name, size = 16) {
  const s = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  const icons = {
    sun: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="#fef3c7"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
    'cloud-sun': `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v2" stroke="#f59e0b"/><path d="m4.93 4.93 1.41 1.41" stroke="#f59e0b"/><path d="M20 12h2" stroke="#f59e0b"/><path d="m19.07 4.93-1.41 1.41" stroke="#f59e0b"/><path d="M15.947 12.65a4 4 0 0 0-5.925-4.128" stroke="#f59e0b" fill="#fef3c7"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" stroke="#64748b" fill="#f1f5f9"/></svg>`,
    cloud: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="#e2e8f0" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`,
    rain: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" stroke="#64748b" fill="#e2e8f0"/><path d="M16 14v6" stroke="#0284c7"/><path d="M8 14v6" stroke="#0284c7"/><path d="M12 16v6" stroke="#0284c7"/></svg>`,
    storm: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973" stroke="#475569" fill="#cbd5e1"/><path d="m13 12-3 5h4l-3 5" stroke="#eab308"/></svg>`,
    bell: `<svg ${s}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    refresh: `<svg ${s}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
    lightbulb: `<svg ${s}><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`,
    trending: `<svg ${s}><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`,
    activity: `<svg ${s}><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
    award: `<svg ${s}><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
    flame: `<svg ${s}><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
    card: `<svg ${s}><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>`,
    utensils: `<svg ${s}><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
    cup: `<svg ${s}><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" x2="6" y1="2" y2="4"/><line x1="10" x2="10" y1="2" y2="4"/><line x1="14" x2="14" y1="2" y2="4"/></svg>`,
    cart: `<svg ${s}><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>`,
    clock: `<svg ${s}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    edit: `<svg ${s}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    printer: `<svg ${s}><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>`,
    download: `<svg ${s}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
    box: `<svg ${s}><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
    truck: `<svg ${s}><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`,
    check: `<svg ${s}><polyline points="20 6 9 17 4 12"/></svg>`,
    plus: `<svg ${s}><path d="M5 12h14"/><path d="M12 5v14"/></svg>`,
    minus: `<svg ${s}><path d="M5 12h14"/></svg>`,
    file: `<svg ${s}><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    alert: `<svg ${s}><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>`,
    phone: `<svg ${s}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
    copy: `<svg ${s}><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
    star: `<svg ${s}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    mapPin: `<svg ${s}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
    settings: `<svg ${s}><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>`,
    shield: `<svg ${s}><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>`,
    user: `<svg ${s}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    users: `<svg ${s}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    lock: `<svg ${s}><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
    unlock: `<svg ${s}><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`,
    eye: `<svg ${s}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
    eyeOff: `<svg ${s}><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`,
    logout: `<svg ${s}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`,
    upload: `<svg ${s}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>`,
    x: `<svg ${s}><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  };
  return icons[name] || icons.box;
}

// ── DOM References ────────────────────────────────────────────────────────────
const elLoginScreen = document.getElementById('login-screen');
const elAppShell = document.getElementById('app-shell');
const elMobileBottomNav = document.querySelector('.mobile-bottom-nav');
const elContent = document.getElementById('app-content');
const elPageTitle = document.getElementById('page-title');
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

let lastFocusedBeforeModal = null;

function openModal(title, html) {
  lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  elModalTitle.textContent = title;
  elModalBody.innerHTML = html;
  elModalOverlay.classList.remove('hidden');
  const firstFocus = elModalOverlay.querySelector('input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)');
  firstFocus?.focus();
}

let activeConfirmHandler = null;

function closeModal() {
  elModalOverlay.classList.add('hidden');
  elModalBody.innerHTML = '';
  activeConfirmHandler = null;
  if (lastFocusedBeforeModal && document.contains(lastFocusedBeforeModal)) {
    lastFocusedBeforeModal.focus();
  }
  lastFocusedBeforeModal = null;
}

function showConfirmModal({ title, message, confirmLabel = 'Ya, Hapus', confirmClass = 'btn-danger', onConfirm }) {
  activeConfirmHandler = onConfirm;
  openModal(title || 'Konfirmasi', `
    <div class="form-grid" id="confirm-modal-box">
      <div class="form-error" data-form-error hidden></div>
      <p style="margin:0;color:var(--text);font-size:0.94rem;">${escapeHtml(message)}</p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="button" class="btn ${confirmClass}" id="btn-confirm-modal-ok">${escapeHtml(confirmLabel)}</button>
      </div>
    </div>
  `);
}

// ── Inline Validation & Anti Double-Submit ───────────────────────────────────
function showFormError(form, message) {
  if (!form) return;
  const box = form.querySelector('[data-form-error]');
  if (box) {
    box.textContent = message;
    box.hidden = false;
  }
  const firstInvalid = form.querySelector('.input.invalid, .select.invalid, .textarea.invalid');
  if (firstInvalid) firstInvalid.focus();
}

function clearFormError(form) {
  if (!form) return;
  const box = form.querySelector('[data-form-error]');
  if (box) {
    box.textContent = '';
    box.hidden = true;
  }
  form.querySelectorAll('.input.invalid, .select.invalid, .textarea.invalid').forEach((el) => {
    el.classList.remove('invalid');
  });
}

function setInlineError(input, message) {
  if (!input) return;
  const wrap = input.closest('.field') || input.parentElement;
  let box = wrap ? wrap.querySelector('.inline-error') : null;
  if (!box && wrap) {
    box = document.createElement('div');
    box.className = 'inline-error';
    wrap.appendChild(box);
  }
  if (box) {
    box.textContent = message || '';
    box.hidden = !message;
  }
  input.classList.toggle('invalid', Boolean(message));
}

function beginSubmit(form) {
  if (!form || form.dataset.submitting === '1') return false;
  form.dataset.submitting = '1';
  const btn = form.querySelector('button[type="submit"]');
  if (btn) {
    btn.dataset.originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
  }
  clearFormError(form);
  return true;
}

function endSubmit(form) {
  if (!form) return;
  delete form.dataset.submitting;
  const btn = form.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = false;
    if (btn.dataset.originalText) btn.textContent = btn.dataset.originalText;
  }
}

function toggleSidebar(open) {
  const isOpen = Boolean(open);
  const wasOpen = elSidebar.classList.contains('open');
  elSidebar.classList.toggle('open', isOpen);
  elBackdrop.classList.toggle('hidden', !isOpen);
  const openBtn = document.getElementById('btn-open-sidebar');
  if (openBtn) {
    openBtn.setAttribute('aria-expanded', String(isOpen));
    if (!isOpen && wasOpen && window.innerWidth <= 820) {
      openBtn.focus();
    }
  }
  if (isOpen) {
    document.getElementById('btn-close-sidebar')?.focus();
  }
}

function getInitials(nama) {
  const parts = String(nama || 'KN').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getRoleLabel(role) {
  return role === 'pemilik' ? 'Pemilik' : 'Karyawan';
}

function getActivePermissions() {
  const role = state.session?.role || 'karyawan';
  return Store.getPermissionsForRole(role);
}

function applyStoreThemeAndBranding() {
  const profil = Store.data?.pengaturan?.profil || {};
  const ops = Store.data?.pengaturan?.operasional || {};
  const namaKedai = profil.namaKedai || 'Kedai Ndrojos';
  const tagline = profil.tagline || 'Sistem Operasional Terintegrasi';
  document.title = `${namaKedai}: ${tagline}`;
  const brandTitle = document.getElementById('sidebar-brand-title');
  if (brandTitle) brandTitle.textContent = namaKedai;
  const brandLogo = document.getElementById('sidebar-brand-logo');
  if (brandLogo && profil.fotoProfil) brandLogo.src = profil.fotoProfil;
  document.body.dataset.density = ops.modeTampilan === 'padat' ? 'padat' : 'nyaman';
}

function updateShellSessionUI() {
  const session = state.session;
  const isLoggedIn = Boolean(session);

  elLoginScreen?.classList.toggle('hidden', isLoggedIn);
  elAppShell?.classList.toggle('hidden', !isLoggedIn);
  elMobileBottomNav?.classList.toggle('hidden', !isLoggedIn);

  if (!isLoggedIn) {
    renderLoginScreen();
    return;
  }

  const role = session.role === 'pemilik' ? 'pemilik' : 'karyawan';
  const roleLabel = getRoleLabel(role);
  const infoAkses = role === 'pemilik' ? 'Akses penuh 24 jam' : `Akses ${Store.LABEL_JAM_KERJA}`;

  const sidebarUser = document.getElementById('sidebar-user-card');
  if (sidebarUser) {
    sidebarUser.innerHTML = `
      <div class="user-avatar ${role}">${escapeHtml(getInitials(session.nama))}</div>
      <div class="sidebar-user-meta">
        <div class="sidebar-user-name">${escapeHtml(session.nama)}</div>
        <div class="sidebar-user-role" title="${escapeHtml(infoAkses)}">${escapeHtml(roleLabel)} · ${escapeHtml(infoAkses)}</div>
      </div>
    `;
  }

  const topbarUserLbl = document.getElementById('topbar-user-label');
  const topbarRoleBadge = document.getElementById('topbar-role-badge');
  if (topbarUserLbl) topbarUserLbl.textContent = session.nama;
  if (topbarRoleBadge) {
    topbarRoleBadge.textContent = roleLabel;
    topbarRoleBadge.className = `role-pill ${role}`;
    topbarRoleBadge.title = infoAkses;
  }

  // Filter menu navigasi berdasarkan hak akses peran (Pemilik vs Karyawan)
  document.querySelectorAll('.nav-item[data-view], .mbn-item[data-view]').forEach((btn) => {
    const allowed = Store.canAccessView(role, btn.dataset.view);
    btn.classList.toggle('hidden', !allowed);
  });

  const resetBtn = document.getElementById('btn-reset-data');
  if (resetBtn) {
    resetBtn.classList.toggle('hidden', role !== 'pemilik');
  }

  if (!Store.canAccessView(role, state.view)) {
    state.view = 'dashboard';
  }
}

function setView(viewName) {
  if (!VIEW_META[viewName]) return;
  if (state.session) {
    const verified = Store.getSession();
    if (!verified) {
      state.session = null;
      render();
      return;
    }
    state.session = verified;
  }
  const role = state.session?.role || 'karyawan';
  if (state.session && !Store.canAccessView(role, viewName)) {
    showToast('Menu ini hanya dapat diakses oleh Pemilik (atau ubah izin di Pengaturan).', 'warning');
    return;
  }
  if (viewName === 'pengaturan' && role !== 'pemilik' && ['profil', 'pembayaran', 'akses', 'cadangan'].includes(state.pengaturanTab)) {
    state.pengaturanTab = 'akun_saya';
  }
  state.view = viewName;
  try {
    sessionStorage.setItem('kedaiNdrojosActiveView', viewName);
  } catch { /* abaikan jika sessionStorage dibatasi */ }
  state.notifOpen = false;
  elPageTitle.textContent = VIEW_META[viewName].title;

  document.querySelectorAll('.nav-item, .mbn-item').forEach((btn) => {
    const isActive = btn.dataset.view === viewName;
    btn.classList.toggle('active', isActive);
    if (isActive) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  toggleSidebar(false);
  render();
}

function updateTopbarNotifications() {
  const lowStok = Store.getNotifikasiStok();
  const belumBayar = Store.getPesananBelumBayar();
  const totalNotif = lowStok.length + (belumBayar.length > 0 ? 1 : 0);

  const countEl = document.getElementById('topbar-notif-count');
  const popoverEl = document.getElementById('topbar-notif-popover');
  const notifBtn = document.getElementById('topbar-notif-btn');
  if (notifBtn) notifBtn.setAttribute('aria-expanded', String(Boolean(state.notifOpen)));
  if (countEl) {
    countEl.textContent = totalNotif;
    countEl.classList.toggle('hidden', totalNotif <= 0);
  }
  if (popoverEl) {
    popoverEl.classList.toggle('hidden', !state.notifOpen);
    if (state.notifOpen) {
      popoverEl.innerHTML = `
        <div class="notif-popover-head">
          <strong>Notifikasi</strong>
          <span class="badge ${totalNotif > 0 ? 'badge-danger' : 'badge-success'}">${totalNotif}</span>
        </div>
        <div class="notif-popover-body">
          ${lowStok.length === 0 && belumBayar.length === 0 ? `
            <div class="notif-popover-empty">Semua stok dan transaksi dalam kondisi aman.</div>
          ` : `
            ${lowStok.map((s) => `
              <div class="notif-popover-item">
                <div>
                  <strong>${escapeHtml(s.nama)}</strong>
                  <div class="notif-popover-sub">Sisa ${s.jumlah} ${escapeHtml(s.satuan)} (min ${s.minStok})</div>
                </div>
                <span class="badge badge-danger">Menipis</span>
              </div>
            `).join('')}
            ${belumBayar.length > 0 ? `
              <div class="notif-popover-item">
                <div>
                  <strong>Pesanan Menunggu Pembayaran</strong>
                  <div class="notif-popover-sub">${belumBayar.length} pesanan belum dilunasi</div>
                </div>
                <span class="badge badge-warning">${belumBayar.length}</span>
              </div>
            ` : ''}
          `}
        </div>
        <div class="notif-popover-foot">
          <button type="button" class="btn btn-outline btn-sm" data-popover-nav="stok">Lihat Stok</button>
          ${lowStok.length > 0 ? `<button type="button" class="btn btn-primary btn-sm" data-popover-action="muat-kulakan">Buat Kulakan</button>` : ''}
        </div>
      `;
    }
  }
}

function updateTopbarWeather() {
  const iconEl = document.getElementById('topbar-weather-icon');
  const textEl = document.getElementById('topbar-weather-text');
  const wrapEl = document.getElementById('topbar-weather');
  const w = state.weather;
  const weatherClass = `weather-${w.iconKey || 'cloud'}`;
  if (iconEl) iconEl.innerHTML = svgIcon(w.iconKey, 15);
  if (textEl) textEl.textContent = w.temp !== null ? `${w.temp}°C` : '--°C';
  if (wrapEl) {
    wrapEl.className = `topbar-chip ${weatherClass}`;
    wrapEl.title = `${w.locationName} · ${w.label}`;
  }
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
  setBadge('badge-scm', lowStok);
  setBadge('badge-dapur', dapurAktif);
  setBadge('badge-belum-bayar', belumBayar);
  setBadge('badge-utang', utangAktif);
  updateTopbarNotifications();
  updateTopbarWeather();
}

function getLabelStatusDapur(status) {
  const map = {
    antrean:    { text: 'Menunggu', cls: 'badge-warning' },
    dimasak:    { text: 'Diproses', cls: 'badge-info' },
    siap:       { text: 'Diproses', cls: 'badge-info' },
    selesai:    { text: 'Selesai', cls: 'badge-success' },
    dibatalkan: { text: 'Dibatalkan', cls: 'badge-danger' },
  };
  return map[status] || { text: status, cls: 'badge-muted' };
}

function getLabelStatusBayar(status) {
  const map = {
    lunas:                { text: 'Berhasil / Lunas', cls: 'badge-success' },
    belum_bayar:          { text: 'Belum Dibayar', cls: 'badge-danger' },
    menunggu_konfirmasi:  { text: 'Menunggu Konfirmasi', cls: 'badge-warning' },
    kasbon:               { text: 'Belum Lunas / Kasbon', cls: 'badge-warning' },
  };
  return map[normalizeStatusBayar(status)] || { text: status, cls: 'badge-muted' };
}

function getLabelMetodeBayar(metode) {
  const map = {
    tunai: 'Tunai',
    qris: 'QRIS',
    transfer: 'Transfer Bank',
    kasbon: 'Kasbon',
    utang: 'Kasbon',
    piutang: 'Kasbon',
    dp: 'Kasbon',
    belum_bayar: 'Belum Bayar',
  };
  return map[metode] || 'Tunai';
}

function getPembayaranConfig() {
  // Gunakan config yang sudah dinormalisasi Store agar UI dan validasi database selaras.
  const cfg = Store.getPembayaranConfig();
  return {
    qris: cfg.qris?.dataUrl ? cfg.qris : null,
    rekening: Array.isArray(cfg.rekening) ? cfg.rekening : [],
  };
}

function getRekeningTerpilih(rekeningId) {
  const { rekening } = getPembayaranConfig();
  return (
    rekening.find((r) => r.id === Number(rekeningId)) ||
    rekening.find((r) => r.utama) ||
    rekening[0] ||
    null
  );
}

function paymentStatusFor(metode, total, uang, verified = false) {
  // Kasbon tetap berstatus belum lunas meskipun ada DP; pelunasannya dicatat terpisah.
  if (metode === 'kasbon') return 'kasbon';
  if (metode === 'qris' || metode === 'transfer') {
    return verified ? 'lunas' : 'menunggu_konfirmasi';
  }
  return total > 0 && Number(uang) >= total ? 'menunggu_konfirmasi' : 'belum_bayar';
}

/**
 * Panel detail metode pembayaran yang dipakai bersama oleh halaman Kasir dan modal
 * "Proses Bayar". `prefix` membedakan ID agar tidak bentrok saat modal terbuka.
 */
function renderPaymentDetailPanel(metode, total, opts = {}) {
  const prefix = opts.prefix || 'kasir';
  const uangRaw = opts.uang ?? '';
  const uang = Number(uangRaw) || 0;
  const verified = Boolean(opts.verified);
  const { qris, rekening } = getPembayaranConfig();
  const status = getLabelStatusBayar(paymentStatusFor(metode, total, uang, verified));
  const totalLine = `
    <div class="payment-total-line">
      <span>Total pesanan</span>
      <strong>${formatRp(total)}</strong>
    </div>
  `;

  if (metode === 'tunai') {
    return `
      <div class="payment-detail-card" data-payment-panel="tunai">
        <div class="payment-detail-head">
          <strong>Pembayaran Tunai</strong>
          <span class="badge ${status.cls}">${status.text}</span>
        </div>
        <div class="field">
          <label for="${prefix}-uang-bayar">Uang Diterima (Rp)</label>
          <input id="${prefix}-uang-bayar" class="input" type="number" min="0" inputmode="numeric"
            placeholder="Masukkan nominal uang yang diterima kasir" value="${escapeHtml(uangRaw)}" />
          <div class="quick-cash">
            <button type="button" data-pos-cash="${total}">Uang Pas</button>
            <button type="button" data-pos-cash="10000">Rp10.000</button>
            <button type="button" data-pos-cash="20000">Rp20.000</button>
            <button type="button" data-pos-cash="50000">Rp50.000</button>
            <button type="button" data-pos-cash="100000">Rp100.000</button>
          </div>
        </div>
        <div class="total-box" style="margin-bottom:0;">
          ${totalLine}
          <div class="total-row" style="margin-top:6px;">
            <span>Kembalian Otomatis</span>
            <strong id="${prefix}-kembalian-text" class="kpi-value ${total > 0 && uang >= total ? 'success' : (uang > 0 ? 'danger' : '')}" style="font-size:1.1rem;">
              ${total === 0 ? 'Rp0' : uang >= total ? formatRp(uang - total) : `Kurang ${formatRp(total - uang)}`}
            </strong>
          </div>
        </div>
        ${total > 0 && uang > 0 && uang < total ? `
          <div class="payment-alert payment-alert-danger">Nominal pembayaran masih kurang ${formatRp(total - uang)}. Transaksi belum dapat diselesaikan.</div>
        ` : ''}
      </div>
    `;
  }

  if (metode === 'qris') {
    const namaKedai = Store.data?.pengaturan?.profil?.namaKedai || 'Kedai Ndrojos';
    return `
      <div class="payment-detail-card" data-payment-panel="qris">
        <div class="payment-detail-head">
          <strong>Pembayaran QRIS</strong>
          <span class="badge ${status.cls}">${status.text}</span>
        </div>
        ${qris ? `
          <div class="qris-box">
            <img src="${escapeHtml(qris.dataUrl)}" alt="Gambar QRIS resmi ${escapeHtml(namaKedai)}" class="qris-image" width="200" height="200" />
            <div class="qris-caption">QRIS resmi ${escapeHtml(namaKedai)}${qris.namaFile ? ` · ${escapeHtml(qris.namaFile)}` : ''}</div>
          </div>
          ${totalLine}
          <div class="payment-instruction">
            ${svgIcon('alert', 15)}
            <span>Minta pelanggan memindai gambar QRIS di atas memakai aplikasi pembayaran (mobile banking / e-wallet) dan memastikan nominal sesuai total pesanan.</span>
          </div>
          <label class="confirm-payment-check" for="${prefix}-verifikasi-bayar">
            <input type="checkbox" id="${prefix}-verifikasi-bayar" ${verified ? 'checked' : ''} />
            <span>Saya sudah memeriksa dan pembayaran QRIS benar-benar diterima.</span>
          </label>
          ${!verified ? '<div class="payment-alert">Centang konfirmasi pemeriksaan di atas agar tombol konfirmasi pembayaran aktif.</div>' : ''}
        ` : `
          <div class="payment-alert payment-alert-danger">
            <strong>QRIS belum tersedia.</strong> Pemilik toko perlu mengunggah gambar QRIS asli melalui
            <strong>Pengaturan → Pengaturan Pembayaran</strong>. Transaksi QRIS tidak dapat diselesaikan sebelum gambar QRIS tersedia.
          </div>
        `}
      </div>
    `;
  }

  if (metode === 'transfer') {
    const selected = getRekeningTerpilih(opts.rekeningId);
    return `
      <div class="payment-detail-card" data-payment-panel="transfer">
        <div class="payment-detail-head">
          <strong>Transfer Bank</strong>
          <span class="badge ${status.cls}">${status.text}</span>
        </div>
        ${rekening.length === 0 ? `
          <div class="payment-alert payment-alert-danger">
            <strong>Rekening bank belum tersedia.</strong> Pemilik toko perlu menambahkan rekening melalui
            <strong>Pengaturan → Pengaturan Pembayaran</strong>. Transaksi transfer tidak dapat diselesaikan sebelum rekening diatur.
          </div>
        ` : `
          ${rekening.length > 1 ? `
            <div class="field">
              <label for="${prefix}-rekening-select">Rekening Tujuan</label>
              <select id="${prefix}-rekening-select" class="select" data-payment-rekening="1">
                ${rekening.map((r) => `
                  <option value="${r.id}" ${selected && r.id === selected.id ? 'selected' : ''}>
                    ${escapeHtml(r.namaBank)} - ${escapeHtml(r.nomorRekening)}${r.utama ? ' (Utama)' : ''}
                  </option>
                `).join('')}
              </select>
            </div>
          ` : ''}
          ${selected ? `
            <div class="bank-detail-card">
              <div class="bank-detail-row"><span>Bank</span><strong>${escapeHtml(selected.namaBank)}</strong></div>
              <div class="bank-detail-row"><span>Nomor Rekening</span><strong class="bank-number">${escapeHtml(selected.nomorRekening)}</strong></div>
              <div class="bank-detail-row"><span>Nama Pemilik</span><strong>${escapeHtml(selected.namaPemilik)}</strong></div>
              <button type="button" class="btn btn-outline btn-sm" data-copy-rekening="${selected.id}">
                ${svgIcon('copy', 14)}<span>Salin Nomor Rekening</span>
              </button>
            </div>
          ` : ''}
          ${totalLine}
          <div class="payment-instruction">
            ${svgIcon('alert', 15)}
            <span>Minta pelanggan melakukan transfer sesuai total pesanan ke rekening di atas, lalu periksa mutasi rekening sebelum mengonfirmasi.</span>
          </div>
          <label class="confirm-payment-check" for="${prefix}-verifikasi-bayar">
            <input type="checkbox" id="${prefix}-verifikasi-bayar" ${verified ? 'checked' : ''} />
            <span>Saya sudah memeriksa dan dana transfer benar-benar masuk.</span>
          </label>
          ${!verified ? '<div class="payment-alert">Centang konfirmasi pemeriksaan di atas agar tombol konfirmasi pembayaran aktif.</div>' : ''}
        `}
      </div>
    `;
  }

  if (metode === 'kasbon') {
    return `
      <div class="payment-detail-card" data-payment-panel="kasbon">
        <div class="payment-detail-head">
          <strong>Kasbon / Bayar Nanti</strong>
          <span class="badge ${status.cls}">${status.text}</span>
        </div>
        ${totalLine}
        <div class="field">
          <label for="${prefix}-uang-bayar">DP / Uang Muka (Rp, opsional)</label>
          <input id="${prefix}-uang-bayar" class="input" type="number" min="0" inputmode="numeric"
            placeholder="0 jika belum ada DP" value="${escapeHtml(uangRaw)}" />
        </div>
        <div class="payment-alert">
          Kasbon dicatat sebagai transaksi <strong>belum lunas</strong>. Nilai pesanan tidak dihitung sebagai pendapatan tunai sampai pelanggan benar-benar membayar.
        </div>
        <div class="payment-instruction">
          ${svgIcon('alert', 15)}
          <span>Isi nama pelanggan pada kolom di atas. Nominal utang mengikuti total pesanan${uang > 0 ? `; sisa utang setelah DP ${formatRp(Math.max(0, total - uang))}` : ''}.</span>
        </div>
      </div>
    `;
  }

  return '';
}

function getCartQty(menuId) {
  const found = state.cart.find((c) => c.id === Number(menuId));
  return found ? found.qty : 0;
}

function getGreetingByHour() {
  const h = new Date().getHours();
  if (h >= 4 && h < 11) return 'Selamat Pagi';
  if (h >= 11 && h < 15) return 'Selamat Siang';
  if (h >= 15 && h < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

// ── Real-Time Weather & Business Tips ─────────────────────────────────────────
function describeWmoCode(code) {
  const c = Number(code);
  if (c === 0) return { label: 'Cerah', iconKey: 'sun', group: 'cerah' };
  if (c === 1 || c === 2) return { label: 'Cerah Berawan', iconKey: 'cloud-sun', group: 'cerah' };
  if (c === 3) return { label: 'Berawan', iconKey: 'cloud', group: 'berawan' };
  if (c === 45 || c === 48) return { label: 'Berkabut', iconKey: 'cloud', group: 'sejuk' };
  if ((c >= 51 && c <= 57) || (c >= 61 && c <= 67) || (c >= 80 && c <= 82)) {
    return { label: c >= 63 || c >= 81 ? 'Hujan Lebat' : 'Hujan Ringan', iconKey: 'rain', group: 'hujan' };
  }
  if (c >= 95) return { label: 'Hujan Petir', iconKey: 'storm', group: 'hujan' };
  return { label: 'Berawan', iconKey: 'cloud', group: 'berawan' };
}

function getWeatherBusinessTips(weather) {
  const temp = Number(weather.temp);
  const hour = new Date().getHours();
  const group = weather.status === 'ready'
    ? describeWmoCode(weather.code).group
    : (hour >= 11 && hour <= 15 ? 'cerah' : 'berawan');

  if (group === 'hujan') {
    return {
      headline: 'Fokus Menu Hangat & Pengemasan Takeaway',
      tips: [
        'Tawarkan minuman hangat (Teh Panas, Kopi, Susu Coklat) sebagai upsell pendamping Ayam Geprek/Penyet.',
        'Pastikan kemasan takeaway & sambal tertutup rapat anti-bocor untuk pelanggan yang pesan antar saat hujan.',
        'Cek ketersediaan stok bahan kering & gas LPG agar proses dapur tetap lancar.',
      ],
    };
  }
  if (!Number.isNaN(temp) && temp >= 31) {
    return {
      headline: 'Dorong Penjualan Minuman Dingin & Paket Hemat',
      tips: [
        'Cuaca terasa panas. Rekomendasikan Es Teh, Es Jeruk, Nutrisari Dingin, atau Lemon Tea di setiap transaksi kasir.',
        'Pantau stok Es Batu, Gula, dan Jeruk di modul Stok agar tidak kehabisan di jam ramai.',
        'Tawarkan Paket Hemat + Minum untuk menaikkan nilai rata-rata transaksi.',
      ],
    };
  }
  if (group === 'cerah') {
    return {
      headline: 'Optimalkan Jam Ramai & Combo Menu Favorit',
      tips: [
        'Cuaca cerah mendukung kunjungan makan di tempat. Pastikan Antrean Dapur dipantau agar waktu tunggu singkat.',
        'Dorong upselling menu tambahan seperti Terong Goreng, Mie Goreng, dan Nasi Putih.',
        'Manfaatkan metode pembayaran QRIS untuk mempercepat antrean kasir saat jam puncak.',
      ],
    };
  }
  return {
    headline: 'Jaga Konsistensi Stok & Promosi Paket Keluarga',
    tips: [
      'Cuaca teduh cocok untuk menawarkan paket Ayam Penyet/Rempah lengkap dengan minuman.',
      'Periksa bahan baku yang menyentuh batas minimum sebelum jam sibuk sore/malam.',
      'Follow up pelanggan dengan catatan kasbon aktif melalui menu Utang Pelanggan.',
    ],
  };
}

async function fetchRealtimeWeather() {
  state.weather.status = 'loading';
  updateTopbarWeather();
  if (state.view === 'dashboard') render();

  let lat = -7.7279;
  let lon = 110.2995;
  let locationName = 'Sleman, D.I. Yogyakarta';

  try {
    if (navigator.geolocation) {
      const pos = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 3500,
          maximumAge: 300000,
        });
      });
      lat = Number(pos.coords.latitude.toFixed(4));
      lon = Number(pos.coords.longitude.toFixed(4));
      locationName = 'Sleman, D.I. Yogyakarta';
    }
  } catch {
    // Fallback ke koordinat Seyegan, Sleman
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Gagal mengambil cuaca');
    const json = await res.json();
    const cur = json.current || {};
    const desc = describeWmoCode(cur.weather_code);
    state.weather = {
      status: 'ready',
      temp: Math.round(Number(cur.temperature_2m)),
      humidity: Math.round(Number(cur.relative_humidity_2m)),
      windSpeed: Math.round(Number(cur.wind_speed_10m)),
      code: cur.weather_code,
      label: desc.label,
      iconKey: desc.iconKey,
      locationName,
      updatedAt: new Date().toISOString(),
      isLive: true,
    };
  } catch {
    state.weather = {
      ...state.weather,
      status: 'error',
      label: 'Mode Offline (Cuaca Lokal)',
      iconKey: 'cloud',
      temp: 29,
      humidity: 72,
      windSpeed: 10,
      locationName,
      updatedAt: new Date().toISOString(),
      isLive: false,
    };
  }

  updateTopbarWeather();
  if (state.view === 'dashboard') render();
}

// ── SVG Line Chart Builder ────────────────────────────────────────────────────
function renderLineChartSvg(labels, seriesList, uid = 'lc') {
  const W = 560;
  const H = 240;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allValues = seriesList.flatMap((s) => s.data.map((v) => Number(v) || 0));
  const rawMax = Math.max(0, ...allValues);
  // Nice max for axis (keeps grid readable/proportional)
  const niceMax = (() => {
    if (rawMax <= 0) return 10000;
    const pow = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const n = rawMax / pow;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return step * pow;
  })();
  const maxVal = Math.max(10000, niceMax);
  const n = Math.max(1, labels.length);

  const getX = (idx) => (n === 1 ? padL + plotW / 2 : padL + (idx / (n - 1)) * plotW);
  const getY = (val) => padT + plotH - (Math.max(0, Number(val) || 0) / maxVal) * plotH;

  const formatAxis = (val) => {
    const v = Math.round(Number(val) || 0);
    if (v === 0) return '0';
    if (Math.abs(v) >= 1000000) {
      const jt = v / 1000000;
      return `${Number(jt.toFixed(jt >= 10 ? 0 : 1))}jt`;
    }
    if (Math.abs(v) >= 1000) {
      const rb = v / 1000;
      return `${Number(rb.toFixed(rb >= 100 ? 0 : 1))}rb`;
    }
    return String(v);
  };

  // 4 horizontal gridlines
  const gridSteps = [0, 0.25, 0.5, 0.75, 1];
  const gridLines = gridSteps.map((ratio) => {
    const y = padT + plotH - ratio * plotH;
    const val = maxVal * ratio;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${(W - padR).toFixed(1)}" y2="${y.toFixed(1)}" class="lc-grid" stroke="${ratio === 0 ? '#d7dce2' : '#e7eaee'}" stroke-width="${ratio === 0 ? 1 : 1}" ${ratio === 0 ? '' : 'stroke-dasharray="4 4"'} />
      <text x="${(padL - 10).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="lc-axis-text">${escapeHtml(formatAxis(val))}</text>
    `;
  }).join('');

  const defs = seriesList.map((s, si) => `
    <linearGradient id="${uid}-grad-${si}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${s.color}" stop-opacity="0.20" />
      <stop offset="100%" stop-color="${s.color}" stop-opacity="0.02" />
    </linearGradient>
  `).join('');

  const smoothPath = (pts) => {
    if (!pts.length) return '';
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    const yMin = padT;
    const yMax = padT + plotH;
    const clampY = (y) => Math.min(yMax, Math.max(yMin, y));
    let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
      d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    return d;
  };

  const paths = seriesList.map((s, si) => {
    const pts = s.data.map((v, i) => ({ x: getX(i), y: getY(v), v: Number(v) || 0 }));
    const lineD = smoothPath(pts);
    const areaD = pts.length > 0
      ? `${lineD} L ${pts[pts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

    // For long ranges, reduce dot density to keep chart readable
    const showEvery = pts.length > 31 ? Math.ceil(pts.length / 12) : (pts.length > 14 ? 2 : 1);
    const dots = pts.map((p, i) => {
      const isLast = i === pts.length - 1;
      const show = isLast || i % showEvery === 0;
      if (!show) {
        // Keep a tiny transparent hit target for tooltip
        return `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="6" fill="transparent" stroke="transparent">
        <title>${escapeHtml(labels[i] || '')} - ${escapeHtml(s.name)}: ${formatRp(p.v)}</title>
      </circle>`;
      }
      return `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="#ffffff" stroke="${s.color}" stroke-width="2">
        <title>${escapeHtml(labels[i] || '')} - ${escapeHtml(s.name)}: ${formatRp(p.v)}</title>
      </circle>`;
    }).join('');

    return `
      ${areaD ? `<path d="${areaD}" fill="url(#${uid}-grad-${si})" />` : ''}
      <path d="${lineD}" fill="none" stroke="${s.color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
    `;
  }).join('');

  // X labels: thin out when there are many points
  const labelEvery = n > 31 ? Math.ceil(n / 10) : (n > 14 ? 2 : 1);
  const xLabels = labels.map((lbl, i) => {
    const isLast = i === n - 1;
    if (!isLast && i % labelEvery !== 0) return '';
    return `
    <text x="${getX(i).toFixed(1)}" y="${(H - 8).toFixed(1)}" text-anchor="middle" class="lc-axis-text">${escapeHtml(lbl)}</text>`;
  }).join('');

  return `
    <div class="line-chart-wrap">
      <svg viewBox="0 0 ${W} ${H}" class="line-chart-svg" role="img" aria-label="Grafik garis">
        <defs>${defs}</defs>
        ${gridLines}
        ${paths}
        ${xLabels}
      </svg>
    </div>
  `;
}

// ── Image Helper (Upload ke Supabase Object Storage & Fallback Lokal) ──────────
function validateImageUploadFile(file) {
  if (!file) throw new Error('File gambar tidak ditemukan.');
  const mime = String(file.type || '').toLowerCase();
  const validMime = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(mime);
  const validExt = /\.(png|jpe?g|webp)$/i.test(file.name || '');
  if (!validMime && !validExt) {
    throw new Error('Format gambar harus JPG, JPEG, PNG, atau WebP.');
  }
  if (!file.size || file.size > 2 * 1024 * 1024) {
    throw new Error('Ukuran gambar maksimal 2 MB.');
  }
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function resizeImageFile(file, maxW = 480, maxH = 360) {
  return new Promise((resolve, reject) => {
    if (!file || !String(file.type || '').startsWith('image/')) {
      reject(new Error('File harus berupa gambar (JPG/PNG/WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function uploadImageWithFallback(file, { folder = 'umum', compressLocal = true } = {}) {
  validateImageUploadFile(file);
  const remote = await Store.uploadImage(file, folder, file.name);
  if (remote?.ok && remote.url) {
    return { url: remote.url, storage: 'supabase' };
  }
  const dataUrl = compressLocal ? await resizeImageFile(file) : await readImageAsDataUrl(file);
  return { url: dataUrl, storage: 'local' };
}

// ── PO Helpers ────────────────────────────────────────────────────────────────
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

function copyTextToClipboard(text, label = 'Kontak') {
  const val = String(text || '').trim();
  if (!val) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(val)
      .then(() => showToast(`${label} disalin: ${val}`, 'success'))
      .catch(() => showToast(`${label}: ${val}`, 'info'));
  } else {
    showToast(`${label}: ${val}`, 'info');
  }
}

function muatKulakanUntukPemasok(pemasokId) {
  const pemasok = Store.data.pemasok.find((p) => p.id === Number(pemasokId));
  if (!pemasok) return;
  const suggestions = Store.getSupplierSuggestions();
  const match = suggestions.rankedSuppliers.find((r) => r.pemasok.id === pemasok.id);
  state.poPemasokId = pemasok.id;

  if (match && match.itemsSaran.length > 0) {
    state.poItems = match.itemsSaran.map((it) => ({
      bahanId: it.bahanId,
      qty: it.qty,
      hargaSatuan: it.hargaSatuan,
    }));
  } else if (pemasok.daftarHarga && pemasok.daftarHarga.length > 0) {
    const firstOffer = pemasok.daftarHarga[0];
    state.poItems = [{
      bahanId: firstOffer.bahanId,
      qty: 1,
      hargaSatuan: firstOffer.harga,
    }];
  } else if (Store.data.stok.length > 0) {
    const first = Store.data.stok[0];
    state.poItems = [{
      bahanId: first.id,
      qty: 1,
      hargaSatuan: first.hargaBeli || 10000,
    }];
  }

  state.scmTab = 'kulakan';
  setView('scm');
  showToast(`Form kulakan diarahkan ke ${pemasok.nama}.`, 'success');
}

function showHubungiSupplierModal(pemasokId) {
  const p = Store.data.pemasok.find((x) => x.id === Number(pemasokId));
  if (!p) return;

  const suggestions = Store.getSupplierSuggestions();
  const match = suggestions.rankedSuppliers.find((r) => r.pemasok.id === p.id);
  const itemsToOrder = match?.itemsSaran?.length
    ? match.itemsSaran
    : (p.daftarHarga || []).slice(0, 3).map((h) => {
        const b = Store.data.stok.find((s) => s.id === h.bahanId);
        return {
          namaBahan: b?.nama || 'Bahan',
          satuan: b?.satuan || 'unit',
          qty: 1,
          hargaSatuan: h.harga,
        };
      });

  const namaKedai = Store.data?.pengaturan?.profil?.namaKedai || 'Kedai Ndrojos';
  const pesanLines = [
    `Halo ${p.pic || p.nama}, kami dari ${namaKedai} ingin memesan bahan berikut:`,
    ...itemsToOrder.map((it) => `- ${it.namaBahan}: ${it.qty} ${it.satuan} (${formatRp(it.hargaSatuan)}/${it.satuan})`),
    p.layananAntar ? `Mohon info pengiriman (${p.estimasiKirim}). Terima kasih.` : 'Akan kami ambil di tempat. Terima kasih.',
  ].join('\n');

  const telDigits = String(p.kontak || '').replace(/[^0-9+]/g, '');

  openModal(`Kontak Supplier: ${p.nama}`, `
    <div class="form-grid">
      <div class="supplier-contact-box" style="margin:0;">
        <div class="supplier-contact-row">
          <span class="supplier-contact-meta">${svgIcon('phone', 15)} <span>${escapeHtml(p.pic || 'Kontak Utama')}</span></span>
          <span class="badge ${p.layananAntar ? 'badge-success' : 'badge-muted'}">${p.layananAntar ? 'Layanan Antar' : 'Ambil Sendiri'}</span>
        </div>
        <div class="supplier-contact-row">
          <strong>${escapeHtml(p.kontak)}</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-copy-text="${escapeHtml(p.kontak)}" data-copy-label="Nomor Supplier">
              ${svgIcon('copy', 13)}<span>Salin Nomor</span>
            </button>
            ${telDigits ? `<a class="btn btn-primary btn-sm" href="tel:${escapeHtml(telDigits)}">${svgIcon('phone', 13)}<span>Telepon</span></a>` : ''}
          </div>
        </div>
        <div><strong>Jam Operasional:</strong> ${escapeHtml(p.jamOperasional || '-')}</div>
        <div><strong>Area / Alamat:</strong> ${escapeHtml(p.alamat || '-')}</div>
        <div><strong>Pengiriman:</strong> ${escapeHtml(p.syaratAntar || '-')} (${escapeHtml(p.estimasiKirim || '-')})</div>
        ${p.catatanKontak ? `<div><strong>Catatan:</strong> ${escapeHtml(p.catatanKontak)}</div>` : ''}
      </div>

      <div class="field">
        <label for="supplier-draft-msg">Template Pesan Order Cepat (Siap Salin)</label>
        <textarea id="supplier-draft-msg" class="textarea" rows="5">${escapeHtml(pesanLines)}</textarea>
      </div>

      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline" id="btn-copy-order-msg">
          ${svgIcon('copy', 14)}<span>Salin Pesan Order</span>
        </button>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-outline" data-action="close-modal">Tutup</button>
          <button type="button" class="btn btn-primary" data-order-pemasok="${p.id}">Buat Form Pembelian (PO)</button>
        </div>
      </div>
    </div>
  `);
}

function showSupplierSuggestionModal(bahanId) {
  const bahan = Store.data.stok.find((s) => s.id === Number(bahanId));
  if (!bahan) return;
  const perbandingan = Store.getPerbandinganPemasok();
  const row = perbandingan.find((r) => r.bahan.id === bahan.id);
  const offers = row ? row.penawaran : [];

  openModal(`Suggestion Supplier: ${bahan.nama}`, `
    <div class="form-grid">
      <div class="total-box" style="margin:0;">
        <div class="total-row">
          <span>Stok Saat Ini / Batas Minimum</span>
          <span class="badge ${bahan.jumlah <= bahan.minStok ? 'badge-danger' : 'badge-success'}">
            ${bahan.jumlah} / ${bahan.minStok} ${escapeHtml(bahan.satuan)}
          </span>
        </div>
      </div>

      ${offers.length === 0 ? `
        <p style="color:var(--text-muted);margin:0;">Belum ada supplier yang mendaftarkan harga untuk ${escapeHtml(bahan.nama)}. Anda dapat menambahkan harga di menu Supplier &amp; Pembelian.</p>
      ` : offers.map((o, idx) => `
        <div class="supplier-contact-box" style="margin:0;${idx === 0 ? 'border-color:var(--primary);background:#fef2f2;' : ''}">
          <div class="supplier-contact-row">
            <strong>${idx === 0 ? 'Rekomendasi #1 · ' : `Alternatif #${idx + 1} · `}${escapeHtml(o.namaPemasok)}</strong>
            <span class="badge ${o.isTermurah ? 'badge-success' : 'badge-muted'}">${formatRp(o.harga)}/${escapeHtml(bahan.satuan)}</span>
          </div>
          <div class="supplier-contact-row">
            <span>PIC: ${escapeHtml(o.pic)} · <strong>${escapeHtml(o.kontak)}</strong></span>
            <span>${o.layananAntar ? 'Ada Layanan Antar' : 'Ambil Sendiri'}</span>
          </div>
          <div class="supplier-actions" style="margin-top:4px;">
            <button type="button" class="btn btn-outline btn-sm" data-copy-text="${escapeHtml(o.kontak)}" data-copy-label="Kontak Supplier">Salin Kontak</button>
            <button type="button" class="btn btn-primary btn-sm" data-order-pemasok="${o.pemasokId}">Kulakan ke Supplier Ini</button>
          </div>
        </div>
      `).join('')}

      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Tutup</button>
        <button type="button" class="btn btn-primary" data-modal-nav="scm">Buka Halaman Supplier</button>
      </div>
    </div>
  `);
}

// ── Modals ────────────────────────────────────────────────────────────────────
function showStrukModal(trxId) {
  const trx = Store.data.transaksi.find((t) => t.id === Number(trxId));
  if (!trx) return;
  const profil = Store.data?.pengaturan?.profil || {};
  const strukCfg = Store.data?.pengaturan?.struk || {};
  const namaKedai = (profil.namaKedai || 'Kedai Ndrojos').toUpperCase();
  const bayarBadge = getLabelStatusBayar(trx.statusBayar);
  const metodeLabel = getLabelMetodeBayar(trx.metodeBayar);
  const html = `
    <div class="receipt-box">
      <div style="text-align:center;font-weight:800;font-size:1rem;">${escapeHtml(namaKedai)}</div>
      <div style="text-align:center;font-size:0.78rem;color:var(--text-muted);">${escapeHtml(strukCfg.headerCatatan || 'Struk Transaksi Operasional')}</div>
      ${profil.alamat ? `<div style="text-align:center;font-size:0.74rem;color:var(--text-muted);">${escapeHtml(profil.alamat)}</div>` : ''}
      ${profil.kontak ? `<div style="text-align:center;font-size:0.74rem;color:var(--text-muted);">Telp: ${escapeHtml(profil.kontak)}</div>` : ''}
      <hr class="receipt-hr" />
      <div class="receipt-line"><span>Kode</span><strong>${escapeHtml(trx.kode)}</strong></div>
      <div class="receipt-line"><span>Waktu</span><span>${escapeHtml(formatTanggal(trx.tanggal))}</span></div>
      ${strukCfg.tampilkanKasir !== false && trx.petugasNama ? `<div class="receipt-line"><span>Petugas</span><span>${escapeHtml(trx.petugasNama)}</span></div>` : ''}
      ${strukCfg.tampilkanPelanggan !== false ? `<div class="receipt-line"><span>Pelanggan</span><span>${escapeHtml(trx.namaPelanggan)}</span></div>` : ''}
      <div class="receipt-line"><span>Status</span><span>${escapeHtml(bayarBadge.text)} (${escapeHtml(metodeLabel)})</span></div>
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
      ${normalizeStatusBayar(trx.statusBayar) === 'lunas' ? `
        <div class="receipt-line"><span>Dibayar</span><span>${formatRp(trx.bayar)}</span></div>
        <div class="receipt-line"><span>Kembalian</span><span>${formatRp(trx.kembalian)}</span></div>
      ` : ''}
      ${strukCfg.footerCatatan ? `
        <hr class="receipt-hr" />
        <div style="text-align:center;font-size:0.76rem;color:var(--text-muted);">${escapeHtml(strukCfg.footerCatatan)}</div>
      ` : ''}
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
      <button class="btn btn-outline" data-action="close-modal">Tutup</button>
      <button class="btn btn-primary" data-action="print-page">${svgIcon('printer', 15)}<span>Cetak Struk</span></button>
    </div>
  `;
  openModal(`Struk Pesanan ${trx.kode}`, html);
}

function showBayarTagihanModal(trxId) {
  const trx = Store.data.transaksi.find((t) => t.id === Number(trxId));
  if (!trx) return;
  const utangTerkait = Store.data.utang.find((u) => u.trxId === trx.id && !u.lunas) || null;
  const tagihan = utangTerkait ? Math.max(0, Number(utangTerkait.sisa) || 0) : trx.total;
  let metode = ['qris', 'transfer'].includes(trx.metodeBayar) ? trx.metodeBayar : 'tunai';
  let uang = String(tagihan);
  let verified = false;
  let rekeningId = Store.getRekeningUtama()?.id || '';

  const html = `
    <form id="form-bayar-tagihan" class="form-grid" data-trx-id="${trx.id}">
      <div class="total-box">
        <div class="total-row"><span>Kode Pesanan</span><span>${escapeHtml(trx.kode)}</span></div>
        <div class="total-row"><span>Pelanggan</span><span>${escapeHtml(trx.namaPelanggan)}</span></div>
        <div class="total-row" style="margin-top:6px;">
          <span>Total Tagihan</span>
          <span class="total-big">${formatRp(tagihan)}</span>
        </div>
      </div>

      <div class="field">
        <label for="modal-metode-bayar">Metode Pembayaran</label>
        <select id="modal-metode-bayar" class="select">
          <option value="tunai" ${metode === 'tunai' ? 'selected' : ''}>Tunai</option>
          <option value="qris" ${metode === 'qris' ? 'selected' : ''}>QRIS</option>
          <option value="transfer" ${metode === 'transfer' ? 'selected' : ''}>Transfer Bank</option>
        </select>
      </div>

      <div id="modal-payment-detail"></div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;">
        <button type="button" class="btn btn-warning" id="btn-ubah-kasbon" data-trx-id="${trx.id}">
          Catat Sebagai Kasbon
        </button>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-success" id="modal-btn-lunasi">Lunasi &amp; Simpan</button>
        </div>
      </div>
    </form>
  `;
  openModal(`Proses Pembayaran ${trx.kode}`, html);

  const form = document.getElementById('form-bayar-tagihan');
  const detail = document.getElementById('modal-payment-detail');
  const btnLunasi = document.getElementById('modal-btn-lunasi');
  const metodeSel = document.getElementById('modal-metode-bayar');

  const updateButton = () => {
    const { qris, rekening } = getPembayaranConfig();
    let disabled = false;
    if (metode === 'tunai') disabled = (Number(uang) || 0) < tagihan;
    if (metode === 'qris') disabled = !qris || !verified;
    if (metode === 'transfer') disabled = rekening.length === 0 || !verified;
    btnLunasi.disabled = disabled;
    // Data ini dibaca oleh handler submit global di bindGlobalEvents().
    if (form) {
      form.dataset.metodeBayar = metode;
      form.dataset.uangBayar = String(uang);
      form.dataset.pembayaranTerverifikasi = String(verified);
      form.dataset.rekeningId = String(rekeningId || '');
    }
  };

  const wireDetail = () => {
    const input = detail.querySelector('#modal-uang-bayar');
    input?.addEventListener('input', () => {
      uang = input.value;
      const diff = (Number(uang) || 0) - tagihan;
      const lbl = detail.querySelector('#modal-kembalian-text');
      if (lbl) {
        lbl.textContent = diff >= 0 ? formatRp(diff) : `Kurang ${formatRp(Math.abs(diff))}`;
        lbl.className = `kpi-value ${diff >= 0 ? 'success' : 'danger'}`;
      }
      updateButton();
    });
    detail.querySelectorAll('[data-pos-cash]').forEach((b) => {
      b.addEventListener('click', () => {
        uang = String(b.dataset.posCash);
        if (input) {
          input.value = uang;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        updateButton();
      });
    });
    detail.querySelector('#modal-verifikasi-bayar')?.addEventListener('change', (e) => {
      verified = Boolean(e.target.checked);
      renderDetail();
    });
    detail.querySelector('#modal-rekening-select')?.addEventListener('change', (e) => {
      rekeningId = e.target.value;
      verified = false;
      renderDetail();
    });
    detail.querySelectorAll('[data-copy-rekening]').forEach((b) => {
      b.addEventListener('click', () => {
        const rek = Store.getDaftarRekening().find((r) => r.id === Number(b.dataset.copyRekening));
        if (rek) copyTextToClipboard(rek.nomorRekening, `Nomor rekening ${rek.namaBank}`);
      });
    });
  };

  const renderDetail = () => {
    detail.innerHTML = renderPaymentDetailPanel(metode, tagihan, {
      prefix: 'modal',
      uang,
      verified,
      rekeningId,
    });
    wireDetail();
    updateButton();
  };

  metodeSel?.addEventListener('change', () => {
    metode = metodeSel.value;
    verified = false;
    uang = String(tagihan);
    if (metode === 'transfer') rekeningId = Store.getRekeningUtama()?.id || '';
    renderDetail();
  });

  renderDetail();
}

function showMenuFormModal(menuId = null) {
  const m = menuId ? Store.data.menu.find((x) => x.id === Number(menuId)) : null;
  const jenis = m ? (m.jenis || (m.kategori === 'Minuman' ? 'Minuman' : 'Makanan')) : 'Makanan';
  const fotoPreview = m?.foto || '';

  openModal(m ? `Edit Menu: ${m.nama}` : 'Tambah Menu Baru', `
    <form id="form-menu-item" class="form-grid" data-menu-id="${m ? m.id : ''}">
      <div class="menu-modal-preview">
        <div class="menu-preview-box" id="menu-foto-preview">
          ${fotoPreview
            ? `<img src="${escapeHtml(fotoPreview)}" alt="Preview" width="110" height="110" />`
            : `<span class="menu-preview-icon">${svgIcon(jenis === 'Minuman' ? 'cup' : 'utensils', 34)}</span>`}
        </div>
        <div class="form-grid" style="flex:1;">
          <div class="field">
            <label for="mn-foto-file">Upload Foto Menu (opsional)</label>
            <input id="mn-foto-file" class="input" type="file" accept="image/*" />
          </div>
          <div class="field">
            <label for="mn-foto-url">Atau URL / Data Foto</label>
            <div style="display:flex;gap:6px;">
              <input id="mn-foto-url" class="input" type="text" placeholder="https://... atau kosongkan" value="${escapeHtml(fotoPreview)}" />
              <button type="button" class="btn btn-outline btn-sm" id="btn-clear-menu-foto">Hapus Foto</button>
            </div>
          </div>
        </div>
      </div>

      <div class="field">
        <label for="mn-nama">Nama Menu</label>
        <input id="mn-nama" class="input" required placeholder="Contoh: Ayam Geprek Spesial" value="${escapeHtml(m?.nama || '')}" />
      </div>

      <div class="form-row-2">
        <div class="field">
          <label for="mn-kategori">Kategori</label>
          <select id="mn-kategori" class="select">
            <option value="Makanan" ${jenis === 'Makanan' ? 'selected' : ''}>Makanan</option>
            <option value="Minuman" ${jenis === 'Minuman' ? 'selected' : ''}>Minuman</option>
          </select>
        </div>
        <div class="field">
          <label for="mn-harga">Harga (Rp)</label>
          <input id="mn-harga" class="input" type="number" min="500" step="100" required value="${m ? m.harga : 20000}" />
        </div>
      </div>

      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin-top:4px;">
        ${m ? `<button type="button" class="btn btn-danger btn-sm" id="btn-hapus-menu" data-menu-id="${m.id}">Hapus Menu</button>` : '<span></span>'}
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-primary">${m ? 'Simpan Perubahan' : 'Tambah Menu'}</button>
        </div>
      </div>
    </form>
  `);

  const fileInput = document.getElementById('mn-foto-file');
  const urlInput = document.getElementById('mn-foto-url');
  const katInput = document.getElementById('mn-kategori');
  const previewBox = document.getElementById('menu-foto-preview');

  const syncPreview = () => {
    const src = (urlInput.value || '').trim();
    if (src) {
      previewBox.innerHTML = `<img src="${escapeHtml(src)}" alt="Preview menu" width="110" height="110" />`;
    } else {
      const iconName = katInput?.value === 'Minuman' ? 'cup' : 'utensils';
      previewBox.innerHTML = `<span class="menu-preview-icon">${svgIcon(iconName, 34)}</span>`;
    }
  };

  fileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    fileInput.disabled = true;
    try {
      if (Store.dbStatus?.storageConfigured) {
        showToast('Mengunggah foto menu ke Supabase Storage...', 'info');
      }
      const res = await uploadImageWithFallback(file, { folder: 'menu', compressLocal: true });
      urlInput.value = res.url;
      syncPreview();
      showToast(
        res.storage === 'supabase'
          ? 'Foto menu berhasil diunggah ke Supabase Storage.'
          : 'Foto menu berhasil dimuat (mode lokal).',
        'success'
      );
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      fileInput.disabled = false;
    }
  });
  urlInput?.addEventListener('input', syncPreview);
  katInput?.addEventListener('change', syncPreview);
  document.getElementById('btn-clear-menu-foto')?.addEventListener('click', () => {
    urlInput.value = '';
    if (fileInput) fileInput.value = '';
    syncPreview();
  });
}

function showCatatKasbonModal() {
  const pelangganList = Store.getPelangganList();
  const todayLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  openModal('Catat Kasbon Baru', `
    <form id="form-catat-kasbon-baru" class="form-grid">
      <div class="form-row-2">
        <div class="field">
          <label for="kb-nama">Nama Pelanggan</label>
          <input id="kb-nama" class="input" list="kb-pelanggan-list" required placeholder="Contoh: Pak Budi" />
          <datalist id="kb-pelanggan-list">
            ${pelangganList.map((p) => `<option value="${escapeHtml(p.nama)}"></option>`).join('')}
          </datalist>
        </div>
        <div class="field">
          <label for="kb-hp">Nomor HP</label>
          <input id="kb-hp" class="input" type="tel" placeholder="Contoh: 0812-xxxx-xxxx" />
        </div>
      </div>

      <div class="form-row-2">
        <div class="field">
          <label for="kb-tanggal">Tanggal Kasbon</label>
          <input id="kb-tanggal" class="input" type="datetime-local" value="${todayLocal}" required />
        </div>
        <div class="field">
          <label for="kb-nominal">Total Kasbon (Rp)</label>
          <input id="kb-nominal" class="input" type="number" min="500" step="500" required placeholder="Contoh: 35000" />
        </div>
      </div>

      <div class="field">
        <label for="kb-rincian">Rincian Barang yang Dikasbon</label>
        <textarea id="kb-rincian" class="textarea" rows="3" required placeholder="Contoh: Ayam Geprek + Nasi (2x), Es Teh (2x)"></textarea>
      </div>

      <div class="field">
        <label for="kb-catatan">Catatan Tambahan (opsional)</label>
        <input id="kb-catatan" class="input" placeholder="Contoh: Janji bayar akhir pekan" />
      </div>

      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Kasbon Baru</button>
      </div>
    </form>
  `);

  document.getElementById('kb-nama')?.addEventListener('input', (e) => {
    const val = e.target.value.trim().toLowerCase();
    const match = Store.data.pelanggan.find((p) => p.nama.toLowerCase() === val);
    const hpInput = document.getElementById('kb-hp');
    if (match && match.noHp && hpInput && !hpInput.value) {
      hpInput.value = match.noHp;
    }
  });
}

function showTambahBahanModal() {
  const minDefault = Store.data?.pengaturan?.operasional?.batasMinDefault ?? 3;
  openModal('Tambah Bahan Baku Baru', `
    <form id="form-tambah-bahan" class="form-grid" novalidate>
      <div class="form-error" data-form-error hidden></div>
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
          <input id="tb-jumlah" class="input" type="number" step="0.01" min="0.01" value="1" required />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="tb-min">Batas Minimum</label>
          <input id="tb-min" class="input" type="number" step="0.01" min="0" value="${minDefault}" required />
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

function showEditBahanModal(bahanId) {
  const s = Store.data.stok.find((x) => Number(x.id) === Number(bahanId));
  if (!s) {
    showToast('Bahan tidak ditemukan.', 'danger');
    return;
  }
  openModal(`Edit Bahan Baku: ${s.nama}`, `
    <form id="form-edit-bahan" class="form-grid" data-bahan-id="${s.id}" novalidate>
      <div class="form-error" data-form-error hidden></div>
      <div class="field">
        <label for="eb-nama">Nama Bahan</label>
        <input id="eb-nama" class="input" required value="${escapeHtml(s.nama)}" />
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="eb-satuan">Satuan</label>
          <input id="eb-satuan" class="input" required value="${escapeHtml(s.satuan)}" />
        </div>
        <div class="field">
          <label for="eb-min">Batas Minimum</label>
          <input id="eb-min" class="input" type="number" step="0.01" min="0" required value="${s.minStok}" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="eb-harga">Harga Beli Estimasi (Rp)</label>
          <input id="eb-harga" class="input" type="number" min="0" required value="${s.hargaBeli}" />
        </div>
        <div class="field">
          <label for="eb-porsi">Pemakaian per Porsi</label>
          <input id="eb-porsi" class="input" type="number" step="0.01" min="0.01" required value="${s.pemakaianPerPorsi ?? 0.1}" />
        </div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Perubahan</button>
      </div>
    </form>
  `);
}

function showPemakaianProduksiModal(selectedBahanId = '') {
  const options = Store.data.stok.map((s) =>
    `<option value="${s.id}" ${Number(selectedBahanId) === s.id ? 'selected' : ''}>${escapeHtml(s.nama)} (Sisa: ${s.jumlah} ${escapeHtml(s.satuan)})</option>`
  ).join('');

  openModal('Catat Pemakaian Bahan Produksi', `
    <form id="form-pemakaian-produksi" class="form-grid" novalidate>
      <div class="form-error" data-form-error hidden></div>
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
    <form id="form-stock-opname" class="form-grid" novalidate>
      <div class="form-error" data-form-error hidden></div>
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

function showBatalPesananModal(trxId) {
  const trx = Store.data.transaksi.find((t) => t.id === Number(trxId));
  if (!trx) {
    showToast('Pesanan tidak ditemukan.', 'danger');
    return;
  }
  const sudahMasukDapur = ['dimasak', 'siap'].includes(trx.statusDapur);

  openModal(`Batalkan Pesanan ${trx.kode}`, `
    <form id="form-batal-pesanan" class="form-grid" data-trx-id="${trx.id}" novalidate>
      <div class="form-error" data-form-error hidden></div>
      <div class="field">
        <label>Jenis Pembatalan</label>
        <label class="radio-row">
          <input type="radio" name="jenis-batal" value="sebelum" ${sudahMasukDapur ? 'disabled' : 'checked'} />
          <span><strong>Batal Sebelum Dimasak</strong><br /><small>Stok bahan dikembalikan ke persediaan.</small></span>
        </label>
        <label class="radio-row">
          <input type="radio" name="jenis-batal" value="sesudah" ${sudahMasukDapur ? 'checked' : 'disabled'} />
          <span><strong>Batal Sudah Dimasak / Bahan Rusak</strong><br /><small>Stok tidak dikembalikan; alasan tetap dicatat.</small></span>
        </label>
      </div>
      <div class="field">
        <label for="batal-alasan">Alasan Pembatalan <span style="color:var(--danger);">*</span></label>
        <textarea id="batal-alasan" class="textarea" rows="3" required placeholder="Contoh: Pelanggan membatalkan pesanan / bahan ayam rusak"></textarea>
      </div>
      <div class="ticket-note">
        ${sudahMasukDapur
          ? 'Pesanan ini sudah masuk dapur. Stok TIDAK akan dikembalikan.'
          : 'Pesanan ini masih menunggu. Stok yang sudah terpotong akan dikembalikan tepat satu kali.'}
      </div>
      ${trx.statusBayar === 'lunas' || normalizeStatusBayar(trx.statusBayar) === 'lunas' ? '<div class="ticket-note">Pesanan sudah lunas. Pembatalan tidak otomatis mengembalikan uang; catat pengembalian dana secara manual jika diperlukan.</div>' : ''}
      ${normalizeStatusBayar(trx.statusBayar) === 'kasbon' ? '<div class="ticket-note">Pesanan kasbon: sisa utang pelanggan akan ikut dibatalkan.</div>' : ''}
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Tidak Jadi</button>
        <button type="submit" class="btn btn-danger">Konfirmasi Batalkan</button>
      </div>
    </form>
  `);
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

  openModal(p ? `Edit Supplier: ${p.nama}` : 'Tambah Supplier Baru', `
    <form id="form-pemasok" class="form-grid" data-pemasok-id="${p ? p.id : ''}">
      <div class="form-row-2">
        <div class="field">
          <label for="pm-nama">Nama Supplier / Pemasok</label>
          <input id="pm-nama" class="input" value="${escapeHtml(p?.nama || '')}" required placeholder="Contoh: Pemasok Grosir" />
        </div>
        <div class="field">
          <label for="pm-pic">Nama Kontak / PIC</label>
          <input id="pm-pic" class="input" value="${escapeHtml(p?.pic || '')}" placeholder="Contoh: Pak Andi" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="pm-kontak">Nomor Kontak / HP</label>
          <input id="pm-kontak" class="input" value="${escapeHtml(p?.kontak || '0812-xxxx-xxxx')}" />
        </div>
        <div class="field">
          <label for="pm-jam">Jam Operasional</label>
          <input id="pm-jam" class="input" value="${escapeHtml(p?.jamOperasional || '06:00 – 16:00 WIB')}" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="pm-alamat">Area / Alamat</label>
          <input id="pm-alamat" class="input" value="${escapeHtml(p?.alamat || '')}" placeholder="Area contoh" />
        </div>
        <div class="field">
          <label for="pm-rating">Rating Supplier (1 – 5)</label>
          <input id="pm-rating" class="input" type="number" step="0.1" min="1" max="5" value="${escapeHtml(p?.rating ?? 4.5)}" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="pm-antar">Layanan Antar</label>
          <select id="pm-antar" class="select">
            <option value="true" ${p?.layananAntar !== false ? 'selected' : ''}>Ya (Ada Layanan Antar)</option>
            <option value="false" ${p?.layananAntar === false ? 'selected' : ''}>Tidak (Ambil Sendiri)</option>
          </select>
        </div>
        <div class="field">
          <label for="pm-estimasi">Estimasi Kirim</label>
          <input id="pm-estimasi" class="input" value="${escapeHtml(p?.estimasiKirim || 'Same day')}" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="pm-syarat">Syarat &amp; Ongkos Antar</label>
          <input id="pm-syarat" class="input" value="${escapeHtml(p?.syaratAntar || '')}" placeholder="Contoh: Gratis antar min Rp50.000" />
        </div>
        <div class="field">
          <label for="pm-catatan">Catatan Kontak</label>
          <input id="pm-catatan" class="input" value="${escapeHtml(p?.catatanKontak || '')}" placeholder="Contoh: Pesan H-1 untuk ayam" />
        </div>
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
      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;">
        ${p ? `<button type="button" class="btn btn-danger btn-sm" id="btn-hapus-pemasok-modal" data-pemasok-id="${p.id}">Hapus Supplier</button>` : '<span></span>'}
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Supplier</button>
        </div>
      </div>
    </form>
  `);
}

function showBayarUtangModal(utangId) {
  const u = Store.data.utang.find((x) => x.id === Number(utangId));
  if (!u) return;
  openModal(`Pelunasan Utang: ${u.pelanggan}`, `
    <form id="form-bayar-utang" class="form-grid" data-utang-id="${u.id}">
      <div class="total-box">
        <div class="total-row"><span>Pelanggan</span><span>${escapeHtml(u.pelanggan)}</span></div>
        <div class="total-row"><span>No. HP</span><span>${escapeHtml(u.noHp || '-')}</span></div>
        <div class="total-row"><span>Total Awal</span><span>${formatRp(u.jumlah)}</span></div>
        <div class="total-row"><span>Sudah Dibayar</span><span>${formatRp(u.dibayar)}</span></div>
        <div class="total-row" style="margin-top:6px;">
          <span>Sisa Utang</span>
          <strong class="total-big">${formatRp(u.sisa)}</strong>
        </div>
      </div>
      <div class="field">
        <label for="bu-nominal">Nominal Pembayaran (bisa penuh atau cicil)</label>
        <input id="bu-nominal" class="input" type="number" min="1" max="${u.sisa}" value="${u.sisa}" required />
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-success">Catat Pembayaran</button>
      </div>
    </form>
  `);
}

// ── Views ─────────────────────────────────────────────────────────────────────
function renderDashboard() {
  const ringkasHari = Store.getRingkasanKeuangan('hari');
  const utangStats = Store.getStatistikUtang();
  const lowStok = Store.getNotifikasiStok();
  const dapurAktif = Store.getPesananDapurAktif();
  const belumBayar = Store.getPesananBelumBayar();
  const topMenus = Store.getTopMenus(5, 'semua', { lunasOnly: true });
  const supplierSuggest = Store.getSupplierSuggestions();
  const topSupplier = supplierSuggest.topRecommendation;

  const totalProduk = Store.data.menu.length;
  const totalMakanan = Store.data.menu.filter((m) => (m.jenis || (m.kategori === 'Minuman' ? 'Minuman' : 'Makanan')) === 'Makanan').length;
  const totalMinuman = totalProduk - totalMakanan;
  const totalOrderHariIni = ringkasHari.trxAktif.reduce((s, t) => s + t.total, 0);

  // Periode grafik dashboard (terhubung ke filter Laporan saat "Lihat Laporan" diklik)
  const periodeGrafik = ['7hari', '30hari', 'bulan', 'custom'].includes(state.dashboardPeriode)
    ? state.dashboardPeriode
    : '7hari';
  const periodeLabelMap = {
    '7hari': '7 Hari Terakhir',
    '30hari': '30 Hari Terakhir',
    'bulan': 'Bulan Ini',
    'custom': 'Rentang Tanggal',
  };
  const periodeLabel = periodeLabelMap[periodeGrafik] || '7 Hari Terakhir';
  const chartOpts = periodeGrafik === 'bulan'
    ? { mode: 'bulan' }
    : periodeGrafik === 'custom'
      ? { mode: 'custom', dari: state.dashboardDari, sampai: state.dashboardSampai }
      : {};
  const chartDays = periodeGrafik === '30hari' ? 30 : 7;
  const arusHarian = Store.getArusKasHarian(chartDays, chartOpts);
  const days = arusHarian.map((a) => ({ label: a.label, total: a.penjualan }));

  const totalPenjualanMinggu = days.reduce((s, d) => s + d.total, 0);
  const totalMasukMinggu = arusHarian.reduce((s, a) => s + a.pemasukan, 0);
  const totalKeluarMinggu = arusHarian.reduce((s, a) => s + a.pengeluaran, 0);

  const now = new Date();
  const maxQtyLaris = Math.max(1, ...topMenus.map((m) => m.qty));
  const w = state.weather;
  const weatherAdvice = getWeatherBusinessTips(w);
  const todayLabel = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const totalNotifCount = lowStok.length + (belumBayar.length > 0 ? 1 : 0);
  const profil = Store.data?.pengaturan?.profil || {};
  const ops = Store.data?.pengaturan?.operasional || {};
  const perms = getActivePermissions();
  const namaKedai = profil.namaKedai || 'Kedai Ndrojos';
  const showWeather = ops.tampilkanTipsCuaca !== false;

  return `
    <!-- Ringkasan Shift & Cuaca Real-Time -->
    <section class="hero-grid" ${!showWeather ? 'style="grid-template-columns:1fr;"' : ''}>
      <div class="welcome-card">
        <div class="welcome-badge">${escapeHtml(getGreetingByHour())} · ${escapeHtml(todayLabel)}</div>
        <h2 class="welcome-title">Ringkasan Shift ${escapeHtml(namaKedai)}</h2>
        <p class="welcome-desc">
          <strong>${escapeHtml(state.session?.nama || 'Pengguna')}</strong>
          (<span class="role-pill ${perms.isPemilik ? 'pemilik' : 'karyawan'}">${escapeHtml(getRoleLabel(state.session?.role))}</span>) ·
          ${dapurAktif.length} antrean dapur · ${belumBayar.length} menunggu bayar · ${lowStok.length} bahan menipis.
        </p>
        <div class="welcome-actions">
          <button type="button" class="btn btn-primary btn-sm" data-nav="kasir">Catat Pesanan (Kasir)</button>
          <button type="button" class="btn btn-outline btn-sm" data-nav="dapur">Antrean Dapur (${dapurAktif.length})</button>
          ${lowStok.length > 0 ? `<button type="button" class="btn btn-outline btn-sm" data-nav="stok">Cek Stok Menipis (${lowStok.length})</button>` : ''}
        </div>
      </div>

      ${showWeather ? `
      <div class="weather-card">
        <div class="weather-head">
          <div class="weather-main">
            <div class="weather-icon weather-${escapeHtml(w.iconKey || 'cloud')}" aria-hidden="true">${svgIcon(w.iconKey, 26)}</div>
            <div>
              <div class="weather-loc">
                <span>Sleman, D.I. Yogyakarta</span>
              </div>
              <div class="weather-temp-row">
                <span class="weather-temp">${w.temp !== null ? `${w.temp}°C` : '--°C'}</span>
                <span class="weather-cond">${escapeHtml(w.label)}</span>
              </div>
              <div class="weather-meta">
                ${w.humidity !== null ? `Kelembapan ${w.humidity}% · Angin ${w.windSpeed} km/j` : 'Menghubungkan layanan cuaca...'}
              </div>
            </div>
          </div>
          <button class="icon-btn" id="btn-refresh-weather" title="Perbarui Cuaca Real-Time" aria-label="Perbarui Cuaca">
            ${svgIcon('refresh', 15)}
          </button>
        </div>

        <div class="weather-tips">
          <div class="weather-tips-title">
            <span class="inline-icon">${svgIcon('lightbulb', 14)}</span>
            <span>Tips Bisnis Saat Ini: ${escapeHtml(weatherAdvice.headline)}</span>
          </div>
          <ul>
            ${weatherAdvice.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}
          </ul>
        </div>
      </div>
      ` : ''}
    </section>

    <!-- Elemen Notifikasi -->
    <section class="notif-panel ${lowStok.length > 0 ? 'has-alert' : 'is-clear'}" aria-label="Notifikasi">
      <div class="notif-panel-left">
        <div class="notif-icon-wrap" aria-hidden="true">
          ${svgIcon('bell', 19)}
          ${totalNotifCount > 0 ? `<span class="notif-dot">${totalNotifCount}</span>` : ''}
        </div>
        <div class="notif-body">
          <div class="notif-chips">
            ${lowStok.length > 0
              ? lowStok.map((s) => `<span class="notif-item-pill">${escapeHtml(s.nama)}: <strong>${s.jumlah} ${escapeHtml(s.satuan)}</strong> (min ${s.minStok})</span>`).join('')
              : `<span class="notif-item-pill ok">Semua persediaan bahan baku dalam kondisi aman.</span>`}
            ${belumBayar.length > 0
              ? `<span class="notif-item-pill info">${belumBayar.length} pesanan menunggu pembayaran di Kasir</span>`
              : ''}
          </div>
        </div>
      </div>
      <div class="notif-actions">
        <button class="btn btn-outline btn-sm" data-nav="stok">Lihat Stok</button>
        ${perms.scm ? `<button class="btn btn-outline btn-sm" data-nav="scm">Kontak &amp; Suggestion Supplier</button>` : ''}
        ${perms.scm && lowStok.length > 0 ? `<button class="btn btn-danger btn-sm" data-action="muat-kulakan">Buat Daftar Kulakan</button>` : ''}
      </div>
    </section>

    ${perms.scm && topSupplier ? `
      <section class="supplier-suggest-hero" aria-label="Suggestion Supplier">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <span class="badge ${lowStok.length > 0 ? 'badge-warning' : 'badge-success'}">${lowStok.length > 0 ? 'Suggestion Supplier Untuk Stok Menipis' : 'Supplier Terbaik Tersedia'}</span>
            <h2 class="card-title" style="margin-top:6px;">
              <span class="title-icon">${svgIcon('truck', 17)}</span>
              ${escapeHtml(topSupplier.pemasok.nama)}
            </h2>
            <small class="card-sub">${escapeHtml(topSupplier.alasan)}</small>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" data-copy-text="${escapeHtml(topSupplier.pemasok.kontak)}" data-copy-label="Kontak Supplier">
              ${svgIcon('copy', 14)}<span>${escapeHtml(topSupplier.pemasok.kontak)}</span>
            </button>
            <button class="btn btn-outline btn-sm" data-hubungi-pemasok="${topSupplier.pemasok.id}">
              ${svgIcon('phone', 14)}<span>Hubungi / Order</span>
            </button>
            <button class="btn btn-primary btn-sm" data-order-pemasok="${topSupplier.pemasok.id}">Beli Sekarang</button>
          </div>
        </div>
        ${topSupplier.itemsSaran.length > 0 ? `
          <div style="font-size:0.84rem;color:var(--text-muted);">
            <strong>Saran belanja:</strong>
            ${topSupplier.itemsSaran.map((it) => `${escapeHtml(it.namaBahan)} (${it.qty} ${escapeHtml(it.satuan)} · ${formatRp(it.subtotal)})`).join(' · ')}
            · Estimasi total: <strong>${formatRp(topSupplier.estimasiTotal)}</strong>
            ${topSupplier.estimasiHemat > 0 ? `<span class="badge badge-success" style="margin-left:6px;">Hemat ${formatRp(topSupplier.estimasiHemat)}</span>` : ''}
          </div>
        ` : ''}
      </section>
    ` : ''}

    <!-- Ringkasan KPI Utama -->
    <div class="grid grid-kpi-6">
      <div class="kpi-card kpi-card-lead">
        <span class="kpi-label">Penjualan Hari Ini</span>
        <span class="kpi-value primary">${formatRp(ringkasHari.omzetTransaksiLunas)}</span>
        <span class="kpi-foot">Total order masuk: ${formatRp(totalOrderHariIni)}</span>
      </div>
      ${perms.lihatLabaDashboard ? `
        <div class="kpi-card kpi-card-lead">
          <span class="kpi-label">Keuntungan Hari Ini</span>
          <span class="kpi-value ${ringkasHari.labaRugi >= 0 ? 'success' : 'danger'}">${formatRp(ringkasHari.labaRugi)}</span>
          <span class="kpi-foot">Masuk ${formatRp(ringkasHari.pemasukan)} - Keluar ${formatRp(ringkasHari.pengeluaran + ringkasHari.totalKerugian)}</span>
        </div>
      ` : `
        <div class="kpi-card kpi-card-lead">
          <span class="kpi-label">Antrean Dapur Aktif</span>
          <span class="kpi-value info">${dapurAktif.length} Pesanan</span>
          <span class="kpi-foot">Laba/Rugi hanya tampil untuk Pemilik</span>
        </div>
      `}
      <div class="kpi-card">
        <span class="kpi-label">Transaksi Hari Ini</span>
        <span class="kpi-value info">${ringkasHari.jumlahTransaksi} Transaksi</span>
        <span class="kpi-foot">${belumBayar.length} menunggu bayar · ${dapurAktif.length} diproses</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Stok Hampir Habis</span>
        <span class="kpi-value ${lowStok.length > 0 ? 'warning' : 'success'}">${lowStok.length} Bahan</span>
        <span class="kpi-foot">${lowStok.length > 0 ? escapeHtml(lowStok.slice(0, 2).map((s) => s.nama).join(', ')) : 'Semua stok aman'}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Utang Belum Lunas</span>
        <span class="kpi-value danger">${formatRp(utangStats.totalBelumLunas)}</span>
        <span class="kpi-foot">${utangStats.jumlahPelangganBelumLunas} pelanggan belum lunas</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total Produk</span>
        <span class="kpi-value">${totalProduk} Menu</span>
        <span class="kpi-foot">${totalMakanan} Makanan · ${totalMinuman} Minuman</span>
      </div>
    </div>

    <!-- Grafik Line Chart Omzet & Arus Kas -->
    <section class="card no-print" style="margin-top:18px;margin-bottom:14px;">
      <div class="card-header" style="margin-bottom:0;gap:12px;flex-wrap:wrap;">
        <div>
          <h2 class="card-title"><span class="title-icon">${svgIcon('activity', 17)}</span>Periode Grafik Dashboard</h2>
          <small class="card-sub">Filter ini berlaku untuk grafik omzet dan arus kas, serta diteruskan ke halaman Laporan.</small>
        </div>
        ${perms.laporan ? `<button type="button" class="btn btn-outline btn-sm" id="btn-dashboard-ke-laporan">Lihat Laporan</button>` : ''}
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-top:12px;">
        <div style="min-width:190px;">
          <label for="dashboard-periode" style="display:block;font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">Periode</label>
          <select id="dashboard-periode" class="input">
            <option value="7hari" ${periodeGrafik === '7hari' ? 'selected' : ''}>7 Hari Terakhir</option>
            <option value="30hari" ${periodeGrafik === '30hari' ? 'selected' : ''}>30 Hari Terakhir</option>
            <option value="bulan" ${periodeGrafik === 'bulan' ? 'selected' : ''}>Bulan Ini</option>
            <option value="custom" ${periodeGrafik === 'custom' ? 'selected' : ''}>Rentang Tanggal</option>
          </select>
        </div>
        ${periodeGrafik === 'custom' ? `
          <div style="min-width:160px;">
            <label for="dashboard-dari" style="display:block;font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">Dari tanggal</label>
            <input id="dashboard-dari" class="input" type="date" value="${escapeHtml(state.dashboardDari || '')}" />
          </div>
          <div style="min-width:160px;">
            <label for="dashboard-sampai" style="display:block;font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">Sampai tanggal</label>
            <input id="dashboard-sampai" class="input" type="date" value="${escapeHtml(state.dashboardSampai || '')}" />
          </div>
        ` : ''}
      </div>
    </section>

    <div class="grid ${perms.keuangan || perms.lihatLabaDashboard ? 'grid-2' : ''}" style="margin-top:0;">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Omzet Lunas Harian (${escapeHtml(periodeLabel)})</h2>
            <small class="card-sub">Total penjualan lunas: <strong>${formatRp(totalPenjualanMinggu)}</strong></small>
          </div>
        </div>
        ${renderLineChartSvg(
          days.map((d) => d.label),
          [{ name: 'Penjualan', color: '#c9381d', data: days.map((d) => d.total) }],
          'sales7'
        )}
      </section>

      ${perms.keuangan || perms.lihatLabaDashboard ? `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Arus Kas Masuk vs Keluar (${escapeHtml(periodeLabel)})</h2>
              <small class="card-sub">
                Masuk <strong style="color:var(--success);">${formatRp(totalMasukMinggu)}</strong>
                &nbsp;•&nbsp;
                Keluar <strong style="color:var(--danger);">${formatRp(totalKeluarMinggu)}</strong>
              </small>
            </div>
            <div class="chart-legend">
              <span><i class="legend-dot income"></i>Pemasukan</span>
              <span><i class="legend-dot expense"></i>Pengeluaran</span>
            </div>
          </div>
          ${renderLineChartSvg(
            arusHarian.map((a) => a.label),
            [
              { name: 'Pemasukan', color: '#047857', data: arusHarian.map((a) => a.pemasukan) },
              { name: 'Pengeluaran', color: '#dc2626', data: arusHarian.map((a) => a.pengeluaran) },
            ],
            'cash7'
          )}
        </section>
      ` : ''}
    </div>

    <!-- Rekomendasi Keputusan Otomatis & Grafik Pelengkap (Apache ECharts) -->
    <section class="card decision-rec-card" aria-label="Rekomendasi Keputusan Otomatis">
      <div class="card-header">
        <div>
          <h2 class="card-title"><span class="title-icon">${svgIcon('lightbulb', 17)}</span>Rekomendasi Keputusan Otomatis</h2>
          <small class="card-sub">Dihitung langsung dari data stok, transaksi, dan metode pembayaran aktif</small>
        </div>
      </div>
      <div class="rec-grid">
        ${buildDecisionBundle(Store.data).recommendations.map((rec) => `
          <article class="rec-item tone-${escapeHtml(rec.tone)}">
            <div><span class="badge badge-${rec.tone === 'primary' ? 'info' : escapeHtml(rec.tone)}">${escapeHtml(rec.tag)}</span></div>
            <div class="rec-title">${escapeHtml(rec.title)}</div>
            <p class="rec-detail">${escapeHtml(rec.detail)}</p>
          </article>
        `).join('')}
      </div>
    </section>

    <div class="grid grid-2" style="margin-top:18px;">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="title-icon">${svgIcon('activity', 17)}</span>Pola Hari &amp; Jam Ramai</h2>
            <small class="card-sub">Membantu jadwal staf dan persiapan stok sebelum jam sibuk</small>
          </div>
          <div class="tabs" style="margin:0;">
            <button type="button" class="tab-btn ${state.dashboardCrowdMode === 'hari' ? 'active' : ''}" data-crowd-mode="hari">Per Hari</button>
            <button type="button" class="tab-btn ${state.dashboardCrowdMode === 'jam' ? 'active' : ''}" data-crowd-mode="jam">Per Jam</button>
          </div>
        </div>
        <div class="echarts-box" id="echarts-bar-keramaian" role="img" aria-label="Diagram batang pola hari dan jam ramai"></div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="title-icon">${svgIcon('card', 17)}</span>Komposisi Metode Pembayaran</h2>
            <small class="card-sub">Perbandingan Tunai, QRIS, Transfer Bank, dan Piutang</small>
          </div>
        </div>
        <div class="echarts-box" id="echarts-donut-bayar" role="img" aria-label="Diagram donat komposisi metode pembayaran"></div>
      </section>
    </div>

    <!-- Produk Paling Laris & Antrean Dapur Saat Ini -->
    <div class="grid grid-2" style="margin-top:18px;">
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Produk Paling Laris</h2>
          <button type="button" class="btn btn-outline btn-sm" data-nav="kasir">Lihat Katalog</button>
        </div>
        ${topMenus.length === 0 ? `
          <p style="color:var(--text-muted);margin:0;">Belum ada data penjualan menu.</p>
        ` : `
          <div class="top-products-list">
            ${topMenus.map((m, idx) => {
              const pct = Math.round((m.qty / maxQtyLaris) * 100);
              return `
                <div class="top-product-item">
                  <div class="top-product-rank">#${idx + 1}</div>
                  <div class="top-product-thumb">
                    ${m.foto
                      ? `<img src="${escapeHtml(m.foto)}" alt="${escapeHtml(m.nama)}" width="42" height="42" />`
                      : svgIcon(m.jenis === 'Minuman' ? 'cup' : 'utensils', 17)}
                  </div>
                  <div class="top-product-info">
                    <div class="top-product-row">
                      <strong>${escapeHtml(m.nama)}</strong>
                      <span class="top-product-qty">${m.qty} porsi · ${formatRp(m.omzet)}</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${Math.max(8, pct)}%;"></div>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Antrean Dapur Saat Ini</h2>
          <button type="button" class="btn btn-primary btn-sm" data-nav="dapur">Kelola Dapur</button>
        </div>
        ${dapurAktif.length === 0 ? `
          <p style="color:var(--text-muted);margin:0;">Belum ada pesanan aktif di dapur. Buka Kasir untuk mencatat pesanan.</p>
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

    <!-- Aktivitas Keuangan Terbaru -->
    <section class="card" style="margin-top:18px;">
      <div class="card-header">
        <h2 class="card-title">Aktivitas Keuangan Terbaru</h2>
        <button type="button" class="btn btn-outline btn-sm" data-nav="keuangan">Lihat Semua</button>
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
  const categories = ['Semua', 'Makanan', 'Minuman'];
  const searchLower = state.kasirCari.trim().toLowerCase();
  const filteredMenu = Store.data.menu.filter((m) => {
    const jenis = m.jenis || (m.kategori === 'Minuman' ? 'Minuman' : 'Makanan');
    const matchCat = state.kasirKategori === 'Semua' || jenis === state.kasirKategori;
    const matchSearch = !searchLower || m.nama.toLowerCase().includes(searchLower);
    return matchCat && matchSearch;
  });

  const totalCart = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
  const bayarNum = Number(state.kasirUangBayar) || 0;
  const kembalian = bayarNum - totalCart;
  const pelangganList = Store.getPelangganList();
  const pendingBayar = Store.getPesananBelumBayar();
  const isKasbon = state.kasirMetodeBayar === 'kasbon';
  const pembayaranCfg = getPembayaranConfig();
  const rekeningTerpilih = getRekeningTerpilih(state.kasirRekeningId);
  const statusBayarKey = paymentStatusFor(
    state.kasirMetodeBayar,
    totalCart,
    state.kasirUangBayar,
    state.kasirPembayaranTerverifikasi
  );
  const statusBayarLabel = getLabelStatusBayar(statusBayarKey);
  const qrisSiap = Boolean(pembayaranCfg.qris);
  const transferSiap = pembayaranCfg.rekening.length > 0;
  const nonTunaiSiap = state.kasirMetodeBayar === 'qris' ? qrisSiap
    : state.kasirMetodeBayar === 'transfer' ? transferSiap
    : true;
  const cashCukup = totalCart > 0 && bayarNum >= totalCart;
  const namaKasbon = state.kasirPelanggan.trim();
  const kasbonSiap = Boolean(namaKasbon) && namaKasbon.toLowerCase() !== 'pelanggan umum';
  const submitDisabled =
    state.cart.length === 0 ||
    (state.kasirMetodeBayar === 'tunai' && !cashCukup) ||
    ((state.kasirMetodeBayar === 'qris' || state.kasirMetodeBayar === 'transfer') &&
      (!nonTunaiSiap || !state.kasirPembayaranTerverifikasi)) ||
    (state.kasirMetodeBayar === 'kasbon' && !kasbonSiap);
  const submitLabel = isKasbon
    ? 'Simpan Kasbon (Belum Lunas) &amp; Kirim ke Dapur'
    : state.kasirMetodeBayar === 'qris'
      ? 'Konfirmasi Pembayaran QRIS'
      : state.kasirMetodeBayar === 'transfer'
        ? 'Konfirmasi Transfer Bank'
        : 'Konfirmasi Pembayaran Tunai';

  const paymentMethods = [
    { key: 'tunai', label: 'Tunai' },
    { key: 'qris', label: 'QRIS' },
    { key: 'transfer', label: 'Transfer Bank' },
    { key: 'kasbon', label: 'Kasbon' },
  ];

  const perms = getActivePermissions();
  const namaKedai = Store.data?.pengaturan?.profil?.namaKedai || 'Kedai Ndrojos';

  return `
    <div class="pos-layout">
      <!-- Katalog Menu -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="title-icon">${svgIcon('utensils', 17)}</span>Daftar Menu ${escapeHtml(namaKedai)} (${filteredMenu.length})</h2>
          </div>
          <div class="pos-header-tools">
            <input id="kasir-search" class="input" style="max-width:250px;" type="search"
              placeholder="Cari menu makanan atau minuman..." value="${escapeHtml(state.kasirCari)}" />
            ${perms.editMenu ? `
              <button type="button" class="btn btn-primary btn-sm" id="btn-tambah-menu">
                ${svgIcon('plus', 14)}<span>Tambah Menu</span>
              </button>
            ` : ''}
          </div>
        </div>

        <div class="tabs" style="margin-bottom:10px;">
          ${categories.map((cat) => `
            <button type="button" class="tab-btn ${state.kasirKategori === cat ? 'active' : ''}" data-kasir-cat="${escapeHtml(cat)}">
              ${escapeHtml(cat)}
            </button>
          `).join('')}
        </div>

        ${filteredMenu.length === 0 ? `
          <div class="empty-box">Menu tidak ditemukan. Ubah kata kunci pencarian atau tambahkan menu baru.</div>
        ` : `
          <div class="menu-grid">
            ${filteredMenu.map((m) => {
              const jenis = m.jenis || (m.kategori === 'Minuman' ? 'Minuman' : 'Makanan');
              const qty = getCartQty(m.id);
              return `
                <article class="menu-card ${qty > 0 ? 'in-cart' : ''}">
                  <div class="menu-media">
                    ${m.foto
                      ? `<img src="${escapeHtml(m.foto)}" alt="${escapeHtml(m.nama)}" class="menu-photo" width="240" height="180" loading="lazy" />`
                      : `<span class="menu-placeholder-icon">${svgIcon(jenis === 'Minuman' ? 'cup' : 'utensils', 28)}</span>`}
                    ${perms.editMenu ? `
                      <div class="menu-card-actions">
                        <button type="button" class="menu-edit-btn" data-edit-menu="${m.id}" title="Edit foto &amp; tulisan menu">
                          ${svgIcon('edit', 12)}<span>Edit</span>
                        </button>
                        <button type="button" class="menu-delete-btn" data-hapus-menu="${m.id}" title="Hapus menu" aria-label="Hapus ${escapeHtml(m.nama)}">
                          <span>Hapus</span>
                        </button>
                      </div>
                    ` : ''}
                  </div>
                  <div class="menu-body">
                    <div class="menu-name">${escapeHtml(m.nama)}</div>
                    <div class="menu-cat">${escapeHtml(jenis)}</div>
                  </div>
                  <div class="menu-footer">
                    <span class="menu-price">${formatRp(m.harga)}</span>
                    <div class="menu-stepper" aria-label="Atur jumlah ${escapeHtml(m.nama)}">
                      <button type="button" class="stepper-btn" data-menu-dec="${m.id}" ${qty <= 0 ? 'disabled' : ''} aria-label="Kurangi ${escapeHtml(m.nama)}">−</button>
                      <span class="stepper-qty ${qty > 0 ? 'active' : ''}">${qty}</span>
                      <button type="button" class="stepper-btn plus" data-menu-inc="${m.id}" aria-label="Tambah ${escapeHtml(m.nama)}">+</button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <!-- Keranjang & Pembayaran -->
      <section class="card cart-panel">
        <div class="card-header">
          <h2 class="card-title"><span class="title-icon">${svgIcon('cart', 17)}</span>Keranjang Pesanan</h2>
          ${state.cart.length > 0 ? `<button type="button" class="btn btn-outline btn-sm" id="btn-clear-cart">Kosongkan</button>` : ''}
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="kasir-pelanggan">Nama Pelanggan ${isKasbon ? '(Wajib untuk Kasbon)' : ''}</label>
            <input id="kasir-pelanggan" class="input" list="crm-pelanggan-list"
              placeholder="Pelanggan Umum / isi nama pelanggan" value="${escapeHtml(state.kasirPelanggan)}" />
            <datalist id="crm-pelanggan-list">
              ${pelangganList.map((p) => `<option value="${escapeHtml(p.nama)}"></option>`).join('')}
            </datalist>
          </div>
          ${isKasbon ? `
            <div class="field">
              <label for="kasir-no-hp">Nomor HP Pelanggan (untuk Utang Pelanggan)</label>
              <input id="kasir-no-hp" class="input" type="tel" placeholder="Contoh: 0812-xxxx-xxxx"
                value="${escapeHtml(state.kasirNoHp)}" />
            </div>
          ` : ''}
          <div class="field">
            <label for="kasir-catatan">Catatan (opsional)</label>
            <input id="kasir-catatan" class="input" placeholder="Contoh: Pedas sedang, nasi pisah"
              value="${escapeHtml(state.kasirCatatan)}" />
          </div>
        </div>

        <div class="cart-list">
          ${state.cart.length === 0 ? `
            <div style="text-align:center;color:var(--text-muted);padding:18px 8px;">
              Gunakan tombol <strong>+</strong> pada menu di sebelah kiri untuk mencatat pesanan.
            </div>
          ` : state.cart.map((item) => `
            <div class="cart-item">
              <div style="min-width:0;">
                <div style="font-weight:700;font-size:0.86rem;">${escapeHtml(item.nama)}</div>
                <div style="font-size:0.78rem;color:var(--text-muted);">${formatRp(item.harga)} × ${item.qty} = <strong>${formatRp(item.harga * item.qty)}</strong></div>
              </div>
              <div class="qty-controls">
                <button type="button" class="qty-btn" data-cart-dec="${item.id}" aria-label="Kurangi">−</button>
                <strong>${item.qty}</strong>
                <button type="button" class="qty-btn" data-cart-inc="${item.id}" aria-label="Tambah">+</button>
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

        <div class="field" style="margin-bottom:10px;">
          <label>Metode Pembayaran</label>
          <div class="payment-method-grid">
            ${paymentMethods.map((pm) => `
              <button type="button" class="payment-pill ${state.kasirMetodeBayar === pm.key ? 'active' : ''}" data-metode-bayar="${pm.key}">
                ${escapeHtml(pm.label)}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="payment-status-line">
          <span>Status Pembayaran</span>
          <span class="badge ${statusBayarLabel.cls}" id="kasir-status-badge">${statusBayarLabel.text}</span>
        </div>

        ${renderPaymentDetailPanel(state.kasirMetodeBayar, totalCart, {
          prefix: 'kasir',
          uang: state.kasirUangBayar,
          verified: state.kasirPembayaranTerverifikasi,
          rekeningId: state.kasirRekeningId,
        })}

        <div style="display:grid;gap:8px;margin-top:12px;">
          <button type="button" class="btn btn-primary btn-full" id="btn-submit-pesanan" ${submitDisabled ? 'disabled' : ''}>
            ${submitLabel}
          </button>
          <div id="kasir-submit-hint" class="payment-submit-hint">
            ${isKasbon
              ? (kasbonSiap ? 'Kasbon akan dicatat sebagai transaksi belum lunas.' : 'Isi nama pelanggan (bukan Pelanggan Umum) untuk mencatat kasbon.')
              : state.kasirMetodeBayar === 'qris' && !qrisSiap
                ? 'QRIS belum diatur oleh Pemilik. Transaksi QRIS tidak dapat diselesaikan.'
                : state.kasirMetodeBayar === 'transfer' && !transferSiap
                  ? 'Rekening bank belum diatur oleh Pemilik. Transaksi transfer tidak dapat diselesaikan.'
                  : (state.kasirMetodeBayar === 'qris' || state.kasirMetodeBayar === 'transfer') && !state.kasirPembayaranTerverifikasi
                    ? 'Centang pemeriksaan pembayaran agar tombol konfirmasi aktif.'
                    : state.kasirMetodeBayar === 'tunai' && !cashCukup && totalCart > 0
                      ? 'Nominal uang diterima masih kurang dari total pesanan.'
                      : 'Pembayaran dapat dikonfirmasi setelah kasir memeriksa dana diterima.'}
          </div>
          <button type="button" class="btn btn-outline btn-sm btn-full" id="btn-kirim-dapur-nanti" ${state.cart.length === 0 ? 'disabled' : ''}>
            Kirim ke Dapur Dulu (Bayar Nanti)
          </button>
        </div>
      </section>
    </div>

    <!-- Daftar Pesanan Menunggu Pembayaran -->
    <section class="card" style="margin-top:18px;">
      <div class="card-header">
        <h2 class="card-title"><span class="title-icon">${svgIcon('clock', 17)}</span>Pesanan Menunggu Pembayaran (${pendingBayar.length})</h2>
        <button class="btn btn-outline btn-sm" data-nav="dapur">Buka Antrean Dapur</button>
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

function renderUtang() {
  const stats = Store.getStatistikUtang();
  const query = state.utangCari.trim().toLowerCase();

  const filteredUtang = Store.data.utang.filter((u) => {
    const matchStatus = state.utangFilter === 'semua'
      || (state.utangFilter === 'lunas' && u.lunas)
      || (state.utangFilter === 'belum_lunas' && !u.lunas);
    const matchQuery = !query
      || (u.pelanggan || '').toLowerCase().includes(query)
      || (u.noHp || '').toLowerCase().includes(query);
    return matchStatus && matchQuery;
  });

  return `
    <!-- Ringkasan Piutang & Kasbon -->
    <div class="grid grid-3" style="margin-bottom:18px;">
      <div class="kpi-card accent-danger">
        <span class="kpi-label">Total Piutang Belum Lunas</span>
        <span class="kpi-value danger">${formatRp(stats.totalBelumLunas)}</span>
        <span class="kpi-foot">${stats.jumlahCatatanBelumLunas} catatan kasbon aktif</span>
      </div>
      <div class="kpi-card accent-warning">
        <span class="kpi-label">Jumlah Pelanggan Belum Lunas</span>
        <span class="kpi-value warning">${stats.jumlahPelangganBelumLunas} Pelanggan</span>
        <span class="kpi-foot">Pelanggan dengan sisa utang aktif</span>
      </div>
      <div class="kpi-card accent-success">
        <span class="kpi-label">Total Piutang Berhasil Ditagih</span>
        <span class="kpi-value success">${formatRp(stats.totalBerhasilDitagih)}</span>
        <span class="kpi-foot">Akumulasi cicilan &amp; pelunasan masuk kas</span>
      </div>
    </div>

    <section class="card">
      <div class="utang-toolbar">
        <div class="field">
          <input id="utang-search" class="input" type="search"
            placeholder="Cari nama pelanggan, nomor HP" value="${escapeHtml(state.utangCari)}" />
        </div>

        <div class="tabs" style="margin:0;">
          <button type="button" class="tab-btn ${state.utangFilter === 'semua' ? 'active' : ''}" data-utang-filter="semua">Semua</button>
          <button type="button" class="tab-btn ${state.utangFilter === 'lunas' ? 'active' : ''}" data-utang-filter="lunas">Lunas</button>
          <button type="button" class="tab-btn ${state.utangFilter === 'belum_lunas' ? 'active' : ''}" data-utang-filter="belum_lunas">Belum Lunas</button>
        </div>

        <div>
          <button type="button" class="btn btn-primary" id="btn-catat-kasbon-baru">
            ${svgIcon('plus', 15)}<span>Catat Kasbon Baru</span>
          </button>
        </div>
      </div>

      <div class="table-wrap" style="margin-top:16px;">
        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>No. HP</th>
              <th>Tanggal</th>
              <th>Rincian Barang</th>
              <th class="num">Total / Sisa</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${filteredUtang.length === 0 ? `
              <tr>
                <td colspan="7" style="text-align:center;color:var(--text-muted);padding:20px;">
                  Tidak ada data utang pelanggan yang cocok dengan filter saat ini.
                </td>
              </tr>
            ` : filteredUtang.map((u) => `
              <tr>
                <td>
                  <strong>${escapeHtml(u.pelanggan)}</strong>
                  <div style="font-size:0.78rem;color:var(--text-muted);">
                    <code>${escapeHtml(u.kodeTrx || '-')}</code>${u.catatan ? ` · ${escapeHtml(u.catatan)}` : ''}
                  </div>
                </td>
                <td>${escapeHtml(u.noHp || '-')}</td>
                <td>${escapeHtml(formatTanggal(u.tanggal))}</td>
                <td>${escapeHtml(u.rincianBarang || u.catatan || '-')}</td>
                <td class="num">
                  <div><strong>${formatRp(u.jumlah)}</strong></div>
                  ${u.dibatalkan
                    ? `<small style="color:var(--text-muted);">Dibatalkan (Rp0)</small>`
                    : !u.lunas
                      ? `<small style="color:var(--danger);">Sisa: ${formatRp(u.sisa)}</small>`
                      : `<small style="color:var(--success);">Terbayar penuh</small>`}
                </td>
                <td>${u.dibatalkan ? '<span class="badge badge-muted">Dibatalkan</span>' : u.lunas ? '<span class="badge badge-success">Lunas</span>' : '<span class="badge badge-warning">Belum Lunas</span>'}</td>
                <td>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    ${!u.lunas
                      ? `<button type="button" class="btn btn-success btn-sm" data-open-bayar-utang="${u.id}">Bayar / Lunasi</button>`
                      : `<small style="color:var(--text-muted);">Lunas ${escapeHtml(formatTanggal(u.tanggalLunas, false))}</small>`}
                    <button type="button" class="btn btn-danger btn-sm" data-hapus-utang="${u.id}">Hapus</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderDapur() {
  const SELESAI_VISIBLE_MS = 60 * 60 * 1000;
  const nowMs = Date.now();
  const selesaiAtMs = (t) => {
    const raw = t.waktu_selesai || t.waktu_dimasak || t.tanggal || '';
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : 0;
  };
  const isSelesaiVisible = (t) => (nowMs - selesaiAtMs(t)) < SELESAI_VISIBLE_MS;

  const cols = [
    { key: 'antrean', keys: ['antrean'], label: 'Menunggu', badgeCls: 'badge-warning', next: 'dimasak', nextLabel: 'Mulai Proses' },
    { key: 'dimasak', keys: ['dimasak', 'siap'], label: 'Diproses', badgeCls: 'badge-info', next: 'selesai', nextLabel: 'Tandai Selesai' },
    { key: 'selesai', keys: ['selesai'], label: 'Selesai', badgeCls: 'badge-success', next: null, nextLabel: '' },
  ];

  // Riwayat antrean: selesai + dibatalkan (menunggu/diproses tidak masuk).
  const riwayatSemua = Store.data.transaksi
    .filter((t) => t.statusDapur === 'selesai' || t.statusDapur === 'dibatalkan')
    .sort((a, b) => {
      const ta = new Date(a.tanggalBatal || a.waktu_selesai || a.tanggal || 0).getTime();
      const tb = new Date(b.tanggalBatal || b.waktu_selesai || b.tanggal || 0).getTime();
      return tb - ta;
    });
  const riwayatSelesai = riwayatSemua.filter((t) => t.statusDapur === 'selesai');
  const riwayatBatal = riwayatSemua.filter((t) => t.statusDapur === 'dibatalkan');

  const tabAktif = ['semua', 'selesai', 'dibatalkan'].includes(state.dapurRiwayatTab)
    ? state.dapurRiwayatTab
    : 'semua';
  const cari = (state.dapurRiwayatCari || '').trim().toLowerCase();
  const filterTanggal = state.dapurRiwayatTanggal || ''; // YYYY-MM-DD

  const riwayatByTab = tabAktif === 'selesai'
    ? riwayatSelesai
    : tabAktif === 'dibatalkan'
      ? riwayatBatal
      : riwayatSemua;

  const toLocalYmd = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const riwayatTanggalRef = (t) => (t.statusDapur === 'dibatalkan'
    ? (t.tanggalBatal || t.tanggal || '')
    : (t.waktu_selesai || t.tanggal || ''));

  const riwayatList = riwayatByTab.filter((t) => {
    const matchCari = !cari
      || (t.kode || '').toLowerCase().includes(cari)
      || (t.namaPelanggan || '').toLowerCase().includes(cari);
    const matchTanggal = !filterTanggal || toLocalYmd(riwayatTanggalRef(t)) === filterTanggal;
    return matchCari && matchTanggal;
  });

  const riwayatTabs = [
    { key: 'semua', label: 'Semua', count: riwayatSemua.length },
    { key: 'selesai', label: 'Selesai', count: riwayatSelesai.length },
    { key: 'dibatalkan', label: 'Dibatalkan', count: riwayatBatal.length },
  ];

  const renderRiwayatDetail = (t) => {
    const items = Array.isArray(t.items) ? t.items : [];
    if (items.length === 0) return '<span style="color:var(--text-muted);">-</span>';
    const preview = items.slice(0, 3).map((i) => `<li><strong>${Number(i.qty) || 0}×</strong> ${escapeHtml(i.nama || '-')}</li>`).join('');
    const more = items.length > 3 ? `<li style="color:var(--text-muted);">+${items.length - 3} item lainnya</li>` : '';
    return `<ul class="ticket-items" style="margin:0;">${preview}${more}</ul>`;
  };

  const renderRiwayatStatus = (t) => {
    if (t.statusDapur === 'dibatalkan') {
      return '<span class="badge badge-danger">Dibatalkan</span>';
    }
    return '<span class="badge badge-success">Selesai</span>';
  };

  return `
    <div style="display:flex;justify-content:flex-end;margin-bottom:14px;">
      <button class="btn btn-primary btn-sm" data-nav="kasir">${svgIcon('plus', 14)}<span>Catat Pesanan Baru</span></button>
    </div>

    <div class="kitchen-grid">
      ${cols.map((col) => {
        const list = Store.data.transaksi
          .filter((t) => col.keys.includes(t.statusDapur))
          .filter((t) => col.key !== 'selesai' || isSelesaiVisible(t))
          .slice(0, col.key === 'selesai' ? 6 : 25);
        return `
          <div class="kitchen-col">
            <div class="kitchen-col-head">
              <span>${col.label}</span>
              <span class="badge ${col.badgeCls}">${list.length}</span>
            </div>
            ${col.key === 'selesai' ? `<div style="color:var(--text-muted);font-size:0.75rem;margin:-2px 0 10px;">Pesanan selesai otomatis hilang dari daftar setelah 1 jam (riwayat tetap tersimpan).</div>` : ''}
            ${list.length === 0 ? `<div style="color:var(--text-muted);font-size:0.84rem;">Tidak ada pesanan.</div>` : list.map((t) => {
              const sb = getLabelStatusBayar(t.statusBayar);
              const sd = getLabelStatusDapur(t.statusDapur);
              return `
                <article class="order-ticket">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <strong>${escapeHtml(t.kode)} - ${escapeHtml(t.namaPelanggan)}</strong>
                    <span class="badge ${sb.cls}">${sb.text}</span>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    <span class="badge ${sd.cls}">${sd.text}</span>
                    ${t.statusDapur === 'siap' ? '<span class="badge badge-muted">Siap (data lama)</span>' : ''}
                    <span style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(formatTanggal(t.tanggal))}</span>
                  </div>
                  <ul class="ticket-items">
                    ${t.items.map((i) => `<li><strong>${i.qty}x</strong> ${escapeHtml(i.nama)}</li>`).join('')}
                  </ul>
                  ${t.catatan ? `<div class="ticket-note">Catatan: ${escapeHtml(t.catatan)}</div>` : ''}
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                    ${col.next ? `<button class="btn btn-primary btn-sm" data-dapur-next="${t.id}" data-status="${col.next}">${col.nextLabel}</button>` : ''}
                    ${(t.statusDapur !== 'selesai' && t.statusDapur !== 'dibatalkan') ? `<button class="btn btn-danger btn-sm" data-dapur-batal="${t.id}">Batalkan</button>` : ''}
                    ${normalizeStatusBayar(t.statusBayar) === 'belum_bayar' ? `<button class="btn btn-success btn-sm" data-open-bayar="${t.id}">Bayar (${formatRp(t.total)})</button>` : ''}
                    <button class="btn btn-outline btn-sm" data-open-struk="${t.id}">Struk</button>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `;
      }).join('')}
    </div>

    <section class="card" style="margin-top:18px;">
      <div class="card-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
        <div>
          <h2 class="card-title"><span class="title-icon">${svgIcon('clock', 17)}</span>Riwayat Antrean</h2>
          <small class="card-sub">Pesanan selesai dan dibatalkan tersimpan di sini (data tidak hilang saat refresh).</small>
        </div>
      </div>

      <div class="tabs" style="margin-bottom:12px;">
        ${riwayatTabs.map((tab) => `
          <button class="tab-btn ${tabAktif === tab.key ? 'active' : ''}" data-dapur-riwayat-tab="${tab.key}">
            ${tab.label} (${tab.count})
          </button>
        `).join('')}
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px;">
        <div style="flex:1 1 220px;min-width:200px;">
          <label for="dapur-riwayat-search" style="display:block;font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">Cari kode / nama pelanggan</label>
          <input id="dapur-riwayat-search" class="input" type="search" placeholder="Contoh: TRX-001 atau Budi" value="${escapeHtml(state.dapurRiwayatCari || '')}" />
        </div>
        <div style="flex:0 0 180px;min-width:160px;">
          <label for="dapur-riwayat-tanggal" style="display:block;font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">Filter tanggal</label>
          <input id="dapur-riwayat-tanggal" class="input" type="date" value="${escapeHtml(filterTanggal)}" />
        </div>
        ${(cari || filterTanggal) ? `
          <div style="flex:0 0 auto;">
            <button type="button" class="btn btn-outline btn-sm" id="btn-dapur-riwayat-reset">Reset Filter</button>
          </div>
        ` : ''}
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Kode</th>
              <th>Pelanggan</th>
              <th>Tanggal &amp; Waktu</th>
              <th>Detail Pesanan</th>
              <th>Status</th>
              <th>Info Pembatalan</th>
            </tr>
          </thead>
          <tbody>
            ${riwayatList.length === 0 ? `
              <tr>
                <td colspan="6" style="text-align:center;color:var(--text-muted);padding:18px;">
                  ${riwayatSemua.length === 0
                    ? 'Belum ada riwayat antrean.'
                    : 'Tidak ada data yang cocok dengan filter.'}
                </td>
              </tr>
            ` : riwayatList.map((t) => {
              const waktuRiwayat = riwayatTanggalRef(t);
              const isBatal = t.statusDapur === 'dibatalkan';
              const jenisBatalLabel = (t.jenisBatal === 'sebelum_dimasak' || t.jenisBatal === 'sebelum_dimask')
                ? 'Batal Sebelum Dimasak'
                : 'Batal Setelah Dimasak';
              return `
                <tr>
                  <td><strong>${escapeHtml(t.kode || '-')}</strong></td>
                  <td>${escapeHtml(t.namaPelanggan || '-')}</td>
                  <td>${escapeHtml(waktuRiwayat ? formatTanggal(waktuRiwayat) : '-')}</td>
                  <td>${renderRiwayatDetail(t)}</td>
                  <td>${renderRiwayatStatus(t)}</td>
                  <td>
                    ${isBatal ? `
                      <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start;">
                        <span class="badge badge-danger">${jenisBatalLabel}</span>
                        <span style="font-size:0.8rem;"><strong>Alasan:</strong> ${escapeHtml(t.alasanBatal || '-')}</span>
                        <span class="badge ${t.stokKembali ? 'badge-success' : 'badge-muted'}">
                          ${t.stokKembali ? 'Stok Kembali' : 'Tanpa Restock'}
                        </span>
                      </div>
                    ` : '<span style="color:var(--text-muted);">-</span>'}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div style="margin-top:10px;font-size:0.78rem;color:var(--text-muted);">
        Menampilkan ${riwayatList.length} dari ${riwayatByTab.length} data${tabAktif !== 'semua' ? ` (tab ${tabAktif})` : ''}.
      </div>
    </section>
  `;
}

function renderStok() {
  const lowStok = Store.getNotifikasiStok();
  const perms = getActivePermissions();

  return `
    ${lowStok.length > 0 ? `
      <div class="banner banner-danger">
        <div>
          <strong>Stok di Bawah Batas Minimum (${lowStok.length} bahan):</strong>
          ${lowStok.map((s) => `${escapeHtml(s.nama)} (${s.jumlah}/${s.minStok} ${escapeHtml(s.satuan)})`).join(' · ')}
        </div>
        ${perms.scm ? `<button class="btn btn-danger btn-sm" data-action="muat-kulakan">Buat Daftar Kulakan Otomatis</button>` : ''}
      </div>
    ` : ''}

    <div class="card">
      <div class="card-header">
        <div class="tabs" style="margin:0;">
          <button class="tab-btn ${state.stokTab === 'persediaan' ? 'active' : ''}" data-stok-tab="persediaan">Persediaan Saat Ini (${Store.data.stok.length})</button>
          <button class="tab-btn ${state.stokTab === 'mutasi' ? 'active' : ''}" data-stok-tab="mutasi">Riwayat Mutasi Stok (${Store.data.mutasiStok.length})</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${perms.scm ? `<button class="btn btn-outline btn-sm" data-nav="scm">${svgIcon('truck', 14)}<span>Supplier &amp; Kontak</span></button>` : ''}
          <button class="btn btn-outline btn-sm" id="btn-open-pemakaian">${svgIcon('minus', 14)}<span>Pemakaian Produksi</span></button>
          <button class="btn btn-outline btn-sm" id="btn-open-opname">${svgIcon('file', 14)}<span>Stock Opname</span></button>
          <button class="btn btn-primary btn-sm" id="btn-open-tambah-bahan">${svgIcon('plus', 14)}<span>Bahan Baru</span></button>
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
                const status = getStatusStok(s.jumlah, s.minStok);
                return `
                  <tr>
                    <td><strong>${escapeHtml(s.nama)}</strong> <small style="color:var(--text-muted);">(${escapeHtml(s.satuan)})</small></td>
                    <td class="num"><strong>${s.jumlah}</strong> ${escapeHtml(s.satuan)}</td>
                    <td class="num">
                      <input type="number" step="0.1" min="0" class="input" style="width:84px;display:inline-block;padding:4px 8px;min-height:32px;"
                        value="${s.minStok}" data-edit-minstok="${s.id}" aria-label="Batas minimum ${escapeHtml(s.nama)}" />
                      <div class="inline-error" data-min-error="${s.id}" hidden></div>
                    </td>
                    <td><span class="badge ${status.cls}">${status.label}</span></td>
                    <td class="num">${formatRp(s.hargaBeli)}</td>
                    <td>
                      <button class="btn btn-outline btn-sm" data-edit-bahan="${s.id}">Edit</button>
                      <button class="btn btn-outline btn-sm" data-quick-pakai="${s.id}">Pakai</button>
                      <button class="btn btn-outline btn-sm" data-quick-opname="${s.id}">Opname</button>
                      ${perms.scm ? `<button class="btn btn-outline btn-sm" data-suggest-bahan="${s.id}">Supplier</button>` : ''}
                      ${perms.hapusStok ? `<button class="btn btn-danger btn-sm" data-hapus-bahan="${s.id}">Hapus</button>` : ''}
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
  const suggestions = Store.getSupplierSuggestions();
  const topSupplier = suggestions.topRecommendation;
  const selectedPemasok = Store.data.pemasok.find((p) => p.id === Number(state.poPemasokId)) || Store.data.pemasok[0];
  const totalPo = state.poItems.reduce((sum, it) => sum + Math.round((Number(it.qty) || 0) * (Number(it.hargaSatuan) || 0)), 0);

  const searchLower = state.supplierSearch.trim().toLowerCase();
  const filteredSuppliers = suggestions.rankedSuppliers.filter(({ pemasok: p }) => {
    if (state.supplierFilterAntar === 'antar' && !p.layananAntar) return false;
    if (!searchLower) return true;
    const komoditasText = (p.daftarHarga || [])
      .map((h) => Store.data.stok.find((s) => s.id === h.bahanId)?.nama || '')
      .join(' ')
      .toLowerCase();
    return (
      p.nama.toLowerCase().includes(searchLower) ||
      (p.pic || '').toLowerCase().includes(searchLower) ||
      (p.kontak || '').toLowerCase().includes(searchLower) ||
      (p.alamat || '').toLowerCase().includes(searchLower) ||
      komoditasText.includes(searchLower)
    );
  });

  return `
    <div class="tabs">
      <button class="tab-btn ${state.scmTab === 'supplier' ? 'active' : ''}" data-scm-tab="supplier">Supplier, Kontak &amp; Suggestion (${Store.data.pemasok.length})</button>
      <button class="tab-btn ${state.scmTab === 'kulakan' ? 'active' : ''}" data-scm-tab="kulakan">Pembelian Bahan Baku (PO)</button>
      <button class="tab-btn ${state.scmTab === 'perbandingan' ? 'active' : ''}" data-scm-tab="perbandingan">Perbandingan Harga</button>
    </div>

    ${state.scmTab === 'supplier' ? `
      <!-- Panel Suggestion Supplier -->
      <section class="supplier-suggest-hero">
        <div class="card-header" style="margin-bottom:10px;">
          <div>
            <h2 class="card-title"><span class="title-icon">${svgIcon('lightbulb', 17)}</span>Suggestion Supplier Otomatis</h2>
            <small class="card-sub">
              ${lowStok.length > 0
                ? `Ditemukan ${lowStok.length} bahan baku menipis/habis. Rekomendasi diurutkan dari cakupan bahan, harga termurah, layanan antar, dan rating.`
                : 'Semua stok bahan masih aman. Berikut rekomendasi supplier terbaik berdasarkan harga, layanan antar, dan rating.'}
            </small>
          </div>
          ${lowStok.length > 0 ? `<button class="btn btn-warning btn-sm" data-action="muat-kulakan">Muat Semua ke Pembelian</button>` : ''}
        </div>

        <div class="supplier-suggest-grid">
          ${topSupplier ? `
            <div class="card" style="box-shadow:none;border-color:#fecaca;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
                <div>
                  <span class="badge badge-success">Rekomendasi #1 Terbaik</span>
                  <h3 class="card-title" style="margin-top:6px;">${escapeHtml(topSupplier.pemasok.nama)}</h3>
                  <small style="color:var(--text-muted);">${escapeHtml(topSupplier.alasan)}</small>
                </div>
                <span class="badge badge-info">${svgIcon('star', 12)} ${Number(topSupplier.pemasok.rating || 4.5).toFixed(1)}</span>
              </div>

              <div class="supplier-contact-box">
                <div class="supplier-contact-row">
                  <span class="supplier-contact-meta">${svgIcon('phone', 14)} ${escapeHtml(topSupplier.pemasok.pic)} · ${escapeHtml(topSupplier.pemasok.kontak)}</span>
                  <button type="button" class="btn btn-outline btn-sm" data-copy-text="${escapeHtml(topSupplier.pemasok.kontak)}" data-copy-label="Kontak Supplier">
                    ${svgIcon('copy', 13)}<span>Salin</span>
                  </button>
                </div>
                <div style="color:var(--text-muted);">
                  ${escapeHtml(topSupplier.pemasok.jamOperasional)} · ${escapeHtml(topSupplier.pemasok.syaratAntar)}
                </div>
              </div>

              ${topSupplier.itemsSaran.length > 0 ? `
                <div style="font-size:0.84rem;margin-bottom:10px;">
                  <strong>Rekomendasi item kulakan (${topSupplier.itemsSaran.length}):</strong>
                  <ul style="margin:6px 0 0;padding-left:18px;">
                    ${topSupplier.itemsSaran.map((it) => `
                      <li>${escapeHtml(it.namaBahan)} (${it.qty} ${escapeHtml(it.satuan)}): <strong>${formatRp(it.subtotal)}</strong> ${it.isTermurah ? '<span class="badge badge-success">Termurah</span>' : ''}</li>
                    `).join('')}
                  </ul>
                  <div style="margin-top:6px;">
                    Estimasi Total: <strong>${formatRp(topSupplier.estimasiTotal)}</strong>
                    ${topSupplier.estimasiHemat > 0 ? `<span class="badge badge-success" style="margin-left:6px;">Hemat ${formatRp(topSupplier.estimasiHemat)}</span>` : ''}
                  </div>
                </div>
              ` : ''}

              <div class="supplier-actions">
                <button type="button" class="btn btn-outline btn-sm" data-hubungi-pemasok="${topSupplier.pemasok.id}">
                  ${svgIcon('phone', 14)}<span>Hubungi &amp; Draft Order</span>
                </button>
                <button type="button" class="btn btn-primary btn-sm" data-order-pemasok="${topSupplier.pemasok.id}">
                  Buat Pembelian (PO)
                </button>
              </div>
            </div>
          ` : ''}

          <div class="card" style="box-shadow:none;">
            <div class="card-header" style="margin-bottom:8px;">
              <h3 class="card-title">Suggestion Per Bahan Menipis (${suggestions.perBahanSuggestions.length})</h3>
            </div>
            ${suggestions.perBahanSuggestions.length === 0 ? `
              <p style="color:var(--text-muted);margin:0;font-size:0.86rem;">Belum ada bahan yang menyentuh batas minimum. Anda tetap dapat memilih supplier di bawah ini.</p>
            ` : `
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${suggestions.perBahanSuggestions.map((item) => `
                  <div class="supplier-contact-box" style="margin:0;">
                    <div class="supplier-contact-row">
                      <strong>${escapeHtml(item.bahan.nama)} <span class="badge badge-danger">Sisa ${item.bahan.jumlah} ${escapeHtml(item.bahan.satuan)}</span></strong>
                      <small>Saran beli: <strong>${item.bahan.qtySaran} ${escapeHtml(item.bahan.satuan)}</strong></small>
                    </div>
                    ${item.best ? `
                      <div class="supplier-contact-row">
                        <span>Terbaik: <strong>${escapeHtml(item.best.namaPemasok)}</strong> (${formatRp(item.best.harga)}/${escapeHtml(item.bahan.satuan)})</span>
                        <button type="button" class="btn btn-outline btn-sm" data-copy-text="${escapeHtml(item.best.kontak)}" data-copy-label="Kontak">${escapeHtml(item.best.kontak)}</button>
                      </div>
                      ${item.alternatif ? `<small style="color:var(--text-muted);">Alternatif: ${escapeHtml(item.alternatif.namaPemasok)} (${formatRp(item.alternatif.harga)})</small>` : ''}
                    ` : `<small style="color:var(--text-muted);">Belum ada penawaran supplier untuk bahan ini.</small>`}
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      </section>

      <!-- Direktori Kontak Supplier -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="title-icon">${svgIcon('phone', 17)}</span>Direktori Kontak &amp; Katalog Supplier (${filteredSuppliers.length})</h2>
            <small class="card-sub">Cari supplier berdasarkan nama, PIC, nomor kontak, atau bahan baku</small>
          </div>
          <button class="btn btn-primary btn-sm" id="btn-open-tambah-pemasok">${svgIcon('plus', 14)}<span>Tambah Supplier</span></button>
        </div>

        <div class="supplier-toolbar">
          <input id="supplier-search" class="input" style="max-width:340px;" type="search"
            placeholder="Cari supplier, ayam, sayur, kontak..." value="${escapeHtml(state.supplierSearch)}" />
          <div class="tabs" style="margin:0;">
            <button type="button" class="tab-btn ${state.supplierFilterAntar === 'semua' ? 'active' : ''}" data-supplier-filter="semua">Semua Supplier</button>
            <button type="button" class="tab-btn ${state.supplierFilterAntar === 'antar' ? 'active' : ''}" data-supplier-filter="antar">Ada Layanan Antar</button>
          </div>
        </div>

        ${filteredSuppliers.length === 0 ? `
          <p style="color:var(--text-muted);margin:0;">Tidak ada supplier yang cocok dengan pencarian.</p>
        ` : `
          <div class="grid grid-2">
            ${filteredSuppliers.map(({ pemasok: p, itemsSaran, alasan }, idx) => `
              <article class="card" style="box-shadow:none;">
                <div class="card-header" style="margin-bottom:8px;">
                  <div>
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">
                      ${idx === 0 && lowStok.length > 0 && itemsSaran.length > 0 ? '<span class="badge badge-success">Saran Utama</span>' : ''}
                      <span class="badge ${p.layananAntar ? 'badge-info' : 'badge-muted'}">${p.layananAntar ? 'Layanan Antar' : 'Ambil Sendiri'}</span>
                      <span class="badge badge-warning">Rating ${Number(p.rating || 4.5).toFixed(1)}</span>
                    </div>
                    <h3 class="card-title">${escapeHtml(p.nama)}</h3>
                    <small style="color:var(--text-muted);">${escapeHtml(alasan)}</small>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-outline btn-sm" data-edit-pemasok="${p.id}">Edit</button>
                    <button type="button" class="btn btn-danger btn-sm" data-hapus-pemasok="${p.id}">Hapus</button>
                  </div>
                </div>

                <div class="supplier-contact-box">
                  <div class="supplier-contact-row">
                    <span class="supplier-contact-meta">${svgIcon('phone', 14)} <span>${escapeHtml(p.pic || '-')} · ${escapeHtml(p.kontak)}</span></span>
                    <button type="button" class="btn btn-outline btn-sm" data-copy-text="${escapeHtml(p.kontak)}" data-copy-label="Nomor Kontak">
                      ${svgIcon('copy', 13)}<span>Salin</span>
                    </button>
                  </div>
                  <div style="color:var(--text-muted);">
                    <span>${escapeHtml(p.alamat)} · Jam: ${escapeHtml(p.jamOperasional || '-')}</span>
                  </div>
                  <div style="color:var(--text-muted);">
                    <span>Pengiriman: ${escapeHtml(p.syaratAntar)} (${escapeHtml(p.estimasiKirim)})</span>
                  </div>
                  ${p.catatanKontak ? `<div style="color:var(--primary);font-size:0.8rem;">${escapeHtml(p.catatanKontak)}</div>` : ''}
                </div>

                <div style="font-size:0.83rem;color:var(--text-muted);margin-bottom:10px;">
                  <strong style="color:var(--text);">Komoditas &amp; Harga (${(p.daftarHarga || []).length}):</strong>
                  ${(p.daftarHarga || []).map((h) => {
                    const b = Store.data.stok.find((s) => s.id === h.bahanId);
                    return b ? `${escapeHtml(b.nama)} (${formatRp(h.harga)})` : '';
                  }).filter(Boolean).join(', ') || 'Belum ada daftar harga'}
                </div>

                <div class="supplier-actions">
                  <button type="button" class="btn btn-outline btn-sm" data-hubungi-pemasok="${p.id}">
                    ${svgIcon('phone', 14)}<span>Hubungi / Draft Pesan</span>
                  </button>
                  <button type="button" class="btn btn-primary btn-sm" data-order-pemasok="${p.id}">
                    Beli ke Supplier Ini
                  </button>
                </div>
              </article>
            `).join('')}
          </div>
        `}
      </section>
    ` : state.scmTab === 'kulakan' ? `
      <div class="grid grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><span class="title-icon">${svgIcon('box', 17)}</span>Rekomendasi Belanja Bahan (${lowStok.length})</h2>
            <button class="btn btn-warning btn-sm" data-action="muat-kulakan">Muat ke Form Pembelian</button>
          </div>
          ${lowStok.length === 0 ? `
            <p style="color:var(--text-muted);margin:0;">Semua stok bahan masih aman di atas batas minimum.</p>
          ` : `
            <div class="table-wrap">
              <table style="min-width:440px;">
                <thead>
                  <tr><th>Bahan</th><th class="num">Sisa / Min</th><th>Rekomendasi Supplier &amp; Kontak</th></tr>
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
                            ? `<strong>${escapeHtml(best.namaPemasok)}</strong> (${formatRp(best.harga)}/${escapeHtml(s.satuan)}) ${best.layananAntar ? '<span class="badge badge-info">Antar</span>' : ''}<br/><small style="color:var(--text-muted);">${escapeHtml(best.kontak)}</small>`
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

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><span class="title-icon">${svgIcon('file', 17)}</span>Catat Pembelian ke Supplier</h2>
          </div>
          <form id="form-pembelian" class="form-grid">
            <div class="field">
              <label for="po-pemasok">Pilih Supplier</label>
              <select id="po-pemasok" class="select">
                ${Store.data.pemasok.map((p) => `
                  <option value="${p.id}" ${Number(state.poPemasokId) === p.id ? 'selected' : ''}>
                    ${escapeHtml(p.nama)} (${p.layananAntar ? 'Ada Layanan Antar' : 'Ambil Sendiri'})
                  </option>
                `).join('')}
              </select>
              ${selectedPemasok ? `
                <div class="supplier-contact-box" style="margin:6px 0 0;">
                  <div class="supplier-contact-row">
                    <span><strong>${escapeHtml(selectedPemasok.pic)}</strong> · ${escapeHtml(selectedPemasok.kontak)}</span>
                    <div style="display:flex;gap:6px;">
                      <button type="button" class="btn btn-outline btn-sm" data-copy-text="${escapeHtml(selectedPemasok.kontak)}" data-copy-label="Kontak Supplier">Salin</button>
                      <button type="button" class="btn btn-outline btn-sm" data-hubungi-pemasok="${selectedPemasok.id}">Draft Order</button>
                    </div>
                  </div>
                  <small style="color:var(--text-muted);">Info antar: ${escapeHtml(selectedPemasok.syaratAntar)} (${escapeHtml(selectedPemasok.estimasiKirim)})</small>
                </div>
              ` : ''}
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
                        <td><button type="button" class="btn btn-outline btn-sm" data-po-remove="${idx}" aria-label="Hapus baris bahan">${svgIcon('x', 14)}</button></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-po-add-row">${svgIcon('plus', 14)}<span>Tambah Baris Bahan</span></button>
              <strong>Total Pembelian: <span style="color:var(--primary);font-size:1.15rem;">${formatRp(totalPo)}</span></strong>
            </div>

            <div class="field">
              <label for="po-catatan">Catatan Pembelian</label>
              <input id="po-catatan" class="input" value="${escapeHtml(state.poCatatan)}" placeholder="Contoh: Kulakan mingguan / diantar pagi" />
            </div>

            <button type="submit" class="btn btn-primary btn-full">
              Simpan Pembelian (Otomatis Tambah Stok &amp; Catat Pengeluaran)
            </button>
          </form>
        </section>
      </div>

      <section class="card" style="margin-top:18px;">
        <div class="card-header">
          <h2 class="card-title"><span class="title-icon">${svgIcon('clock', 17)}</span>Riwayat Pembelian Bahan Baku (${Store.data.pembelian.length})</h2>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Kode</th><th>Waktu</th><th>Supplier</th><th>Rincian Bahan</th><th class="num">Total Biaya</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              ${Store.data.pembelian.map((po) => `
                <tr>
                  <td><strong>${escapeHtml(po.kode)}</strong></td>
                  <td>${escapeHtml(formatTanggal(po.tanggal))}</td>
                  <td>${escapeHtml(po.namaPemasok)} ${po.layananAntar ? '<span class="badge badge-success">Antar</span>' : ''}</td>
                  <td>${po.items.map((i) => `${escapeHtml(i.namaBahan)} (${i.qty} ${escapeHtml(i.satuan)})`).join(', ')}</td>
                  <td class="num"><strong>${formatRp(po.total)}</strong></td>
                  <td><button type="button" class="btn btn-danger btn-sm" data-hapus-po="${po.id}">Hapus</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    ` : `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title"><span class="title-icon">${svgIcon('truck', 17)}</span>Perbandingan Harga &amp; Layanan Antar-Supplier</h2>
          <button class="btn btn-primary btn-sm" id="btn-open-tambah-pemasok">${svgIcon('plus', 14)}<span>Tambah Supplier</span></button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Bahan Baku</th>
                <th>Supplier &amp; Harga Penawaran</th>
                <th>Rekomendasi Termurah &amp; Kontak</th>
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
                            ${o.layananAntar ? '<span class="badge badge-info">Layanan Antar</span>' : '<span class="badge badge-muted">Ambil Sendiri</span>'}
                          </div>
                        `).join('')}
                      </div>
                    </td>
                    <td>
                      <strong>${escapeHtml(best.namaPemasok)}</strong><br/>
                      <small style="color:var(--text-muted);">${formatRp(best.harga)}/${escapeHtml(row.bahan.satuan)} · ${escapeHtml(best.syaratAntar)}</small><br/>
                      <small><strong>${escapeHtml(best.pic)}</strong> · ${escapeHtml(best.kontak)}</small>
                      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-outline btn-sm" data-copy-text="${escapeHtml(best.kontak)}" data-copy-label="Kontak Supplier">Salin</button>
                        <button type="button" class="btn btn-primary btn-sm" data-order-pemasok="${best.pemasokId}">Kulakan</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `}
  `;
}

function renderKeuangan() {
  const r = Store.getRingkasanKeuangan('semua');
  const saldoKas = Store.getSaldoKas();
  const refundable = Store.getTransaksiRefundable();
  const koreksiList = Store.getEntriKasBisaDikoreksi();
  const auditKeuangan = Store.getAuditKeuangan(8);
  const arusList = r.arusFiltered.filter((a) => state.arusFilter === 'semua' || a.tipe === state.arusFilter);

  return `
    <div class="grid grid-kpi">
      <div class="kpi-card accent-success">
        <span class="kpi-label">Total Pemasukan</span>
        <span class="kpi-value success">${formatRp(r.pemasukan)}</span>
        <span class="kpi-foot">Otomatis dari penjualan &amp; pelunasan piutang</span>
      </div>
      <div class="kpi-card accent-danger">
        <span class="kpi-label">Total Pengeluaran</span>
        <span class="kpi-value danger">${formatRp(r.pengeluaran)}</span>
        <span class="kpi-foot">Pembelian bahan baku &amp; operasional</span>
      </div>
      <div class="kpi-card accent-warning">
        <span class="kpi-label">Total Kerugian</span>
        <span class="kpi-value warning">${formatRp(r.totalKerugian)}</span>
        <span class="kpi-foot">Bahan rusak / terbuang</span>
      </div>
      <div class="kpi-card accent-primary">
        <span class="kpi-label">Laba / Rugi Bersih</span>
        <span class="kpi-value ${r.labaRugi >= 0 ? 'success' : 'danger'}">${formatRp(r.labaRugi)}</span>
        <span class="kpi-foot">Pemasukan − Pengeluaran − Kerugian</span>
      </div>
      <div class="kpi-card accent-info">
        <span class="kpi-label">Saldo Kas Tersedia</span>
        <span class="kpi-value ${saldoKas >= 0 ? 'success' : 'danger'}">${formatRp(saldoKas)}</span>
        <span class="kpi-foot">Modal awal + pemasukan − pengeluaran</span>
      </div>
    </div>

    <div class="banner ${saldoKas > 0 ? 'banner-info' : 'banner-danger'}" style="margin-top:16px;">
      <div><strong>Batas Pengeluaran:</strong> pengeluaran manual/operasional tidak boleh melebihi saldo kas tersedia (${formatRp(Math.max(0, saldoKas))}).</div>
    </div>

    <div class="grid grid-3" style="margin:18px 0;">
      <section class="card">
        <div class="card-header"><h2 class="card-title"><span class="title-icon">${svgIcon('card', 17)}</span>Catat Transaksi Manual</h2></div>
        <form id="form-transaksi-manual" class="form-grid" novalidate>
          <div class="form-error" data-form-error hidden></div>
          <div class="form-row-2">
            <div class="field">
              <label for="tm-jenis">Jenis Transaksi <span style="color:var(--danger);">*</span></label>
              <select id="tm-jenis" class="select" required>
                <option value="">Pilih Jenis</option>
                <option value="pemasukan">Pemasukan</option>
                <option value="pengeluaran">Pengeluaran</option>
              </select>
            </div>
            <div class="field">
              <label for="tm-nominal">Nominal (Rp) <span style="color:var(--danger);">*</span></label>
              <input id="tm-nominal" class="input" type="number" min="1" step="1" required placeholder="50000" />
            </div>
          </div>
          <div class="field">
            <label for="tm-ket">Keterangan <span style="color:var(--danger);">*</span></label>
            <input id="tm-ket" class="input" required placeholder="Contoh: Setoran modal / beli gas" />
          </div>
          <button type="submit" class="btn btn-primary">Simpan Transaksi</button>
        </form>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title"><span class="title-icon">${svgIcon('plus', 17)}</span>Catat Pengeluaran Operasional</h2></div>
        <form id="form-pengeluaran-ops" class="form-grid" novalidate>
          <div class="form-error" data-form-error hidden></div>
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
        <div class="card-header"><h2 class="card-title"><span class="title-icon">${svgIcon('alert', 17)}</span>Catat Kerugian / Bahan Rusak</h2></div>
        <form id="form-kerugian" class="form-grid" novalidate>
          <div class="form-error" data-form-error hidden></div>
          <div class="form-row-2">
            <div class="field">
              <label for="rug-bahan">Terkait Bahan (opsional)</label>
              <select id="rug-bahan" class="select">
                <option value="">Kerugian Non-Stok</option>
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

    <section class="card" style="margin-bottom:18px;">
      <div class="card-header"><h2 class="card-title"><span class="title-icon">${svgIcon('card', 17)}</span>Koreksi / Refund Transaksi</h2></div>
      ${refundable.length === 0 ? `
        <p style="color:var(--text-muted);margin:0;">Belum ada dana transaksi yang bisa direfund. Refund hanya untuk transaksi yang sudah masuk kas.</p>
      ` : `
        <form id="form-refund" class="form-grid" novalidate>
          <div class="form-error" data-form-error hidden></div>
          <div class="field">
            <label for="rf-trx">Transaksi <span style="color:var(--danger);">*</span></label>
            <select id="rf-trx" class="select" required>
              <option value="">Pilih Transaksi</option>
              ${refundable.map(({ trx, sisa }) => `<option value="${trx.id}">${escapeHtml(trx.kode)} - ${escapeHtml(trx.namaPelanggan)} (sisa ${formatRp(sisa)})</option>`).join('')}
            </select>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="rf-nominal">Nominal Refund (Rp) <span style="color:var(--danger);">*</span></label>
              <input id="rf-nominal" class="input" type="number" min="1" step="1" required placeholder="10000" />
            </div>
            <div class="field">
              <label for="rf-alasan">Alasan <span style="color:var(--danger);">*</span></label>
              <input id="rf-alasan" class="input" required placeholder="Contoh: Pesanan dibatalkan" />
            </div>
          </div>
          <button type="submit" class="btn btn-danger">Catat Refund</button>
          <small style="color:var(--text-muted);">Refund dicatat sebagai pengeluaran dan mengurangi saldo kas. Nominal dibatasi dana yang sudah masuk.</small>
        </form>
      `}
    </section>

    <section class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <h2 class="card-title"><span class="title-icon">${svgIcon('edit', 17)}</span>Koreksi / Pembatalan Salah Input</h2>
          <small class="card-sub">Untuk salah ketik nominal atau keterangan. Saldo kas, total pemasukan/pengeluaran, dan laba/rugi ikut diperbaiki otomatis.</small>
        </div>
      </div>
      <div class="banner banner-info" style="margin-bottom:12px;">
        <div><strong>Petunjuk pemilik:</strong> pilih <em>Koreksi</em> bila hanya salah angka/keterangan, atau <em>Batalkan</em> bila entri memang tidak seharusnya dicatat. Pemasukan penjualan/pelunasan otomatis dikoreksi lewat <strong>Refund Transaksi</strong> di atas agar data Kasir &amp; Utang tetap konsisten.</div>
      </div>
      ${koreksiList.length === 0 ? `
        <p style="color:var(--text-muted);margin:0;">Belum ada entri manual, operasional, atau refund yang bisa dikoreksi.</p>
      ` : `
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Waktu</th><th>Referensi</th><th>Jenis</th><th>Keterangan</th><th class="num">Nominal</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              ${koreksiList.map(({ entry, label }) => `
                <tr>
                  <td>${escapeHtml(formatTanggal(entry.tanggal))}</td>
                  <td><code>${escapeHtml(entry.refId || '-')}</code></td>
                  <td><span class="badge ${entry.tipe === 'pemasukan' ? 'badge-success' : 'badge-info'}">${escapeHtml(label)}</span></td>
                  <td>${escapeHtml(entry.deskripsi)}</td>
                  <td class="num"><strong>${entry.tipe === 'pemasukan' ? '+' : '-'}${formatRp(entry.jumlah)}</strong></td>
                  <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-outline btn-sm" data-koreksi-kas="${entry.id}">Koreksi</button>
                      <button type="button" class="btn btn-danger btn-sm" data-batal-kas="${entry.id}">Batalkan</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
      ${auditKeuangan.length > 0 ? `
        <details style="margin-top:14px;">
          <summary style="cursor:pointer;font-weight:700;color:var(--text-muted);">Riwayat koreksi &amp; pembatalan terakhir (${(Store.data.auditKeuangan || []).length})</summary>
          <div class="table-wrap" style="margin-top:10px;">
            <table>
              <thead><tr><th>Waktu</th><th>Aksi</th><th>Entri</th><th>Alasan</th></tr></thead>
              <tbody>
                ${auditKeuangan.map((a) => `
                  <tr>
                    <td>${escapeHtml(formatTanggal(a.tanggal))}</td>
                    <td><span class="badge ${a.aksi === 'pembatalan' ? 'badge-danger' : 'badge-warning'}">${a.aksi === 'pembatalan' ? 'Pembatalan' : 'Koreksi'}</span></td>
                    <td><strong>${escapeHtml(a.refId || '-')}</strong><br/><small style="color:var(--text-muted);">${escapeHtml(a.ringkasan || '')}</small></td>
                    <td>${escapeHtml(a.alasan || '-')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </details>
      ` : ''}
    </section>

    <section class="card">
      <div class="card-header">
        <h2 class="card-title"><span class="title-icon">${svgIcon('card', 17)}</span>Buku Arus Kas</h2>
        <div class="tabs" style="margin:0;">
          <button class="tab-btn ${state.arusFilter === 'semua' ? 'active' : ''}" data-arus-filter="semua">Semua</button>
          <button class="tab-btn ${state.arusFilter === 'pemasukan' ? 'active' : ''}" data-arus-filter="pemasukan">Pemasukan</button>
          <button class="tab-btn ${state.arusFilter === 'pengeluaran' ? 'active' : ''}" data-arus-filter="pengeluaran">Pengeluaran</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Waktu</th><th>Referensi</th><th>Tipe</th><th>Kategori</th><th>Deskripsi</th><th class="num">Nominal</th><th>Aksi</th></tr>
          </thead>
          <tbody>
            ${arusList.map((a) => {
              const bisaKoreksi = koreksiList.some(({ entry }) => entry.id === a.id);
              return `
                <tr>
                  <td>${escapeHtml(formatTanggal(a.tanggal))}</td>
                  <td><code>${escapeHtml(a.refId || '-')}</code></td>
                  <td><span class="badge ${a.tipe === 'pemasukan' ? 'badge-success' : 'badge-danger'}">${a.tipe === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}</span></td>
                  <td>${escapeHtml(a.kategori)}</td>
                  <td>${escapeHtml(a.deskripsi)}</td>
                  <td class="num"><strong>${a.tipe === 'pemasukan' ? '+' : '-'}${formatRp(a.jumlah)}</strong></td>
                  <td>${bisaKoreksi ? `
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-outline btn-sm" data-koreksi-kas="${a.id}">Koreksi</button>
                      <button type="button" class="btn btn-danger btn-sm" data-batal-kas="${a.id}">Batalkan</button>
                    </div>
                  ` : '<small style="color:var(--text-muted);">Otomatis</small>'}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card" style="margin-top:18px;">
      <div class="card-header"><h2 class="card-title"><span class="title-icon">${svgIcon('alert', 17)}</span>Daftar Catatan Kerugian (${Store.data.kerugian.length})</h2></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Waktu</th><th>Item</th><th class="num">Qty</th><th>Keterangan</th><th class="num">Nilai Kerugian</th><th>Aksi</th></tr></thead>
          <tbody>
            ${Store.data.kerugian.map((k) => `
              <tr>
                <td>${escapeHtml(formatTanggal(k.tanggal))}</td>
                <td><strong>${escapeHtml(k.namaItem)}</strong></td>
                <td class="num">${k.qty > 0 ? `${k.qty} ${escapeHtml(k.satuan)}` : '-'}</td>
                <td>${escapeHtml(k.keterangan)}</td>
                <td class="num"><strong>${formatRp(k.nilai)}</strong></td>
                <td>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline btn-sm" data-koreksi-rugi="${k.id}">Koreksi</button>
                    <button type="button" class="btn btn-danger btn-sm" data-batal-rugi="${k.id}">Batalkan</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function showKoreksiKasModal(id) {
  const item = Store.getEntriKasBisaDikoreksi().find((x) => x.entry.id === Number(id));
  if (!item) {
    showToast('Entri ini tidak dapat dikoreksi dari halaman Keuangan.', 'warning');
    return;
  }
  const { entry, label } = item;
  const saldoKas = Store.getSaldoKas();
  const catatanRefund = item.jenis === 'refund'
    ? `<div class="banner banner-info" style="margin-bottom:12px;"><div>Refund ini terkait transaksi <strong>${escapeHtml(entry.refId)}</strong>. Sisa refund transaksi akan dihitung ulang otomatis setelah koreksi.</div></div>`
    : '';

  openModal('Koreksi Entri Keuangan', `
    <form id="form-koreksi-kas" class="form-grid" data-entry-id="${entry.id}" novalidate>
      <div class="form-error" data-form-error hidden></div>
      ${catatanRefund}
      <div class="grid grid-2" style="gap:10px;">
        <div class="field">
          <label>Jenis Entri</label>
          <input class="input" value="${escapeHtml(label)}" readonly />
        </div>
        <div class="field">
          <label>Saldo Kas Saat Ini</label>
          <input class="input" value="${formatRp(saldoKas)}" readonly />
        </div>
      </div>
      <div class="field">
        <label for="kk-keterangan">Keterangan Baru <span style="color:var(--danger);">*</span></label>
        <input id="kk-keterangan" class="input" value="${escapeHtml(entry.deskripsi)}" required autocomplete="off" />
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="kk-nominal">Nominal Baru (Rp) <span style="color:var(--danger);">*</span></label>
          <input id="kk-nominal" class="input" type="number" min="1" step="1" value="${entry.jumlah}" required />
        </div>
        <div class="field">
          <label for="kk-alasan">Alasan Koreksi <span style="color:var(--danger);">*</span></label>
          <input id="kk-alasan" class="input" required minlength="5" placeholder="Contoh: Salah ketik nominal" autocomplete="off" />
        </div>
      </div>
      <small style="color:var(--text-muted);">Saldo kas, total pemasukan/pengeluaran, dan laba/rugi dihitung ulang otomatis. Nominal lama: <strong>${formatRp(entry.jumlah)}</strong>.</small>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="submit" class="btn btn-primary">Simpan Koreksi</button>
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
      </div>
    </form>
  `);
}

function showBatalKasModal(id) {
  const item = Store.getEntriKasBisaDikoreksi().find((x) => x.entry.id === Number(id));
  if (!item) {
    showToast('Entri ini tidak dapat dibatalkan dari halaman Keuangan.', 'warning');
    return;
  }
  const { entry, label } = item;
  const saldoKas = Store.getSaldoKas();
  const efekKas = entry.tipe === 'pemasukan' ? entry.jumlah : -entry.jumlah;
  const saldoSetelah = saldoKas - efekKas;
  const peringatanSaldo = saldoSetelah < 0
    ? '<br/><strong>Perhatian:</strong> saldo kas akan minus, sehingga sistem akan menolak pembatalan ini. Koreksi nominalnya saja bila entri tetap diperlukan.'
    : '';

  openModal('Batalkan Entri Keuangan', `
    <form id="form-batal-kas" class="form-grid" data-entry-id="${entry.id}" novalidate>
      <div class="form-error" data-form-error hidden></div>
      <div class="banner banner-danger" style="margin-bottom:12px;">
        <div>
          <strong>Konfirmasi pembatalan:</strong> entri <strong>${escapeHtml(entry.deskripsi)}</strong>
          (${escapeHtml(label)}) sebesar <strong>${formatRp(entry.jumlah)}</strong> akan ditarik dari buku kas.
          Saldo kas: <strong>${formatRp(saldoKas)}</strong> → <strong>${formatRp(saldoSetelah)}</strong>.
          ${item.jenis === 'refund' ? '<br/>Sisa refund transaksi terkait juga akan dipulihkan.' : ''}${peringatanSaldo}
        </div>
      </div>
      <div class="field">
        <label for="bk-alasan">Alasan Pembatalan <span style="color:var(--danger);">*</span></label>
        <input id="bk-alasan" class="input" required minlength="5" placeholder="Contoh: Salah input, transaksi batal" autocomplete="off" />
      </div>
      <small style="color:var(--text-muted);">Tindakan ini tercatat pada riwayat koreksi dan tidak dapat diurungkan otomatis.</small>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="submit" class="btn btn-danger">Ya, Batalkan Entri</button>
        <button type="button" class="btn btn-outline" data-action="close-modal">Tidak Jadi</button>
      </div>
    </form>
  `);
}

function showKoreksiKerugianModal(id) {
  const record = Store.data.kerugian.find((k) => k.id === Number(id));
  if (!record) {
    showToast('Catatan kerugian tidak ditemukan.', 'warning');
    return;
  }

  openModal('Koreksi Catatan Kerugian', `
    <form id="form-koreksi-rugi" class="form-grid" data-entry-id="${record.id}" novalidate>
      <div class="form-error" data-form-error hidden></div>
      <div class="field">
        <label>Item / Kejadian</label>
        <input class="input" value="${escapeHtml(record.namaItem)}" readonly />
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="kr-nilai">Nilai Kerugian Baru (Rp) <span style="color:var(--danger);">*</span></label>
          <input id="kr-nilai" class="input" type="number" min="1" step="1" value="${record.nilai}" required />
        </div>
        <div class="field">
          <label for="kr-alasan">Alasan Koreksi <span style="color:var(--danger);">*</span></label>
          <input id="kr-alasan" class="input" required minlength="5" placeholder="Contoh: Salah ketik nilai" autocomplete="off" />
        </div>
      </div>
      <div class="field">
        <label for="kr-keterangan">Keterangan Baru <span style="color:var(--danger);">*</span></label>
        <input id="kr-keterangan" class="input" value="${escapeHtml(record.keterangan)}" required autocomplete="off" />
      </div>
      <small style="color:var(--text-muted);">Koreksi ini mengubah total kerugian dan laba/rugi, tetapi tidak mengubah jumlah stok.</small>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="submit" class="btn btn-primary">Simpan Koreksi</button>
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
      </div>
    </form>
  `);
}

function showBatalKerugianModal(id) {
  const record = Store.data.kerugian.find((k) => k.id === Number(id));
  if (!record) {
    showToast('Catatan kerugian tidak ditemukan.', 'warning');
    return;
  }
  const infoStok = record.bahanId && record.qty > 0
    ? `<br/>Bila mutasi stok terkait ditemukan, stok <strong>${escapeHtml(record.namaItem)}</strong> sebanyak <strong>${record.qty} ${escapeHtml(record.satuan)}</strong> akan dikembalikan otomatis.`
    : '';

  openModal('Batalkan Catatan Kerugian', `
    <form id="form-batal-rugi" class="form-grid" data-entry-id="${record.id}" novalidate>
      <div class="form-error" data-form-error hidden></div>
      <div class="banner banner-danger" style="margin-bottom:12px;">
        <div>
          <strong>Konfirmasi pembatalan:</strong> catatan <strong>${escapeHtml(record.namaItem)}</strong>
          senilai <strong>${formatRp(record.nilai)}</strong> akan dihapus dari daftar kerugian.
          Total kerugian dan laba/rugi akan dihitung ulang.${infoStok}
        </div>
      </div>
      <div class="field">
        <label for="br-alasan">Alasan Pembatalan <span style="color:var(--danger);">*</span></label>
        <input id="br-alasan" class="input" required minlength="5" placeholder="Contoh: Salah input catatan kerugian" autocomplete="off" />
      </div>
      <small style="color:var(--text-muted);">Tindakan ini tercatat pada riwayat koreksi.</small>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="submit" class="btn btn-danger">Ya, Batalkan Catatan</button>
        <button type="button" class="btn btn-outline" data-action="close-modal">Tidak Jadi</button>
      </div>
    </form>
  `);
}

function getRekapKategoriArus(arusFiltered) {
  const masukMap = new Map();
  const keluarMap = new Map();
  for (const a of arusFiltered) {
    const target = a.tipe === 'pemasukan' ? masukMap : keluarMap;
    target.set(a.kategori, (target.get(a.kategori) || 0) + a.jumlah);
  }
  return {
    pemasukan: Array.from(masukMap.entries()).map(([kategori, total]) => ({ kategori, total })),
    pengeluaran: Array.from(keluarMap.entries()).map(([kategori, total]) => ({ kategori, total })),
  };
}

function renderLaporanLabaRugiSection(r, arusHarian) {
  const rekap = getRekapKategoriArus(r.arusFiltered);
  const marginPct = r.pemasukan > 0 ? Math.round((r.labaRugi / r.pemasukan) * 100) : 0;
  const arusTampil = r.arusFiltered.filter((a) => state.laporanArusFilter === 'semua' || a.tipe === state.laporanArusFilter);
  const emptyArusMsg = state.laporanArusFilter === 'semua'
    ? 'Belum ada arus kas pada periode ini.'
    : `Belum ada transaksi ${state.laporanArusFilter} pada periode ini.`;

  return `
    <section class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <h2 class="card-title"><span class="title-icon">${svgIcon('trending', 17)}</span>Laporan Laba / Rugi &amp; Arus Kas</h2>
          <small class="card-sub">Rumus: Pemasukan − Pengeluaran − Kerugian (Margin: ${marginPct}%)</small>
        </div>
        <span class="badge ${r.labaRugi >= 0 ? 'badge-success' : 'badge-danger'}">
          ${r.labaRugi >= 0 ? 'Surplus / Untung' : 'Defisit / Rugi'}
        </span>
      </div>

      <div class="grid grid-kpi" style="margin-bottom:18px;">
        <div class="kpi-card accent-success">
          <span class="kpi-label">Pemasukan</span>
          <span class="kpi-value success">${formatRp(r.pemasukan)}</span>
        </div>
        <div class="kpi-card accent-danger">
          <span class="kpi-label">Pengeluaran</span>
          <span class="kpi-value danger">${formatRp(r.pengeluaran)}</span>
        </div>
        <div class="kpi-card accent-warning">
          <span class="kpi-label">Kerugian</span>
          <span class="kpi-value warning">${formatRp(r.totalKerugian)}</span>
        </div>
        <div class="kpi-card accent-primary">
          <span class="kpi-label">Laba / Rugi Bersih</span>
          <span class="kpi-value ${r.labaRugi >= 0 ? 'success' : 'danger'}">${formatRp(r.labaRugi)}</span>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card" style="box-shadow:none;">
          <div class="card-header">
            <h3 class="card-title">Diagram Garis Pemasukan vs Pengeluaran</h3>
            <div class="chart-legend">
              <span><i class="legend-dot income"></i>Masuk</span>
              <span><i class="legend-dot expense"></i>Keluar</span>
            </div>
          </div>
          ${renderLineChartSvg(
            arusHarian.map((d) => d.label),
            [
              { name: 'Pemasukan', color: '#059669', data: arusHarian.map((d) => d.pemasukan) },
              { name: 'Pengeluaran', color: '#dc2626', data: arusHarian.map((d) => d.pengeluaran) },
            ],
            'lap-aruskas'
          )}
        </div>

        <div class="card" style="box-shadow:none;">
          <div class="card-header">
            <h3 class="card-title">Ringkasan Laba / Rugi per Kategori</h3>
          </div>
          <div class="table-wrap">
            <table style="min-width:340px;">
              <thead><tr><th>Komponen</th><th>Kelompok</th><th class="num">Nominal</th></tr></thead>
              <tbody>
                ${rekap.pemasukan.map((k) => `
                  <tr>
                    <td>${escapeHtml(k.kategori)}</td>
                    <td><span class="badge badge-success">Pemasukan</span></td>
                    <td class="num">+${formatRp(k.total)}</td>
                  </tr>
                `).join('')}
                ${rekap.pengeluaran.map((k) => `
                  <tr>
                    <td>${escapeHtml(k.kategori)}</td>
                    <td><span class="badge badge-danger">Pengeluaran</span></td>
                    <td class="num">-${formatRp(k.total)}</td>
                  </tr>
                `).join('')}
                <tr>
                  <td>Kerugian / Bahan Rusak</td>
                  <td><span class="badge badge-warning">Kerugian</span></td>
                  <td class="num">-${formatRp(r.totalKerugian)}</td>
                </tr>
                <tr>
                  <td><strong>Laba / Rugi Bersih</strong></td>
                  <td><span class="badge ${r.labaRugi >= 0 ? 'badge-success' : 'badge-danger'}">Hasil</span></td>
                  <td class="num"><strong>${formatRp(r.labaRugi)}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div style="margin-top:16px;">
        <div class="card-header" style="margin-bottom:10px;">
          <h3 class="card-title" style="margin:0;">Rincian Transaksi Arus Kas (${arusTampil.length})</h3>
          <div class="tabs no-print" style="margin:0;">
            <button type="button" class="tab-btn ${state.laporanArusFilter === 'semua' ? 'active' : ''}" data-laporan-arus-filter="semua">Semua</button>
            <button type="button" class="tab-btn ${state.laporanArusFilter === 'pemasukan' ? 'active' : ''}" data-laporan-arus-filter="pemasukan">Pemasukan</button>
            <button type="button" class="tab-btn ${state.laporanArusFilter === 'pengeluaran' ? 'active' : ''}" data-laporan-arus-filter="pengeluaran">Pengeluaran</button>
          </div>
        </div>
        <div class="table-wrap" style="max-height:260px;overflow-y:auto;">
          <table style="min-width:480px;">
            <thead><tr><th>Waktu</th><th>Kategori</th><th>Deskripsi</th><th class="num">Nominal</th></tr></thead>
            <tbody>
              ${arusTampil.length === 0 ? `<tr><td colspan="4" style="color:var(--text-muted);">${emptyArusMsg}</td></tr>` : arusTampil.map((a) => `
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
      </div>
    </section>
  `;
}

function renderLaporanPenjualanSection(r, arusHarian, topMenus) {
  const trxNonBatal = r.trxFiltered.filter((t) => t.statusDapur !== 'dibatalkan');
  const trxLunas = trxNonBatal.filter((t) => isStatusLunas(t.statusBayar));
  const rataRata = trxLunas.length > 0 ? Math.round(r.omzetTransaksiLunas / trxLunas.length) : 0;

  return `
    <section class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <h2 class="card-title"><span class="title-icon">${svgIcon('award', 17)}</span>Laporan Penjualan &amp; Menu Terlaris</h2>
          <small class="card-sub">Performa penjualan dan peringkat menu pada periode terpilih</small>
        </div>
        <span class="badge badge-info">${trxNonBatal.length} Pesanan</span>
      </div>

      <div class="grid grid-kpi" style="margin-bottom:18px;">
        <div class="kpi-card accent-info">
          <span class="kpi-label">Total Pesanan Aktif/Selesai</span>
          <span class="kpi-value info">${trxNonBatal.length}</span>
        </div>
        <div class="kpi-card accent-primary">
          <span class="kpi-label">Omzet Penjualan Lunas</span>
          <span class="kpi-value primary">${formatRp(r.omzetTransaksiLunas)}</span>
        </div>
        <div class="kpi-card accent-success">
          <span class="kpi-label">Rata-rata per Pesanan</span>
          <span class="kpi-value success">${formatRp(rataRata)}</span>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card" style="box-shadow:none;">
          <div class="card-header">
            <h3 class="card-title">Diagram Garis Tren Penjualan</h3>
          </div>
          ${renderLineChartSvg(
            arusHarian.map((d) => d.label),
            [{ name: 'Penjualan Lunas', color: '#c81e1e', data: arusHarian.map((d) => d.penjualan) }],
            'lap-sales'
          )}
        </div>

        <div class="card" style="box-shadow:none;">
          <div class="card-header">
            <h3 class="card-title">Daftar Menu Terlaris (${topMenus.length})</h3>
          </div>
          <div class="table-wrap" style="max-height:260px;overflow-y:auto;">
            <table style="min-width:360px;">
              <thead><tr><th>#</th><th>Menu</th><th class="num">Terjual</th><th class="num">Omzet</th></tr></thead>
              <tbody>
                ${topMenus.length === 0 ? `<tr><td colspan="4" style="color:var(--text-muted);">Belum ada penjualan pada periode ini.</td></tr>` : topMenus.map((m, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td><strong>${escapeHtml(m.nama)}</strong></td>
                    <td class="num">${m.qty} porsi</td>
                    <td class="num">${formatRp(m.omzet)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderLaporanPersediaanSection(r, lowStok, nilaiAsetStok) {
  const totalBelanja = r.pembelianFiltered.reduce((s, po) => s + po.total, 0);

  return `
    <section class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <h2 class="card-title"><span class="title-icon">${svgIcon('box', 17)}</span>Laporan Persediaan &amp; Pembelian Bahan</h2>
          <small class="card-sub">Kondisi stok saat ini dan riwayat pembelian ke supplier</small>
        </div>
        <span class="badge ${lowStok.length > 0 ? 'badge-danger' : 'badge-success'}">${lowStok.length} Menipis</span>
      </div>

      <div class="grid grid-kpi" style="margin-bottom:18px;">
        <div class="kpi-card accent-neutral">
          <span class="kpi-label">Total Jenis Bahan</span>
          <span class="kpi-value">${Store.data.stok.length} Bahan</span>
        </div>
        <div class="kpi-card accent-warning">
          <span class="kpi-label">Stok Menipis / Habis</span>
          <span class="kpi-value ${lowStok.length > 0 ? 'danger' : 'success'}">${lowStok.length} Bahan</span>
        </div>
        <div class="kpi-card accent-primary">
          <span class="kpi-label">Estimasi Nilai Aset Stok</span>
          <span class="kpi-value primary">${formatRp(nilaiAsetStok)}</span>
        </div>
        <div class="kpi-card accent-info">
          <span class="kpi-label">Total Pembelian Supplier</span>
          <span class="kpi-value info">${formatRp(totalBelanja)}</span>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card" style="box-shadow:none;">
          <div class="card-header"><h3 class="card-title">Posisi Stok Bahan Baku</h3></div>
          <div class="table-wrap" style="max-height:270px;overflow-y:auto;">
            <table style="min-width:380px;">
              <thead><tr><th>Bahan</th><th class="num">Sisa</th><th class="num">Min</th><th>Status</th></tr></thead>
              <tbody>
                ${Store.data.stok.map((s) => {
                  const st = getStatusStok(s.jumlah, s.minStok);
                  return `
                    <tr>
                      <td>${escapeHtml(s.nama)}</td>
                      <td class="num">${s.jumlah} ${escapeHtml(s.satuan)}</td>
                      <td class="num">${s.minStok}</td>
                      <td><span class="badge ${st.cls}">${st.label}</span></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card" style="box-shadow:none;">
          <div class="card-header"><h3 class="card-title">Riwayat Pembelian Supplier (${r.pembelianFiltered.length})</h3></div>
          <div class="table-wrap" style="max-height:270px;overflow-y:auto;">
            <table style="min-width:380px;">
              <thead><tr><th>Kode</th><th>Supplier</th><th class="num">Total</th></tr></thead>
              <tbody>
                ${r.pembelianFiltered.length === 0 ? `<tr><td colspan="3" style="color:var(--text-muted);">Belum ada pembelian pada periode ini.</td></tr>` : r.pembelianFiltered.map((po) => `
                  <tr>
                    <td><strong>${escapeHtml(po.kode)}</strong><br/><small style="color:var(--text-muted);">${escapeHtml(formatTanggal(po.tanggal, false))}</small></td>
                    <td>${escapeHtml(po.namaPemasok)}</td>
                    <td class="num"><strong>${formatRp(po.total)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderLaporanUtangSection(utangStats) {
  return `
    <section class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <h2 class="card-title"><span class="title-icon">${svgIcon('card', 17)}</span>Laporan Utang Pelanggan (Kasbon)</h2>
          <small class="card-sub">Pantauan piutang pelanggan aktif dan yang sudah lunas</small>
        </div>
        <span class="badge badge-warning">Aktif: ${formatRp(utangStats.totalBelumLunas)}</span>
      </div>

      <div class="grid grid-kpi" style="margin-bottom:18px;">
        <div class="kpi-card accent-danger">
          <span class="kpi-label">Total Utang Belum Lunas</span>
          <span class="kpi-value danger">${formatRp(utangStats.totalBelumLunas)}</span>
        </div>
        <div class="kpi-card accent-warning">
          <span class="kpi-label">Pelanggan Belum Lunas</span>
          <span class="kpi-value warning">${utangStats.jumlahPelangganBelumLunas} Pelanggan</span>
        </div>
        <div class="kpi-card accent-success">
          <span class="kpi-label">Total Berhasil Ditagih</span>
          <span class="kpi-value success">${formatRp(utangStats.totalBerhasilDitagih)}</span>
        </div>
      </div>

      <div class="table-wrap" style="max-height:300px;overflow-y:auto;">
        <table style="min-width:480px;">
          <thead><tr><th>Pelanggan</th><th>Tanggal</th><th class="num">Total</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Status</th></tr></thead>
          <tbody>
            ${Store.data.utang.length === 0 ? `<tr><td colspan="6" style="color:var(--text-muted);">Belum ada catatan utang pelanggan.</td></tr>` : Store.data.utang.map((u) => `
              <tr>
                <td><strong>${escapeHtml(u.pelanggan)}</strong></td>
                <td>${escapeHtml(formatTanggal(u.tanggal, false))}</td>
                <td class="num">${formatRp(u.jumlah)}</td>
                <td class="num">${formatRp(u.dibayar)}</td>
                <td class="num"><strong>${formatRp(u.sisa)}</strong></td>
                <td>${u.dibatalkan ? '<span class="badge badge-muted">Dibatalkan</span>' : u.lunas ? '<span class="badge badge-success">Lunas</span>' : '<span class="badge badge-warning">Belum Lunas</span>'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderLaporan() {
  const periode = ['hari', 'minggu', '30hari', 'bulan', 'semua', 'custom'].includes(state.laporanPeriode)
    ? state.laporanPeriode
    : 'semua';
  const opts = { dari: state.laporanDari || '', sampai: state.laporanSampai || '' };
  const r = Store.getRingkasanKeuangan(periode, opts);
  const lowStok = Store.getNotifikasiStok();
  const topMenus = Store.getTopMenus(50, periode, { ...opts, lunasOnly: true });
  const utangStats = Store.getStatistikUtang();
  const chartOpts = periode === 'bulan'
    ? { mode: 'bulan' }
    : periode === 'semua'
      ? { mode: 'semua' }
      : periode === 'custom'
        ? { mode: 'custom', dari: opts.dari, sampai: opts.sampai }
        : {};
  const chartDays = periode === '30hari' ? 30 : periode === 'hari' ? 1 : 7;
  const arusHarian = Store.getArusKasHarian(chartDays, chartOpts);
  const nilaiAsetStok = Store.data.stok.reduce((s, b) => s + (b.jumlah * (b.hargaBeli || 0)), 0);

  const sec = state.laporanSection;

  return `
    <div class="card no-print" style="margin-bottom:16px;">
      <div class="card-header" style="margin-bottom:12px;">
        <div class="tabs" style="margin:0;flex-wrap:wrap;">
          <button class="tab-btn ${periode === 'hari' ? 'active' : ''}" data-lap-periode="hari">Hari Ini</button>
          <button class="tab-btn ${periode === 'minggu' ? 'active' : ''}" data-lap-periode="minggu">7 Hari Terakhir</button>
          <button class="tab-btn ${periode === '30hari' ? 'active' : ''}" data-lap-periode="30hari">30 Hari Terakhir</button>
          <button class="tab-btn ${periode === 'bulan' ? 'active' : ''}" data-lap-periode="bulan">Bulan Ini</button>
          <button class="tab-btn ${periode === 'custom' ? 'active' : ''}" data-lap-periode="custom">Rentang Tanggal</button>
          <button class="tab-btn ${periode === 'semua' ? 'active' : ''}" data-lap-periode="semua">Semua Data</button>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-outline btn-sm" id="btn-export-csv">${svgIcon('download', 14)}<span>Ekspor CSV</span></button>
          <button class="btn btn-primary btn-sm" data-action="print-page">${svgIcon('printer', 14)}<span>Cetak Laporan</span></button>
        </div>
      </div>
      ${periode === 'custom' ? `
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px;">
          <div style="min-width:160px;">
            <label for="laporan-dari" style="display:block;font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">Dari tanggal</label>
            <input id="laporan-dari" class="input" type="date" value="${escapeHtml(state.laporanDari || '')}" />
          </div>
          <div style="min-width:160px;">
            <label for="laporan-sampai" style="display:block;font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">Sampai tanggal</label>
            <input id="laporan-sampai" class="input" type="date" value="${escapeHtml(state.laporanSampai || '')}" />
          </div>
        </div>
      ` : ''}

      <div class="tabs" style="margin:0;" role="tablist" aria-label="Section Laporan">
        <button class="tab-btn ${sec === 'laba_rugi' ? 'active' : ''}" data-lap-section="laba_rugi">Laba Rugi &amp; Arus Kas</button>
        <button class="tab-btn ${sec === 'penjualan' ? 'active' : ''}" data-lap-section="penjualan">Penjualan &amp; Menu</button>
        <button class="tab-btn ${sec === 'persediaan' ? 'active' : ''}" data-lap-section="persediaan">Persediaan &amp; Pembelian</button>
        <button class="tab-btn ${sec === 'utang' ? 'active' : ''}" data-lap-section="utang">Utang Pelanggan</button>
        <button class="tab-btn ${sec === 'semua' ? 'active' : ''}" data-lap-section="semua">Semua Section</button>
      </div>
    </div>

    ${sec === 'laba_rugi' || sec === 'semua' ? renderLaporanLabaRugiSection(r, arusHarian) : ''}
    ${sec === 'penjualan' || sec === 'semua' ? renderLaporanPenjualanSection(r, arusHarian, topMenus) : ''}
    ${sec === 'persediaan' || sec === 'semua' ? renderLaporanPersediaanSection(r, lowStok, nilaiAsetStok) : ''}
    ${sec === 'utang' || sec === 'semua' ? renderLaporanUtangSection(utangStats) : ''}
  `;
}

// ── Halaman Login (Karyawan & Pemilik) ────────────────────────────────────────
function getRolePermissionSummary(role) {
  if (role === 'pemilik') {
    return 'Akses penuh ke seluruh modul: Dashboard (termasuk Laba/Rugi), Kasir, Utang, Antrean Dapur, Stok, Supplier, Keuangan, Laporan, dan Pengaturan Sistem.';
  }
  const akses = Store.data?.pengaturan?.aksesKaryawan || {};
  const list = ['Dashboard Operasional', 'Kasir & Pesanan', 'Utang Pelanggan', 'Antrean Dapur', 'Manajemen Stok'];
  if (akses.izinkanScm) list.push('Supplier & Pembelian');
  if (akses.izinkanKeuangan) list.push('Keuangan');
  if (akses.izinkanLaporan) list.push('Laporan');
  return `Modul aktif: ${list.join(', ')}. Pengaturan sistem & akun dikelola Pemilik.`;
}

function renderLoginScreen() {
  if (!elLoginScreen) return;
  const namaKedai = Store.data?.pengaturan?.profil?.namaKedai || 'Kedai Ndrojos';

  elLoginScreen.innerHTML = `
    <div class="login-shell">
      <div class="login-showcase">
        <div class="login-brand-row">
          <img class="login-brand-logo" src="./assets/nasi-ayam.svg?v=20261201b" alt="" width="56" height="56" />
          <h1 class="login-brand-name">${escapeHtml(namaKedai)}</h1>
        </div>
      </div>

      <div class="login-card">
        <form id="form-login" class="form-grid" novalidate>
          ${state.loginError ? `<div class="form-error">${escapeHtml(state.loginError)}</div>` : ''}

          <div class="field">
            <label for="login-username">Username</label>
            <input id="login-username" class="input" type="text" autocomplete="username"
              placeholder="Masukkan username" required autofocus />
          </div>
          <div class="field">
            <label for="login-password">Kata Sandi</label>
            <div class="password-input-wrap">
              <input id="login-password" class="input password-input" type="password" autocomplete="current-password"
                placeholder="Masukkan kata sandi" required />
              <button type="button" class="password-toggle-btn" id="btn-toggle-login-password"
                aria-label="Tampilkan kata sandi" aria-pressed="false" title="Tampilkan kata sandi">
                ${svgIcon('eye', 18)}
              </button>
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-full" style="min-height:44px;font-size:0.95rem;">
            <span>Masuk</span>
          </button>
        </form>

        <div class="login-perm-box" style="display:flex;align-items:center;gap:8px;">
          <span style="color:var(--warning);display:inline-flex;flex-shrink:0;">${svgIcon('alert', 16)}</span>
          <span>Karyawan hanya dapat mengakses website pada jam kerja <strong>${Store.LABEL_JAM_KERJA}</strong>.</span>
        </div>
      </div>
    </div>
  `;
}

// ── Fitur Pengaturan ──────────────────────────────────────────────────────────
function showAkunModal(akunId = null) {
  const existing = akunId ? (Store.data.akun || []).find((a) => a.id === Number(akunId)) : null;
  const isEdit = Boolean(existing);
  const selectedJabatan = existing?.jabatan === 'Pemilik Usaha'
    ? 'Pemilik Usaha'
    : (existing?.jabatan === 'Karyawan'
      ? 'Karyawan'
      : (existing?.role === 'pemilik' ? 'Pemilik Usaha' : 'Karyawan'));
  openModal(isEdit ? `Edit Akun: ${existing.nama}` : 'Tambah Akun Pengguna', `
    <form id="form-akun-item" class="form-grid" data-akun-id="${existing ? existing.id : ''}" novalidate>
      <div class="form-error" data-form-error hidden></div>
      <div class="field">
        <label for="ak-nama">Nama Tampilan</label>
        <input id="ak-nama" class="input" required value="${escapeHtml(existing?.nama || '')}" placeholder="Contoh: Staf Kasir Sore" />
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="ak-role">Peran</label>
          <select id="ak-role" class="select">
            <option value="karyawan" ${(existing?.role || 'karyawan') === 'karyawan' ? 'selected' : ''}>Karyawan</option>
            <option value="pemilik" ${existing?.role === 'pemilik' ? 'selected' : ''}>Pemilik</option>
          </select>
        </div>
        <div class="field">
          <label for="ak-username">Username</label>
          <input id="ak-username" class="input" required value="${escapeHtml(existing?.username || '')}" placeholder="contoh: kasir-sore" />
        </div>
      </div>
      <div class="field">
        <label for="ak-jabatan">Jabatan / Bagian</label>
        <select id="ak-jabatan" class="select">
          <option value="Pemilik Usaha" ${selectedJabatan === 'Pemilik Usaha' ? 'selected' : ''}>Pemilik Usaha</option>
          <option value="Karyawan" ${selectedJabatan === 'Karyawan' ? 'selected' : ''}>Karyawan</option>
        </select>
      </div>
      <div class="field">
        <label for="ak-password">${isEdit ? 'Kata Sandi Baru (kosongkan jika tidak diubah)' : 'Kata Sandi'}</label>
        <input id="ak-password" class="input" type="password" autocomplete="new-password"
          ${isEdit ? '' : 'required'} placeholder="Minimal 4 karakter" />
      </div>
      <label class="setting-toggle-row" style="cursor:pointer;">
        <div class="setting-toggle-info">
          <div class="setting-toggle-title">Status Akun Aktif</div>
          <div class="setting-toggle-desc">Akun nonaktif tidak dapat masuk ke aplikasi.</div>
        </div>
        <span class="switch-control">
          <input type="checkbox" id="ak-aktif" ${existing ? (existing.aktif ? 'checked' : '') : 'checked'} />
        </span>
      </label>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Tambah Akun'}</button>
      </div>
    </form>
  `);
}

function renderPengaturan() {
  const cfg = Store.data.pengaturan;
  const profil = cfg.profil;
  const struk = cfg.struk;
  const ops = cfg.operasional;
  const akses = cfg.aksesKaryawan;
  const keamanan = cfg.keamanan;
  const pembayaran = Store.getPembayaranConfig();
  const qrisAktif = Boolean(pembayaran.qris?.dataUrl);
  const editRek = pembayaran.rekening.find((r) => r.id === Number(state.editRekeningId)) || null;
  const session = state.session || { nama: 'Pengguna', role: 'karyawan', jabatan: '-' };
  const isPemilik = session.role === 'pemilik';
  const activeTab = isPemilik
    ? state.pengaturanTab
    : (['operasional', 'akun_saya', 'profil'].includes(state.pengaturanTab) ? state.pengaturanTab : 'akun_saya');

  const tabs = isPemilik
    ? [
        { key: 'profil', label: 'Profil Kedai & Struk' },
        { key: 'pembayaran', label: 'Pengaturan Pembayaran' },
        { key: 'operasional', label: 'Operasional & Tampilan' },
        { key: 'akses', label: 'Hak Akses & Akun' },
        { key: 'cadangan', label: 'Data & Cadangan' },
        { key: 'akun_saya', label: 'Sesi Saya' },
      ]
    : [
        { key: 'akun_saya', label: 'Akun & Sesi Saya' },
        { key: 'operasional', label: 'Preferensi Tampilan' },
        { key: 'profil', label: 'Info Kedai' },
      ];

  return `
    ${!isPemilik ? `
      <div class="banner banner-info">
        <div>
          <strong>Mode Karyawan:</strong> Anda dapat mengelola sesi login, kata sandi, dan preferensi tampilan Anda. Pengaturan usaha, keuangan, hak akses, dan akun dikelola oleh <strong>Pemilik</strong>.
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="btn-switch-to-login">Ganti ke Akun Pemilik</button>
      </div>
    ` : ''}

    <div class="card" style="margin-bottom:16px;">
      <div class="card-header" style="margin-bottom:0;">
        <div class="tabs" style="margin:0;">
          ${tabs.map((t) => `
            <button type="button" class="tab-btn ${activeTab === t.key ? 'active' : ''}" data-set-tab="${t.key}">
              ${escapeHtml(t.label)}
            </button>
          `).join('')}
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="btn-pengaturan-logout">
          ${svgIcon('logout', 14)}<span>Keluar / Ganti Akun</span>
        </button>
      </div>
    </div>

    ${activeTab === 'akun_saya' ? `
      <div class="profile-summary-card">
        <div class="account-card-left">
          <div class="user-avatar ${session.role}" style="width:48px;height:48px;font-size:1.05rem;">
            ${escapeHtml(getInitials(session.nama))}
          </div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:1.05rem;">${escapeHtml(session.nama)}</strong>
              <span class="role-pill ${session.role}">${escapeHtml(getRoleLabel(session.role))}</span>
            </div>
            <div style="font-size:0.84rem;color:var(--text-muted);margin-top:2px;">
              ${escapeHtml(session.jabatan || '-')}
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">
              Masuk pada: ${escapeHtml(formatTanggal(session.loginAt))}
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="btn-pengaturan-switch-role">
            ${svgIcon('users', 14)}<span>Beralih ke Halaman Login</span>
          </button>
        </div>
      </div>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="title-icon">${svgIcon('lock', 17)}</span>Ubah Kata Sandi</h2>
            <small class="card-sub">Perbarui kata sandi akun yang sedang digunakan.</small>
          </div>
        </div>
        <form id="form-ubah-password" class="form-grid" novalidate>
          <div class="form-error" data-form-error hidden></div>
          <div class="form-row-2">
            <div class="field">
              <label for="up-lama">Kata Sandi Lama</label>
              <input id="up-lama" class="input" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi saat ini" required />
            </div>
            <div class="field">
              <label for="up-baru">Kata Sandi Baru</label>
              <input id="up-baru" class="input" type="password" autocomplete="new-password" placeholder="Minimal 4 karakter" required />
            </div>
          </div>
          <div class="field">
            <label for="up-konfirmasi">Ulangi Kata Sandi Baru</label>
            <input id="up-konfirmasi" class="input" type="password" autocomplete="new-password" placeholder="Ulangi kata sandi baru" required />
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary">Simpan Kata Sandi</button>
          </div>
        </form>
      </section>

      ${isPemilik ? `
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><span class="title-icon">${svgIcon('shield', 17)}</span>Ringkasan Hak Akses Sesi Ini</h2>
          </div>
          <div class="login-perm-box">
            <strong>Peran Aktif: ${escapeHtml(getRoleLabel(session.role))}</strong>
            <span>${escapeHtml(getRolePermissionSummary(session.role))}</span>
          </div>
        </section>
      ` : ''}
    ` : ''}

    ${activeTab === 'profil' ? (isPemilik ? `
      <div class="settings-grid">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><span class="title-icon">${svgIcon('edit', 17)}</span>Edit Halaman &amp; Identitas Kedai</h2>
              <small class="card-sub">Nama kedai dan info ini langsung tampil di sidebar, dashboard, struk, dan pesan supplier.</small>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="btn-edit-halaman">
              ${svgIcon('edit', 14)}<span>Edit Halaman</span>
            </button>
          </div>
          <form id="form-set-profil" class="form-grid" novalidate>
            <div class="form-error" data-form-error hidden></div>

            <!-- Edit Foto Profil -->
            <div class="field">
              <label>Foto Profil Kedai</label>
              <div class="profil-foto-wrap">
                <div class="profil-foto-preview">
                  <img id="profil-foto-preview-img" src="${escapeHtml(profil.fotoProfil || './assets/nasi-ayam.svg?v=20261201b')}" alt="Foto Profil Kedai" width="80" height="80" />
                </div>
                <div class="profil-foto-actions">
                  <p class="profil-foto-hint">Foto ini tampil di sidebar samping nama kedai. Format: JPG, PNG, SVG, maks 2MB.</p>
                  <label class="btn btn-outline btn-sm profil-foto-label" for="profil-foto-input">
                    ${svgIcon('upload', 14)}<span>Pilih Foto</span>
                  </label>
                  <input type="file" id="profil-foto-input" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="display:none" />
                  ${profil.fotoProfil ? `<button type="button" class="btn btn-outline btn-sm" id="btn-hapus-foto-profil">Hapus Foto</button>` : ''}
                </div>
              </div>
            </div>

            <div class="field">
              <label for="set-nama-kedai">Nama Kedai</label>
              <input id="set-nama-kedai" class="input" required value="${escapeHtml(profil.namaKedai)}" />
            </div>
            <div class="field">
              <label for="set-tagline">Tagline / Subjudul</label>
              <input id="set-tagline" class="input" value="${escapeHtml(profil.tagline)}" />
            </div>
            <div class="field">
              <label for="set-alamat">Alamat Usaha</label>
              <textarea id="set-alamat" class="textarea" rows="2">${escapeHtml(profil.alamat)}</textarea>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="set-kontak">Nomor Kontak</label>
                <input id="set-kontak" class="input" value="${escapeHtml(profil.kontak)}" />
              </div>
              <div class="field">
                <label for="set-jam">Jam Operasional</label>
                <input id="set-jam" class="input" value="${escapeHtml(profil.jamBuka)}" />
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Simpan Profil Kedai</button>
            </div>
          </form>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><span class="title-icon">${svgIcon('printer', 17)}</span>Pengaturan Struk &amp; Kasir</h2>
              <small class="card-sub">Atur tampilan struk transaksi yang dicetak dari modul Kasir.</small>
            </div>
          </div>
          <form id="form-set-struk" class="form-grid" novalidate>
            <div class="form-error" data-form-error hidden></div>
            <div class="field">
              <label for="set-struk-header">Judul Sub-Header Struk</label>
              <input id="set-struk-header" class="input" value="${escapeHtml(struk.headerCatatan)}" />
            </div>
            <div class="field">
              <label for="set-struk-footer">Catatan Footer Struk</label>
              <textarea id="set-struk-footer" class="textarea" rows="2">${escapeHtml(struk.footerCatatan)}</textarea>
            </div>
            <div class="setting-toggle-list">
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Tampilkan Nama Petugas / Kasir</div>
                  <div class="setting-toggle-desc">Mencantumkan nama akun yang memproses order pada struk.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="set-struk-kasir" ${struk.tampilkanKasir ? 'checked' : ''} /></span>
              </label>
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Tampilkan Nama Pelanggan</div>
                  <div class="setting-toggle-desc">Menampilkan nama pelanggan pada rincian struk pesanan.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="set-struk-pelanggan" ${struk.tampilkanPelanggan ? 'checked' : ''} /></span>
              </label>
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Otomatis Buka Modal Struk</div>
                  <div class="setting-toggle-desc">Langsung menampilkan pratinjau struk setelah pesanan kasir dikirim.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="set-struk-auto" ${struk.autoBukaStruk ? 'checked' : ''} /></span>
              </label>
            </div>
            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Simpan Pengaturan Struk</button>
            </div>
          </form>
        </section>
      </div>
    ` : `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title"><span class="title-icon">${svgIcon('utensils', 17)}</span>Informasi Kedai (Baca Saja)</h2>
        </div>
        <div class="supplier-contact-box" style="margin:0;">
          <div><strong>Nama Kedai:</strong> ${escapeHtml(profil.namaKedai)}</div>
          <div><strong>Tagline:</strong> ${escapeHtml(profil.tagline)}</div>
          <div><strong>Alamat:</strong> ${escapeHtml(profil.alamat)}</div>
          <div><strong>Kontak:</strong> ${escapeHtml(profil.kontak)}</div>
          <div><strong>Jam Operasional:</strong> ${escapeHtml(profil.jamBuka)}</div>
        </div>
      </section>
    `) : ''}

    ${isPemilik && activeTab === 'pembayaran' ? `
      <div class="settings-grid">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><span class="title-icon">${svgIcon('card', 17)}</span>QRIS Toko</h2>
              <small class="card-sub">Unggah gambar QRIS asli milik toko. Gambar ini tampil di halaman Kasir saat pelanggan memilih QRIS.</small>
            </div>
            <span class="badge ${qrisAktif ? 'badge-success' : 'badge-warning'}">${qrisAktif ? 'QRIS Aktif' : 'Belum Diatur'}</span>
          </div>
          ${qrisAktif ? `
            <div class="qris-settings-preview">
              <img src="${escapeHtml(pembayaran.qris.dataUrl)}" alt="Gambar QRIS toko" class="qris-image" width="200" height="200" />
              <div class="qris-meta">
                <div><strong>${escapeHtml(pembayaran.qris.namaFile || 'Gambar QRIS')}</strong></div>
                <div>Diunggah: ${escapeHtml(formatTanggal(pembayaran.qris.diunggahPada))}</div>
                <div>${String(pembayaran.qris.dataUrl || '').includes('/storage/v1/object/public/') ? 'Gambar tersimpan aman di Supabase Object Storage & tersinkron ke Cloudflare D1.' : 'Gambar tersimpan di penyimpanan lokal browser dan tetap ada setelah halaman dimuat ulang.'}</div>
              </div>
            </div>
            <div class="payment-settings-actions">
              <label class="btn btn-outline" for="input-qris" style="cursor:pointer;margin:0;">
                ${svgIcon('upload', 15)}<span>Ganti Gambar QRIS</span>
              </label>
              <button type="button" class="btn btn-danger" id="btn-hapus-qris">Hapus QRIS</button>
            </div>
          ` : `
            <div class="payment-empty-state">
              <div class="payment-empty-icon">${svgIcon('card', 28)}</div>
              <strong>QRIS belum diatur</strong>
              <p>Unggah gambar QRIS asli dari bank/e-wallet toko. Format yang didukung: JPG, JPEG, PNG, atau WebP (maks. 2 MB). ${Store.dbStatus?.storageConfigured ? 'File akan diunggah ke Supabase Object Storage.' : 'Jangan gunakan QR contoh atau QR yang dibuat otomatis.'}</p>
              <label class="btn btn-primary" for="input-qris" style="cursor:pointer;margin:0;">
                ${svgIcon('upload', 15)}<span>Unggah Gambar QRIS</span>
              </label>
            </div>
          `}
          <input type="file" id="input-qris" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" hidden />
          <div class="banner banner-info" style="margin:14px 0 0;">
            <span>Transaksi QRIS di kasir hanya dapat dikonfirmasi jika gambar QRIS sudah diunggah dan kasir mencentang pemeriksaan pembayaran.</span>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><span class="title-icon">${svgIcon('card', 17)}</span>${editRek ? 'Edit Rekening Bank' : 'Tambah Rekening Bank'}</h2>
              <small class="card-sub">Rekening utama akan menjadi pilihan default pada halaman Kasir.</small>
            </div>
          </div>
          <form id="form-set-rekening" class="form-grid" data-rekening-id="${editRek ? editRek.id : ''}" novalidate>
            <div class="form-error" data-form-error hidden></div>
            <div class="form-row-2">
              <div class="field">
                <label for="rek-nama-bank">Nama Bank</label>
                <input id="rek-nama-bank" class="input" required maxlength="60" placeholder="Contoh: BCA, Mandiri, BRI" value="${editRek ? escapeHtml(editRek.namaBank) : ''}" />
              </div>
              <div class="field">
                <label for="rek-nomor">Nomor Rekening</label>
                <input id="rek-nomor" class="input" required maxlength="40" inputmode="numeric" placeholder="Contoh: 1234567890" value="${editRek ? escapeHtml(editRek.nomorRekening) : ''}" />
              </div>
            </div>
            <div class="field">
              <label for="rek-pemilik">Nama Pemilik Rekening</label>
              <input id="rek-pemilik" class="input" required maxlength="80" placeholder="Nama sesuai buku rekening" value="${editRek ? escapeHtml(editRek.namaPemilik) : ''}" />
            </div>
            <label class="confirm-payment-check" for="rek-utama">
              <input type="checkbox" id="rek-utama" ${editRek ? (editRek.utama ? 'checked' : '') : (pembayaran.rekening.length === 0 ? 'checked' : '')} />
              <span>Jadikan rekening utama (default di kasir)</span>
            </label>
            <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
              ${editRek ? '<button type="button" class="btn btn-outline" id="btn-cancel-edit-rekening">Batal Edit</button>' : ''}
              <button type="submit" class="btn btn-primary">${editRek ? 'Simpan Perubahan' : 'Tambah Rekening'}</button>
            </div>
          </form>
        </section>
      </div>

      <section class="card" style="margin-top:16px;">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="title-icon">${svgIcon('card', 17)}</span>Daftar Rekening Bank Toko</h2>
            <small class="card-sub">Dapat menampung lebih dari satu rekening. Kasir dapat memilih rekening saat pembayaran transfer.</small>
          </div>
          <span class="badge ${pembayaran.rekening.length ? 'badge-success' : 'badge-warning'}">${pembayaran.rekening.length} Rekening</span>
        </div>
        ${pembayaran.rekening.length === 0 ? `
          <div class="payment-empty-state">
            <div class="payment-empty-icon">${svgIcon('card', 28)}</div>
            <strong>Rekening bank belum diatur</strong>
            <p>Tambahkan rekening bank toko melalui formulir di atas. Tanpa rekening, transaksi Transfer Bank tidak dapat diselesaikan di kasir.</p>
          </div>
        ` : `
          <div class="bank-list">
            ${pembayaran.rekening.map((r) => `
              <div class="bank-settings-card ${r.utama ? 'utama' : ''}">
                <div class="bank-settings-main">
                  <div class="bank-settings-head">
                    <strong>${escapeHtml(r.namaBank)}</strong>
                    ${r.utama ? '<span class="badge badge-success">Utama / Default Kasir</span>' : ''}
                  </div>
                  <div class="bank-number">${escapeHtml(r.nomorRekening)}</div>
                  <div class="bank-holder">a.n. ${escapeHtml(r.namaPemilik)}</div>
                </div>
                <div class="bank-settings-actions">
                  <label class="bank-primary-choice">
                    <input type="radio" name="rekening-utama" data-set-rekening-utama="${r.id}" ${r.utama ? 'checked' : ''} />
                    <span>Pilih Utama</span>
                  </label>
                  <button type="button" class="btn btn-outline btn-sm" data-edit-rekening="${r.id}">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" data-hapus-rekening="${r.id}">Hapus</button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </section>
    ` : ''}

    ${activeTab === 'operasional' ? `
      <div class="settings-grid">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><span class="title-icon">${svgIcon('settings', 17)}</span>Preferensi Tampilan &amp; Notifikasi</h2>
              <small class="card-sub">Atur kepadatan tata letak dan widget dashboard sesuai kenyamanan kerja.</small>
            </div>
          </div>
          <form id="form-set-tampilan" class="form-grid" novalidate>
            <div class="form-error" data-form-error hidden></div>
            <div class="field">
              <label for="set-mode-tampilan">Kepadatan Tata Letak</label>
              <select id="set-mode-tampilan" class="select">
                <option value="nyaman" ${ops.modeTampilan === 'nyaman' ? 'selected' : ''}>Nyaman (Spasi Lega, Standar)</option>
                <option value="padat" ${ops.modeTampilan === 'padat' ? 'selected' : ''}>Padat (Ringkas untuk Layar Kecil)</option>
              </select>
            </div>
            <div class="setting-toggle-list">
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Tampilkan Kartu Cuaca &amp; Tips Bisnis</div>
                  <div class="setting-toggle-desc">Widget cuaca Sleman dan saran upsell otomatis di Dashboard.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="set-tampil-cuaca" ${ops.tampilkanTipsCuaca ? 'checked' : ''} /></span>
              </label>
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Peringatan Toast Stok Minimum</div>
                  <div class="setting-toggle-desc">Munculkan notifikasi peringatan setiap transaksi kasir membuat stok menipis.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="set-toast-stok" ${ops.peringatanStokToast ? 'checked' : ''} /></span>
              </label>
            </div>
            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Simpan Preferensi</button>
            </div>
          </form>
        </section>

        ${isPemilik ? `
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title"><span class="title-icon">${svgIcon('box', 17)}</span>Parameter Kas &amp; Stok (Pemilik)</h2>
                <small class="card-sub">Memengaruhi perhitungan saldo kas berjalan dan batas minimum bahan baru.</small>
              </div>
            </div>
            <form id="form-set-param" class="form-grid" novalidate>
              <div class="form-error" data-form-error hidden></div>
              <div class="field">
                <label for="set-saldo-awal">Saldo Awal / Modal Kas (Rp)</label>
                <input id="set-saldo-awal" class="input" type="number" min="0" step="1000" value="${Number(ops.saldoAwalKas) || 0}" required />
              </div>
              <div class="field">
                <label for="set-min-default">Batas Minimum Stok Default (untuk Bahan Baru)</label>
                <input id="set-min-default" class="input" type="number" min="0" step="0.1" value="${Number(ops.batasMinDefault) || 0}" required />
              </div>
              <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;">
                <button type="button" class="btn btn-outline btn-sm" id="btn-apply-min-all">Terapkan Batas Min ke Semua Bahan</button>
                <button type="submit" class="btn btn-primary">Simpan Parameter</button>
              </div>
            </form>
          </section>
        ` : ''}
      </div>
    ` : ''}

    ${isPemilik && activeTab === 'akses' ? `
      <div class="settings-grid">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><span class="title-icon">${svgIcon('shield', 17)}</span>Hak Akses Karyawan</h2>
              <small class="card-sub">Kontrol modul mana yang boleh dibuka saat masuk dengan peran Karyawan.</small>
            </div>
          </div>
          <form id="form-set-akses" class="form-grid" novalidate>
            <div class="setting-toggle-list">
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Akses Supplier &amp; Pembelian (SCM)</div>
                  <div class="setting-toggle-desc">Melihat kontak pemasok, suggestion, dan mencatat kulakan.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="aks-scm" ${akses.izinkanScm ? 'checked' : ''} /></span>
              </label>
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Akses Keuangan &amp; Arus Kas</div>
                  <div class="setting-toggle-desc">Melihat saldo kas, pengeluaran operasional, dan refund.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="aks-keuangan" ${akses.izinkanKeuangan ? 'checked' : ''} /></span>
              </label>
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Akses Laporan Terintegrasi</div>
                  <div class="setting-toggle-desc">Melihat laporan laba/rugi, penjualan, dan ekspor CSV.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="aks-laporan" ${akses.izinkanLaporan ? 'checked' : ''} /></span>
              </label>
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Tampilkan Laba/Rugi di Dashboard</div>
                  <div class="setting-toggle-desc">Jika nonaktif, KPI keuntungan diganti dengan status antrean dapur.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="aks-laba" ${akses.izinkanLihatLabaDashboard ? 'checked' : ''} /></span>
              </label>
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Izinkan Tambah / Edit Menu Kasir</div>
                  <div class="setting-toggle-desc">Karyawan dapat menambah, mengubah harga, atau foto menu.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="aks-menu" ${akses.izinkanEditMenu ? 'checked' : ''} /></span>
              </label>
              <label class="setting-toggle-row">
                <div class="setting-toggle-info">
                  <div class="setting-toggle-title">Izinkan Hapus Bahan di Stok</div>
                  <div class="setting-toggle-desc">Nonaktifkan untuk mencegah penghapusan bahan secara tidak sengaja.</div>
                </div>
                <span class="switch-control"><input type="checkbox" id="aks-stok" ${akses.izinkanHapusStok ? 'checked' : ''} /></span>
              </label>
            </div>
            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Simpan Hak Akses</button>
            </div>
          </form>
        </section>
      </div>

      <section class="card" style="margin-top:16px;">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="title-icon">${svgIcon('users', 17)}</span>Daftar Akun Pengguna</h2>
            <small class="card-sub">Kelola akun Pemilik dan Karyawan yang dapat masuk ke aplikasi.</small>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-tambah-akun">
            ${svgIcon('plus', 14)}<span>Tambah Akun</span>
          </button>
        </div>
        <div class="account-list">
          ${(Store.data.akun || []).map((a) => `
            <div class="account-card ${a.aktif ? '' : 'inactive'}">
              <div class="account-card-left">
                <div class="user-avatar ${a.role}">${escapeHtml(getInitials(a.nama))}</div>
                <div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <strong>${escapeHtml(a.nama)}</strong>
                    <span class="role-pill ${a.role}">${escapeHtml(getRoleLabel(a.role))}</span>
                    <span class="badge ${a.aktif ? 'badge-success' : 'badge-muted'}">${a.aktif ? 'Aktif' : 'Nonaktif'}</span>
                  </div>
                  <div style="font-size:0.8rem;color:var(--text-muted);">
                    @${escapeHtml(a.username)} · ${escapeHtml(a.jabatan)}
                  </div>
                </div>
              </div>
              <div class="account-card-actions">
                <button type="button" class="btn btn-outline btn-sm" data-edit-akun="${a.id}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-hapus-akun="${a.id}">Hapus</button>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    ` : ''}

    ${isPemilik && activeTab === 'cadangan' ? `
      <div class="settings-grid">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><span class="title-icon">${svgIcon('download', 17)}</span>Ekspor &amp; Impor Backup Data</h2>
              <small class="card-sub">Simpan salinan seluruh database lokal (menu, transaksi, stok, utang, supplier, pengaturan) ke file JSON.</small>
            </div>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <button type="button" class="btn btn-primary" id="btn-export-backup">
              ${svgIcon('download', 15)}<span>Unduh Backup JSON</span>
            </button>
            <label class="btn btn-outline" style="cursor:pointer;">
              ${svgIcon('upload', 15)}<span>Pulihkan dari File JSON</span>
              <input type="file" id="input-import-backup" accept="application/json,.json" hidden />
            </label>
          </div>
          <div class="banner banner-info" style="margin:0;">
            <span>Versi skema data: <strong>${escapeHtml(Store.data.meta?.versi || '2.2.0')}</strong> · Total transaksi: <strong>${Store.data.transaksi.length}</strong> · Total bahan stok: <strong>${Store.data.stok.length}</strong></span>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><span class="title-icon">${svgIcon('refresh', 17)}</span>Reset Data Awal</h2>
              <small class="card-sub">Kembalikan seluruh data aplikasi ke kondisi awal.</small>
            </div>
          </div>
          <p style="margin:0 0 12px;color:var(--text-muted);font-size:0.86rem;">
            Tindakan ini akan menghapus transaksi, perubahan stok, pengaturan, dan kata sandi yang tersimpan di penyimpanan lokal browser ini.
          </p>
          <button type="button" class="btn btn-danger" id="btn-pengaturan-reset-data">
            ${svgIcon('refresh', 15)}<span>Reset Semua Data ke Kondisi Awal</span>
          </button>
        </section>
      </div>
    ` : ''}
  `;
}

// ── Main Render & Event Binding ───────────────────────────────────────────────
function render() {
  if (state.session) {
    state.session = Store.getSession();
  }
  applyStoreThemeAndBranding();
  updateShellSessionUI();
  if (!state.session) return;

  if (!Store.canAccessView(state.session.role, state.view)) {
    state.view = 'dashboard';
  }
  if (VIEW_META[state.view]) {
    elPageTitle.textContent = VIEW_META[state.view].title;
    document.querySelectorAll('.nav-item, .mbn-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.view);
    });
  }

  updateBadges();
  disposeDecisionCharts();
  const views = {
    dashboard: renderDashboard,
    kasir: renderKasir,
    utang: renderUtang,
    dapur: renderDapur,
    stok: renderStok,
    scm: renderScm,
    keuangan: renderKeuangan,
    laporan: renderLaporan,
    pengaturan: renderPengaturan,
  };
  elContent.innerHTML = (views[state.view] || renderDashboard)();

  if (state.view === 'dashboard') {
    const mountCharts = () => {
      const bundle = buildDecisionBundle(Store.data);
      renderDecisionECharts(bundle, { crowdMode: state.dashboardCrowdMode });
    };
    requestAnimationFrame(mountCharts);
    if (typeof window.echarts === 'undefined') {
      let tries = 0;
      const waitCdn = setInterval(() => {
        tries += 1;
        if (typeof window.echarts !== 'undefined' || tries >= 20) {
          clearInterval(waitCdn);
          if (typeof window.echarts !== 'undefined' && state.view === 'dashboard') {
            mountCharts();
          }
        }
      }, 250);
    }
  }
}

function addMenuToCart(menuId, delta) {
  const id = Number(menuId);
  const m = Store.data.menu.find((x) => x.id === id);
  if (!m) return;
  const idx = state.cart.findIndex((c) => c.id === id);
  if (delta > 0) {
    if (idx >= 0) state.cart[idx].qty += delta;
    else state.cart.push({ id: m.id, nama: m.nama, harga: m.harga, qty: delta });
  } else if (delta < 0 && idx >= 0) {
    if (state.cart[idx].qty > 1) state.cart[idx].qty -= 1;
    else state.cart.splice(idx, 1);
  }
  // Perubahan item mengubah total, jadi konfirmasi pembayaran harus diperiksa ulang.
  state.kasirPembayaranTerverifikasi = false;
  if (state.kasirMetodeBayar === 'qris' || state.kasirMetodeBayar === 'transfer') {
    const newTotal = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
    state.kasirUangBayar = newTotal > 0 ? String(newTotal) : '';
  }
  render();
}

function updateKasirSubmitState() {
  const btn = document.getElementById('btn-submit-pesanan');
  if (!btn) return;
  const total = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
  const metode = state.kasirMetodeBayar;
  const { qris, rekening } = getPembayaranConfig();
  const uang = Number(state.kasirUangBayar) || 0;
  const nama = state.kasirPelanggan.trim();
  const kasbonSiap = Boolean(nama) && nama.toLowerCase() !== 'pelanggan umum';
  let disabled = state.cart.length === 0;
  if (metode === 'tunai') disabled = disabled || uang < total;
  if (metode === 'qris') disabled = disabled || !qris || !state.kasirPembayaranTerverifikasi;
  if (metode === 'transfer') disabled = disabled || rekening.length === 0 || !state.kasirPembayaranTerverifikasi;
  if (metode === 'kasbon') disabled = disabled || !kasbonSiap;
  btn.disabled = disabled;

  const badge = document.getElementById('kasir-status-badge');
  if (badge) {
    const st = getLabelStatusBayar(paymentStatusFor(metode, total, uang, state.kasirPembayaranTerverifikasi));
    badge.textContent = st.text;
    badge.className = `badge ${st.cls}`;
  }
  const hint = document.getElementById('kasir-submit-hint');
  if (hint) {
    hint.textContent =
      metode === 'kasbon'
        ? (kasbonSiap ? 'Kasbon akan dicatat sebagai transaksi belum lunas.' : 'Isi nama pelanggan (bukan Pelanggan Umum) untuk mencatat kasbon.')
        : metode === 'qris' && !qris
          ? 'QRIS belum diatur oleh Pemilik. Transaksi QRIS tidak dapat diselesaikan.'
          : metode === 'transfer' && rekening.length === 0
            ? 'Rekening bank belum diatur oleh Pemilik. Transaksi transfer tidak dapat diselesaikan.'
            : (metode === 'qris' || metode === 'transfer') && !state.kasirPembayaranTerverifikasi
              ? 'Centang pemeriksaan pembayaran agar tombol konfirmasi aktif.'
              : metode === 'tunai' && uang < total && total > 0
                ? 'Nominal uang diterima masih kurang dari total pesanan.'
                : 'Pembayaran dapat dikonfirmasi setelah kasir memeriksa dana diterima.';
  }
}

/** Perbarui panel pembayaran kasir tanpa mengganti seluruh halaman. */
function refreshKasirPaymentUI() {
  const total = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
  const uang = Number(state.kasirUangBayar) || 0;
  const panel = elContent?.querySelector(`[data-payment-panel="${state.kasirMetodeBayar}"]`);

  if (panel) {
    const badge = panel.querySelector('.payment-detail-head .badge');
    if (badge) {
      const st = getLabelStatusBayar(
        paymentStatusFor(state.kasirMetodeBayar, total, uang, state.kasirPembayaranTerverifikasi)
      );
      badge.textContent = st.text;
      badge.className = `badge ${st.cls}`;
    }
  }

  if (state.kasirMetodeBayar === 'tunai') {
    const cashPanel = elContent?.querySelector('[data-payment-panel="tunai"]');
    const alert = cashPanel?.querySelector('.payment-alert');
    if (total > 0 && uang > 0 && uang < total) {
      const node = alert || document.createElement('div');
      node.className = 'payment-alert payment-alert-danger';
      node.textContent = `Nominal pembayaran masih kurang ${formatRp(total - uang)}. Transaksi belum dapat diselesaikan.`;
      if (!alert) cashPanel.appendChild(node);
    } else if (alert) {
      alert.remove();
    }
  }

  if (state.kasirMetodeBayar === 'qris' || state.kasirMetodeBayar === 'transfer') {
    const nonTunaiPanel = elContent?.querySelector(`[data-payment-panel="${state.kasirMetodeBayar}"]`);
    const alerts = nonTunaiPanel
      ? [...nonTunaiPanel.querySelectorAll('.payment-alert')].filter((a) => a.textContent.includes('Centang konfirmasi'))
      : [];
    if (!state.kasirPembayaranTerverifikasi && alerts.length === 0) {
      const node = document.createElement('div');
      node.className = 'payment-alert';
      node.textContent = 'Centang konfirmasi pemeriksaan di atas agar tombol konfirmasi pembayaran aktif.';
      nonTunaiPanel.appendChild(node);
    } else if (state.kasirPembayaranTerverifikasi) {
      alerts.forEach((a) => a.remove());
    }
  }

  updateKasirSubmitState();
}

function submitKasirOrder(modeOverride = null) {
  const isKasbon = state.kasirMetodeBayar === 'kasbon';
  const modeBayar = modeOverride || (isKasbon ? 'kasbon' : 'lunas');
  const isBayarNanti = modeBayar === 'bayar_nanti';
  const metode = isBayarNanti ? 'belum_bayar' : state.kasirMetodeBayar;
  try {
    const total = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
    if (!isBayarNanti) {
      if (metode === 'tunai' && (Number(state.kasirUangBayar) || 0) < total) {
        throw new Error(`Uang diterima masih kurang ${formatRp(total - (Number(state.kasirUangBayar) || 0))}.`);
      }
      if (metode === 'qris') {
        if (!getPembayaranConfig().qris) {
          throw new Error('QRIS belum diatur. Pemilik harus mengunggah gambar QRIS di Pengaturan Pembayaran.');
        }
        if (!state.kasirPembayaranTerverifikasi) {
          throw new Error('Centang konfirmasi bahwa pembayaran QRIS sudah benar-benar diterima.');
        }
      }
      if (metode === 'transfer') {
        if (getPembayaranConfig().rekening.length === 0) {
          throw new Error('Rekening bank belum diatur. Pemilik harus menambahkan rekening di Pengaturan Pembayaran.');
        }
        if (!state.kasirPembayaranTerverifikasi) {
          throw new Error('Centang konfirmasi bahwa dana transfer sudah benar-benar masuk.');
        }
      }
      if (metode === 'kasbon') {
        const nama = state.kasirPelanggan.trim();
        if (!nama || nama.toLowerCase() === 'pelanggan umum') {
          throw new Error('Masukkan nama pelanggan untuk mencatat kasbon/utang.');
        }
      }
    }

    const trx = Store.buatPesanan({
      items: state.cart,
      namaPelanggan: state.kasirPelanggan,
      noHp: state.kasirNoHp,
      catatan: state.kasirCatatan,
      modeBayar,
      metodeBayar: metode,
      uangDiterima:
        metode === 'qris' || metode === 'transfer'
          ? total
          : state.kasirUangBayar,
      petugasNama: state.session?.nama || '',
      petugasRole: state.session?.role || '',
      pembayaranTerverifikasi: state.kasirPembayaranTerverifikasi,
      rekeningId: Number(state.kasirRekeningId) || null,
    });
    state.cart = [];
    state.kasirPelanggan = '';
    state.kasirNoHp = '';
    state.kasirCatatan = '';
    state.kasirUangBayar = '';
    state.kasirPembayaranTerverifikasi = false;
    state.kasirRekeningId = '';
    showToast(
      `Pesanan ${trx.kode} masuk ke dapur (${trx.statusBayar === 'lunas' ? `Lunas · ${getLabelMetodeBayar(trx.metodeBayar)}` : trx.statusBayar === 'kasbon' ? 'Kasbon' : 'Bayar Nanti'}).`,
      'success'
    );
    const ops = Store.data?.pengaturan?.operasional || {};
    const strukCfg = Store.data?.pengaturan?.struk || {};
    const lowCount = Store.getNotifikasiStok().length;
    if (lowCount > 0 && ops.peringatanStokToast !== false) {
      showToast(`Perhatian: ${lowCount} bahan baku menyentuh batas minimum.`, 'warning');
    }
    render();
    if (strukCfg.autoBukaStruk !== false) {
      showStrukModal(trx.id);
    }
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

function performLogout(message = 'Anda telah keluar. Silakan masuk kembali.') {
  Store.clearSession();
  try {
    sessionStorage.removeItem('kedaiNdrojosActiveView');
  } catch { /* abaikan */ }
  state.session = null;
  state.loginError = '';
  state.notifOpen = false;
  closeModal();
  toggleSidebar(false);
  render();
  if (message) showToast(message, 'info');
}

function handleLoginSuccess(session) {
  state.session = session;
  state.loginError = '';
  state.view = 'dashboard';
  state.pengaturanTab = session.role === 'pemilik' ? 'profil' : 'akun_saya';
  setView('dashboard');
  showToast(`Selamat datang, ${session.nama} (${getRoleLabel(session.role)}).`, 'success');
}

function bindLoginEvents() {
  if (!elLoginScreen) return;

  elLoginScreen.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('#btn-toggle-login-password');
    if (!toggleBtn) return;
    const input = document.getElementById('login-password');
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggleBtn.setAttribute('aria-pressed', String(show));
    toggleBtn.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    toggleBtn.title = show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi';
    toggleBtn.innerHTML = svgIcon(show ? 'eyeOff' : 'eye', 18);
  });

  elLoginScreen.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id !== 'form-login') return;
    const username = document.getElementById('login-username')?.value || '';
    const password = document.getElementById('login-password')?.value || '';
    try {
      const session = Store.login({ username, password });
      handleLoginSuccess(session);
    } catch (err) {
      state.loginError = err.message;
      renderLoginScreen();
      document.getElementById('login-username')?.focus();
    }
  });
}

function bindGlobalEvents() {
  // Navigation
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });
  document.getElementById('btn-open-sidebar')?.addEventListener('click', () => toggleSidebar(true));
  document.getElementById('btn-close-sidebar')?.addEventListener('click', () => toggleSidebar(false));
  elBackdrop?.addEventListener('click', () => toggleSidebar(false));

  // Topbar Notification Popover
  document.getElementById('topbar-notif-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.notifOpen = !state.notifOpen;
    updateTopbarNotifications();
  });
  document.getElementById('topbar-notif-popover')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.popoverNav) {
      state.notifOpen = false;
      setView(btn.dataset.popoverNav);
      return;
    }
    if (btn.dataset.popoverAction === 'muat-kulakan') {
      state.notifOpen = false;
      muatKulakanOtomatis();
    }
  });
  document.addEventListener('click', (e) => {
    if (state.notifOpen && !e.target.closest('.notif-dropdown-wrap')) {
      state.notifOpen = false;
      updateTopbarNotifications();
    }
  });

  // Modal close & Keyboard Escape support (R-26, R-32)
  document.getElementById('btn-close-modal')?.addEventListener('click', closeModal);
  elModalOverlay?.addEventListener('click', (e) => {
    if (e.target === elModalOverlay) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (elModalOverlay && !elModalOverlay.classList.contains('hidden')) {
      closeModal();
      return;
    }
    if (state.notifOpen) {
      state.notifOpen = false;
      updateTopbarNotifications();
      document.getElementById('topbar-notif-btn')?.focus();
      return;
    }
    if (elSidebar && elSidebar.classList.contains('open')) {
      toggleSidebar(false);
    }
  });

  // Reset data awal & Logout
  document.getElementById('btn-logout')?.addEventListener('click', () => {
    performLogout();
  });

  document.getElementById('btn-reset-data')?.addEventListener('click', () => {
    if (state.session?.role !== 'pemilik') {
      showToast('Hanya Pemilik yang dapat mereset data.', 'warning');
      return;
    }
    showConfirmModal({
      title: 'Reset Data Aplikasi',
      message: 'Reset seluruh data ke kondisi awal?',
      confirmLabel: 'Ya, Reset Data',
      onConfirm: () => {
        Store.resetDataAwal();
        state.cart = [];
        state.poItems = [];
        performLogout('Data berhasil direset. Silakan masuk kembali.');
      },
    });
  });

  // Event delegation on main content
  elContent.addEventListener('click', (e) => {
    const target = e.target.closest('button, [data-nav]');
    if (!target) return;

    if (target.dataset.nav) {
      setView(target.dataset.nav);
      return;
    }
    if (target.id === 'btn-refresh-weather') {
      fetchRealtimeWeather();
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
    if (target.dataset.crowdMode) {
      state.dashboardCrowdMode = target.dataset.crowdMode === 'jam' ? 'jam' : 'hari';
      render();
      return;
    }
    if (target.id === 'btn-tambah-menu') {
      showMenuFormModal(null);
      return;
    }
    if (target.dataset.editMenu) {
      showMenuFormModal(target.dataset.editMenu);
      return;
    }
    if (target.dataset.hapusMenu) {
      const id = Number(target.dataset.hapusMenu);
      const m = Store.data.menu.find((x) => Number(x.id) === id);
      if (!m) return;
      showConfirmModal({
        title: 'Hapus Menu',
        message: `Hapus menu "${m.nama}" dari daftar?`,
        confirmLabel: 'Hapus Menu',
        onConfirm: () => {
          Store.hapusMenu(id);
          state.cart = state.cart.filter((c) => Number(c.id) !== id);
          showToast(`Menu "${m.nama}" dihapus.`, 'info');
        },
      });
      return;
    }
    if (target.dataset.menuInc) {
      addMenuToCart(target.dataset.menuInc, 1);
      return;
    }
    if (target.dataset.menuDec) {
      addMenuToCart(target.dataset.menuDec, -1);
      return;
    }
    if (target.dataset.cartInc) {
      addMenuToCart(target.dataset.cartInc, 1);
      return;
    }
    if (target.dataset.cartDec) {
      addMenuToCart(target.dataset.cartDec, -1);
      return;
    }
    if (target.id === 'btn-clear-cart') {
      state.cart = [];
      state.kasirUangBayar = '';
      state.kasirPembayaranTerverifikasi = false;
      render();
      return;
    }
    if (target.dataset.metodeBayar) {
      state.kasirMetodeBayar = target.dataset.metodeBayar;
      state.kasirPembayaranTerverifikasi = false;
      const totalCart = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
      if ((state.kasirMetodeBayar === 'qris' || state.kasirMetodeBayar === 'transfer') && totalCart > 0) {
        state.kasirUangBayar = String(totalCart);
      } else {
        state.kasirUangBayar = '';
      }
      render();
      return;
    }
    if (target.dataset.posCash !== undefined) {
      state.kasirUangBayar = String(target.dataset.posCash);
      refreshKasirPaymentUI();
      const lbl = document.getElementById('kasir-kembalian-text');
      const total = state.cart.reduce((sum, i) => sum + i.harga * i.qty, 0);
      if (lbl) {
        const bayar = Number(target.dataset.posCash) || 0;
        lbl.textContent = bayar >= total ? formatRp(bayar - total) : `Kurang ${formatRp(total - bayar)}`;
        lbl.className = `kpi-value ${bayar >= total ? 'success' : 'danger'}`;
      }
      return;
    }
    if (target.dataset.copyRekening) {
      const rek = Store.getDaftarRekening().find((r) => r.id === Number(target.dataset.copyRekening));
      if (rek) copyTextToClipboard(rek.nomorRekening, `Nomor rekening ${rek.namaBank}`);
      return;
    }
    if (target.id === 'btn-ganti-qris') {
      if (state.session?.role !== 'pemilik') return;
      document.getElementById('input-qris')?.click();
      return;
    }
    if (target.id === 'btn-hapus-qris') {
      if (state.session?.role !== 'pemilik') return;
      showConfirmModal({
        title: 'Hapus Gambar QRIS',
        message: 'Hapus gambar QRIS toko? Transaksi QRIS tidak dapat dilakukan sampai gambar baru diunggah.',
        confirmLabel: 'Hapus QRIS',
        onConfirm: () => {
          Store.hapusQris();
          showToast('Gambar QRIS berhasil dihapus.', 'info');
        },
      });
      return;
    }
    if (target.id === 'btn-hapus-foto-profil') {
      if (state.session?.role !== 'pemilik') return;
      showConfirmModal({
        title: 'Hapus Foto Profil',
        message: 'Hapus foto profil kedai? Gambar default akan digunakan kembali.',
        confirmLabel: 'Hapus Foto',
        onConfirm: () => {
          Store.updatePengaturanSection('profil', {
            ...Store.data.pengaturan.profil,
            fotoProfil: '',
          });
          const brandLogo = document.getElementById('sidebar-brand-logo');
          if (brandLogo) brandLogo.src = './assets/nasi-ayam.svg?v=20261201b';
          showToast('Foto profil berhasil dihapus.', 'info');
          render();
        },
      });
      return;
    }
    if (target.dataset.editRekening) {
      if (state.session?.role !== 'pemilik') return;
      state.editRekeningId = Number(target.dataset.editRekening);
      render();
      document.getElementById('form-set-rekening')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (target.dataset.hapusRekening) {
      if (state.session?.role !== 'pemilik') return;
      const rek = Store.getDaftarRekening().find((r) => r.id === Number(target.dataset.hapusRekening));
      if (!rek) return;
      showConfirmModal({
        title: 'Hapus Rekening Bank',
        message: `Hapus rekening ${rek.namaBank} ${rek.nomorRekening}?`,
        confirmLabel: 'Hapus Rekening',
        onConfirm: () => {
          Store.hapusRekening(rek.id);
          if (Number(state.editRekeningId) === rek.id) state.editRekeningId = null;
          showToast('Rekening bank berhasil dihapus.', 'info');
        },
      });
      return;
    }
    if (target.dataset.cancelEditRekening !== undefined || target.id === 'btn-cancel-edit-rekening') {
      state.editRekeningId = null;
      render();
      return;
    }
    if (target.id === 'btn-submit-pesanan') {
      submitKasirOrder(null);
      return;
    }
    if (target.id === 'btn-kirim-dapur-nanti') {
      submitKasirOrder('bayar_nanti');
      return;
    }
    if (target.dataset.utangFilter) {
      state.utangFilter = target.dataset.utangFilter;
      render();
      return;
    }
    if (target.id === 'btn-catat-kasbon-baru') {
      showCatatKasbonModal();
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
    if (target.dataset.dapurBatal) {
      showBatalPesananModal(target.dataset.dapurBatal);
      return;
    }
    if (target.dataset.dapurRiwayatTab) {
      state.dapurRiwayatTab = target.dataset.dapurRiwayatTab;
      render();
      return;
    }
    if (target.id === 'btn-dapur-riwayat-reset') {
      state.dapurRiwayatCari = '';
      state.dapurRiwayatTanggal = '';
      render();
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
    if (target.dataset.editBahan) {
      showEditBahanModal(target.dataset.editBahan);
      return;
    }
    if (target.dataset.hapusBahan) {
      const bahan = Store.data.stok.find((s) => Number(s.id) === Number(target.dataset.hapusBahan));
      if (!bahan) return;
      showConfirmModal({
        title: 'Hapus Bahan Baku',
        message: `Hapus bahan "${bahan.nama}" dari persediaan?`,
        confirmLabel: 'Hapus Bahan',
        onConfirm: () => {
          Store.hapusBahan(bahan.id);
          showToast(`Bahan "${bahan.nama}" dihapus dari persediaan.`, 'info');
        },
      });
      return;
    }
    if (target.dataset.scmTab) {
      state.scmTab = target.dataset.scmTab;
      render();
      return;
    }
    if (target.dataset.supplierFilter) {
      state.supplierFilterAntar = target.dataset.supplierFilter;
      render();
      return;
    }
    if (target.dataset.copyText !== undefined) {
      copyTextToClipboard(target.dataset.copyText, target.dataset.copyLabel || 'Kontak');
      return;
    }
    if (target.dataset.hubungiPemasok) {
      showHubungiSupplierModal(target.dataset.hubungiPemasok);
      return;
    }
    if (target.dataset.orderPemasok) {
      muatKulakanUntukPemasok(target.dataset.orderPemasok);
      return;
    }
    if (target.dataset.suggestBahan) {
      showSupplierSuggestionModal(target.dataset.suggestBahan);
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
    if (target.dataset.hapusPemasok) {
      const p = Store.data.pemasok.find((x) => Number(x.id) === Number(target.dataset.hapusPemasok));
      if (!p) return;
      showConfirmModal({
        title: 'Hapus Supplier',
        message: `Hapus supplier "${p.nama}" dari direktori? Riwayat pembelian tetap tersimpan.`,
        confirmLabel: 'Hapus Supplier',
        onConfirm: () => {
          Store.hapusPemasok(p.id);
          if (Number(state.poPemasokId) === p.id) {
            state.poPemasokId = Store.data.pemasok[0]?.id || 0;
          }
          showToast(`Supplier "${p.nama}" dihapus.`, 'info');
        },
      });
      return;
    }
    if (target.dataset.hapusPo) {
      const po = Store.data.pembelian.find((x) => Number(x.id) === Number(target.dataset.hapusPo));
      if (!po) return;
      showConfirmModal({
        title: `Hapus Pembelian ${po.kode}`,
        message: `Hapus pembelian ${po.kode} (${formatRp(po.total)})? Stok tambahan & pengeluaran terkait akan dibalikkan.`,
        confirmLabel: 'Hapus Pembelian',
        onConfirm: () => {
          Store.hapusPembelian(po.id);
          showToast(`Pembelian ${po.kode} dihapus dan stok/kas disesuaikan.`, 'info');
        },
      });
      return;
    }
    if (target.dataset.hapusUtang) {
      const u = Store.data.utang.find((x) => Number(x.id) === Number(target.dataset.hapusUtang));
      if (!u) return;
      showConfirmModal({
        title: 'Hapus Catatan Utang',
        message: `Hapus catatan utang "${u.pelanggan}" (${formatRp(u.jumlah)})?`,
        confirmLabel: 'Hapus Utang',
        onConfirm: () => {
          Store.hapusUtang(u.id);
          showToast(`Catatan utang ${u.pelanggan} dihapus.`, 'info');
        },
      });
      return;
    }
    if (target.dataset.hapusArus) {
      const a = Store.data.arusKas.find((x) => Number(x.id) === Number(target.dataset.hapusArus));
      if (!a) return;
      showConfirmModal({
        title: 'Hapus Catatan Arus Kas',
        message: `Hapus entri "${a.deskripsi}" (${formatRp(a.jumlah)}) dari arus kas?`,
        confirmLabel: 'Hapus Entri',
        onConfirm: () => {
          Store.hapusArusKas(a.id);
          showToast('Entri arus kas berhasil dihapus.', 'info');
        },
      });
      return;
    }
    if (target.dataset.hapusKerugian) {
      const k = Store.data.kerugian.find((x) => Number(x.id) === Number(target.dataset.hapusKerugian));
      if (!k) return;
      showConfirmModal({
        title: 'Hapus Catatan Kerugian',
        message: `Hapus catatan kerugian "${k.namaItem}" (${formatRp(k.nilai)})?`,
        confirmLabel: 'Hapus Kerugian',
        onConfirm: () => {
          Store.hapusKerugian(k.id);
          showToast('Catatan kerugian dihapus.', 'info');
        },
      });
      return;
    }
    if (target.dataset.arusFilter) {
      state.arusFilter = target.dataset.arusFilter;
      render();
      return;
    }
    if (target.dataset.laporanArusFilter) {
      state.laporanArusFilter = target.dataset.laporanArusFilter;
      render();
      return;
    }
    if (target.dataset.koreksiKas) {
      showKoreksiKasModal(target.dataset.koreksiKas);
      return;
    }
    if (target.dataset.batalKas) {
      showBatalKasModal(target.dataset.batalKas);
      return;
    }
    if (target.dataset.koreksiRugi) {
      showKoreksiKerugianModal(target.dataset.koreksiRugi);
      return;
    }
    if (target.dataset.batalRugi) {
      showBatalKerugianModal(target.dataset.batalRugi);
      return;
    }
    if (target.dataset.openBayarUtang) {
      showBayarUtangModal(target.dataset.openBayarUtang);
      return;
    }
    if (target.id === 'btn-dashboard-ke-laporan') {
      const map = { '7hari': 'minggu', '30hari': '30hari', 'bulan': 'bulan', 'custom': 'custom' };
      state.laporanPeriode = map[state.dashboardPeriode] || 'minggu';
      state.laporanDari = state.dashboardDari || '';
      state.laporanSampai = state.dashboardSampai || '';
      setView('laporan');
      return;
    }
    if (target.dataset.lapPeriode) {
      state.laporanPeriode = target.dataset.lapPeriode;
      render();
      return;
    }
    if (target.dataset.lapSection) {
      state.laporanSection = target.dataset.lapSection;
      render();
      return;
    }
    if (target.dataset.setTab) {
      state.pengaturanTab = target.dataset.setTab;
      state.editRekeningId = null;
      render();
      return;
    }
    if (target.id === 'btn-pengaturan-logout' || target.id === 'btn-pengaturan-switch-role') {
      performLogout();
      return;
    }
    if (target.id === 'btn-switch-to-login') {
      performLogout('Silakan masuk dengan akun Pemilik.');
      return;
    }
    if (target.id === 'btn-apply-min-all') {
      if (state.session?.role !== 'pemilik') return;
      const defMin = Store.data.pengaturan.operasional.batasMinDefault;
      showConfirmModal({
        title: 'Terapkan Batas Minimum',
        message: `Terapkan batas minimum ${defMin} ke seluruh ${Store.data.stok.length} bahan baku?`,
        confirmLabel: 'Ya, Terapkan',
        confirmClass: 'btn-primary',
        onConfirm: () => {
          Store.terapkanBatasMinDefaultKeSemua();
          showToast(`Batas minimum seluruh bahan diubah ke ${defMin}.`, 'success');
        },
      });
      return;
    }
    if (target.id === 'btn-edit-halaman') {
      if (state.session?.role !== 'pemilik') return;
      document.getElementById('set-nama-kedai')?.focus();
      document.getElementById('set-nama-kedai')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (target.id === 'btn-tambah-akun') {
      if (state.session?.role !== 'pemilik') return;
      showAkunModal(null);
      return;
    }
    if (target.dataset.editAkun) {
      if (state.session?.role !== 'pemilik') return;
      showAkunModal(target.dataset.editAkun);
      return;
    }
    if (target.dataset.hapusAkun) {
      if (state.session?.role !== 'pemilik') return;
      const ak = (Store.data.akun || []).find((a) => a.id === Number(target.dataset.hapusAkun));
      if (!ak) return;
      showConfirmModal({
        title: 'Hapus Akun Pengguna',
        message: `Hapus akun "${ak.nama}" (@${ak.username})?`,
        confirmLabel: 'Hapus Akun',
        onConfirm: () => {
          Store.hapusAkun(ak.id);
          showToast(`Akun "${ak.nama}" dihapus.`, 'info');
        },
      });
      return;
    }
    if (target.id === 'btn-export-backup') {
      const json = Store.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-kedai-ndrojos-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup JSON berhasil diunduh.', 'success');
      return;
    }
    if (target.id === 'btn-pengaturan-reset-data') {
      if (state.session?.role !== 'pemilik') return;
      showConfirmModal({
        title: 'Reset Data Aplikasi',
        message: 'Reset seluruh data aplikasi ke kondisi awal?',
        confirmLabel: 'Ya, Reset Data',
        onConfirm: () => {
          Store.resetDataAwal();
          state.cart = [];
          state.poItems = [];
          performLogout('Data berhasil direset. Silakan masuk kembali.');
        },
      });
      return;
    }
    if (target.dataset.action === 'print-page') {
      window.print();
      return;
    }
    if (target.id === 'btn-export-csv') {
      const r = Store.getRingkasanKeuangan(state.laporanPeriode, {
        dari: state.laporanDari || '',
        sampai: state.laporanSampai || '',
      });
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
    if (t.id === 'utang-search') {
      const pos = t.selectionStart;
      state.utangCari = t.value;
      render();
      const restored = document.getElementById('utang-search');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(pos, pos);
      }
      return;
    }
    if (t.id === 'supplier-search') {
      const pos = t.selectionStart;
      state.supplierSearch = t.value;
      render();
      const restored = document.getElementById('supplier-search');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(pos, pos);
      }
      return;
    }
    if (t.id === 'dapur-riwayat-search') {
      const pos = t.selectionStart;
      state.dapurRiwayatCari = t.value;
      render();
      const restored = document.getElementById('dapur-riwayat-search');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(pos, pos);
      }
      return;
    }
    if (t.id === 'dapur-riwayat-tanggal') {
      state.dapurRiwayatTanggal = t.value;
      render();
      return;
    }
    if (t.id === 'kasir-pelanggan') {
      state.kasirPelanggan = t.value;
      const match = Store.data.pelanggan.find((p) => p.nama.toLowerCase() === t.value.trim().toLowerCase());
      if (match && match.noHp && !state.kasirNoHp) {
        state.kasirNoHp = match.noHp;
        const hpEl = document.getElementById('kasir-no-hp');
        if (hpEl) hpEl.value = match.noHp;
      }
      updateKasirSubmitState();
      return;
    }
    if (t.id === 'kasir-no-hp') {
      state.kasirNoHp = t.value;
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
      const isKasbon = state.kasirMetodeBayar === 'kasbon';
      const lbl = document.getElementById('kasir-kembalian-text');
      if (lbl) {
        if (totalCart === 0) {
          lbl.textContent = 'Rp0';
          lbl.className = 'kpi-value';
        } else if (isKasbon) {
          lbl.textContent = diff >= 0 ? formatRp(diff) : `Sisa Kasbon ${formatRp(totalCart - bayarNum)}`;
          lbl.className = `kpi-value ${diff >= 0 ? 'success' : ''}`;
        } else {
          lbl.textContent = diff >= 0 ? formatRp(diff) : (bayarNum > 0 ? `Kurang ${formatRp(Math.abs(diff))}` : 'Rp0');
          lbl.className = `kpi-value ${diff >= 0 ? 'success' : (bayarNum > 0 ? 'danger' : '')}`;
        }
      }
      refreshKasirPaymentUI();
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
    if (t.id === 'dashboard-periode') {
      state.dashboardPeriode = t.value || '7hari';
      render();
      return;
    }
    if (t.id === 'dashboard-dari') {
      state.dashboardDari = t.value || '';
      render();
      return;
    }
    if (t.id === 'dashboard-sampai') {
      state.dashboardSampai = t.value || '';
      render();
      return;
    }
    if (t.id === 'laporan-periode-select') {
      state.laporanPeriode = t.value || 'semua';
      render();
      return;
    }
    if (t.id === 'laporan-dari') {
      state.laporanDari = t.value || '';
      render();
      return;
    }
    if (t.id === 'laporan-sampai') {
      state.laporanSampai = t.value || '';
      render();
      return;
    }
    if (t.dataset.editMinstok) {
      try {
        Store.updateBatasMinimum(t.dataset.editMinstok, t.value);
        setInlineError(t, '');
        showToast('Batas minimum stok diperbarui.', 'success');
        render();
      } catch (err) {
        setInlineError(t, err.message);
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
      return;
    }
    if (t.id === 'kasir-verifikasi-bayar') {
      state.kasirPembayaranTerverifikasi = Boolean(t.checked);
      refreshKasirPaymentUI();
      return;
    }
    if (t.dataset.paymentRekening && t.id !== 'modal-rekening-select') {
      state.kasirRekeningId = t.value;
      // Rekening tujuan berubah ⇒ pemeriksaan dana harus diulang.
      state.kasirPembayaranTerverifikasi = false;
      refreshKasirPaymentUI();
      return;
    }
    if (t.dataset.setRekeningUtama) {
      if (state.session?.role !== 'pemilik') return;
      try {
        Store.setRekeningUtama(t.dataset.setRekeningUtama);
        showToast('Rekening utama berhasil diperbarui.', 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }
    if (t.id === 'profil-foto-input') {
      const file = t.files?.[0];
      t.value = '';
      if (!file) return;
      if (state.session?.role !== 'pemilik') {
        showToast('Hanya Pemilik yang dapat mengubah foto profil.', 'warning');
        return;
      }
      t.disabled = true;
      (async () => {
        try {
          const validMime = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'].includes(file.type);
          if (!validMime) throw new Error('Format gambar harus JPG, PNG, WebP, atau SVG.');
          if (file.size > 2 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 2 MB.');
          const dataUrl = file.type === 'image/svg+xml'
            ? await readImageAsDataUrl(file)
            : await resizeImageFile(file, 200, 200);
          Store.updatePengaturanSection('profil', {
            ...Store.data.pengaturan.profil,
            fotoProfil: dataUrl,
          });
          const sidebarLogo = document.getElementById('sidebar-brand-logo');
          if (sidebarLogo) sidebarLogo.src = dataUrl;
          const preview = document.getElementById('profil-foto-preview-img');
          if (preview) preview.src = dataUrl;
          showToast('Foto profil berhasil diperbarui.', 'success');
          render();
        } catch (err) {
          showToast(err.message, 'danger');
        } finally {
          t.disabled = false;
        }
      })();
      return;
    }
    if (t.id === 'input-qris') {
      const file = t.files?.[0];
      t.value = '';
      if (!file) return;
      if (state.session?.role !== 'pemilik') {
        showToast('Hanya Pemilik yang dapat mengubah QRIS.', 'warning');
        return;
      }
      t.disabled = true;
      (async () => {
        try {
          validateImageUploadFile(file);
          if (Store.dbStatus?.storageConfigured) {
            showToast('Mengunggah QRIS ke Supabase Storage...', 'info');
          }
          const uploaded = await uploadImageWithFallback(file, { folder: 'qris', compressLocal: false });
          Store.simpanQris({ dataUrl: uploaded.url, namaFile: file.name });
          showToast(
            uploaded.storage === 'supabase'
              ? 'QRIS berhasil diunggah ke Supabase Storage & disimpan.'
              : 'Gambar QRIS berhasil disimpan.',
            'success'
          );
          render();
        } catch (err) {
          showToast(err.message, 'danger');
        } finally {
          t.disabled = false;
        }
      })();
      return;
    }
    if (t.id === 'input-import-backup') {
      const file = t.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          Store.importBackupJson(String(reader.result || ''));
          state.cart = [];
          state.poItems = [];
          showToast('Data backup JSON berhasil dipulihkan!', 'success');
          render();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      };
      reader.readAsText(file);
      t.value = '';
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

    if (form.id === 'form-refund') {
      if (!beginSubmit(form)) return;
      try {
        const res = Store.catatRefund({
          trxId: document.getElementById('rf-trx').value,
          nominal: document.getElementById('rf-nominal').value,
          alasan: document.getElementById('rf-alasan').value,
        });
        endSubmit(form);
        showToast(`Refund ${formatRp(res.entry.jumlah)} untuk ${res.trx.kode} dicatat.`, 'warning');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }



    if (form.id === 'form-transaksi-manual') {
      if (!beginSubmit(form)) return;
      try {
        const entry = Store.catatTransaksiManual({
          jenis: document.getElementById('tm-jenis').value,
          nominal: document.getElementById('tm-nominal').value,
          keterangan: document.getElementById('tm-ket').value,
        });
        endSubmit(form);
        showToast(
          `Transaksi ${entry.tipe === 'pemasukan' ? 'pemasukan' : 'pengeluaran'} ${formatRp(entry.jumlah)} dicatat.`,
          'success'
        );
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }



    if (form.id === 'form-pengeluaran-ops') {
      if (!beginSubmit(form)) return;
      try {
        Store.catatPengeluaranOperasional({
          nama: document.getElementById('ops-nama').value,
          jumlah: document.getElementById('ops-jumlah').value,
          kategori: document.getElementById('ops-kat').value,
        });
        endSubmit(form);
        showToast('Pengeluaran operasional berhasil dicatat.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }



    if (form.id === 'form-kerugian') {
      if (!beginSubmit(form)) return;
      try {
        Store.catatKerugian({
          bahanId: document.getElementById('rug-bahan').value || null,
          qty: document.getElementById('rug-qty').value,
          namaItem: document.getElementById('rug-nama').value,
          nilai: document.getElementById('rug-nilai').value,
          keterangan: document.getElementById('rug-ket').value,
        });
        endSubmit(form);
        showToast('Catatan kerugian berhasil disimpan.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-set-rekening') {
      if (state.session?.role !== 'pemilik') return;
      if (!beginSubmit(form)) return;
      try {
        const payload = {
          namaBank: document.getElementById('rek-nama-bank')?.value || '',
          nomorRekening: document.getElementById('rek-nomor')?.value || '',
          namaPemilik: document.getElementById('rek-pemilik')?.value || '',
          utama: Boolean(document.getElementById('rek-utama')?.checked),
        };
        const editId = Number(form.dataset.rekeningId) || Number(state.editRekeningId) || 0;
        if (editId) {
          Store.updateRekening(editId, payload);
          showToast('Rekening bank berhasil diperbarui.', 'success');
        } else {
          Store.tambahRekening(payload);
          showToast('Rekening bank berhasil ditambahkan.', 'success');
        }
        state.editRekeningId = null;
        endSubmit(form);
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-set-profil') {
      if (state.session?.role !== 'pemilik') return;
      if (!beginSubmit(form)) return;
      try {
        Store.updatePengaturanSection('profil', {
          namaKedai: document.getElementById('set-nama-kedai').value,
          tagline: document.getElementById('set-tagline').value,
          alamat: document.getElementById('set-alamat').value,
          kontak: document.getElementById('set-kontak').value,
          jamBuka: document.getElementById('set-jam').value,
          fotoProfil: Store.data.pengaturan.profil.fotoProfil || '',
        });
        endSubmit(form);
        showToast('Profil kedai berhasil diperbarui.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-set-struk') {
      if (state.session?.role !== 'pemilik') return;
      if (!beginSubmit(form)) return;
      try {
        Store.updatePengaturanSection('struk', {
          headerCatatan: document.getElementById('set-struk-header').value,
          footerCatatan: document.getElementById('set-struk-footer').value,
          tampilkanKasir: document.getElementById('set-struk-kasir').checked,
          tampilkanPelanggan: document.getElementById('set-struk-pelanggan').checked,
          autoBukaStruk: document.getElementById('set-struk-auto').checked,
        });
        endSubmit(form);
        showToast('Pengaturan struk & kasir berhasil disimpan.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-set-tampilan') {
      if (!beginSubmit(form)) return;
      try {
        Store.updatePengaturanSection('operasional', {
          modeTampilan: document.getElementById('set-mode-tampilan').value,
          tampilkanTipsCuaca: document.getElementById('set-tampil-cuaca').checked,
          peringatanStokToast: document.getElementById('set-toast-stok').checked,
        });
        endSubmit(form);
        showToast('Preferensi tampilan berhasil disimpan.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-set-param') {
      if (state.session?.role !== 'pemilik') return;
      if (!beginSubmit(form)) return;
      try {
        Store.updatePengaturanSection('operasional', {
          saldoAwalKas: document.getElementById('set-saldo-awal').value,
          batasMinDefault: document.getElementById('set-min-default').value,
        });
        endSubmit(form);
        showToast('Parameter kas & stok berhasil diperbarui.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-set-akses') {
      if (state.session?.role !== 'pemilik') return;
      if (!beginSubmit(form)) return;
      try {
        Store.updatePengaturanSection('aksesKaryawan', {
          izinkanScm: document.getElementById('aks-scm').checked,
          izinkanKeuangan: document.getElementById('aks-keuangan').checked,
          izinkanLaporan: document.getElementById('aks-laporan').checked,
          izinkanLihatLabaDashboard: document.getElementById('aks-laba').checked,
          izinkanEditMenu: document.getElementById('aks-menu').checked,
          izinkanHapusStok: document.getElementById('aks-stok').checked,
        });
        endSubmit(form);
        showToast('Hak akses Karyawan berhasil diperbarui.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-ubah-password') {
      if (!beginSubmit(form)) return;
      try {
        Store.ubahPasswordAkun({
          akunId: state.session?.akunId,
          passwordLama: document.getElementById('up-lama').value,
          passwordBaru: document.getElementById('up-baru').value,
          konfirmasiPassword: document.getElementById('up-konfirmasi').value,
        });
        endSubmit(form);
        showToast('Kata sandi berhasil diperbarui.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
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
    if (btn.dataset.copyText !== undefined) {
      copyTextToClipboard(btn.dataset.copyText, btn.dataset.copyLabel || 'Kontak');
      return;
    }
    if (btn.id === 'btn-copy-order-msg') {
      const msgEl = document.getElementById('supplier-draft-msg');
      copyTextToClipboard(msgEl?.value || '', 'Pesan Order');
      return;
    }
    if (btn.dataset.orderPemasok) {
      closeModal();
      muatKulakanUntukPemasok(btn.dataset.orderPemasok);
      return;
    }
    if (btn.dataset.modalNav) {
      closeModal();
      setView(btn.dataset.modalNav);
      return;
    }
    if (btn.id === 'btn-confirm-modal-ok') {
      if (typeof activeConfirmHandler === 'function') {
        try {
          activeConfirmHandler();
          closeModal();
          render();
        } catch (err) {
          const box = document.getElementById('confirm-modal-box');
          if (box) showFormError(box, err.message);
          else showToast(err.message, 'danger');
        }
      }
      return;
    }
    if (btn.id === 'btn-hapus-menu') {
      const id = Number(btn.dataset.menuId);
      const m = Store.data.menu.find((x) => Number(x.id) === id);
      if (!m) return;
      showConfirmModal({
        title: 'Hapus Menu',
        message: `Hapus menu "${m.nama}" dari daftar?`,
        confirmLabel: 'Hapus Menu',
        onConfirm: () => {
          Store.hapusMenu(id);
          state.cart = state.cart.filter((c) => Number(c.id) !== id);
          showToast(`Menu "${m.nama}" dihapus.`, 'info');
        },
      });
      return;
    }
    if (btn.id === 'btn-hapus-pemasok-modal') {
      const id = Number(btn.dataset.pemasokId);
      const p = Store.data.pemasok.find((x) => Number(x.id) === id);
      if (!p) return;
      showConfirmModal({
        title: 'Hapus Supplier',
        message: `Hapus supplier "${p.nama}" dari direktori?`,
        confirmLabel: 'Hapus Supplier',
        onConfirm: () => {
          Store.hapusPemasok(id);
          if (Number(state.poPemasokId) === id) {
            state.poPemasokId = Store.data.pemasok[0]?.id || 0;
          }
          showToast(`Supplier "${p.nama}" dihapus.`, 'info');
        },
      });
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

    if (form.id === 'form-koreksi-kas') {
      if (!beginSubmit(form)) return;
      try {
        const res = Store.koreksiEntriKas({
          id: form.dataset.entryId,
          nominal: document.getElementById('kk-nominal').value,
          keterangan: document.getElementById('kk-keterangan').value,
          alasan: document.getElementById('kk-alasan').value,
        });
        endSubmit(form);
        closeModal();
        showToast(`Koreksi tersimpan. Saldo kas: ${formatRp(res.saldoSebelum)} → ${formatRp(res.saldoSesudah)}.`, 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-batal-kas') {
      if (!beginSubmit(form)) return;
      try {
        const res = Store.batalkanEntriKas({
          id: form.dataset.entryId,
          alasan: document.getElementById('bk-alasan').value,
        });
        endSubmit(form);
        closeModal();
        showToast(`Entri berhasil dibatalkan. Saldo kas sekarang ${formatRp(res.saldoSesudah)}.`, 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-koreksi-rugi') {
      if (!beginSubmit(form)) return;
      try {
        Store.koreksiKerugian({
          id: form.dataset.entryId,
          nilai: document.getElementById('kr-nilai').value,
          keterangan: document.getElementById('kr-keterangan').value,
          alasan: document.getElementById('kr-alasan').value,
        });
        endSubmit(form);
        closeModal();
        showToast('Koreksi catatan kerugian tersimpan. Total kerugian & laba/rugi diperbarui.', 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-batal-rugi') {
      if (!beginSubmit(form)) return;
      try {
        const res = Store.batalkanKerugian({
          id: form.dataset.entryId,
          alasan: document.getElementById('br-alasan').value,
        });
        endSubmit(form);
        closeModal();
        const infoStok = res.stokDikembalikan
          ? ` Stok ${res.stokDikembalikan.bahan} dikembalikan ${res.stokDikembalikan.qty} ${res.stokDikembalikan.satuan}.`
          : '';
        showToast(`Catatan kerugian dibatalkan.${infoStok}`, 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-menu-item') {
      try {
        const menuId = form.dataset.menuId ? Number(form.dataset.menuId) : null;
        const payload = {
          nama: document.getElementById('mn-nama').value,
          kategori: document.getElementById('mn-kategori').value,
          harga: document.getElementById('mn-harga').value,
          foto: document.getElementById('mn-foto-url').value,
        };
        if (menuId) {
          const updated = Store.updateMenu(menuId, payload);
          const cartItem = state.cart.find((c) => c.id === updated.id);
          if (cartItem) {
            cartItem.nama = updated.nama;
            cartItem.harga = updated.harga;
          }
          showToast(`Menu "${updated.nama}" berhasil diperbarui.`, 'success');
        } else {
          const added = Store.tambahMenu(payload);
          showToast(`Menu "${added.nama}" berhasil ditambahkan.`, 'success');
        }
        closeModal();
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-catat-kasbon-baru') {
      try {
        const rec = Store.catatKasbonManual({
          namaPelanggan: document.getElementById('kb-nama').value,
          noHp: document.getElementById('kb-hp').value,
          tanggal: document.getElementById('kb-tanggal').value,
          nominal: document.getElementById('kb-nominal').value,
          rincianBarang: document.getElementById('kb-rincian').value,
          catatan: document.getElementById('kb-catatan').value,
        });
        closeModal();
        showToast(`Kasbon baru untuk ${rec.pelanggan} (${formatRp(rec.jumlah)}) berhasil dicatat.`, 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-bayar-tagihan') {
      try {
        const metode = document.getElementById('modal-metode-bayar')?.value || 'tunai';
        const uangBayar =
          form.dataset.uangBayar ?? document.getElementById('modal-uang-bayar')?.value ?? '';
        const terverifikasi = form.dataset.pembayaranTerverifikasi === 'true';
        const trx = Store.prosesPembayaran(
          form.dataset.trxId,
          uangBayar,
          'lunas',
          '',
          metode,
          '',
          {
            pembayaranTerverifikasi: terverifikasi,
            rekeningId: form.dataset.rekeningId || null,
            petugasNama: state.session?.nama || '',
          }
        );
        closeModal();
        showToast(`Pembayaran ${trx.kode} (${getLabelMetodeBayar(trx.metodeBayar)}) lunas! Kembalian: ${formatRp(trx.kembalian)}.`, 'success');
        render();
        showStrukModal(trx.id);
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-tambah-bahan') {
      if (!beginSubmit(form)) return;
      try {
        const item = Store.tambahBahan({
          nama: document.getElementById('tb-nama').value,
          satuan: document.getElementById('tb-satuan').value,
          jumlah: document.getElementById('tb-jumlah').value,
          minStok: document.getElementById('tb-min').value,
          hargaBeli: document.getElementById('tb-harga').value,
          pemakaianPerPorsi: document.getElementById('tb-porsi').value,
        });
        endSubmit(form);
        closeModal();
        showToast(`Bahan "${item.nama}" ditambahkan ke persediaan.`, 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }

    if (form.id === 'form-edit-bahan') {
      if (!beginSubmit(form)) return;
      try {
        const updated = Store.updateBahan(form.dataset.bahanId, {
          nama: document.getElementById('eb-nama').value,
          satuan: document.getElementById('eb-satuan').value,
          minStok: document.getElementById('eb-min').value,
          hargaBeli: document.getElementById('eb-harga').value,
          pemakaianPerPorsi: document.getElementById('eb-porsi').value,
        });
        endSubmit(form);
        closeModal();
        showToast(`Bahan "${updated.nama}" berhasil diperbarui.`, 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }



    if (form.id === 'form-pemakaian-produksi') {
      if (!beginSubmit(form)) return;
      try {
        const s = Store.catatPemakaianProduksi(
          document.getElementById('pp-bahan').value,
          document.getElementById('pp-qty').value,
          document.getElementById('pp-ket').value
        );
        endSubmit(form);
        closeModal();
        showToast(`Pemakaian ${s.nama} dicatat. Sisa stok: ${s.jumlah} ${s.satuan}.`, s.jumlah <= s.minStok ? 'warning' : 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }



    if (form.id === 'form-stock-opname') {
      if (!beginSubmit(form)) return;
      try {
        const s = Store.simpanStockOpname(
          document.getElementById('so-bahan').value,
          document.getElementById('so-fisik').value,
          document.getElementById('so-ket').value
        );
        endSubmit(form);
        closeModal();
        showToast(`Stock opname ${s.nama} disimpan (${s.jumlah} ${s.satuan}).`, 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
      return;
    }



    if (form.id === 'form-batal-pesanan') {
      if (!beginSubmit(form)) return;
      try {
        const jenis = form.querySelector('input[name="jenis-batal"]:checked')?.value || 'sebelum';
        const trx = Store.batalkanPesanan(form.dataset.trxId, {
          sudahDimasak: jenis === 'sesudah',
          alasan: document.getElementById('batal-alasan').value,
        });
        endSubmit(form);
        closeModal();
        showToast(
          trx.stokKembali
            ? `${trx.kode} dibatalkan dan stok bahan dikembalikan.`
            : `${trx.kode} dibatalkan tanpa pengembalian stok.`,
          trx.stokKembali ? 'warning' : 'danger'
        );
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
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
          pic: document.getElementById('pm-pic')?.value || '',
          kontak: document.getElementById('pm-kontak').value,
          jamOperasional: document.getElementById('pm-jam')?.value || '',
          alamat: document.getElementById('pm-alamat').value,
          rating: document.getElementById('pm-rating')?.value || 4.5,
          layananAntar: document.getElementById('pm-antar').value === 'true',
          estimasiKirim: document.getElementById('pm-estimasi').value,
          syaratAntar: document.getElementById('pm-syarat').value,
          catatanKontak: document.getElementById('pm-catatan')?.value || '',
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
        showToast(u.lunas ? `Utang ${u.pelanggan} telah LUNAS.` : `Pembayaran cicilan utang ${u.pelanggan} dicatat.`, 'success');
        render();
      } catch (err) {
        showToast(err.message, 'danger');
      }
      return;
    }

    if (form.id === 'form-akun-item') {
      if (!beginSubmit(form)) return;
      try {
        const ak = Store.simpanAkun({
          id: form.dataset.akunId ? Number(form.dataset.akunId) : null,
          nama: document.getElementById('ak-nama').value,
          role: document.getElementById('ak-role').value,
          username: document.getElementById('ak-username').value,
          jabatan: document.getElementById('ak-jabatan').value,
          aktif: document.getElementById('ak-aktif').checked,
          password: document.getElementById('ak-password')?.value || '',
        });
        endSubmit(form);
        closeModal();
        showToast(`Akun "${ak.nama}" (${getRoleLabel(ak.role)}) berhasil disimpan.`, 'success');
        render();
      } catch (err) {
        endSubmit(form);
        showFormError(form, err.message);
      }
    }
  });
}

// Akun karyawan otomatis keluar di luar jam kerja; Pemilik tidak terkena.
function enforceJamKerja() {
  if (!state.session || state.session.role === 'pemilik') return;
  if (!Store.getSession()) {
    performLogout(`Akses karyawan hanya tersedia pada jam kerja ${Store.LABEL_JAM_KERJA}. Anda telah keluar otomatis.`);
  }
}

function startClock() {
  const elClock = document.getElementById('live-clock');
  const elDate = document.getElementById('topbar-date-text');
  const tick = () => {
    const now = new Date();
    enforceJamKerja();
    if (elClock) {
      elClock.textContent = now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (elDate) {
      elDate.textContent = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  };
  tick();
  setInterval(tick, 15000);
}

function updateDbStatusPill() {
  const pill = document.getElementById('db-status-pill');
  if (!pill) return;
  const st = Store.dbStatus;
  if (st.connected) {
    pill.innerHTML = `<span class="status-dot" style="background:#10b981;"></span><span>${st.syncing ? 'Menyimpan ke D1...' : 'Cloudflare D1 Terhubung'}</span>`;
    pill.title = st.lastSyncedAt ? `Terakhir sinkron: ${formatTanggal(st.lastSyncedAt)}` : 'Database Cloudflare D1 aktif';
  } else {
    pill.innerHTML = `<span class="status-dot" style="background:#f59e0b;"></span><span>Mode Lokal (Offline)</span>`;
    pill.title = st.error || 'Menyimpan data di browser lokal (localStorage)';
  }
}

// ── Boot ──────────────────────────────────────────────────────────────────────
Store.load();
state.session = Store.getSession();
if (state.session) {
  try {
    const savedView = sessionStorage.getItem('kedaiNdrojosActiveView');
    if (savedView && VIEW_META[savedView] && Store.canAccessView(state.session.role, savedView)) {
      state.view = savedView;
    }
  } catch { /* abaikan */ }
}
Store.onDbStatusChange(updateDbStatusPill);
bindLoginEvents();
bindGlobalEvents();
startClock();
updateDbStatusPill();
render();
Store.initRemoteSync().then((updated) => {
  updateDbStatusPill();
  state.session = Store.getSession();
  if (updated || !state.session) render();
});
fetchRealtimeWeather();
setInterval(fetchRealtimeWeather, 15 * 60 * 1000);
// Auto-refresh Antrean Dapur: pesanan "Selesai" disembunyikan otomatis setelah 1 jam.
setInterval(() => {
  if (state.view === 'dapur' && state.session && elModalOverlay.classList.contains('hidden')) {
    render();
  }
}, 30000);
