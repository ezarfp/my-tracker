let dataKeuangan = JSON.parse(localStorage.getItem('ezar_keuangan')) || [];
let dataTugas = JSON.parse(localStorage.getItem('ezar_tugas')) || [];
let dataJadwal = JSON.parse(localStorage.getItem('ezar_jadwal')) || [];
let dataNilai = JSON.parse(localStorage.getItem('ezar_nilai')) || [];
let dataRutinitas = JSON.parse(localStorage.getItem('ezar_rutinitas')) || [];
let dataUjian = JSON.parse(localStorage.getItem('ezar_ujian')) || [];
let dataPiutang = JSON.parse(localStorage.getItem('ezar_piutang')) || [];
let dataTagihan = JSON.parse(localStorage.getItem('ezar_tagihan')) || [];

let deletedKeuangan = JSON.parse(localStorage.getItem('ezar_del_keuangan')) || [];
let deletedTugas = JSON.parse(localStorage.getItem('ezar_del_tugas')) || [];
let deletedJadwal = JSON.parse(localStorage.getItem('ezar_del_jadwal')) || [];
let deletedNilai = JSON.parse(localStorage.getItem('ezar_del_nilai')) || [];
let deletedRutinitas = JSON.parse(localStorage.getItem('ezar_del_rutinitas')) || [];
let deletedUjian = JSON.parse(localStorage.getItem('ezar_del_ujian')) || [];
let deletedPiutang = JSON.parse(localStorage.getItem('ezar_del_piutang')) || [];
let deletedTagihan = JSON.parse(localStorage.getItem('ezar_del_tagihan')) || [];

let hideSaldo = localStorage.getItem('ezar_hide_saldo') === 'true';
let budgetBulanan = Number(localStorage.getItem('ezar_budget_bulanan')) || 2000000;
let namaTabungan = localStorage.getItem('ezar_goal_nama') || 'Dana Darurat';
let targetTabungan = Number(localStorage.getItem('ezar_goal_target')) || 2000000;

let filterTipeKeu = 'ALL';
let filterAkunKeu = 'ALL';
let activeHariJadwal = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date().getDay()];
if (activeHariJadwal === 'Minggu') activeHariJadwal = 'Senin';

let userProfile = JSON.parse(localStorage.getItem('ezar_profile_v7')) || {
  nama: 'Ezar Faad Pratama',
  universitas: 'Telkom University Purwokerto',
  jurusan: 'S1 Teknik Informatika',
  kelas: 'PS1IF-14-REG-03',
  foto: ''
};

let focusNoteMeta = JSON.parse(localStorage.getItem('ezar_focus_meta')) || {
  id: 'note-main',
  isi: localStorage.getItem('ezar_focus_notes') || '',
  updatedAt: new Date().toISOString(),
  isSynced: true
};

function sanitizeAllData() {
  dataKeuangan.forEach(k => { k.tanggal = normalizeDateStr(k.tanggal); });
  dataTugas.forEach(t => { t.deadline = normalizeDateStr(t.deadline); });
  dataJadwal.forEach(j => {
    j.jam_mulai = normalizeTimeStr(j.jam_mulai);
    j.jam_selesai = normalizeTimeStr(j.jam_selesai);
  });
  dataRutinitas.forEach(r => {
    r.terakhir_selesai = normalizeDateStr(r.terakhir_selesai);
    r.jadwal_berikutnya = normalizeDateStr(r.jadwal_berikutnya);
  });
  dataUjian.forEach(u => {
    u.tanggal = normalizeDateStr(u.tanggal);
    u.jam = normalizeTimeStr(u.jam);
  });
  dataPiutang.forEach(p => { p.tanggal = normalizeDateStr(p.tanggal); });
  dataTagihan.forEach(tg => { tg.jatuh_tempo = normalizeDateStr(tg.jatuh_tempo); });
}

sanitizeAllData();

function saveLocal() {
  sanitizeAllData();
  localStorage.setItem('ezar_keuangan', JSON.stringify(dataKeuangan));
  localStorage.setItem('ezar_tugas', JSON.stringify(dataTugas));
  localStorage.setItem('ezar_jadwal', JSON.stringify(dataJadwal));
  localStorage.setItem('ezar_nilai', JSON.stringify(dataNilai));
  localStorage.setItem('ezar_rutinitas', JSON.stringify(dataRutinitas));
  localStorage.setItem('ezar_ujian', JSON.stringify(dataUjian));
  localStorage.setItem('ezar_piutang', JSON.stringify(dataPiutang));
  localStorage.setItem('ezar_tagihan', JSON.stringify(dataTagihan));

  localStorage.setItem('ezar_del_keuangan', JSON.stringify(deletedKeuangan));
  localStorage.setItem('ezar_del_tugas', JSON.stringify(deletedTugas));
  localStorage.setItem('ezar_del_jadwal', JSON.stringify(deletedJadwal));
  localStorage.setItem('ezar_del_nilai', JSON.stringify(deletedNilai));
  localStorage.setItem('ezar_del_rutinitas', JSON.stringify(deletedRutinitas));
  localStorage.setItem('ezar_del_ujian', JSON.stringify(deletedUjian));
  localStorage.setItem('ezar_del_piutang', JSON.stringify(deletedPiutang));
  localStorage.setItem('ezar_del_tagihan', JSON.stringify(deletedTagihan));

  localStorage.setItem('ezar_focus_meta', JSON.stringify(focusNoteMeta));
  localStorage.setItem('ezar_focus_notes', focusNoteMeta.isi || '');

  updateSyncBadge();
  renderAll();
}

function getUnsyncedCount() {
  const noteUnsynced = focusNoteMeta && focusNoteMeta.isSynced === false ? 1 : 0;
  return (
    dataKeuangan.filter(i => !i.isSynced).length +
    dataTugas.filter(i => !i.isSynced).length +
    dataJadwal.filter(i => !i.isSynced).length +
    dataNilai.filter(i => !i.isSynced).length +
    dataRutinitas.filter(i => !i.isSynced).length +
    dataUjian.filter(i => !i.isSynced).length +
    dataPiutang.filter(i => !i.isSynced).length +
    dataTagihan.filter(i => !i.isSynced).length +
    deletedKeuangan.length + deletedTugas.length + deletedJadwal.length +
    deletedNilai.length + deletedRutinitas.length + deletedUjian.length +
    deletedPiutang.length + deletedTagihan.length + noteUnsynced
  );
}

function updateSyncBadge() {
  const count = getUnsyncedCount();
  const badge = document.getElementById('syncCountBadge');
  const status = document.getElementById('syncStatusText');
  if (badge) badge.textContent = count;
  if (status) {
    status.textContent = !navigator.onLine ? 'Mode Offline' : count > 0 ? `${count} belum sync` : 'Tersinkron';
  }
}

async function syncAllData() {
  if (!navigator.onLine) {
    showToast('Sedang offline. Data aman di memori HP!');
    return;
  }
  const btn = document.getElementById('btnSync');
  if (btn) btn.classList.add('opacity-70', 'pointer-events-none');

  const payload = {
    keuangan: dataKeuangan.filter(i => !i.isSynced),
    tugas: dataTugas.filter(i => !i.isSynced),
    jadwal: dataJadwal.filter(i => !i.isSynced),
    nilai: dataNilai.filter(i => !i.isSynced),
    rutinitas: dataRutinitas.filter(i => !i.isSynced),
    ujian: dataUjian.filter(i => !i.isSynced),
    piutang: dataPiutang.filter(i => !i.isSynced),
    tagihan: dataTagihan.filter(i => !i.isSynced),
    catatan: focusNoteMeta.isSynced === false ? [{ id: 'note-main', isi: focusNoteMeta.isi, updatedAt: focusNoteMeta.updatedAt }] : [],
    deletedKeuangan, deletedTugas, deletedJadwal, deletedNilai, deletedRutinitas, deletedUjian, deletedPiutang, deletedTagihan
  };

  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (json.status === 'success') {
      [dataKeuangan, dataTugas, dataJadwal, dataNilai, dataRutinitas, dataUjian, dataPiutang, dataTagihan].forEach(arr => {
        arr.forEach(item => item.isSynced = true);
      });
      focusNoteMeta.isSynced = true;
      deletedKeuangan = []; deletedTugas = []; deletedJadwal = []; deletedNilai = [];
      deletedRutinitas = []; deletedUjian = []; deletedPiutang = []; deletedTagihan = [];

      const { label } = getActiveTimezoneConfig();
      const nowStr = `${getCurrentTimeStr()} ${label}`;
      localStorage.setItem('ezar_last_sync', nowStr);
      const lastSyncEl = document.getElementById('lastSyncTime');
      if (lastSyncEl) lastSyncEl.textContent = `Sync: ${nowStr}`;

      saveLocal();
      showToast('☁️ Semua data & catatan berhasil tersinkron!');
    }
  } catch (err) {
    showToast('Gagal sync ke server. Coba lagi nanti.');
  } finally {
    if (btn) btn.classList.remove('opacity-70', 'pointer-events-none');
  }
}

async function pullFromCloud() {
  if (!navigator.onLine) {
    showToast('Butuh koneksi internet untuk menarik data.');
    return;
  }
  showToast('Menarik data terbaru dari Google Sheets...');
  try {
    const res = await fetch(GOOGLE_SCRIPT_URL);
    const json = await res.json();
    if (json.status === 'success' && json.data) {
      const d = json.data;
      if (d.keuangan) dataKeuangan = d.keuangan.map(i => ({ ...i, tanggal: normalizeDateStr(i.tanggal), isSynced: true }));
      if (d.tugas) dataTugas = d.tugas.map(i => ({ ...i, deadline: normalizeDateStr(i.deadline), isSynced: true }));
      if (d.jadwal) dataJadwal = d.jadwal.map(i => ({ ...i, jam_mulai: normalizeTimeStr(i.jam_mulai), jam_selesai: normalizeTimeStr(i.jam_selesai), isSynced: true }));
      if (d.nilai) dataNilai = d.nilai.map(i => ({ ...i, isSynced: true }));
      if (d.rutinitas) dataRutinitas = d.rutinitas.map(i => ({ ...i, terakhir_selesai: normalizeDateStr(i.terakhir_selesai), jadwal_berikutnya: normalizeDateStr(i.jadwal_berikutnya), isSynced: true }));
      if (d.ujian) dataUjian = d.ujian.map(i => ({ ...i, tanggal: normalizeDateStr(i.tanggal), jam: normalizeTimeStr(i.jam), isSynced: true }));
      if (d.piutang) dataPiutang = d.piutang.map(i => ({ ...i, tanggal: normalizeDateStr(i.tanggal), isSynced: true }));
      if (d.tagihan) dataTagihan = d.tagihan.map(i => ({ ...i, jatuh_tempo: normalizeDateStr(i.jatuh_tempo), isSynced: true }));
      if (d.catatan && d.catatan.length > 0) {
        const mainNote = d.catatan.find(c => c.id === 'note-main') || d.catatan[0];
        focusNoteMeta = { id: 'note-main', isi: mainNote.isi || '', updatedAt: mainNote.updatedAt || new Date().toISOString(), isSynced: true };
        const box = document.getElementById('focusNotesInput');
        if (box) box.value = focusNoteMeta.isi;
      }

      saveLocal();
      showToast('✅ Data berhasil dipulihkan dari Cloud!');
    }
  } catch (err) {
    showToast('Gagal menarik data dari Google Sheets.');
  }
}

function exportBackupJSON() {
  const backup = {
    version: '8.0',
    exportedAt: new Date().toISOString(),
    userProfile, budgetBulanan, namaTabungan, targetTabungan, focusNoteMeta,
    dataKeuangan, dataTugas, dataJadwal, dataNilai, dataRutinitas, dataUjian, dataPiutang, dataTagihan
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `EzarTracker_v8_Backup_${getTodayDateStr()}.json`;
  a.click();
  showToast('File Backup JSON v8.0 diunduh!');
}

function importBackupJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (ev) {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (parsed.dataKeuangan) dataKeuangan = parsed.dataKeuangan.map(i => ({ ...i, isSynced: false }));
      if (parsed.dataTugas) dataTugas = parsed.dataTugas.map(i => ({ ...i, isSynced: false }));
      if (parsed.dataJadwal) dataJadwal = parsed.dataJadwal.map(i => ({ ...i, isSynced: false }));
      if (parsed.dataNilai) dataNilai = parsed.dataNilai.map(i => ({ ...i, isSynced: false }));
      if (parsed.dataRutinitas) dataRutinitas = parsed.dataRutinitas.map(i => ({ ...i, isSynced: false }));
      if (parsed.dataUjian) dataUjian = parsed.dataUjian.map(i => ({ ...i, isSynced: false }));
      if (parsed.dataPiutang) dataPiutang = parsed.dataPiutang.map(i => ({ ...i, isSynced: false }));
      if (parsed.dataTagihan) dataTagihan = parsed.dataTagihan.map(i => ({ ...i, isSynced: false }));
      if (parsed.focusNoteMeta) {
        focusNoteMeta = { ...parsed.focusNoteMeta, isSynced: false };
        const box = document.getElementById('focusNotesInput');
        if (box) box.value = focusNoteMeta.isi || '';
      }
      if (parsed.userProfile) {
        userProfile = parsed.userProfile;
        localStorage.setItem('ezar_profile_v7', JSON.stringify(userProfile));
        applyUserProfile();
      }
      saveLocal();
      showToast('Restore JSON berhasil! Tekan Sync untuk simpan ke Cloud.');
    } catch (err) {
      showToast('File JSON tidak valid.');
    }
  };
  reader.readAsText(file);
}