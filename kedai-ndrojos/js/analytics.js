/**
 * KEDAI NDROJOS — Analitik Keputusan & Visualisasi Pelengkap (Apache ECharts)
 * Dihitung langsung dari Store.data tanpa mengubah renderLineChartSvg bawaan tim.
 */

import { formatRp, normalizeStatusBayar, roundQty } from './store.js?v=20261216a';

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const chartInstances = new Map();
let resizeObserver = null;
let resizeTimer = null;
let windowResizeBound = false;

function computeCrowdData(transaksiList) {
  const validTrx = (transaksiList || []).filter((t) => t.statusDapur !== 'dibatalkan');
  const dayMap = new Map(DAY_ORDER.map((d) => [d, { label: DAY_NAMES[d], count: 0, omzet: 0 }]));
  const hours = [];
  for (let h = 9; h <= 21; h += 1) {
    hours.push({ hour: h, label: `${String(h).padStart(2, '0')}:00`, count: 0, omzet: 0 });
  }
  const hourMap = new Map(hours.map((x) => [x.hour, x]));

  for (const t of validTrx) {
    const dt = new Date(t.tanggal);
    if (Number.isNaN(dt.getTime())) continue;
    const dEntry = dayMap.get(dt.getDay());
    if (dEntry) {
      dEntry.count += 1;
      dEntry.omzet += Number(t.total) || 0;
    }
    const clampedH = Math.max(9, Math.min(21, dt.getHours()));
    const hEntry = hourMap.get(clampedH);
    if (hEntry) {
      hEntry.count += 1;
      hEntry.omzet += Number(t.total) || 0;
    }
  }

  const daily = DAY_ORDER.map((d) => dayMap.get(d));
  const peakDay = daily.reduce((b, c) => (c.count > b.count || (c.count === b.count && c.omzet > b.omzet) ? c : b), daily[0]);
  const peakHour = hours.reduce((b, c) => (c.count > b.count || (c.count === b.count && c.omzet > b.omzet) ? c : b), hours[0]);

  return { totalTransaksi: validTrx.length, daily, hourly: hours, peakDay, peakHour };
}

function computePaymentMix(transaksiList) {
  const validTrx = (transaksiList || []).filter((t) => t.statusDapur !== 'dibatalkan');
  const buckets = {
    tunai: { name: 'Tunai', count: 0, value: 0, color: '#059669' },
    qris: { name: 'QRIS', count: 0, value: 0, color: '#e8472a' },
    transfer: { name: 'Transfer Bank', count: 0, value: 0, color: '#ea580c' },
    piutang: { name: 'Piutang / Belum Bayar', count: 0, value: 0, color: '#d97706' },
  };

  for (const t of validTrx) {
    const status = normalizeStatusBayar(t.statusBayar);
    const metode = String(t.metodeBayar || '').toLowerCase();
    const total = Number(t.total) || 0;

    if (status === 'kasbon' || status === 'belum_bayar' || metode === 'kasbon' || metode === 'belum_bayar') {
      buckets.piutang.count += 1;
      buckets.piutang.value += total;
    } else if (metode === 'qris') {
      buckets.qris.count += 1;
      buckets.qris.value += total;
    } else if (metode === 'transfer') {
      buckets.transfer.count += 1;
      buckets.transfer.value += total;
    } else {
      buckets.tunai.count += 1;
      buckets.tunai.value += total;
    }
  }

  const slices = Object.values(buckets).filter((s) => s.count > 0);
  const totalNominal = slices.reduce((s, x) => s + x.value, 0);
  const dominant = slices.reduce((b, c) => (c.value > (b?.value || 0) ? c : b), slices[0] || null);
  return { slices, totalNominal, totalCount: validTrx.length, dominant };
}

function computeTopAndUnsoldMenus(menuList, transaksiList) {
  const validTrx = (transaksiList || []).filter((t) => t.statusDapur !== 'dibatalkan');
  const sales = new Map();
  for (const t of validTrx) {
    for (const it of t.items || []) {
      const key = Number(it.id) || it.nama;
      const prev = sales.get(key) || { nama: it.nama, qty: 0, omzet: 0 };
      prev.qty += Number(it.qty) || 0;
      prev.omzet += Number(it.subtotal) || 0;
      sales.set(key, prev);
    }
  }
  const soldList = Array.from(sales.values()).sort((a, b) => (b.qty - a.qty) || (b.omzet - a.omzet));
  const topMenu = soldList[0] || null;
  const unsoldCount = Math.max(0, (menuList || []).length - soldList.length);
  return { topMenu, unsoldCount, totalSoldItems: soldList.length };
}

export function buildDecisionBundle(data) {
  const crowd = computeCrowdData(data.transaksi);
  const payment = computePaymentMix(data.transaksi);
  const menuInfo = computeTopAndUnsoldMenus(data.menu, data.transaksi);
  const lowStok = (data.stok || []).filter((s) => roundQty(s.jumlah) <= roundQty(s.minStok));

  const recommendations = [];

  // 1. Stok menipis / habis & prioritas belanja
  if (lowStok.length > 0) {
    const names = lowStok.slice(0, 3).map((s) => `${s.nama} (${s.jumlah}/${s.minStok} ${s.satuan})`).join(', ');
    recommendations.push({
      tag: 'Prioritas Stok',
      tone: 'danger',
      title: `${lowStok.length} bahan menyentuh batas minimum`,
      detail: `Segera lakukan kulakan untuk: ${names}. Gunakan menu Supplier & Pembelian untuk memilih harga termurah.`,
    });
  } else {
    recommendations.push({
      tag: 'Status Stok',
      tone: 'success',
      title: 'Seluruh persediaan bahan dalam batas aman',
      detail: 'Belum ada bahan baku yang menyentuh batas minimum. Pantau mutasi stok secara berkala saat jam ramai.',
    });
  }

  // 2. Produk paling laku & evaluasi menu
  if (menuInfo.topMenu) {
    recommendations.push({
      tag: 'Produk & Menu',
      tone: 'primary',
      title: `Menu terlaris: ${menuInfo.topMenu.nama} (${menuInfo.topMenu.qty} porsi)`,
      detail: `Menyumbang omzet ${formatRp(menuInfo.topMenu.omzet)}. ${menuInfo.unsoldCount > 0 ? `Terdapat ${menuInfo.unsoldCount} menu lain yang belum tercatat terjual dan dapat dipromosikan.` : 'Seluruh menu sudah memiliki catatan penjualan.'}`,
    });
  } else {
    recommendations.push({
      tag: 'Produk & Menu',
      tone: 'info',
      title: 'Belum ada data penjualan menu',
      detail: 'Catat transaksi pertama di Kasir untuk melihat peringkat produk terlaris dan kontribusi omzet.',
    });
  }

  // 3. Pola hari / waktu ramai
  if (crowd.totalTransaksi >= 3 && crowd.peakDay && crowd.peakHour) {
    recommendations.push({
      tag: 'Pola Jam Ramai',
      tone: 'warning',
      title: `Puncak order: ${crowd.peakDay.label} pukul ${crowd.peakHour.label}`,
      detail: `Tercatat ${crowd.peakHour.count} transaksi (${formatRp(crowd.peakHour.omzet)}) pada jam tersebut. Siapkan stok bahan dan staf dapur lebih awal.`,
    });
  } else {
    recommendations.push({
      tag: 'Pola Jam Ramai',
      tone: 'info',
      title: 'Data historis jam ramai masih terbatas',
      detail: `Baru tercatat ${crowd.totalTransaksi} transaksi aktif. Pola hari dan jam paling ramai akan semakin akurat seiring bertambahnya transaksi.`,
    });
  }

  // 4. Komposisi metode bayar
  if (payment.totalNominal > 0 && payment.dominant) {
    const pct = Math.round((payment.dominant.value / payment.totalNominal) * 100);
    recommendations.push({
      tag: 'Metode Bayar',
      tone: 'info',
      title: `${payment.dominant.name} mendominasi ${pct}% nilai transaksi`,
      detail: `Total nilai transaksi tercatat ${formatRp(payment.totalNominal)} dari ${payment.totalCount} order aktif.`,
    });
  }

  return { crowd, payment, menuInfo, recommendations };
}

function handleResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    for (const instance of chartInstances.values()) {
      try { instance.resize(); } catch { /* abaikan */ }
    }
  }, 80);
}

function ensureResizeListeners(el) {
  if (!windowResizeBound) {
    window.addEventListener('resize', handleResize);
    windowResizeBound = true;
  }
  if (!resizeObserver && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize);
  }
  resizeObserver?.observe(el);
}

export function disposeDecisionCharts() {
  for (const instance of chartInstances.values()) {
    try { instance.dispose(); } catch { /* abaikan */ }
  }
  chartInstances.clear();
  if (resizeObserver) {
    try { resizeObserver.disconnect(); } catch { /* abaikan */ }
  }
}

function mountChart(containerId, option, emptyMsg) {
  const el = document.getElementById(containerId);
  if (!el) return;

  if (typeof window.echarts === 'undefined') {
    el.innerHTML = `<div class="echarts-fallback"><strong>Grafik ECharts belum termuat</strong><span>Pastikan koneksi internet aktif untuk memuat Apache ECharts, atau lihat ringkasan angka di atas.</span></div>`;
    return;
  }

  if (!option) {
    el.innerHTML = `<div class="echarts-fallback"><strong>Belum ada data</strong><span>${emptyMsg}</span></div>`;
    return;
  }

  const prev = chartInstances.get(containerId);
  if (prev) {
    try { prev.dispose(); } catch { /* abaikan */ }
  }
  el.innerHTML = '';
  const chart = window.echarts.init(el);
  chart.setOption(option);
  chartInstances.set(containerId, chart);
  ensureResizeListeners(el);
}

export function renderDecisionECharts(bundle, { crowdMode = 'hari' } = {}) {
  const fontFamily = "'Plus Jakarta Sans', system-ui, sans-serif";
  const seriesData = crowdMode === 'jam' ? bundle.crowd.hourly : bundle.crowd.daily;
  const peak = crowdMode === 'jam' ? bundle.crowd.peakHour : bundle.crowd.peakDay;

  mountChart(
    'echarts-bar-keramaian',
    bundle.crowd.totalTransaksi === 0 ? null : {
      textStyle: { fontFamily, color: '#2b1710' },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params) => {
          const idx = params?.[0]?.dataIndex ?? 0;
          const row = seriesData[idx];
          if (!row) return '';
          return `<strong>${row.label}</strong><br/>Transaksi: <strong>${row.count}</strong><br/>Omzet: <strong>${formatRp(row.omzet)}</strong>`;
        },
      },
      grid: { left: 36, right: 14, top: 20, bottom: 28 },
      xAxis: {
        type: 'category',
        data: seriesData.map((d) => d.label),
        axisLine: { lineStyle: { color: '#e8b493' } },
        axisLabel: { color: '#7c5a49', fontSize: 11, interval: crowdMode === 'jam' ? 1 : 0 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#f3d9c8', type: 'dashed' } },
        axisLabel: { color: '#7c5a49', fontSize: 11 },
      },
      series: [{
        name: 'Transaksi',
        type: 'bar',
        barMaxWidth: 28,
        data: seriesData.map((d) => ({
          value: d.count,
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: peak && d.label === peak.label && d.count > 0 ? '#e8472a' : '#f97316',
          },
        })),
      }],
    },
    'Catat transaksi di Kasir untuk melihat pola hari dan jam ramai.'
  );

  mountChart(
    'echarts-donut-bayar',
    bundle.payment.slices.length === 0 ? null : {
      textStyle: { fontFamily, color: '#2b1710' },
      tooltip: {
        trigger: 'item',
        formatter: (p) => `<strong>${p.name}</strong><br/>Nilai: <strong>${formatRp(p.value)}</strong> (${p.percent}%)<br/>Jumlah: ${p.data.count} transaksi`,
      },
      legend: { bottom: 0, textStyle: { color: '#7c5a49', fontSize: 11 } },
      series: [{
        name: 'Metode Bayar',
        type: 'pie',
        radius: ['42%', '70%'],
        center: ['50%', '43%'],
        itemStyle: { borderRadius: 6, borderColor: '#ffffff', borderWidth: 2 },
        label: { show: true, formatter: '{b}\n{d}%', fontSize: 11, color: '#2b1710' },
        data: bundle.payment.slices.map((s) => ({
          name: s.name,
          value: s.value,
          count: s.count,
          itemStyle: { color: s.color },
        })),
      }],
    },
    'Belum ada transaksi untuk menghitung komposisi metode pembayaran.'
  );
}
