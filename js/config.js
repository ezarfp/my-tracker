const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzHPqpNSjvohXDvxezNAHmKBJfFiwq-9_Qd3Cjw3feuZhtTDX4yKLXYB4D2XmdNlCKM/exec';

function getActiveTimezoneConfig() {
  const pref = localStorage.getItem('ezar_tz_pref') || 'auto';
  if (pref === 'WIB') return { label: 'WIB', offset: 7 };
  if (pref === 'WITA') return { label: 'WITA', offset: 8 };
  if (pref === 'WIT') return { label: 'WIT', offset: 9 };

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (tz.includes('Makassar') || tz.includes('Singapore') || tz.includes('Ujung_Pandang')) {
    return { label: 'WITA', offset: 8 };
  }
  if (tz.includes('Jayapura')) {
    return { label: 'WIT', offset: 9 };
  }
  return { label: 'WIB', offset: 7 };
}

function getTodayDateStr() {
  const { offset } = getActiveTimezoneConfig();
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const local = new Date(utc + 3600000 * offset);
  const y = local.getFullYear();
  const m = String(local.getMonth() + 1).padStart(2, '0');
  const d = String(local.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentTimeStr() {
  const { offset } = getActiveTimezoneConfig();
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const local = new Date(utc + 3600000 * offset);
  const h = String(local.getHours()).padStart(2, '0');
  const m = String(local.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function normalizeDateStr(val) {
  if (!val) return getTodayDateStr();
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  if (str.includes('T')) return str.split('T')[0];
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return getTodayDateStr();
}

function normalizeTimeStr(val) {
  if (!val) return '08:00';
  const str = String(val).trim();
  const match = str.match(/(\d{1,2}):(\d{2})/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  return '08:00';
}

function formatDisplayDate(dateStr) {
  const clean = normalizeDateStr(dateStr);
  const [y, m, d] = clean.split('-');
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${Number(d)} ${bulan[Number(m) - 1] || m} ${y}`;
}

// Auto-Format Pemisah Titik Ribuan (contoh: 25000 -> 25.000)
function formatRibuanStr(num) {
  const digits = String(num || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatRibuanInput(el) {
  if (!el) return;
  const digits = el.value.replace(/\D/g, '');
  el.value = digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
}

function parseRibuan(val) {
  if (typeof val === 'number') return val;
  const digits = String(val || '').replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}