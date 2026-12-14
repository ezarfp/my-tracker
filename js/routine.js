function openRutinitasModal() {
  document.getElementById('rutinNama').value = '';
  document.getElementById('rutinSiklus').value = '7';
  document.getElementById('rutinMulai').value = getTodayDateStr();
  document.getElementById('rutinCatatan').value = '';
  document.getElementById('modal-rutinitas').classList.remove('hidden');
  refreshIconsSafe();
}

function simpanRutinitas(e) {
  e.preventDefault();
  dataRutinitas.push({
    id: 'rtn_' + Date.now(),
    nama: document.getElementById('rutinNama').value.trim(),
    siklus: Number(document.getElementById('rutinSiklus').value) || 7,
    mulai: normalizeDateStr(document.getElementById('rutinMulai').value),
    catatan: document.getElementById('rutinCatatan').value.trim(),
    streak: 0,
    isSynced: false
  });
  saveLocal();
  renderRutinitas();
  closeModal('modal-rutinitas');
  showToast('Rutinitas baru disimpan!');
}

function selesaikanRutinitas(id) {
  const item = dataRutinitas.find(r => r.id === id);
  if (!item) return;

  item.streak = (Number(item.streak) || 0) + 1;
  const nextDate = new Date(getTodayDateStr() + 'T00:00:00');
  nextDate.setDate(nextDate.getDate() + (Number(item.siklus) || 7));
  item.mulai = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
  item.isSynced = false;

  if (typeof confetti === 'function') {
    confetti({ particleCount: 35, spread: 50, origin: { y: 0.75 } });
  }
  saveLocal();
  renderRutinitas();
  showToast(`Mantap! Streak "${item.nama}": ${item.streak}x`);
}

function hapusRutinitas(id) {
  if (!confirm('Hapus rutinitas ini?')) return;
  dataRutinitas = dataRutinitas.filter(r => r.id !== id);
  saveLocal();
  renderRutinitas();
}

function renderRutinitas() {
  const list = document.getElementById('rutinitasList');
  if (!list) return;
  const today = new Date(getTodayDateStr() + 'T00:00:00');

  if (dataRutinitas.length === 0) {
    list.innerHTML = '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">Belum ada rutinitas terjadwal (misal: ganti oli, olahraga, review koding).</p>';
    return;
  }

  const sorted = [...dataRutinitas].sort((a, b) => normalizeDateStr(a.mulai).localeCompare(normalizeDateStr(b.mulai)));
  list.innerHTML = sorted.map(r => {
    const target = new Date(normalizeDateStr(r.mulai) + 'T00:00:00');
    const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
    const dueLabel = diff < 0 ? `Terlewat ${Math.abs(diff)}h` : diff === 0 ? 'Hari Ini' : `${diff}h lagi`;
    const dueColor = diff <= 0 ? 'bg-orange-500/15 text-orange-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-500';
    return `
      <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-black px-2 py-0.5 rounded-md ${dueColor}">${dueLabel}</span>
            <span class="text-[10px] font-bold text-indigo-600">🔥 ${r.streak || 0}x</span>
          </div>
          <h4 class="font-extrabold text-xs truncate mt-1">${r.nama}</h4>
          <p class="text-[10px] text-slate-400">Siklus ${r.siklus} hari ${r.catatan ? '• ' + r.catatan : ''}</p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button onclick="selesaikanRutinitas('${r.id}')" class="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold">Done</button>
          <button onclick="hapusRutinitas('${r.id}')" class="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
        </div>
      </div>
    `;
  }).join('');
}

function renderWeeklyReview() {
  const today = new Date(getTodayDateStr() + 'T00:00:00');
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  const minStr = `${sevenDaysAgo.getFullYear()}-${String(sevenDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;

  let netCash = 0;
  dataKeuangan.forEach(tx => {
    if (tx.kategori === 'Transfer Keluar' || tx.kategori === 'Transfer Masuk') return;
    const tgl = normalizeDateStr(tx.tanggal);
    if (tgl >= minStr) {
      const nom = Number(tx.nominal) || 0;
      netCash += tx.jenis === 'Pemasukan' ? nom : -nom;
    }
  });

  const cashEl = document.getElementById('weeklyNetCash');
  if (cashEl) {
    const sign = netCash >= 0 ? '+' : '-';
    cashEl.textContent = `${sign}${formatRupiah(Math.abs(netCash))}`;
    cashEl.className = `text-xs font-black mt-0.5 ${netCash >= 0 ? 'text-emerald-500' : 'text-rose-500'}`;
  }

  const totalTgs = dataTugas.length;
  const doneTgs = dataTugas.filter(t => t.status === 'Selesai').length;
  const taskEl = document.getElementById('weeklyTaskRatio');
  if (taskEl) taskEl.textContent = `${doneTgs}/${totalTgs} Selesai`;

  let totalHadir = 0, totalPertemuan = 0;
  dataJadwal.forEach(j => {
    totalHadir += Number(j.hadir) || 0;
    totalPertemuan += Number(j.total_pertemuan) || 16;
  });
  const attendPct = totalPertemuan > 0 ? Math.round((totalHadir / totalPertemuan) * 100) : 0;
  const attendEl = document.getElementById('weeklyAttendRatio');
  if (attendEl) attendEl.textContent = `${attendPct}% Hadir`;
}

// ==========================================
// POMODORO TIMER & SESSION LOGGER
// ==========================================
let pomoSeconds = 25 * 60;
let pomoInterval = null;

function getPomoStats() {
  const today = getTodayDateStr();
  const saved = JSON.parse(localStorage.getItem('ezar_pomo_stats') || 'null');
  if (saved && saved.date === today) return saved;
  return { date: today, sessions: 0 };
}

function updatePomoStatsUI() {
  const stats = getPomoStats();
  const el = document.getElementById('pomoSessionCount');
  if (el) {
    el.textContent = `${stats.sessions} Sesi Hari Ini (${stats.sessions * 25} Menit)`;
  }
}

function updatePomodoroDisplay() {
  const m = String(Math.floor(pomoSeconds / 60)).padStart(2, '0');
  const s = String(pomoSeconds % 60).padStart(2, '0');
  const el = document.getElementById('pomoTimerDisplay');
  if (el) el.textContent = `${m}:${s}`;
}

function startPomodoro() {
  if (pomoInterval) return;
  pomoInterval = setInterval(() => {
    if (pomoSeconds > 0) {
      pomoSeconds--;
      updatePomodoroDisplay();
    } else {
      clearInterval(pomoInterval);
      pomoInterval = null;
      pomoSeconds = 25 * 60;
      updatePomodoroDisplay();

      const stats = getPomoStats();
      stats.sessions += 1;
      localStorage.setItem('ezar_pomo_stats', JSON.stringify(stats));
      updatePomoStatsUI();

      if (typeof confetti === 'function') {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      }
      showToast('Sesi Fokus 25 menit selesai! 1 Sesi tercatat.');
    }
  }, 1000);
}

function pausePomodoro() {
  if (pomoInterval) {
    clearInterval(pomoInterval);
    pomoInterval = null;
  }
}

function resetPomodoro() {
  pausePomodoro();
  pomoSeconds = 25 * 60;
  updatePomodoroDisplay();
}

// ==========================================
// CLOUD SCRATCHPAD (CATATAN CEPAT)
// ==========================================
function simpanCatatanFokus() {
  const box = document.getElementById('focusNotesInput');
  if (!box) return;
  focusNoteMeta.isi = box.value;
  focusNoteMeta.updatedAt = new Date().toISOString();
  focusNoteMeta.isSynced = false;
  saveLocal();
}

function salinCatatanFokus() {
  const box = document.getElementById('focusNotesInput');
  if (!box || !box.value) return;
  navigator.clipboard.writeText(box.value);
  showToast('Catatan disalin ke clipboard!');
}

function hapusCatatanFokus() {
  if (!confirm('Bersihkan isi catatan cepat?')) return;
  const box = document.getElementById('focusNotesInput');
  if (box) box.value = '';
  focusNoteMeta.isi = '';
  focusNoteMeta.updatedAt = new Date().toISOString();
  focusNoteMeta.isSynced = false;
  saveLocal();
  showToast('Catatan dibersihkan.');
}