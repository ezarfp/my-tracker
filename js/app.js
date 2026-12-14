function refreshIconsSafe() {
  if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
    lucide.createIcons();
  }
}

function showToast(msg) {
  const box = document.getElementById('toastBox');
  if (!box) return;
  box.textContent = msg;
  box.classList.remove('opacity-0', 'translate-y-4');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    box.classList.add('opacity-0', 'translate-y-4');
  }, 2600);
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-section').forEach(sec => sec.classList.add('hidden'));
  const target = document.getElementById(`tab-${tabName}`);
  if (target) target.classList.remove('hidden');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    const active = btn.dataset.tab === tabName;
    btn.className = active
      ? 'nav-btn flex flex-col items-center justify-center py-2 px-3 rounded-2xl nav-glass-active transition'
      : 'nav-btn flex flex-col items-center justify-center py-2 px-3 rounded-2xl text-slate-600 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-slate-800/50 transition';
  });

  if (tabName === 'duit') {
    setTimeout(renderChartsKeuangan, 60);
  }
  refreshIconsSafe();
}

function switchSubKuliah(subName) {
  document.querySelectorAll('.sub-kuliah').forEach(el => el.classList.add('hidden'));
  const target = document.getElementById(`sub-${subName}`);
  if (target) target.classList.remove('hidden');

  document.querySelectorAll('.sub-kuliah-btn').forEach(btn => {
    const active = btn.dataset.sub === subName;
    btn.className = active
      ? 'sub-kuliah-btn flex-1 py-2 rounded-xl text-xs font-extrabold bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm transition'
      : 'sub-kuliah-btn flex-1 py-2 rounded-xl text-xs font-bold text-slate-500 transition';
  });
  refreshIconsSafe();
}

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('ezar_dark_mode', isDark ? '1' : '0');
  if (!document.getElementById('tab-duit').classList.contains('hidden')) {
    renderChartsKeuangan();
  }
}

function ubahZonaWaktu(val) {
  localStorage.setItem('ezar_tz_pref', val);
  updateHeaderClock();
  showToast(`Zona waktu diatur ke ${val === 'auto' ? 'Otomatis' : val}`);
}

function updateHeaderClock() {
  const { label } = getActiveTimezoneConfig();
  const dateHeader = document.getElementById('homeDateHeader');
  if (dateHeader) {
    const dayName = HARI_ORDER[new Date().getDay()];
    dateHeader.textContent = `${dayName}, ${formatDisplayDate(getTodayDateStr())} • ${label}`;
  }
}

function applyUserProfile() {
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

  setTxt('profileDisplayName', userProfile.nama || 'Ezar Faad Pratama');
  setTxt('profileDisplayUniv', userProfile.universitas || 'Telkom University Purwokerto');
  setTxt('profileDisplayJurusan', `${userProfile.jurusan || 'S1 Teknik Informatika'} • ${userProfile.kelas || 'PS1IF-14-REG-03'}`);
  setTxt('kuliahSubHeader', `${userProfile.kelas || 'PS1IF-14-REG-03'} • ${userProfile.universitas || 'Telkom University'}`);

  const firstName = (userProfile.nama || 'Ezar').split(' ')[0];
  setTxt('homeGreeting', `Halo, ${firstName} 👋`);

  setVal('inputProfNama', userProfile.nama || '');
  setVal('inputProfUniv', userProfile.universitas || '');
  setVal('inputProfJurusan', userProfile.jurusan || '');
  setVal('inputProfKelas', userProfile.kelas || '');
  setVal('inputBudgetBulanan', formatRibuanStr(budgetBulanan));

  const avatar = document.getElementById('profileAvatarImg');
  if (avatar && userProfile.foto) avatar.src = userProfile.foto;
}

function simpanProfil(e) {
  e.preventDefault();
  userProfile.nama = document.getElementById('inputProfNama').value.trim();
  userProfile.universitas = document.getElementById('inputProfUniv').value.trim();
  userProfile.jurusan = document.getElementById('inputProfJurusan').value.trim();
  userProfile.kelas = document.getElementById('inputProfKelas').value.trim();
  localStorage.setItem('ezar_profile_v7', JSON.stringify(userProfile));
  applyUserProfile();
  showToast('Profil lengkap berhasil disimpan!');
}

function uploadFotoProfil(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (ev) {
    userProfile.foto = ev.target.result;
    localStorage.setItem('ezar_profile_v7', JSON.stringify(userProfile));
    applyUserProfile();
    showToast('Foto profil diperbarui!');
  };
  reader.readAsDataURL(file);
}

function updateOnlineStatus() {
  const dot = document.getElementById('onlineDot');
  const lbl = document.getElementById('onlineLabel');
  if (!dot || !lbl) return;
  if (navigator.onLine) {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
    lbl.textContent = 'Online';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-amber-500';
    lbl.textContent = 'Offline';
  }
}

// ==========================================
// KEAMANAN: PIN LOCK & PREFERENSI PRIVASI
// ==========================================
let pinBuffer = '';

function initSecurityLock() {
  const savedPin = localStorage.getItem('ezar_app_pin') || '';
  const unlocked = sessionStorage.getItem('ezar_pin_unlocked') === '1';
  const lockScreen = document.getElementById('pinLockScreen');
  if (!lockScreen) return;

  if (savedPin && !unlocked) {
    pinBuffer = '';
    updatePinDots();
    lockScreen.classList.remove('hidden');
  } else {
    lockScreen.classList.add('hidden');
  }
}

function pressPinKey(digit) {
  const savedPin = localStorage.getItem('ezar_app_pin') || '';
  if (!savedPin) return;
  if (pinBuffer.length >= savedPin.length) return;

  pinBuffer += String(digit);
  updatePinDots();

  if (pinBuffer.length === savedPin.length) {
    if (pinBuffer === savedPin) {
      sessionStorage.setItem('ezar_pin_unlocked', '1');
      document.getElementById('pinLockScreen').classList.add('hidden');
      showToast('Kunci dibuka!');
    } else {
      const errEl = document.getElementById('pinErrorMsg');
      if (errEl) errEl.classList.remove('hidden');
      setTimeout(() => {
        pinBuffer = '';
        updatePinDots();
        if (errEl) errEl.classList.add('hidden');
      }, 650);
    }
  }
}

function backspacePinKey() {
  pinBuffer = pinBuffer.slice(0, -1);
  updatePinDots();
}

function updatePinDots() {
  const savedPin = localStorage.getItem('ezar_app_pin') || '0000';
  const dotsWrap = document.getElementById('pinDotsContainer');
  if (!dotsWrap) return;
  let html = '';
  for (let i = 0; i < savedPin.length; i++) {
    const filled = i < pinBuffer.length;
    html += `<span class="w-3.5 h-3.5 rounded-full transition-all ${filled ? 'bg-indigo-500 scale-110 shadow-md shadow-indigo-500/40' : 'bg-slate-300 dark:bg-slate-700'}"></span>`;
  }
  dotsWrap.innerHTML = html;
}

function simpanPengaturanPin(e) {
  e.preventDefault();
  const val = (document.getElementById('inputSetPin').value || '').replace(/\D/g, '');
  if (!val) {
    localStorage.removeItem('ezar_app_pin');
    sessionStorage.removeItem('ezar_pin_unlocked');
    showToast('Kunci PIN dinonaktifkan.');
    updateSecuritySettingsUI();
    return;
  }
  if (val.length < 4 || val.length > 6) {
    showToast('PIN harus 4 sampai 6 digit angka.');
    return;
  }
  localStorage.setItem('ezar_app_pin', val);
  sessionStorage.setItem('ezar_pin_unlocked', '1');
  document.getElementById('inputSetPin').value = '';
  updateSecuritySettingsUI();
  showToast(`Kunci PIN (${val.length} digit) berhasil diaktifkan!`);
}

function toggleAutoHideSaldoPref(checked) {
  localStorage.setItem('ezar_auto_hide_default', checked ? '1' : '0');
  if (checked) {
    isSaldoHidden = true;
    localStorage.setItem('ezar_hide_saldo', 'true');
  }
  renderKeuangan();
  showToast(checked ? 'Saldo otomatis disembunyikan saat buka app.' : 'Auto-hide saldo dimatikan.');
}

function toggleAutoSyncPref(checked) {
  autoSyncEnabled = checked;
  localStorage.setItem('ezar_auto_sync', checked ? 'true' : 'false');
  showToast(checked ? 'Auto-Sync cerdas aktif.' : 'Auto-Sync dimatikan (Sync manual).');
}

function updateSecuritySettingsUI() {
  const savedPin = localStorage.getItem('ezar_app_pin') || '';
  const statusEl = document.getElementById('pinStatusBadge');
  if (statusEl) {
    statusEl.textContent = savedPin ? `AKTIF (${savedPin.length} Digit)` : 'NONAKTIF';
    statusEl.className = savedPin
      ? 'text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600'
      : 'text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-500';
  }
  const chkHide = document.getElementById('chkAutoHideSaldo');
  if (chkHide) chkHide.checked = localStorage.getItem('ezar_auto_hide_default') === '1';

  const chkSync = document.getElementById('chkAutoSync');
  if (chkSync) chkSync.checked = autoSyncEnabled;
}

function renderAll() {
  renderKeuangan();
  renderJadwal();
  renderTugas();
  renderUjian();
  renderNilai();
  renderRutinitas();
  renderWeeklyReview();
  updateSyncBadge();
  updatePomoStatsUI();
  refreshIconsSafe();
}

document.addEventListener('DOMContentLoaded', () => {
  if (localStorage.getItem('ezar_dark_mode') === '1') {
    document.documentElement.classList.add('dark');
  }
  if (localStorage.getItem('ezar_auto_hide_default') === '1') {
    isSaldoHidden = true;
    localStorage.setItem('ezar_hide_saldo', 'true');
  }

  const tzSelect = document.getElementById('selectTimezonePref');
  if (tzSelect) tzSelect.value = localStorage.getItem('ezar_tz_pref') || 'auto';

  const lastSync = localStorage.getItem('ezar_last_sync');
  const lastSyncEl = document.getElementById('lastSyncTime');
  if (lastSync && lastSyncEl) lastSyncEl.textContent = `Sync: ${lastSync}`;

  const notesBox = document.getElementById('focusNotesInput');
  if (notesBox) notesBox.value = focusNoteMeta.isi || '';

  initSecurityLock();
  updateSecuritySettingsUI();
  applyUserProfile();
  updateHeaderClock();
  setHariJadwal(selectedHariJadwal);
  updateOnlineStatus();
  renderAll();
});

window.addEventListener('online', () => {
  updateOnlineStatus();
  if (autoSyncEnabled && getPendingSyncCount() > 0) syncAllData(true);
});
window.addEventListener('offline', updateOnlineStatus);