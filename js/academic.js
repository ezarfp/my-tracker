function setHariJadwal(hari) {
  activeHariJadwal = hari;
  document.querySelectorAll('.hari-btn').forEach(btn => {
    const active = btn.dataset.hari === hari;
    btn.className = active
      ? 'hari-btn px-3.5 py-2 rounded-2xl text-xs font-extrabold bg-indigo-600 text-white shadow-sm shrink-0'
      : 'hari-btn px-3.5 py-2 rounded-2xl text-xs font-bold bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 shrink-0';
  });
  renderJadwal();
}

function openJadwalModal() {
  document.getElementById('jdwHari').value = activeHariJadwal;
  document.getElementById('modal-jadwal').classList.remove('hidden');
}

function simpanJadwal(e) {
  e.preventDefault();
  dataJadwal.push({
    id: 'jdw-' + Date.now(),
    hari: document.getElementById('jdwHari').value,
    kode: document.getElementById('jdwKode').value.trim().toUpperCase(),
    matkul: document.getElementById('jdwMatkul').value.trim(),
    dosen: document.getElementById('jdwDosen').value.trim().toUpperCase(),
    ruangan: document.getElementById('jdwRuangan').value.trim().toUpperCase(),
    jam_mulai: normalizeTimeStr(document.getElementById('jdwMulai').value),
    jam_selesai: normalizeTimeStr(document.getElementById('jdwSelesai').value),
    hadir: 0,
    total_pertemuan: Number(document.getElementById('jdwTotal').value) || 16,
    isSynced: false
  });
  e.target.reset();
  closeModal('modal-jadwal');
  saveLocal();
  showToast('Jadwal kuliah ditambahkan!');
}

function catatKehadiran(id, delta) {
  const j = dataJadwal.find(item => item.id === id);
  if (!j) return;
  const max = Number(j.total_pertemuan) || 16;
  j.hadir = Math.max(0, Math.min(max, (Number(j.hadir) || 0) + delta));
  j.isSynced = false;
  saveLocal();
  if (delta > 0) showToast(`Presensi ${j.matkul}: ${j.hadir}/${max}`);
}

function hapusJadwal(id) {
  if (!confirm('Hapus mata kuliah ini dari jadwal?')) return;
  dataJadwal = dataJadwal.filter(j => j.id !== id);
  deletedJadwal.push(id);
  saveLocal();
}

function renderJadwal() {
  const { label: tzLabel } = getActiveTimezoneConfig();
  const hariNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const hariIni = hariNames[new Date().getDay()];

  const homeTitle = document.getElementById('homeJadwalTitle');
  if (homeTitle) {
    homeTitle.innerHTML = `<i data-lucide="calendar" class="w-4 h-4 text-indigo-500"></i> Jadwal Kuliah (${hariIni})`;
  }

  const jadwalHariIni = dataJadwal
    .filter(j => j.hari === hariIni)
    .sort((a, b) => normalizeTimeStr(a.jam_mulai).localeCompare(normalizeTimeStr(b.jam_mulai)));

  const homeContainer = document.getElementById('homeJadwalList');
  if (homeContainer) {
    homeContainer.innerHTML = jadwalHariIni.length
      ? jadwalHariIni.map(j => {
        const jamM = normalizeTimeStr(j.jam_mulai);
        const jamS = normalizeTimeStr(j.jam_selesai);
        return `
          <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">${jamM} - ${jamS} ${tzLabel}</span>
                <span class="text-[10px] font-bold text-slate-400">${j.ruangan}</span>
              </div>
              <h4 class="font-extrabold text-xs mt-1 truncate">${j.matkul}</h4>
              <p class="text-[10px] text-slate-400">${j.kode} • Dosen: ${j.dosen}</p>
            </div>
            <span class="text-xs font-extrabold text-emerald-500 shrink-0">${j.hadir}/${j.total_pertemuan || 16}</span>
          </div>`;
      }).join('')
      : `<div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-400">Tidak ada jadwal kuliah hari ${hariIni}.</div>`;
  }

  const listHari = dataJadwal
    .filter(j => j.hari === activeHariJadwal)
    .sort((a, b) => normalizeTimeStr(a.jam_mulai).localeCompare(normalizeTimeStr(b.jam_mulai)));

  const container = document.getElementById('jadwalList');
  if (!container) return;

  container.innerHTML = listHari.length
    ? listHari.map(j => {
      const hadir = Number(j.hadir) || 0;
      const total = Number(j.total_pertemuan) || 16;
      const pct = Math.round((hadir / total) * 100);
      const jamM = normalizeTimeStr(j.jam_mulai);
      const jamS = normalizeTimeStr(j.jam_selesai);

      return `
        <div class="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">${jamM} - ${jamS} ${tzLabel}</span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500">${j.ruangan}</span>
                <span class="text-[10px] font-bold text-slate-400">${j.kode}</span>
              </div>
              <h4 class="font-extrabold text-sm mt-1.5">${j.matkul}</h4>
              <p class="text-[11px] text-slate-400">Dosen: ${j.dosen}</p>
            </div>
            <button onclick="hapusJadwal('${j.id}')" class="text-slate-400 hover:text-rose-500 p-1"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
          </div>
          <div class="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div class="flex-1">
              <div class="flex justify-between text-[11px] font-bold mb-1">
                <span>Kehadiran: ${hadir}/${total}</span>
                <span class="${pct >= 75 ? 'text-emerald-500' : 'text-amber-500'}">${pct}%</span>
              </div>
              <div class="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="h-2 rounded-full ${pct >= 75 ? 'bg-emerald-500' : 'bg-amber-500'}" style="width: ${pct}%"></div>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="catatKehadiran('${j.id}', -1)" class="w-7 h-7 rounded-xl bg-slate-100 dark:bg-slate-800 font-extrabold text-xs">-</button>
              <button onclick="catatKehadiran('${j.id}', 1)" class="px-2.5 h-7 rounded-xl bg-emerald-600 text-white font-extrabold text-[11px]">+ Hadir</button>
            </div>
          </div>
        </div>`;
    }).join('')
    : `<div class="text-center py-8 text-xs text-slate-400">Belum ada jadwal kuliah di hari ${activeHariJadwal}.</div>`;
}

// ==========================================
// EKSPOR KALENDER (.ICS) UNTUK GOOGLE CALENDAR
// ==========================================
function exportKalenderICS() {
  if (!dataJadwal.length && !dataUjian.length) {
    showToast('Belum ada jadwal kuliah atau ujian untuk diekspor!');
    return;
  }

  const dayMap = { 'Minggu': 0, 'Senin': 1, 'Selasa': 2, 'Rabu': 3, 'Kamis': 4, 'Jumat': 5, 'Sabtu': 6 };
  const rruleMap = { 'Minggu': 'SU', 'Senin': 'MO', 'Selasa': 'TU', 'Rabu': 'WE', 'Kamis': 'TH', 'Jumat': 'FR', 'Sabtu': 'SA' };

  const pad2 = n => String(n).padStart(2, '0');
  const formatICSDateTime = (dateObj, timeStr) => {
    const [hh, mm] = normalizeTimeStr(timeStr).split(':').map(Number);
    return `${dateObj.getFullYear()}${pad2(dateObj.getMonth() + 1)}${pad2(dateObj.getDate())}T${pad2(hh || 8)}${pad2(mm || 0)}00`;
  };

  let lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ezar Tracker v8.0//Akademik//ID',
    'CALSCALE:GREGORIAN'
  ];

  const today = new Date();

  // 1. Jadwal Kuliah Mingguan (Berulang 16 pekan)
  dataJadwal.forEach(j => {
    const targetDay = dayMap[j.hari];
    if (targetDay === undefined) return;
    const diff = (targetDay - today.getDay() + 7) % 7;
    const firstDate = new Date(today);
    firstDate.setDate(today.getDate() + diff);

    const dtStart = formatICSDateTime(firstDate, j.jam_mulai);
    const dtEnd = formatICSDateTime(firstDate, j.jam_selesai);

    lines.push(
      'BEGIN:VEVENT',
      `UID:${j.id}@ezartracker`,
      `SUMMARY:[Kuliah] ${j.matkul} (${j.ruangan})`,
      `DESCRIPTION:Kode: ${j.kode} | Dosen: ${j.dosen}`,
      `LOCATION:${j.ruangan}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `RRULE:FREQ=WEEKLY;COUNT=${Number(j.total_pertemuan) || 16};BYDAY=${rruleMap[j.hari]}`,
      'END:VEVENT'
    );
  });

  // 2. Jadwal Ujian (UTS / UAS / Kuis)
  dataUjian.forEach(u => {
    const cleanDate = normalizeDateStr(u.tanggal);
    const [y, m, d] = cleanDate.split('-').map(Number);
    if (!y || !m || !d) return;
    const examDate = new Date(y, m - 1, d);
    const dtStart = formatICSDateTime(examDate, u.jam || '08:30');
    const [hh, mm] = normalizeTimeStr(u.jam || '08:30').split(':').map(Number);
    const endHour = pad2(Math.min(23, (hh || 8) + 2));
    const dtEnd = `${y}${pad2(m)}${pad2(d)}T${endHour}${pad2(mm || 30)}00`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${u.id}@ezartracker`,
      `SUMMARY:[${u.jenis}] ${u.matkul}`,
      `DESCRIPTION:Ujian ${u.jenis} - Ruang ${u.ruangan || '-'}`,
      `LOCATION:${u.ruangan || ''}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Kalender_Kuliah_${userProfile.kelas.replace(/\s+/g, '_')}.ics`;
  a.click();
  showToast('📅 File Kalender (.ics) diunduh! Buka file untuk impor ke Google Calendar.');
}

// ==========================================
// TUGAS KULIAH
// ==========================================
function openTugasModal() {
  document.getElementById('tgsDeadline').value = getTodayDateStr();
  document.getElementById('modal-tugas').classList.remove('hidden');
}

function simpanTugas(e) {
  e.preventDefault();
  dataTugas.unshift({
    id: 'tgs-' + Date.now(),
    matkul: document.getElementById('tgsMatkul').value.trim(),
    judul: document.getElementById('tgsJudul').value.trim(),
    deadline: normalizeDateStr(document.getElementById('tgsDeadline').value),
    prioritas: document.getElementById('tgsPrioritas').value,
    status: 'Belum',
    updatedAt: new Date().toISOString(),
    isSynced: false
  });
  e.target.reset();
  closeModal('modal-tugas');
  saveLocal();
  showToast('Tugas ditambahkan!');
}

function toggleStatusTugas(id) {
  const t = dataTugas.find(item => item.id === id);
  if (!t) return;
  t.status = t.status === 'Selesai' ? 'Belum' : 'Selesai';
  t.updatedAt = new Date().toISOString();
  t.isSynced = false;
  if (t.status === 'Selesai' && typeof confetti === 'function') {
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
  }
  saveLocal();
}

function hapusTugas(id) {
  if (!confirm('Hapus tugas ini?')) return;
  dataTugas = dataTugas.filter(t => t.id !== id);
  deletedTugas.push(id);
  saveLocal();
}

function renderTugas() {
  const aktif = dataTugas.filter(t => t.status !== 'Selesai');
  const badge = document.getElementById('badgeTugasAktif');
  if (badge) badge.textContent = `${aktif.length} Aktif`;

  const homeList = document.getElementById('homeTugasList');
  if (homeList) {
    homeList.innerHTML = aktif.slice(0, 3).length
      ? aktif.slice(0, 3).map(t => `
        <div class="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10px] font-bold text-indigo-500 truncate">${t.matkul}</p>
            <p class="font-extrabold text-xs truncate">${t.judul}</p>
          </div>
          <span class="text-[10px] font-bold px-2 py-1 rounded-xl bg-rose-500/10 text-rose-500 shrink-0">${formatDisplayDate(t.deadline)}</span>
        </div>`).join('')
      : `<div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-400">Semua tugas selesai! 🎉</div>`;
  }

  const container = document.getElementById('tugasList');
  if (!container) return;
  container.innerHTML = dataTugas.length
    ? dataTugas.map(t => {
      const done = t.status === 'Selesai';
      const prioColor = t.prioritas === 'Tinggi' ? 'bg-rose-500/15 text-rose-500' : t.prioritas === 'Sedang' ? 'bg-amber-500/15 text-amber-500' : 'bg-emerald-500/15 text-emerald-500';
      return `
        <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-start gap-3 ${done ? 'opacity-60' : ''}">
          <button onclick="toggleStatusTugas('${t.id}')" class="mt-0.5 w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 ${done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'}">
            ${done ? '✓' : ''}
          </button>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-extrabold text-indigo-500">${t.matkul}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${prioColor}">${t.prioritas}</span>
            </div>
            <h4 class="font-extrabold text-xs mt-1 ${done ? 'line-through' : ''}">${t.judul}</h4>
            <p class="text-[10px] text-slate-400 mt-0.5">Deadline: ${formatDisplayDate(t.deadline)}</p>
          </div>
          <button onclick="hapusTugas('${t.id}')" class="text-slate-400 hover:text-rose-500"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
        </div>`;
    }).join('')
    : `<div class="text-center py-8 text-xs text-slate-400">Belum ada daftar tugas.</div>`;
}

// ==========================================
// COUNTDOWN UJIAN (UTS / UAS)
// ==========================================
function openUjianModal() {
  document.getElementById('ujnTanggal').value = getTodayDateStr();
  document.getElementById('modal-ujian').classList.remove('hidden');
}

function simpanUjian(e) {
  e.preventDefault();
  dataUjian.push({
    id: 'ujn-' + Date.now(),
    matkul: document.getElementById('ujnMatkul').value.trim(),
    jenis: document.getElementById('ujnJenis').value,
    tanggal: normalizeDateStr(document.getElementById('ujnTanggal').value),
    jam: normalizeTimeStr(document.getElementById('ujnJam').value || '08:30'),
    ruangan: document.getElementById('ujnRuangan').value.trim().toUpperCase(),
    isSynced: false
  });
  e.target.reset();
  closeModal('modal-ujian');
  saveLocal();
  showToast('Jadwal ujian ditambahkan!');
}

function hapusUjian(id) {
  if (!confirm('Hapus jadwal ujian ini?')) return;
  dataUjian = dataUjian.filter(u => u.id !== id);
  deletedUjian.push(id);
  saveLocal();
}

function renderUjian() {
  const container = document.getElementById('ujianList');
  if (!container) return;
  const { label: tzLabel } = getActiveTimezoneConfig();
  const today = new Date(getTodayDateStr() + 'T00:00:00');
  const sorted = [...dataUjian].sort((a, b) => normalizeDateStr(a.tanggal).localeCompare(normalizeDateStr(b.tanggal)));

  container.innerHTML = sorted.length
    ? sorted.map(u => {
      const cleanDate = normalizeDateStr(u.tanggal);
      const examDate = new Date(cleanDate + 'T00:00:00');
      const diffDays = Math.round((examDate - today) / 86400000);
      const badge = diffDays < 0 ? 'Selesai' : diffDays === 0 ? 'HARI INI!' : `H-${diffDays}`;
      const badgeClass = diffDays <= 3 && diffDays >= 0 ? 'bg-rose-500 text-white' : 'bg-indigo-500/15 text-indigo-600';
      return `
        <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600">${u.jenis}</span>
              <span class="text-[10px] text-slate-400">${formatDisplayDate(cleanDate)} • ${normalizeTimeStr(u.jam)} ${tzLabel}</span>
            </div>
            <h4 class="font-extrabold text-xs mt-1">${u.matkul}</h4>
            <p class="text-[10px] text-slate-400">Ruang: ${u.ruangan || '-'}</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-black px-2.5 py-1 rounded-xl ${badgeClass}">${badge}</span>
            <button onclick="hapusUjian('${u.id}')" class="text-slate-400 hover:text-rose-500"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
          </div>
        </div>`;
    }).join('')
    : `<div class="text-center py-6 text-xs text-slate-400">Belum ada jadwal ujian tercatat.</div>`;
}

// ==========================================
// SIMULASI IPK (CUSTOM BOBOT + WHAT-IF TARGET)
// ==========================================
function konversiIndeks(skor) {
  if (skor > 80) return { huruf: 'A', mutu: 4.0 };
  if (skor > 70) return { huruf: 'AB', mutu: 3.5 };
  if (skor > 65) return { huruf: 'B', mutu: 3.0 };
  if (skor > 60) return { huruf: 'BC', mutu: 2.5 };
  if (skor > 50) return { huruf: 'C', mutu: 2.0 };
  if (skor > 40) return { huruf: 'D', mutu: 1.0 };
  return { huruf: 'E', mutu: 0.0 };
}

function tambahMatkulNilai(e) {
  e.preventDefault();
  const bt = Number(document.getElementById('nilBobotTugas').value) || 0;
  const bu = Number(document.getElementById('nilBobotUts').value) || 0;
  const ba = Number(document.getElementById('nilBobotUas').value) || 0;

  if (bt + bu + ba !== 100) {
    showToast(`Total bobot saat ini ${bt + bu + ba}%. Harus tepat 100%!`);
    return;
  }

  dataNilai.push({
    id: 'nil-' + Date.now(),
    matkul: document.getElementById('nilMatkul').value.trim(),
    sks: Number(document.getElementById('nilSks').value) || 3,
    tugas: 0,
    uts: 0,
    uas: 0,
    bobot_tugas: bt,
    bobot_uts: bu,
    bobot_uas: ba,
    isSynced: false
  });
  e.target.reset();
  document.getElementById('nilBobotTugas').value = 30;
  document.getElementById('nilBobotUts').value = 35;
  document.getElementById('nilBobotUas').value = 35;
  closeModal('modal-nilai');
  saveLocal();
  showToast('Mata kuliah ditambahkan ke simulasi IPK!');
}

function updateSkorNilai(id, field, val) {
  const n = dataNilai.find(item => item.id === id);
  if (!n) return;
  n[field] = Math.max(0, Math.min(100, Number(val) || 0));
  n.isSynced = false;
  saveLocal();
}

function hapusMatkulNilai(id) {
  if (!confirm('Hapus mata kuliah ini dari kalkulator IPK?')) return;
  dataNilai = dataNilai.filter(n => n.id !== id);
  deletedNilai.push(id);
  saveLocal();
}

function hitungTargetUAS() {
  const targetIps = parseFloat(document.getElementById('targetIpsInput').value);
  const resultBox = document.getElementById('whatIfResultBox');
  if (!resultBox) return;

  if (!targetIps || targetIps <= 0 || targetIps > 4) {
    showToast('Masukkan target IPS antara 1.00 sampai 4.00!');
    return;
  }
  if (!dataNilai.length) {
    showToast('Tambahkan minimal 1 mata kuliah dulu.');
    return;
  }

  const targetSkor =
    targetIps >= 3.85 ? 81 :
    targetIps >= 3.50 ? 75 :
    targetIps >= 3.00 ? 68 :
    targetIps >= 2.50 ? 62 : 55;

  const lines = dataNilai.map(n => {
    const bt = Number(n.bobot_tugas) || 30;
    const bu = Number(n.bobot_uts) || 35;
    const ba = Number(n.bobot_uas) || 35;
    const kontribusiSaatIni = ((Number(n.tugas) * bt) + (Number(n.uts) * bu)) / 100;
    const butuhDariUAS = targetSkor - kontribusiSaatIni;
    const minUAS = ba > 0 ? Math.ceil((butuhDariUAS * 100) / ba) : 0;

    if (minUAS <= 0) {
      return `• <b>${n.matkul}</b>: Sudah aman! Nilai Tugas & UTS sudah melampaui target.`;
    } else if (minUAS > 100) {
      return `• <b>${n.matkul}</b>: Butuh UAS <span class="text-rose-500 font-extrabold">${minUAS}</span> (maksimalkan UAS 100 agar mendongkrak IPS).`;
    } else {
      return `• <b>${n.matkul}</b>: Minimal nilai UAS <span class="text-indigo-600 dark:text-indigo-400 font-extrabold">${minUAS}</span>`;
    }
  });

  resultBox.innerHTML = lines.join('<br/>');
  resultBox.classList.remove('hidden');
}

function renderNilai() {
  let totalSks = 0, totalMutu = 0;
  const container = document.getElementById('nilaiList');
  if (!container) return;

  container.innerHTML = dataNilai.length
    ? dataNilai.map(n => {
      const bt = Number(n.bobot_tugas) || 30;
      const bu = Number(n.bobot_uts) || 35;
      const ba = Number(n.bobot_uas) || 35;
      const akhir = ((Number(n.tugas) * bt) + (Number(n.uts) * bu) + (Number(n.uas) * ba)) / 100;
      const { huruf, mutu } = konversiIndeks(akhir);
      totalSks += Number(n.sks);
      totalMutu += mutu * Number(n.sks);

      return `
        <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <div class="flex items-center justify-between">
            <div>
              <h4 class="font-extrabold text-xs">${n.matkul} <span class="text-slate-400 font-normal">(${n.sks} SKS)</span></h4>
              <p class="text-[10px] text-indigo-500 font-bold">Bobot: Tugas ${bt}% • UTS ${bu}% • UAS ${ba}%</p>
            </div>
            <div class="flex items-center gap-2">
              <span class="text-xs font-black px-2.5 py-1 rounded-xl bg-indigo-500/15 text-indigo-600">${akhir.toFixed(1)} (${huruf})</span>
              <button onclick="hapusMatkulNilai('${n.id}')" class="text-slate-400 hover:text-rose-500"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">Tugas (${bt}%)</label>
              <input type="number" value="${n.tugas}" onchange="updateSkorNilai('${n.id}','tugas',this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-center" />
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">UTS (${bu}%)</label>
              <input type="number" value="${n.uts}" onchange="updateSkorNilai('${n.id}','uts',this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-center" />
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">UAS (${ba}%)</label>
              <input type="number" value="${n.uas}" onchange="updateSkorNilai('${n.id}','uas',this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-center" />
            </div>
          </div>
        </div>`;
    }).join('')
    : `<div class="text-center py-6 text-xs text-slate-400">Belum ada mata kuliah untuk simulasi IPK.</div>`;

  const ips = totalSks > 0 ? (totalMutu / totalSks).toFixed(2) : '0.00';
  document.getElementById('ipsDisplay').textContent = ips;
  document.getElementById('totalSksDisplay').textContent = `${totalSks} SKS`;
}