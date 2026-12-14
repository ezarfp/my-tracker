let isSaldoHidden = localStorage.getItem('ezar_hide_saldo') === 'true';
let filterJenisKeu = 'ALL';
let filterAkunKeu = 'ALL';
let filterPeriodeKeu = 'ALL';
let searchKeywordKeu = '';
let chartBulananInstance = null;
let chartKategoriInstance = null;

function formatRupiah(num) {
  if (isSaldoHidden) return 'Rp ••••••';
  return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
}

function toggleHideSaldo() {
  isSaldoHidden = !isSaldoHidden;
  localStorage.setItem('ezar_hide_saldo', isSaldoHidden);
  renderKeuangan();
}

function hitungRingkasanSaldo() {
  let tunai = 0, bank = 0, ewallet = 0, brankas = 0;
  const goalMap = {};
  dataGoals.forEach(g => { goalMap[g.id] = 0; });

  dataKeuangan.forEach(tx => {
    const nom = Number(tx.nominal) || 0;
    if (tx.kategori === 'Tabungan') {
      const gId = tx.goal_id && goalMap.hasOwnProperty(tx.goal_id) ? tx.goal_id : (dataGoals[0]?.id || 'goal_1');
      if (tx.jenis === 'Pemasukan') {
        brankas += nom;
        goalMap[gId] = (goalMap[gId] || 0) + nom;
      } else if (tx.jenis === 'Pengeluaran') {
        brankas -= nom;
        goalMap[gId] = (goalMap[gId] || 0) - nom;
      }
      return;
    }

    if (tx.jenis === 'Pemasukan') {
      if (tx.akun === 'Tunai') tunai += nom;
      else if (tx.akun === 'Bank') bank += nom;
      else if (tx.akun === 'E-Wallet') ewallet += nom;
    } else if (tx.jenis === 'Pengeluaran') {
      if (tx.akun === 'Tunai') tunai -= nom;
      else if (tx.akun === 'Bank') bank -= nom;
      else if (tx.akun === 'E-Wallet') ewallet -= nom;
    }
  });

  dataGoals.forEach(g => {
    g.terkumpul = Math.max(0, goalMap[g.id] || 0);
  });

  return { tunai, bank, ewallet, brankas, total: tunai + bank + ewallet };
}

function setFilterKeu(jenis) {
  filterJenisKeu = jenis;
  document.querySelectorAll('.filter-keu-btn').forEach(btn => {
    const active = btn.dataset.filter === jenis;
    btn.className = active
      ? 'filter-keu-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white shadow-sm'
      : 'filter-keu-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
  });
  renderKeuangan();
}

function setFilterAkun(val) {
  filterAkunKeu = val;
  renderKeuangan();
}

function setFilterPeriodeKeu(val) {
  filterPeriodeKeu = val;
  renderKeuangan();
}

function setSearchKeu(val) {
  searchKeywordKeu = (val || '').toLowerCase().trim();
  renderKeuangan();
}

function toggleGoalSelector() {
  const kat = document.getElementById('txKategori')?.value;
  const wrap = document.getElementById('wrapTxGoal');
  if (!wrap) return;
  if (kat === 'Tabungan') {
    wrap.classList.remove('hidden');
    const sel = document.getElementById('txGoalId');
    if (sel) {
      sel.innerHTML = dataGoals.map(g => `<option value="${g.id}">${g.nama}</option>`).join('');
    }
  } else {
    wrap.classList.add('hidden');
  }
}

function openTransaksiModal(defaultJenis = 'Pengeluaran') {
  document.getElementById('txEditId').value = '';
  document.getElementById('txNominal').value = '';
  document.getElementById('txCatatan').value = '';
  document.getElementById('txTanggal').value = getTodayDateStr();
  setJenisTransaksi(defaultJenis);
  toggleGoalSelector();
  document.getElementById('modal-transaksi').classList.remove('hidden');
  refreshIconsSafe();
}

function setJenisTransaksi(jenis) {
  document.getElementById('txJenis').value = jenis;
  const btns = {
    Pengeluaran: document.getElementById('tabTxPengeluaran'),
    Pemasukan: document.getElementById('tabTxPemasukan'),
    Transfer: document.getElementById('tabTxTransfer')
  };

  Object.keys(btns).forEach(k => {
    if (!btns[k]) return;
    if (k === jenis) {
      const color = k === 'Pengeluaran' ? 'border-rose-500 text-rose-500 bg-rose-500/10'
        : k === 'Pemasukan' ? 'border-emerald-500 text-emerald-500 bg-emerald-500/10'
          : 'border-indigo-500 text-indigo-500 bg-indigo-500/10';
      btns[k].className = `flex-1 py-2.5 rounded-xl border-2 text-xs font-extrabold ${color}`;
    } else {
      btns[k].className = 'flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500';
    }
  });

  const normalWrap = document.getElementById('wrapAkunNormal');
  const transWrap = document.getElementById('wrapAkunTransfer');
  if (jenis === 'Transfer') {
    normalWrap.classList.add('hidden');
    transWrap.classList.remove('hidden');
    document.getElementById('wrapTxGoal')?.classList.add('hidden');
  } else {
    normalWrap.classList.remove('hidden');
    transWrap.classList.add('hidden');
    toggleGoalSelector();
  }
}

function simpanTransaksi(e) {
  e.preventDefault();
  const jenis = document.getElementById('txJenis').value;
  const nominal = parseRibuan(document.getElementById('txNominal').value);
  const tanggal = normalizeDateStr(document.getElementById('txTanggal').value);
  const catatan = document.getElementById('txCatatan').value.trim();

  if (nominal <= 0) {
    showToast('Nominal harus lebih dari 0.');
    return;
  }

  if (jenis === 'Transfer') {
    const dari = document.getElementById('txDariAkun').value;
    const ke = document.getElementById('txKeAkun').value;
    if (dari === ke) {
      showToast('Akun asal dan tujuan tidak boleh sama.');
      return;
    }
    const baseId = Date.now();
    dataKeuangan.unshift(
      {
        id: 'tx_' + baseId + '_out',
        tanggal,
        jenis: 'Pengeluaran',
        akun: dari,
        kategori: 'Transfer Keluar',
        nominal,
        catatan: catatan || `Transfer ke ${ke}`,
        goal_id: '',
        isSynced: false
      },
      {
        id: 'tx_' + (baseId + 1) + '_in',
        tanggal,
        jenis: 'Pemasukan',
        akun: ke,
        kategori: 'Transfer Masuk',
        nominal,
        catatan: catatan || `Transfer dari ${dari}`,
        goal_id: '',
        isSynced: false
      }
    );
  } else {
    const akun = document.getElementById('txAkun').value;
    const kategori = document.getElementById('txKategori').value;
    const goalId = kategori === 'Tabungan' ? (document.getElementById('txGoalId')?.value || dataGoals[0]?.id || 'goal_1') : '';
    dataKeuangan.unshift({
      id: 'tx_' + Date.now(),
      tanggal,
      jenis,
      akun,
      kategori,
      nominal,
      catatan: catatan || kategori,
      goal_id: goalId,
      isSynced: false
    });
  }

  saveLocal();
  renderAll();
  closeModal('modal-transaksi');
  showToast('Transaksi berhasil disimpan!');
}

function jalankanQuickCommand(e) {
  e.preventDefault();
  const input = document.getElementById('quickCmdInput');
  const raw = (input.value || '').trim();
  if (!raw) return;

  const lower = raw.toLowerCase();
  let nominal = 0;
  const rbMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k)\b/);
  const jtMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(jt|juta|m)\b/);
  const numMatch = lower.replace(/\./g, '').match(/\b(\d{3,})\b/);

  if (jtMatch) {
    nominal = Math.round(parseFloat(jtMatch[1].replace(',', '.')) * 1000000);
  } else if (rbMatch) {
    nominal = Math.round(parseFloat(rbMatch[1].replace(',', '.')) * 1000);
  } else if (numMatch) {
    nominal = parseInt(numMatch[1], 10);
  }

  if (nominal <= 0) {
    showToast('Format nominal tidak terbaca. Contoh: makan 15rb tunai');
    return;
  }

  let akun = 'Tunai';
  if (lower.includes('bank') || lower.includes('bca') || lower.includes('bri') || lower.includes('mandiri') || lower.includes('bni') || lower.includes('seabank')) akun = 'Bank';
  else if (lower.includes('dana') || lower.includes('ovo') || lower.includes('gopay') || lower.includes('shopeepay') || lower.includes('qris') || lower.includes('ewallet')) akun = 'E-Wallet';

  const isMasuk = lower.includes('saku') || lower.includes('gaji') || lower.includes('masuk') || lower.includes('dapat') || lower.includes('bonus') || lower.includes('transfer masuk');
  const jenis = isMasuk ? 'Pemasukan' : 'Pengeluaran';

  let kategori = isMasuk ? 'Uang Saku / Pemasukan' : 'Lainnya';
  if (!isMasuk) {
    if (lower.includes('makan') || lower.includes('minum') || lower.includes('kopi') || lower.includes('geprek') || lower.includes('nasi') || lower.includes('sarapan')) kategori = 'Makan & Minum';
    else if (lower.includes('bensin') || lower.includes('pertalite') || lower.includes('pertamax') || lower.includes('ojek') || lower.includes('grab') || lower.includes('gojek') || lower.includes('parkir')) kategori = 'Transport / Bensin';
    else if (lower.includes('print') || lower.includes('buku') || lower.includes('kuliah') || lower.includes('kampus') || lower.includes('praktikum')) kategori = 'Kuliah & Akademik';
    else if (lower.includes('jajan') || lower.includes('nonton') || lower.includes('game') || lower.includes('topup')) kategori = 'Jajan / Hiburan';
    else if (lower.includes('tabung') || lower.includes('brankas')) kategori = 'Tabungan';
  }

  dataKeuangan.unshift({
    id: 'tx_' + Date.now(),
    tanggal: getTodayDateStr(),
    jenis,
    akun,
    kategori,
    nominal,
    catatan: raw,
    goal_id: kategori === 'Tabungan' ? (dataGoals[0]?.id || 'goal_1') : '',
    isSynced: false
  });

  input.value = '';
  saveLocal();
  renderAll();
  showToast(`Tercatat: ${jenis} ${formatRupiah(nominal)} (${akun})`);
}

function hapusTransaksi(id) {
  if (!confirm('Hapus transaksi ini?')) return;
  dataKeuangan = dataKeuangan.filter(tx => tx.id !== id);
  saveLocal();
  renderAll();
  showToast('Transaksi dihapus.');
}

// ==========================================
// MULTI-TARGET BRANKAS TABUNGAN (GOALS)
// ==========================================
function openGoalModal() {
  document.getElementById('goalNamaInput').value = '';
  document.getElementById('goalTargetInput').value = '';
  document.getElementById('modal-goal').classList.remove('hidden');
  refreshIconsSafe();
}

function simpanGoal(e) {
  e.preventDefault();
  const nama = document.getElementById('goalNamaInput').value.trim();
  const target = parseRibuan(document.getElementById('goalTargetInput').value);
  if (!nama || target <= 0) {
    showToast('Nama dan nominal target wajib diisi.');
    return;
  }
  dataGoals.push({
    id: 'goal_' + Date.now(),
    nama,
    target,
    terkumpul: 0,
    isSynced: false
  });
  saveLocal();
  renderKeuangan();
  closeModal('modal-goal');
  showToast(`Target tabungan "${nama}" ditambahkan!`);
}

function hapusGoal(id) {
  if (dataGoals.length <= 1) {
    showToast('Minimal harus ada 1 target tabungan.');
    return;
  }
  if (!confirm('Hapus target tabungan ini?')) return;
  dataGoals = dataGoals.filter(g => g.id !== id);
  saveLocal();
  renderKeuangan();
  showToast('Target tabungan dihapus.');
}

function simpanBudgetBulanan(e) {
  e.preventDefault();
  const val = parseRibuan(document.getElementById('inputBudgetBulanan').value);
  if (val > 0) {
    budgetBulanan = val;
    localStorage.setItem('ezar_budget_bulanan', budgetBulanan);
    renderKeuangan();
    showToast('Target budget bulanan diperbarui!');
  }
}

// ==========================================
// TAGIHAN RUTIN (RECURRING BILLS) & BANNER H-3
// ==========================================
function openTagihanModal() {
  document.getElementById('tghNama').value = '';
  document.getElementById('tghNominal').value = '';
  document.getElementById('tghTempo').value = getTodayDateStr();
  document.getElementById('modal-tagihan').classList.remove('hidden');
  refreshIconsSafe();
}

function simpanTagihan(e) {
  e.preventDefault();
  const nom = parseRibuan(document.getElementById('tghNominal').value);
  if (nom <= 0) {
    showToast('Nominal tagihan harus lebih dari 0.');
    return;
  }
  dataTagihan.push({
    id: 'tgh_' + Date.now(),
    nama: document.getElementById('tghNama').value.trim(),
    nominal: nom,
    siklus: Number(document.getElementById('tghSiklus').value) || 30,
    akun: document.getElementById('tghAkun').value,
    kategori: document.getElementById('tghKategori').value,
    jatuh_tempo: normalizeDateStr(document.getElementById('tghTempo').value),
    isSynced: false
  });
  saveLocal();
  renderKeuangan();
  closeModal('modal-tagihan');
  showToast('Tagihan rutin ditambahkan!');
}

function bayarTagihan(id) {
  const tgh = dataTagihan.find(t => t.id === id);
  if (!tgh) return;

  dataKeuangan.unshift({
    id: 'tx_' + Date.now(),
    tanggal: getTodayDateStr(),
    jenis: 'Pengeluaran',
    akun: tgh.akun,
    kategori: tgh.kategori || 'Lainnya',
    nominal: Number(tgh.nominal) || 0,
    catatan: `Bayar Tagihan: ${tgh.nama}`,
    goal_id: '',
    isSynced: false
  });

  const nextDate = new Date(normalizeDateStr(tgh.jatuh_tempo) + 'T00:00:00');
  nextDate.setDate(nextDate.getDate() + (Number(tgh.siklus) || 30));
  tgh.jatuh_tempo = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
  tgh.isSynced = false;

  saveLocal();
  renderAll();
  showToast(`Tagihan "${tgh.nama}" dibayar & jadwal dimajukan!`);
}

function hapusTagihan(id) {
  if (!confirm('Hapus tagihan rutin ini?')) return;
  dataTagihan = dataTagihan.filter(t => t.id !== id);
  saveLocal();
  renderKeuangan();
}

function renderBannerTagihanHome() {
  const box = document.getElementById('homeBillAlertBox');
  if (!box) return;
  const today = new Date(getTodayDateStr() + 'T00:00:00');

  const urgent = dataTagihan.filter(t => {
    const tempo = new Date(normalizeDateStr(t.jatuh_tempo) + 'T00:00:00');
    const diff = Math.ceil((tempo - today) / (1000 * 60 * 60 * 24));
    return diff <= 3;
  });

  if (urgent.length === 0) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  box.classList.remove('hidden');
  box.innerHTML = urgent.map(t => {
    const tempo = new Date(normalizeDateStr(t.jatuh_tempo) + 'T00:00:00');
    const diff = Math.ceil((tempo - today) / (1000 * 60 * 60 * 24));
    const statusText = diff < 0 ? `Terlambat ${Math.abs(diff)} hari` : diff === 0 ? 'Jatuh tempo HARI INI' : `Jatuh tempo ${diff} hari lagi`;
    return `
      <div class="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">Pengingat Tagihan • ${statusText}</p>
          <p class="text-xs font-extrabold truncate">${t.nama} (${formatRupiah(t.nominal)})</p>
        </div>
        <button onclick="bayarTagihan('${t.id}')" class="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-[11px] font-extrabold shrink-0">Bayar</button>
      </div>
    `;
  }).join('');
}

// ==========================================
// SPLIT BILL & PIUTANG
// ==========================================
function openPiutangModal() {
  document.getElementById('ptgNama').value = '';
  document.getElementById('ptgNominal').value = '';
  document.getElementById('ptgKet').value = '';
  document.getElementById('modal-piutang').classList.remove('hidden');
  refreshIconsSafe();
}

function simpanPiutang(e) {
  e.preventDefault();
  const nom = parseRibuan(document.getElementById('ptgNominal').value);
  if (nom <= 0) {
    showToast('Nominal harus lebih dari 0.');
    return;
  }
  dataPiutang.unshift({
    id: 'ptg_' + Date.now(),
    tipe: document.getElementById('ptgTipe').value,
    nama: document.getElementById('ptgNama').value.trim(),
    nominal: nom,
    keterangan: document.getElementById('ptgKet').value.trim(),
    lunas: false
  });
  saveLocal();
  renderKeuangan();
  closeModal('modal-piutang');
  showToast('Catatan piutang/hutang disimpan!');
}

function toggleLunasPiutang(id) {
  const item = dataPiutang.find(p => p.id === id);
  if (!item) return;
  item.lunas = !item.lunas;
  saveLocal();
  renderKeuangan();
}

function hapusPiutang(id) {
  dataPiutang = dataPiutang.filter(p => p.id !== id);
  saveLocal();
  renderKeuangan();
}

// ==========================================
// EKSPOR CSV / EXCEL KEUANGAN
// ==========================================
function exportKeuanganCSV() {
  if (dataKeuangan.length === 0) {
    showToast('Belum ada data transaksi untuk diekspor.');
    return;
  }
  const headers = ['Tanggal', 'Jenis', 'Akun', 'Kategori', 'Nominal', 'Catatan'];
  const rows = dataKeuangan.map(tx => [
    normalizeDateStr(tx.tanggal),
    tx.jenis,
    tx.akun,
    `"${String(tx.kategori || '').replace(/"/g, '""')}"`,
    Number(tx.nominal) || 0,
    `"${String(tx.catatan || '').replace(/"/g, '""')}"`
  ].join(','));

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Laporan_Keuangan_Ezar_${getTodayDateStr()}.csv`;
  a.click();
  showToast('Laporan CSV / Excel berhasil diunduh!');
}

// ==========================================
// RENDER UTAMA KEUANGAN & CHARTS
// ==========================================
function renderKeuangan() {
  const s = hitungRingkasanSaldo();
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  setTxt('totalSaldoAktif', formatRupiah(s.total));
  setTxt('saldoBrankas', formatRupiah(s.brankas));
  setTxt('saldoTunai', formatRupiah(s.tunai));
  setTxt('saldoBank', formatRupiah(s.bank));
  setTxt('saldoEwallet', formatRupiah(s.ewallet));

  // Multi-Target Brankas List
  const goalsContainer = document.getElementById('goalsListContainer');
  if (goalsContainer) {
    goalsContainer.innerHTML = dataGoals.map(g => {
      const pct = g.target > 0 ? Math.min(100, Math.round((g.terkumpul / g.target) * 100)) : 0;
      return `
        <div class="p-3 rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <h4 class="font-extrabold text-xs truncate">${g.nama}</h4>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-[10px] font-black text-amber-500">${pct}%</span>
              ${dataGoals.length > 1 ? `<button onclick="hapusGoal('${g.id}')" class="text-[10px] font-bold text-rose-500">Hapus</button>` : ''}
            </div>
          </div>
          <p class="text-[11px] text-slate-400">${formatRupiah(g.terkumpul)} / ${formatRupiah(g.target)}</p>
          <div class="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
            <div class="bg-amber-500 h-2 rounded-full transition-all" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Budget Bulanan & Daily Safe Allowance
  const todayStr = getTodayDateStr();
  const currentMonth = todayStr.slice(0, 7);
  let spentThisMonth = 0;
  let spentToday = 0;

  dataKeuangan.forEach(tx => {
    if (tx.jenis !== 'Pengeluaran') return;
    if (tx.kategori === 'Transfer Keluar' || tx.kategori === 'Tabungan') return;
    const tgl = normalizeDateStr(tx.tanggal);
    if (tgl.startsWith(currentMonth)) spentThisMonth += Number(tx.nominal) || 0;
    if (tgl === todayStr) spentToday += Number(tx.nominal) || 0;
  });

  const budgetPct = budgetBulanan > 0 ? Math.min(100, Math.round((spentThisMonth / budgetBulanan) * 100)) : 0;
  setTxt('budgetSummaryText', `${formatRupiah(spentThisMonth)} / ${formatRupiah(budgetBulanan)}`);
  const bar = document.getElementById('budgetProgressBar');
  if (bar) {
    bar.style.width = `${budgetPct}%`;
    bar.className = `h-2.5 rounded-full transition-all ${budgetPct >= 90 ? 'bg-rose-500' : budgetPct >= 70 ? 'bg-amber-500' : 'bg-indigo-600'}`;
  }

  const [y, m, d] = todayStr.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const remainingDays = Math.max(1, daysInMonth - d + 1);
  const remainingBudget = Math.max(0, budgetBulanan - spentThisMonth);
  const safeDaily = Math.floor(remainingBudget / remainingDays);

  setTxt('dailySpentInfoText', `Terpakai hari ini: ${formatRupiah(spentToday)}`);
  setTxt('dailySafeAllowanceText', `${formatRupiah(safeDaily)} / hari`);

  renderBannerTagihanHome();

  // Render Tagihan Rutin
  const tghList = document.getElementById('tagihanList');
  if (tghList) {
    tghList.innerHTML = dataTagihan.length === 0
      ? '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">Belum ada tagihan rutin tercatat.</p>'
      : dataTagihan.map(t => `
        <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h4 class="font-extrabold text-xs truncate">${t.nama}</h4>
            <p class="text-[11px] text-slate-400 mt-0.5">${formatRupiah(t.nominal)} • ${t.akun} • Tempo: ${formatDisplayDate(t.jatuh_tempo)}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button onclick="bayarTagihan('${t.id}')" class="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold">Bayar</button>
            <button onclick="hapusTagihan('${t.id}')" class="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </div>
        </div>
      `).join('');
  }

  // Render Piutang
  const ptgList = document.getElementById('piutangList');
  if (ptgList) {
    ptgList.innerHTML = dataPiutang.length === 0
      ? '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">Tidak ada catatan split bill / piutang.</p>'
      : dataPiutang.map(p => `
        <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 ${p.lunas ? 'opacity-60' : ''}">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] font-black px-2 py-0.5 rounded-md ${p.tipe === 'Piutang' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-rose-500/15 text-rose-500'}">${p.tipe}</span>
              <h4 class="font-extrabold text-xs truncate ${p.lunas ? 'line-through' : ''}">${p.nama}</h4>
            </div>
            <p class="text-[11px] text-slate-400 mt-0.5">${formatRupiah(p.nominal)} ${p.keterangan ? '• ' + p.keterangan : ''}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button onclick="toggleLunasPiutang('${p.id}')" class="px-2.5 py-1 rounded-xl text-[10px] font-extrabold ${p.lunas ? 'bg-slate-200 dark:bg-slate-800 text-slate-500' : 'bg-indigo-500/10 text-indigo-600'}">${p.lunas ? 'Lunas' : 'Tandai Lunas'}</button>
            <button onclick="hapusPiutang('${p.id}')" class="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </div>
        </div>
      `).join('');
  }

  // Filter & Search Riwayat Transaksi
  const prevMonthDate = new Date(y, m - 2, 1);
  const prevMonthStr = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const filtered = dataKeuangan.filter(tx => {
    if (filterJenisKeu !== 'ALL' && tx.jenis !== filterJenisKeu) return false;
    if (filterAkunKeu !== 'ALL' && tx.akun !== filterAkunKeu) return false;
    const tgl = normalizeDateStr(tx.tanggal);
    if (filterPeriodeKeu === 'THIS_MONTH' && !tgl.startsWith(currentMonth)) return false;
    if (filterPeriodeKeu === 'LAST_MONTH' && !tgl.startsWith(prevMonthStr)) return false;
    if (searchKeywordKeu) {
      const hay = `${tx.catatan || ''} ${tx.kategori || ''} ${tx.akun || ''}`.toLowerCase();
      if (!hay.includes(searchKeywordKeu)) return false;
    }
    return true;
  });

  const txList = document.getElementById('transaksiList');
  if (txList) {
    txList.innerHTML = filtered.length === 0
      ? '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center">Belum ada transaksi yang sesuai filter.</p>'
      : filtered.map(tx => {
        const isMasuk = tx.jenis === 'Pemasukan';
        return `
          <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">${tx.akun}</span>
                <span class="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 truncate">${tx.kategori}</span>
              </div>
              <h4 class="font-extrabold text-xs truncate mt-1">${tx.catatan || tx.kategori}</h4>
              <p class="text-[10px] text-slate-400 mt-0.5">${formatDisplayDate(tx.tanggal)}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-xs font-black ${isMasuk ? 'text-emerald-500' : 'text-rose-500'}">${isMasuk ? '+' : '-'}${formatRupiah(tx.nominal)}</span>
              <button onclick="hapusTransaksi('${tx.id}')" class="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </div>
          </div>
        `;
      }).join('');
  }

  refreshIconsSafe();
}

function renderChartsKeuangan() {
  const ctxBulan = document.getElementById('chartBulanan');
  const ctxKat = document.getElementById('chartKategori');
  if (!ctxBulan || !ctxKat || typeof Chart === 'undefined') return;

  const isDark = document.documentElement.classList.contains('dark');
  const textColor = isDark ? '#94a3b8' : '#64748b';

  const monthlyMap = {};
  const katMap = {};

  dataKeuangan.forEach(tx => {
    if (tx.kategori === 'Transfer Keluar' || tx.kategori === 'Transfer Masuk') return;
    const bln = normalizeDateStr(tx.tanggal).slice(0, 7);
    if (!monthlyMap[bln]) monthlyMap[bln] = { in: 0, out: 0 };
    const nom = Number(tx.nominal) || 0;
    if (tx.jenis === 'Pemasukan') monthlyMap[bln].in += nom;
    else {
      monthlyMap[bln].out += nom;
      katMap[tx.kategori] = (katMap[tx.kategori] || 0) + nom;
    }
  });

  const sortedMonths = Object.keys(monthlyMap).sort().slice(-6);
  if (chartBulananInstance) chartBulananInstance.destroy();
  chartBulananInstance = new Chart(ctxBulan, {
    type: 'bar',
    data: {
      labels: sortedMonths.length ? sortedMonths : ['Belum ada data'],
      datasets: [
        { label: 'Pemasukan', data: sortedMonths.map(m => monthlyMap[m].in), backgroundColor: '#10b981', borderRadius: 6 },
        { label: 'Pengeluaran', data: sortedMonths.map(m => monthlyMap[m].out), backgroundColor: '#f43f5e', borderRadius: 6 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor, font: { size: 10, weight: 'bold' } } } },
      scales: {
        x: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { color: textColor, font: { size: 10 } }, grid: { color: isDark ? '#1e293b' : '#f1f5f9' } }
      }
    }
  });

  const katLabels = Object.keys(katMap);
  if (chartKategoriInstance) chartKategoriInstance.destroy();
  chartKategoriInstance = new Chart(ctxKat, {
    type: 'doughnut',
    data: {
      labels: katLabels.length ? katLabels : ['Kosong'],
      datasets: [{
        data: katLabels.length ? katLabels.map(k => katMap[k]) : [1],
        backgroundColor: ['#4f46e5', '#f43f5e', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#64748b'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'right', labels: { color: textColor, font: { size: 10, weight: 'bold' } } } }
    }
  });
}