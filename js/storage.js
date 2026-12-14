let dataKeuangan = JSON.parse(localStorage.getItem('ezar_keuangan') || '[]');
let dataJadwal = JSON.parse(localStorage.getItem('ezar_jadwal') || '[]');
let dataTugas = JSON.parse(localStorage.getItem('ezar_tugas') || '[]');
let dataUjian = JSON.parse(localStorage.getItem('ezar_ujian') || '[]');
let dataNilai = JSON.parse(localStorage.getItem('ezar_nilai') || '[]');
let dataRutinitas = JSON.parse(localStorage.getItem('ezar_rutinitas') || '[]');
let dataTagihan = JSON.parse(localStorage.getItem('ezar_tagihan') || '[]');
let dataPiutang = JSON.parse(localStorage.getItem('ezar_piutang') || '[]');
let dataGoals = JSON.parse(localStorage.getItem('ezar_goals_v9') || '[]');

if (dataGoals.length === 0) {
  const legacyGoal = JSON.parse(localStorage.getItem('ezar_goal_v7') || 'null');
  dataGoals = legacyGoal
    ? [{ id: 'goal_1', nama: legacyGoal.nama || 'Dana Darurat', target: Number(legacyGoal.target) || 2000000, terkumpul: 0 }]
    : [{ id: 'goal_1', nama: 'Dana Darurat', target: 2000000, terkumpul: 0 }];
  localStorage.setItem('ezar_goals_v9', JSON.stringify(dataGoals));
}

let focusNoteMeta = JSON.parse(localStorage.getItem('ezar_focus_meta') || 'null') || {
  id: 'note_main',
  isi: localStorage.getItem('ezar_focus_notes') || '',
  updatedAt: '',
  isSynced: true
};

let budgetBulanan = Number(localStorage.getItem('ezar_budget_bulanan')) || 2000000;
let userProfile = JSON.parse(localStorage.getItem('ezar_profile_v7') || 'null') || {
  nama: 'Ezar Faad Pratama',
  universitas: 'Telkom University Purwokerto',
  jurusan: 'S1 Teknik Informatika',
  kelas: 'PS1IF-14-REG-03',
  foto: ''
};

let autoSyncEnabled = localStorage.getItem('ezar_auto_sync') !== 'false';
let _autoSyncTimer = null;

function sanitizeAllData() {
  dataKeuangan.forEach(item => {
    item.tanggal = normalizeDateStr(item.tanggal);
    item.nominal = Number(item.nominal) || 0;
    if (!item.goal_id) item.goal_id = 'goal_1';
  });
  dataJadwal.forEach(item => {
    item.mulai = normalizeTimeStr(item.mulai);
    item.selesai = normalizeTimeStr(item.selesai);
    item.hadir = Number(item.hadir) || 0;
    item.total_pertemuan = Number(item.total_pertemuan) || 16;
  });
  dataTugas.forEach(item => {
    item.deadline = normalizeDateStr(item.deadline);
  });
  dataUjian.forEach(item => {
    item.tanggal = normalizeDateStr(item.tanggal);
    item.jam = normalizeTimeStr(item.jam);
  });
  dataNilai.forEach(item => {
    item.semester = Number(item.semester) || 1;
    item.sks = Number(item.sks) || 0;
    item.bobot_tugas = Number(item.bobot_tugas) || 30;
    item.bobot_uts = Number(item.bobot_uts) || 35;
    item.bobot_uas = Number(item.bobot_uas) || 35;
    item.nilai_tugas = Number(item.nilai_tugas) || 0;
    item.nilai_uts = Number(item.nilai_uts) || 0;
    item.nilai_uas = Number(item.nilai_uas) || 0;
  });
  dataRutinitas.forEach(item => {
    item.mulai = normalizeDateStr(item.mulai);
    item.siklus = Number(item.siklus) || 7;
    item.streak = Number(item.streak) || 0;
  });
  dataTagihan.forEach(item => {
    item.jatuh_tempo = normalizeDateStr(item.jatuh_tempo);
    item.nominal = Number(item.nominal) || 0;
    item.siklus = Number(item.siklus) || 30;
  });
  dataGoals.forEach(item => {
    item.target = Number(item.target) || 1000000;
    item.terkumpul = Number(item.terkumpul) || 0;
  });
}

sanitizeAllData();

function saveLocal(triggerAuto = true) {
  localStorage.setItem('ezar_keuangan', JSON.stringify(dataKeuangan));
  localStorage.setItem('ezar_jadwal', JSON.stringify(dataJadwal));
  localStorage.setItem('ezar_tugas', JSON.stringify(dataTugas));
  localStorage.setItem('ezar_ujian', JSON.stringify(dataUjian));
  localStorage.setItem('ezar_nilai', JSON.stringify(dataNilai));
  localStorage.setItem('ezar_rutinitas', JSON.stringify(dataRutinitas));
  localStorage.setItem('ezar_tagihan', JSON.stringify(dataTagihan));
  localStorage.setItem('ezar_piutang', JSON.stringify(dataPiutang));
  localStorage.setItem('ezar_goals_v9', JSON.stringify(dataGoals));
  localStorage.setItem('ezar_focus_meta', JSON.stringify(focusNoteMeta));
  updateSyncBadge();

  if (triggerAuto && autoSyncEnabled && navigator.onLine && getPendingSyncCount() > 0) {
    clearTimeout(_autoSyncTimer);
    _autoSyncTimer = setTimeout(() => {
      syncAllData(true);
    }, 3500);
  }
}

function getPendingSyncCount() {
  let count = 0;
  [dataKeuangan, dataJadwal, dataTugas, dataUjian, dataNilai, dataRutinitas, dataTagihan, dataGoals].forEach(arr => {
    arr.forEach(item => { if (!item.isSynced) count++; });
  });
  if (!focusNoteMeta.isSynced && focusNoteMeta.isi) count++;
  return count;
}

function updateSyncBadge() {
  const count = getPendingSyncCount();
  const badge = document.getElementById('syncCountBadge');
  const status = document.getElementById('syncStatusText');
  if (badge) badge.textContent = count;
  if (status) {
    status.textContent = count > 0 ? `${count} belum sync` : 'Tersinkron';
  }
}

async function syncAllData(isSilent = false) {
  if (!navigator.onLine) {
    if (!isSilent) showToast('Sedang offline. Data tersimpan aman di HP.');
    return;
  }
  const btn = document.getElementById('btnSync');
  if (btn && !isSilent) btn.classList.add('opacity-70', 'pointer-events-none');

  const statusEl = document.getElementById('syncStatusText');
  if (statusEl && isSilent) statusEl.textContent = 'Auto-sync...';

  const payload = {
    keuangan: dataKeuangan,
    jadwal: dataJadwal,
    tugas: dataTugas,
    ujian: dataUjian,
    nilai: dataNilai,
    rutinitas: dataRutinitas,
    tagihan: dataTagihan,
    goals: dataGoals,
    catatan: focusNoteMeta.isi ? [{
      id: focusNoteMeta.id || 'note_main',
      isi: focusNoteMeta.isi,
      updated_at: focusNoteMeta.updatedAt || new Date().toISOString()
    }] : []
  };

  try {
    await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    [dataKeuangan, dataJadwal, dataTugas, dataUjian, dataNilai, dataRutinitas, dataTagihan, dataGoals].forEach(arr => {
      arr.forEach(item => { item.isSynced = true; });
    });
    focusNoteMeta.isSynced = true;

    const nowStr = `${getCurrentTimeStr()} ${getActiveTimezoneConfig().label}`;
    localStorage.setItem('ezar_last_sync', nowStr);
    const lastSyncEl = document.getElementById('lastSyncTime');
    if (lastSyncEl) lastSyncEl.textContent = `Sync: ${nowStr}`;

    saveLocal(false);
    if (!isSilent) showToast('Semua data v9.0 berhasil disinkronkan ke Google Sheets!');
  } catch (err) {
    if (!isSilent) showToast('Gagal sinkronisasi. Periksa koneksi internet.');
  } finally {
    if (btn) btn.classList.remove('opacity-70', 'pointer-events-none');
  }
}

async function pullFromCloud() {
  if (!navigator.onLine) {
    showToast('Butuh koneksi internet untuk menarik data dari Cloud.');
    return;
  }
  showToast('Menarik seluruh data dari Google Sheets...');
  try {
    const res = await fetch(GOOGLE_SCRIPT_URL);
    const json = await res.json();
    if (json.status === 'success' && json.data) {
      const d = json.data;
      if (Array.isArray(d.keuangan)) dataKeuangan = d.keuangan.map(x => ({ ...x, isSynced: true }));
      if (Array.isArray(d.jadwal)) dataJadwal = d.jadwal.map(x => ({ ...x, isSynced: true }));
      if (Array.isArray(d.tugas)) dataTugas = d.tugas.map(x => ({ ...x, isSynced: true }));
      if (Array.isArray(d.ujian)) dataUjian = d.ujian.map(x => ({ ...x, isSynced: true }));
      if (Array.isArray(d.nilai)) dataNilai = d.nilai.map(x => ({ ...x, isSynced: true }));
      if (Array.isArray(d.rutinitas)) dataRutinitas = d.rutinitas.map(x => ({ ...x, isSynced: true }));
      if (Array.isArray(d.tagihan)) dataTagihan = d.tagihan.map(x => ({ ...x, isSynced: true }));
      if (Array.isArray(d.goals) && d.goals.length > 0) {
        dataGoals = d.goals.map(x => ({ ...x, isSynced: true }));
      }
      if (Array.isArray(d.catatan) && d.catatan.length > 0) {
        focusNoteMeta = {
          id: d.catatan[0].id || 'note_main',
          isi: d.catatan[0].isi || '',
          updatedAt: d.catatan[0].updated_at || '',
          isSynced: true
        };
        const box = document.getElementById('focusNotesInput');
        if (box) box.value = focusNoteMeta.isi;
      }

      sanitizeAllData();
      saveLocal(false);
      renderAll();
      showToast('Data Cloud berhasil dipulihkan ke aplikasi!');
    } else {
      showToast('Respons server tidak valid.');
    }
  } catch (err) {
    showToast('Gagal menarik data. Pastikan deployment Apps Script terbaru aktif.');
  }
}

function exportBackupJSON() {
  const backup = {
    version: 'v9.0',
    exportedAt: new Date().toISOString(),
    profile: userProfile,
    budgetBulanan,
    goals: dataGoals,
    keuangan: dataKeuangan,
    jadwal: dataJadwal,
    tugas: dataTugas,
    ujian: dataUjian,
    nilai: dataNilai,
    rutinitas: dataRutinitas,
    tagihan: dataTagihan,
    piutang: dataPiutang,
    catatan: focusNoteMeta
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `EzarTracker_Backup_${getTodayDateStr()}.json`;
  a.click();
  showToast('File Backup JSON v9.0 diunduh!');
}

function importBackupJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (ev) {
    try {
      const data = JSON.parse(ev.target.result);
      if (data.keuangan) dataKeuangan = data.keuangan.map(x => ({ ...x, isSynced: false }));
      if (data.jadwal) dataJadwal = data.jadwal.map(x => ({ ...x, isSynced: false }));
      if (data.tugas) dataTugas = data.tugas.map(x => ({ ...x, isSynced: false }));
      if (data.ujian) dataUjian = data.ujian.map(x => ({ ...x, isSynced: false }));
      if (data.nilai) dataNilai = data.nilai.map(x => ({ ...x, isSynced: false }));
      if (data.rutinitas) dataRutinitas = data.rutinitas.map(x => ({ ...x, isSynced: false }));
      if (data.tagihan) dataTagihan = data.tagihan.map(x => ({ ...x, isSynced: false }));
      if (data.piutang) dataPiutang = data.piutang;
      if (data.goals && data.goals.length > 0) dataGoals = data.goals.map(x => ({ ...x, isSynced: false }));
      if (data.catatan) focusNoteMeta = { ...data.catatan, isSynced: false };
      if (data.budgetBulanan) {
        budgetBulanan = Number(data.budgetBulanan);
        localStorage.setItem('ezar_budget_bulanan', budgetBulanan);
      }
      if (data.profile) {
        userProfile = data.profile;
        localStorage.setItem('ezar_profile_v7', JSON.stringify(userProfile));
      }
      sanitizeAllData();
      saveLocal();
      applyUserProfile();
      renderAll();
      showToast('Restore JSON berhasil! Tekan Sync untuk upload ke Cloud.');
    } catch (err) {
      showToast('Format file JSON tidak valid.');
    }
  };
  reader.readAsText(file);
}