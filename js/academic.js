const HARI_ORDER = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
let selectedHariJadwal = HARI_ORDER[new Date().getDay()] === 'Minggu' ? 'Senin' : HARI_ORDER[new Date().getDay()];
let selectedSemesterFilter = 'ALL';

function timeToMinutes(tStr) {
  const [h, m] = normalizeTimeStr(tStr).split(':').map(Number);
  return h * 60 + m;
}

function getLiveClassStatus(hariJadwal, mulai, selesai) {
  const todayName = HARI_ORDER[new Date().getDay()];
  if (hariJadwal !== todayName) return null;

  const nowMin = timeToMinutes(getCurrentTimeStr());
  const startMin = timeToMinutes(mulai);
  const endMin = timeToMinutes(selesai);

  if (nowMin >= startMin && nowMin <= endMin) {
    const sisa = endMin - nowMin;
    return { label: `Sedang Berlangsung • Sisa ${sisa} mnt`, cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' };
  }
  if (nowMin < startMin && startMin - nowMin <= 45) {
    return { label: `Mulai dalam ${startMin - nowMin} menit`, cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' };
  }
  return null;
}

// ==========================================
// JADWAL KULIAH & DETEKTOR BENTROK
// ==========================================
function setHariJadwal(hari) {
  selectedHariJadwal = hari;
  document.querySelectorAll('.hari-btn').forEach(btn => {
    const active = btn.dataset.hari === hari;
    btn.className = active
      ? 'hari-btn px-3.5 py-2 rounded-2xl text-xs font-extrabold bg-indigo-600 text-white shadow-sm shrink-0'
      : 'hari-btn px-3.5 py-2 rounded-2xl text-xs font-bold bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 shrink-0';
  });
  renderJadwal();
}

function openJadwalModal() {
  document.getElementById('jdwHari').value = selectedHariJadwal;
  document.getElementById('jdwKode').value = '';
  document.getElementById('jdwMatkul').value = '';
  document.getElementById('jdwDosen').value = '';
  document.getElementById('jdwRuangan').value = '';
  document.getElementById('modal-jadwal').classList.remove('hidden');
  refreshIconsSafe();
}

function simpanJadwal(e) {
  e.preventDefault();
  const hari = document.getElementById('jdwHari').value;
  const mulai = normalizeTimeStr(document.getElementById('jdwMulai').value);
  const selesai = normalizeTimeStr(document.getElementById('jdwSelesai').value);

  const newStart = timeToMinutes(mulai);
  const newEnd = timeToMinutes(selesai);
  if (newEnd <= newStart) {
    showToast('Jam selesai harus lebih akhir dari jam mulai.');
    return;
  }

  const bentrok = dataJadwal.find(j => {
    if (j.hari !== hari) return false;
    const s = timeToMinutes(j.mulai);
    const eMin = timeToMinutes(j.selesai);
    return newStart < eMin && newEnd > s;
  });

  if (bentrok) {
    if (!confirm(`⚠️ Jadwal ini bentrok dengan "${bentrok.matkul}" (${bentrok.mulai} - ${bentrok.selesai}) di hari ${hari}. Tetap simpan?`)) {
      return;
    }
  }

  dataJadwal.push({
    id: 'jdw_' + Date.now(),
    hari,
    kode: document.getElementById('jdwKode').value.trim().toUpperCase(),
    matkul: document.getElementById('jdwMatkul').value.trim(),
    dosen: document.getElementById('jdwDosen').value.trim().toUpperCase(),
    ruangan: document.getElementById('jdwRuangan').value.trim().toUpperCase(),
    mulai,
    selesai,
    hadir: 0,
    total_pertemuan: Number(document.getElementById('jdwTotal').value) || 16,
    isSynced: false
  });

  saveLocal();
  setHariJadwal(hari);
  closeModal('modal-jadwal');
  showToast('Jadwal kuliah disimpan!');
}

function tambahHadir(id, delta) {
  const jdw = dataJadwal.find(j => j.id === id);
  if (!jdw) return;
  const max = Number(jdw.total_pertemuan) || 16;
  jdw.hadir = Math.max(0, Math.min(max, (Number(jdw.hadir) || 0) + delta));
  jdw.isSynced = false;
  saveLocal();
  renderJadwal();
  renderWeeklyReview();
}

function hapusJadwal(id) {
  if (!confirm('Hapus mata kuliah dari jadwal?')) return;
  dataJadwal = dataJadwal.filter(j => j.id !== id);
  saveLocal();
  renderJadwal();
}

function renderJadwal() {
  const todayName = HARI_ORDER[new Date().getDay()];
  const homeTitle = document.getElementById('homeJadwalTitle');
  if (homeTitle) {
    homeTitle.innerHTML = `<i data-lucide="calendar" class="w-4 h-4 text-indigo-500"></i> Jadwal Kuliah (${todayName})`;
  }

  const todayClasses = dataJadwal
    .filter(j => j.hari === todayName)
    .sort((a, b) => normalizeTimeStr(a.mulai).localeCompare(normalizeTimeStr(b.mulai)));

  const homeList = document.getElementById('homeJadwalList');
  if (homeList) {
    homeList.innerHTML = todayClasses.length === 0
      ? '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">Tidak ada jadwal kuliah hari ini. Waktunya eksplorasi / nugas!</p>'
      : todayClasses.map(j => {
        const live = getLiveClassStatus(j.hari, j.mulai, j.selesai);
        return `
          <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <span class="text-[10px] font-black text-indigo-600 dark:text-indigo-400">${j.mulai} - ${j.selesai} • ${j.ruangan}</span>
                <h4 class="font-extrabold text-xs truncate mt-0.5">${j.matkul}</h4>
              </div>
              <span class="text-[10px] font-extrabold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">${j.hadir}/${j.total_pertemuan}</span>
            </div>
            ${live ? `<div class="inline-block text-[10px] font-black px-2.5 py-0.5 rounded-lg ${live.cls}">${live.label}</div>` : ''}
          </div>
        `;
      }).join('');
  }

  const dayClasses = dataJadwal
    .filter(j => j.hari === selectedHariJadwal)
    .sort((a, b) => normalizeTimeStr(a.mulai).localeCompare(normalizeTimeStr(b.mulai)));

  const list = document.getElementById('jadwalList');
  if (list) {
    list.innerHTML = dayClasses.length === 0
      ? `<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center">Kosong untuk hari ${selectedHariJadwal}.</p>`
      : dayClasses.map(j => {
        const pct = j.total_pertemuan > 0 ? Math.round((j.hadir / j.total_pertemuan) * 100) : 0;
        const live = getLiveClassStatus(j.hari, j.mulai, j.selesai);
        return `
          <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600">${j.kode}</span>
                  <span class="text-[11px] font-bold text-slate-400">${j.mulai} - ${j.selesai}</span>
                  ${live ? `<span class="text-[10px] font-black px-2 py-0.5 rounded-md ${live.cls}">${live.label}</span>` : ''}
                </div>
                <h4 class="font-extrabold text-sm mt-1">${j.matkul}</h4>
                <p class="text-[11px] text-slate-400">Dosen: ${j.dosen} • Ruang: ${j.ruangan}</p>
              </div>
              <button onclick="hapusJadwal('${j.id}')" class="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </div>
            <div class="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span class="text-[11px] font-bold ${pct < 75 ? 'text-amber-500' : 'text-emerald-500'}">Presensi: ${j.hadir}/${j.total_pertemuan} (${pct}%)</span>
              <div class="flex items-center gap-1.5">
                <button onclick="tambahHadir('${j.id}', -1)" class="w-7 h-7 rounded-xl bg-slate-100 dark:bg-slate-800 font-extrabold text-xs">-</button>
                <button onclick="tambahHadir('${j.id}', 1)" class="px-2.5 h-7 rounded-xl bg-indigo-600 text-white font-extrabold text-[11px]">+ Hadir</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
  }
  refreshIconsSafe();
}

function exportKalenderICS() {
  if (dataJadwal.length === 0) {
    showToast('Belum ada jadwal kuliah untuk diekspor.');
    return;
  }
  const dayMap = { Senin: 'MO', Selasa: 'TU', Rabu: 'WE', Kamis: 'TH', Jumat: 'FR', Sabtu: 'SA' };
  const dayIndex = { Minggu: 0, Senin: 1, Selasa: 2, Rabu: 3, Kamis: 4, Jumat: 5, Sabtu: 6 };
  const now = new Date();

  let ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Ezar Tracker v9.0//ID\r\n';
  dataJadwal.forEach(j => {
    const targetDay = dayIndex[j.hari] ?? 1;
    const diff = (targetDay - now.getDay() + 7) % 7;
    const d = new Date(now);
    d.setDate(now.getDate() + diff);
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const start = normalizeTimeStr(j.mulai).replace(':', '') + '00';
    const end = normalizeTimeStr(j.selesai).replace(':', '') + '00';

    ics += 'BEGIN:VEVENT\r\n';
    ics += `UID:${j.id}@ezartracker\r\n`;
    ics += `SUMMARY:${j.matkul} (${j.kode})\r\n`;
    ics += `LOCATION:${j.ruangan}\r\n`;
    ics += `DESCRIPTION:Dosen: ${j.dosen}\r\n`;
    ics += `DTSTART:${ymd}T${start}\r\n`;
    ics += `DTEND:${ymd}T${end}\r\n`;
    ics += `RRULE:FREQ=WEEKLY;COUNT=16;BYDAY=${dayMap[j.hari] || 'MO'}\r\n`;
    ics += 'END:VEVENT\r\n';
  });
  ics += 'END:VCALENDAR';

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Jadwal_Kuliah_${userProfile.kelas || 'Ezar'}.ics`;
  a.click();
  showToast('File kalender .ICS berhasil diunduh!');
}

// ==========================================
// TUGAS KULIAH
// ==========================================
function openTugasModal() {
  document.getElementById('tgsMatkul').value = '';
  document.getElementById('tgsJudul').value = '';
  document.getElementById('tgsDeadline').value = getTodayDateStr();
  document.getElementById('modal-tugas').classList.remove('hidden');
  refreshIconsSafe();
}

function simpanTugas(e) {
  e.preventDefault();
  dataTugas.unshift({
    id: 'tgs_' + Date.now(),
    matkul: document.getElementById('tgsMatkul').value.trim(),
    judul: document.getElementById('tgsJudul').value.trim(),
    deadline: normalizeDateStr(document.getElementById('tgsDeadline').value),
    prioritas: document.getElementById('tgsPrioritas').value,
    status: 'Belum',
    isSynced: false
  });
  saveLocal();
  renderAll();
  closeModal('modal-tugas');
  showToast('Tugas baru ditambahkan!');
}

function toggleStatusTugas(id) {
  const tgs = dataTugas.find(t => t.id === id);
  if (!tgs) return;
  tgs.status = tgs.status === 'Selesai' ? 'Belum' : 'Selesai';
  tgs.isSynced = false;
  if (tgs.status === 'Selesai' && typeof confetti === 'function') {
    confetti({ particleCount: 45, spread: 55, origin: { y: 0.7 } });
  }
  saveLocal();
  renderAll();
}

function hapusTugas(id) {
  if (!confirm('Hapus tugas ini?')) return;
  dataTugas = dataTugas.filter(t => t.id !== id);
  saveLocal();
  renderAll();
}

function renderTugas() {
  const aktif = dataTugas.filter(t => t.status !== 'Selesai')
    .sort((a, b) => normalizeDateStr(a.deadline).localeCompare(normalizeDateStr(b.deadline)));

  const badge = document.getElementById('badgeTugasAktif');
  if (badge) badge.textContent = `${aktif.length} Aktif`;

  const homeList = document.getElementById('homeTugasList');
  if (homeList) {
    homeList.innerHTML = aktif.length === 0
      ? '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">Semua tugas selesai! Kerja bagus.</p>'
      : aktif.slice(0, 3).map(t => `
        <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <span class="text-[10px] font-black text-indigo-600 dark:text-indigo-400">${t.matkul}</span>
            <h4 class="font-extrabold text-xs truncate">${t.judul}</h4>
            <p class="text-[10px] text-slate-400 mt-0.5">Deadline: ${formatDisplayDate(t.deadline)}</p>
          </div>
          <button onclick="toggleStatusTugas('${t.id}')" class="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 text-[11px] font-extrabold shrink-0">Selesai</button>
        </div>
      `).join('');
  }

  const fullList = document.getElementById('tugasList');
  if (fullList) {
    const sorted = [...dataTugas].sort((a, b) => {
      if (a.status === b.status) return normalizeDateStr(a.deadline).localeCompare(normalizeDateStr(b.deadline));
      return a.status === 'Selesai' ? 1 : -1;
    });
    fullList.innerHTML = sorted.length === 0
      ? '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center">Belum ada daftar tugas.</p>'
      : sorted.map(t => {
        const done = t.status === 'Selesai';
        const prioColor = t.prioritas === 'Tinggi' ? 'bg-rose-500/15 text-rose-500'
          : t.prioritas === 'Sedang' ? 'bg-amber-500/15 text-amber-600' : 'bg-emerald-500/15 text-emerald-600';
        return `
          <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 ${done ? 'opacity-60' : ''}">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] font-black px-2 py-0.5 rounded-md ${prioColor}">${t.prioritas}</span>
                <span class="text-[10px] font-bold text-indigo-600 truncate">${t.matkul}</span>
              </div>
              <h4 class="font-extrabold text-xs mt-1 ${done ? 'line-through' : ''}">${t.judul}</h4>
              <p class="text-[10px] text-slate-400 mt-0.5">Deadline: ${formatDisplayDate(t.deadline)}</p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button onclick="toggleStatusTugas('${t.id}')" class="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold ${done ? 'bg-slate-200 dark:bg-slate-800 text-slate-500' : 'bg-emerald-600 text-white'}">${done ? 'Batal' : 'Selesai'}</button>
              <button onclick="hapusTugas('${t.id}')" class="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </div>
          </div>
        `;
      }).join('');
  }
}

// ==========================================
// UJIAN
// ==========================================
function openUjianModal() {
  document.getElementById('ujnMatkul').value = '';
  document.getElementById('ujnRuangan').value = '';
  document.getElementById('ujnTanggal').value = getTodayDateStr();
  document.getElementById('modal-ujian').classList.remove('hidden');
  refreshIconsSafe();
}

function simpanUjian(e) {
  e.preventDefault();
  dataUjian.push({
    id: 'ujn_' + Date.now(),
    matkul: document.getElementById('ujnMatkul').value.trim(),
    jenis: document.getElementById('ujnJenis').value,
    tanggal: normalizeDateStr(document.getElementById('ujnTanggal').value),
    jam: normalizeTimeStr(document.getElementById('ujnJam').value),
    ruangan: document.getElementById('ujnRuangan').value.trim().toUpperCase() || '-',
    isSynced: false
  });
  saveLocal();
  renderUjian();
  closeModal('modal-ujian');
  showToast('Jadwal ujian disimpan!');
}

function hapusUjian(id) {
  dataUjian = dataUjian.filter(u => u.id !== id);
  saveLocal();
  renderUjian();
}

function renderUjian() {
  const list = document.getElementById('ujianList');
  if (!list) return;
  const today = new Date(getTodayDateStr() + 'T00:00:00');
  const sorted = [...dataUjian].sort((a, b) => normalizeDateStr(a.tanggal).localeCompare(normalizeDateStr(b.tanggal)));

  list.innerHTML = sorted.length === 0
    ? '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center">Belum ada jadwal ujian.</p>'
    : sorted.map(u => {
      const target = new Date(normalizeDateStr(u.tanggal) + 'T00:00:00');
      const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
      const badge = diff < 0 ? 'Selesai' : diff === 0 ? 'HARI INI' : `H-${diff}`;
      return `
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600">${u.jenis}</span>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-500">${badge}</span>
            </div>
            <h4 class="font-extrabold text-sm mt-1">${u.matkul}</h4>
            <p class="text-[11px] text-slate-400">${formatDisplayDate(u.tanggal)} • Jam ${u.jam} • Ruang ${u.ruangan}</p>
          </div>
          <button onclick="hapusUjian('${u.id}')" class="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
        </div>
      `;
    }).join('');
}

// ==========================================
// MULTI-SEMESTER IPK / IPS & WHAT-IF PLANNER
// ==========================================
function skorKeIndeks(akhir) {
  if (akhir > 80) return { huruf: 'A', mutu: 4.0 };
  if (akhir > 70) return { huruf: 'AB', mutu: 3.5 };
  if (akhir > 65) return { huruf: 'B', mutu: 3.0 };
  if (akhir > 60) return { huruf: 'BC', mutu: 2.5 };
  if (akhir > 50) return { huruf: 'C', mutu: 2.0 };
  if (akhir > 40) return { huruf: 'D', mutu: 1.0 };
  return { huruf: 'E', mutu: 0.0 };
}

function setSemesterFilter(val) {
  selectedSemesterFilter = val;
  renderNilai();
}

function tambahMatkulNilai(e) {
  e.preventDefault();
  const bt = Number(document.getElementById('nilBobotTugas').value) || 0;
  const bu = Number(document.getElementById('nilBobotUts').value) || 0;
  const ba = Number(document.getElementById('nilBobotUas').value) || 0;
  if (bt + bu + ba !== 100) {
    showToast('Total bobot Tugas + UTS + UAS harus tepat 100%!');
    return;
  }
  const sem = Number(document.getElementById('nilSemester')?.value) || 1;
  dataNilai.push({
    id: 'nil_' + Date.now(),
    semester: sem,
    matkul: document.getElementById('nilMatkul').value.trim(),
    sks: Number(document.getElementById('nilSks').value) || 3,
    bobot_tugas: bt,
    bobot_uts: bu,
    bobot_uas: ba,
    nilai_tugas: 0,
    nilai_uts: 0,
    nilai_uas: 0,
    isSynced: false
  });
  saveLocal();
  renderNilai();
  closeModal('modal-nilai');
  showToast(`Mata kuliah Semester ${sem} ditambahkan!`);
}

function updateKomponenNilai(id, field, val) {
  const item = dataNilai.find(n => n.id === id);
  if (!item) return;
  item[field] = Math.max(0, Math.min(100, Number(val) || 0));
  item.isSynced = false;
  saveLocal();
  renderNilai();
}

function hapusNilai(id) {
  dataNilai = dataNilai.filter(n => n.id !== id);
  saveLocal();
  renderNilai();
}

function hitungTargetUAS() {
  const targetIps = parseFloat(document.getElementById('targetIpsInput').value);
  const box = document.getElementById('whatIfResultBox');
  if (!box || isNaN(targetIps) || targetIps <= 0 || targetIps > 4) {
    showToast('Masukkan target IPS valid (1.00 - 4.00).');
    return;
  }
  const targetSkor = targetIps >= 4.0 ? 80.5 : targetIps >= 3.5 ? 70.5 : targetIps >= 3.0 ? 65.5 : 60.5;
  const scope = selectedSemesterFilter === 'ALL'
    ? dataNilai
    : dataNilai.filter(n => String(n.semester || 1) === String(selectedSemesterFilter));

  if (scope.length === 0) {
    box.classList.remove('hidden');
    box.innerHTML = 'Tambahkan mata kuliah terlebih dahulu untuk menjalankan simulasi.';
    return;
  }

  const lines = scope.map(n => {
    const current = (n.nilai_tugas * n.bobot_tugas / 100) + (n.nilai_uts * n.bobot_uts / 100);
    const neededUas = ((targetSkor - current) / (n.bobot_uas / 100)).toFixed(1);
    const status = neededUas <= 0 ? 'Sudah Aman' : neededUas > 100 ? `Butuh ${neededUas} (Melebihi 100)` : `Minimal UAS: <b>${neededUas}</b>`;
    return `• <b>${n.matkul} (Smt ${n.semester || 1}):</b> ${status}`;
  });

  box.classList.remove('hidden');
  box.innerHTML = lines.join('<br>');
}

function renderNilai() {
  let totalSksKum = 0, totalMutuKum = 0;
  let totalSksFilter = 0, totalMutuFilter = 0;

  dataNilai.forEach(n => {
    const akhir = (n.nilai_tugas * n.bobot_tugas / 100) + (n.nilai_uts * n.bobot_uts / 100) + (n.nilai_uas * n.bobot_uas / 100);
    const { mutu } = skorKeIndeks(akhir);
    totalSksKum += n.sks;
    totalMutuKum += mutu * n.sks;

    if (selectedSemesterFilter === 'ALL' || String(n.semester || 1) === String(selectedSemesterFilter)) {
      totalSksFilter += n.sks;
      totalMutuFilter += mutu * n.sks;
    }
  });

  const ipkKum = totalSksKum > 0 ? (totalMutuKum / totalSksKum).toFixed(2) : '0.00';
  const ipsView = totalSksFilter > 0 ? (totalMutuFilter / totalSksFilter).toFixed(2) : '0.00';

  const ipsEl = document.getElementById('ipsDisplay');
  const sksEl = document.getElementById('totalSksDisplay');
  const ipkKumEl = document.getElementById('ipkKumulatifDisplay');
  if (ipsEl) ipsEl.textContent = ipsView;
  if (sksEl) sksEl.textContent = `${totalSksFilter} SKS`;
  if (ipkKumEl) ipkKumEl.textContent = `IPK Kumulatif: ${ipkKum} (${totalSksKum} SKS)`;

  const filtered = selectedSemesterFilter === 'ALL'
    ? dataNilai
    : dataNilai.filter(n => String(n.semester || 1) === String(selectedSemesterFilter));

  const list = document.getElementById('nilaiList');
  if (!list) return;
  list.innerHTML = filtered.length === 0
    ? '<p class="text-xs text-slate-400 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center">Belum ada mata kuliah pada semester ini.</p>'
    : filtered.map(n => {
      const akhir = ((n.nilai_tugas * n.bobot_tugas / 100) + (n.nilai_uts * n.bobot_uts / 100) + (n.nilai_uas * n.bobot_uas / 100)).toFixed(1);
      const { huruf } = skorKeIndeks(Number(akhir));
      return `
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <div class="flex items-center justify-between">
            <div>
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600">Smt ${n.semester || 1}</span>
                <h4 class="font-extrabold text-sm">${n.matkul}</h4>
              </div>
              <p class="text-[11px] text-slate-400 mt-0.5">${n.sks} SKS • Skor Akhir: <b>${akhir}</b> (<span class="text-indigo-600 font-black">${huruf}</span>)</p>
            </div>
            <button onclick="hapusNilai('${n.id}')" class="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-[10px] text-slate-400 font-bold">Tugas (${n.bobot_tugas}%)</label>
              <input type="number" value="${n.nilai_tugas}" onchange="updateKomponenNilai('${n.id}', 'nilai_tugas', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-center mt-0.5" />
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 font-bold">UTS (${n.bobot_uts}%)</label>
              <input type="number" value="${n.nilai_uts}" onchange="updateKomponenNilai('${n.id}', 'nilai_uts', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-center mt-0.5" />
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 font-bold">UAS (${n.bobot_uas}%)</label>
              <input type="number" value="${n.nilai_uas}" onchange="updateKomponenNilai('${n.id}', 'nilai_uas', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-center mt-0.5" />
            </div>
          </div>
        </div>
      `;
    }).join('');
}