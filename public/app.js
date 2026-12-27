/* AyoFitness Web Application — Connected to Express REST API */
import { mountChat, resetChat } from './chat.js';
const API_BASE = '';

const state = {
  accessToken: localStorage.getItem('af_access') || '',
  refreshToken: localStorage.getItem('af_refresh') || '',
  user: null,
  authTab: 'login',
  page: 'dashboard',
  manageTab: 'members',
  posTab: 'catalog',
  cart: [],
  cartMemberId: '',
  cartPaymentMethod: 'cash',
  cartQrisConfirmed: false,
  calDate: new Date(),
  cache: {
    members: [],
    plans: [],
    categories: [],
    products: []
  }
};

const SVG_ICONS = {
  spark: '<path d="m10 4 2.6 7.4L20 14l-7.4 2.6L10 24l-2.6-7.4L0 14l7.4-2.6Z" transform="translate(1 -1) scale(.94)"/><path d="M19 2v6m-3-3h6"/>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  qr: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/>',
  cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  card: '<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  xCircle: '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h4"/>',
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
  panelLeft: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  shieldCheck: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
  arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'
};
function ico(name) {
  return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (SVG_ICONS[name] || '') + '</svg>';
}
function pwField(name, placeholder, extraAttrs = '') {
  return `<div class="password-wrap">
    <input class="form-input" type="password" name="${esc(name)}" placeholder="${esc(placeholder)}" ${extraAttrs} />
    <button type="button" class="pw-toggle" data-pw-toggle aria-label="Tampilkan kata sandi" title="Tampilkan / sembunyikan kata sandi">${ico('eye')}</button>
  </div>`;
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-pw-toggle]');
  if (!btn) return;
  const input = btn.parentElement?.querySelector('input');
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  btn.innerHTML = ico(show ? 'eyeOff' : 'eye');
  btn.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
});

const EMAIL_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
function normalizePhoneID(v) {
  const p = String(v || '').trim();
  if (!p) return '';
  if (p.startsWith('08')) return '+62' + p.slice(1);
  if (p.startsWith('62')) return '+' + p;
  return p;
}
function setFieldError(form, name, msg) {
  const input = form.querySelector(`[name="${name}"]`);
  if (!input) return;
  const group = input.closest('.form-group');
  if (!group) return;
  input.classList.toggle('invalid', Boolean(msg));
  input.setAttribute('aria-invalid', String(Boolean(msg)));
  let err = group.querySelector(`.field-error[data-for="${name}"]`);
  if (!msg) {
    if (err) err.remove();
    return;
  }
  if (!err) {
    err = document.createElement('span');
    err.className = 'field-error';
    err.setAttribute('role', 'alert');
    err.dataset.for = name;
    group.appendChild(err);
  }
  if (err.textContent !== msg) err.textContent = msg;
}
function clearFieldErrors(form) {
  form.querySelectorAll('.field-error').forEach(el => el.remove());
  form.querySelectorAll('.invalid').forEach(el => {
    el.classList.remove('invalid');
    el.removeAttribute('aria-invalid');
  });
}
function applyApiErrors(form, err) {
  if (Array.isArray(err?.errors) && err.errors.length) {
    err.errors.forEach(item => {
      if (item.field) setFieldError(form, item.field, item.message);
    });
  }
}
function validateFullName(v) {
  const s = String(v || '').trim();
  if (!s) return 'Nama lengkap wajib diisi.';
  if (s.length < 2) return 'Nama minimal 2 karakter.';
  if (s.length > 50) return 'Nama maksimal 50 karakter.';
  if (/\d/.test(s)) return 'Nama tidak boleh mengandung angka.';
  return '';
}
function validateEmailVal(v) {
  const s = String(v || '').trim();
  if (!s) return 'Alamat email wajib diisi.';
  if (s.length > 254 || !EMAIL_RE.test(s) || s.split('@')[0].length > 64) return 'Format alamat email tidak valid.';
  return '';
}
function validatePasswordVal(v) {
  const s = String(v || '');
  if (!s) return 'Kata sandi wajib diisi.';
  if (s.length < 8) return 'Kata sandi minimal 8 karakter.';
  if (s.length > 64) return 'Kata sandi maksimal 64 karakter.';
  if (!/[a-zA-Z]/.test(s) || !/\d/.test(s)) return 'Kata sandi harus mengandung huruf dan angka.';
  return '';
}
function validatePhoneID(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (!/^\+?[0-9]+$/.test(s)) return 'Nomor telepon hanya boleh berisi angka.';
  if (!/^\+628[1-9][0-9]{7,10}$/.test(normalizePhoneID(s))) return 'Gunakan nomor Indonesia yang valid (contoh: 081234567890).';
  return '';
}

/* ==================== HELPERS ==================== */
function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtRupiah(n) {
  const num = Number(n || 0);
  return 'Rp ' + num.toLocaleString('id-ID');
}

function fmtDate(d) {
  if (!d) return '-';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d).slice(0, 10);
  return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtDateTime(d) {
  if (!d) return '-';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function monthStartISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

function toast(msg, type = 'info') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function saveTokens(access, refresh) {
  state.accessToken = access || '';
  state.refreshToken = refresh || '';
  if (access) localStorage.setItem('af_access', access); else localStorage.removeItem('af_access');
  if (refresh) localStorage.setItem('af_refresh', refresh); else localStorage.removeItem('af_refresh');
}

let refreshPromise = null;

async function refreshSession() {
  if (!state.refreshToken) return false;
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: state.refreshToken })
      });
      const json = await res.json();
      if (!res.ok || !json.success) return false;
      saveTokens(json.data.accessToken, json.data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

const API_MAX_CONCURRENT = 1;
let apiInFlight = 0;
const apiQueue = [];
async function apiAcquire() {
  if (apiInFlight < API_MAX_CONCURRENT) { apiInFlight++; return; }
  await new Promise(resolve => apiQueue.push(resolve));
  apiInFlight++;
}
function apiRelease() {
  apiInFlight--;
  const next = apiQueue.shift();
  if (next) next();
}

async function api(path, opts = {}, retry = true) {
  const headers = { ...(opts.headers || {}) };
  if (!(opts.body instanceof FormData) && opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (state.accessToken) headers.Authorization = `Bearer ${state.accessToken}`;
  await apiAcquire();
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...opts,
      headers,
      body: opts.body instanceof FormData ? opts.body : (opts.body !== undefined ? JSON.stringify(opts.body) : undefined)
    });
  } finally {
    apiRelease();
  }

  if (res.status === 401 && retry && !path.startsWith('/auth/login') && !path.startsWith('/auth/refresh')) {
    const previousToken = state.accessToken;
    const refreshed = await refreshSession();
    if (refreshed || (state.accessToken && state.accessToken !== previousToken)) {
      return api(path, opts, false);
    }
    saveTokens('', '');
    state.user = null;
    render();
    throw new Error('Sesi berakhir. Silakan login kembali.');
  }

  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const detail = json?.errors?.length ? ` (${json.errors.map(e => e.message).join('; ')})` : '';
    throw Object.assign(new Error((json?.message || `HTTP ${res.status}`) + detail), { status: res.status });
  }
  return json;
}

function openModal(title, bodyHtml, onMount) {
  const root = document.getElementById('modal-root');
  const headerHtml = title
    ? `<div class="modal-header">
         <h3>${esc(title)}</h3>
         <button class="modal-close" id="modal-close-btn" type="button" aria-label="Tutup">${ico('x')}</button>
       </div>`
    : `<button class="modal-close" id="modal-close-btn" type="button" aria-label="Tutup" style="position:absolute;top:14px;right:14px;z-index:2">${ico('x')}</button>`;
  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-box" style="position:relative">
        ${headerHtml}
        <div id="modal-body">${bodyHtml}</div>
      </div>
    </div>`;
  document.getElementById('modal-close-btn').onclick = closeModal;
  document.getElementById('modal-backdrop').onclick = (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  };
  if (onMount) onMount(root);
}

function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
}

const statusLabels = new Map([
  ['active', ['green', 'Aktif']], ['true', ['green', 'Aktif']],
  ['confirmed', ['green', 'Dikonfirmasi']], ['present', ['green', 'Hadir']],
  ['cancelled', ['red', 'Dibatalkan']], ['expired', ['red', 'Berakhir']],
  ['false', ['red', 'Nonaktif']], ['inactive', ['amber', 'Nonaktif']],
  ['belum mulai', ['amber', 'Belum mulai']], ['corrected', ['amber', 'Dikoreksi']]
]);
function statusBadge(status) {
  const [color, label] = statusLabels.get(String(status).toLowerCase()) || ['gray', status || '-'];
  return `<span class="badge badge-${color}">${esc(label)}</span>`;
}

function drawQr(containerId, text, size = 128) {
  const el = document.getElementById(containerId);
  if (!el || !text) return;
  el.innerHTML = '';
  if (window.QRCode) {
    new window.QRCode(el, { text, width: size, height: size, colorDark: '#171A22', colorLight: '#ffffff' });
  } else {
    el.innerHTML = `<div class="mono text-sm" style="word-break:break-all;color:#171A22;padding:8px">${esc(text)}</div>`;
  }
}

/* ==================== CUSTOM DROPDOWN ENHANCER ==================== */
function upgradeSelects(root = document) {
  root.querySelectorAll('select.form-select').forEach((sel) => {
    if (sel.dataset.csEnhanced === '1') return;
    sel.dataset.csEnhanced = '1';
    const isInline = sel.style.width === 'auto';
    const wrap = document.createElement('div');
    wrap.className = 'cs-wrap' + (isInline ? ' cs-wrap-inline' : '');
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.style.display = 'none';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cs-trigger';

    const menu = document.createElement('div');
    menu.className = 'cs-menu';

    const arrowSvg = '<svg class="cs-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
    const checkSvg = '<svg class="cs-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

    function sync() {
      const activeOpt = sel.options[sel.selectedIndex] || sel.options[0];
      trigger.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(activeOpt ? activeOpt.textContent : '')}</span>${arrowSvg}`;
      menu.innerHTML = '';
      Array.from(sel.options).forEach((opt) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cs-option' + (opt.value === sel.value ? ' selected' : '');
        b.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(opt.textContent)}</span>${opt.value === sel.value ? checkSvg : ''}`;
        b.onclick = () => {
          sel.value = opt.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          sync();
          wrap.classList.remove('open');
        };
        menu.appendChild(b);
      });
    }

    trigger.onclick = (e) => {
      e.stopPropagation();
      const willOpen = !wrap.classList.contains('open');
      document.querySelectorAll('.cs-wrap.open').forEach(w => w.classList.remove('open'));
      if (willOpen) wrap.classList.add('open');
    };

    wrap.appendChild(trigger);
    wrap.appendChild(menu);
    sync();
  });
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.cs-wrap')) {
    document.querySelectorAll('.cs-wrap.open').forEach(w => w.classList.remove('open'));
  }
});

/* ==================== INSTAGRAM FLOATING LABEL ENHANCER ==================== */
function upgradeFloatingInputs(root = document) {
  root.querySelectorAll('.auth-card input.form-input, .ig-fp-wrap input.form-input').forEach((input) => {
    if (input.dataset.flEnhanced === '1') return;
    if (['hidden', 'checkbox', 'radio', 'file', 'date'].includes(input.type)) return;
    if (input.name === 'code') return; // 6-digit OTP box keeps centered numeric style
    const labelText = input.getAttribute('placeholder');
    if (!labelText) return;
    input.dataset.flEnhanced = '1';

    const wrap = document.createElement('div');
    wrap.className = 'fl-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    // Ensure CSS :not(:placeholder-shown) detects empty vs filled accurately
    input.setAttribute('placeholder', ' ');

    const lbl = document.createElement('label');
    lbl.className = 'fl-label';
    lbl.textContent = labelText;
    wrap.appendChild(lbl);

    // Hide duplicate static label above the input in auth/recovery forms if present
    const group = input.closest('.form-group');
    const staticLabel = group?.querySelector(':scope > .form-label');
    if (staticLabel) staticLabel.style.display = 'none';
  });
}

// Reuse column headings when wide admin tables stack on small screens.
function labelAdminTables() {
  if (state.user?.role !== 'admin') return;
  document.querySelectorAll('.table-wrap table:not([data-layout])').forEach(table => {
    const headers = table.tHead?.rows[0]?.cells;
    if (!headers) return;
    table.dataset.layout = headers.length >= 4 ? 'stacked' : 'compact';
    if (table.dataset.layout === 'compact') return;
    table.querySelectorAll('tbody td:not([colspan])').forEach(cell => {
      cell.dataset.label = headers[cell.cellIndex].textContent.trim();
    });
  });
}

const csObserver = new MutationObserver(() => {
  upgradeSelects(document);
  upgradeFloatingInputs(document);
  labelAdminTables();
});
if (typeof document !== 'undefined' && document.body) {
  csObserver.observe(document.body, { childList: true, subtree: true });
}

const ADMIN_PAGES = new Set(['dashboard', 'manage', 'checkin', 'pos', 'reports', 'profile']);
const MEMBER_PAGES = new Set(['dashboard', 'membership', 'attendance', 'profile']);
const MANAGE_TABS = new Set(['members', 'plans', 'subscriptions', 'payments', 'categories', 'products', 'attendance']);
const POS_TABS = new Set(['catalog', 'history']);

function saveRoute() {
  let hash = `#${state.page}`;
  if (state.page === 'manage' && state.manageTab) hash += `/${state.manageTab}`;
  if (state.page === 'pos' && state.posTab) hash += `/${state.posTab}`;
  if (window.location.hash !== hash) {
    window.history.replaceState(null, '', hash);
  }
}

function restoreRouteForRole(role) {
  const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
  const [page, sub] = raw.split('/');
  const allowed = role === 'admin' ? ADMIN_PAGES : MEMBER_PAGES;
  state.page = allowed.has(page) ? page : 'dashboard';
  if (role === 'admin' && state.page === 'manage' && MANAGE_TABS.has(sub)) {
    state.manageTab = sub;
  }
  if (role === 'admin' && state.page === 'pos' && POS_TABS.has(sub)) {
    state.posTab = sub;
  }
}

/* ==================== BOOTSTRAP ==================== */
async function init() {
  if (state.accessToken) {
    try {
      const me = await api('/auth/me');
      state.user = me.data;
      restoreRouteForRole(state.user.role);
    } catch {
      saveTokens('', '');
      state.user = null;
    }
  }
  render();
}

function confirmLogout() {
  document.getElementById('logout-dialog').showModal();
}

function logout() {
  const rt = state.refreshToken;
  if (rt) fetch(`${API_BASE}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) }).catch(() => {});
  saveTokens('', '');
  state.user = null;
  state.cart = [];
  state.page = 'dashboard';
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  toast('Anda sudah keluar.', 'success');
  render();
}

/* ==================== MAIN RENDER ==================== */
let leaveChat;
function render(section = '') {
  leaveChat?.();
  leaveChat = null;
  const app = document.getElementById('app');
  if (!state.user) {
    resetChat();
    app.innerHTML = renderAuth();
    bindAuthEvents();
    return;
  }

  const isAdmin = state.user.role === 'admin';
  saveRoute();
  const navItems = isAdmin
    ? [
        { id: 'dashboard', icon: ico('dashboard'), label: 'Beranda' },
        { id: 'manage', icon: ico('grid'), label: 'Kelola' },
        { id: 'checkin', icon: ico('qr'), label: 'Check-in' },
        { id: 'pos', icon: ico('cart'), label: 'POS' },
        { id: 'reports', icon: ico('chart'), label: 'Laporan' },
        { id: 'profile', icon: ico('user'), label: 'Profil' }
      ]
    : [
        { id: 'dashboard', icon: ico('home'), label: 'Beranda' },
        { id: 'membership', icon: ico('card'), label: 'Membership' },
        { id: 'attendance', icon: ico('calendar'), label: 'Kehadiran' },
        { id: 'profile', icon: ico('user'), label: 'Profil' }
      ];

  const pageTitles = {
    dashboard: isAdmin ? ['Dashboard Admin', 'Ringkasan operasional & pendapatan gym'] : ['Beranda Member', 'Kartu digital & ringkasan aktivitasmu'],
    manage: ['Kelola Operasional', 'Member, paket, keanggotaan, produk & kehadiran'],
    checkin: ['Presensi Check-in', 'Scan / input token QR atau check-in manual'],
    pos: ['Point of Sale (POS)', 'Kasir penjualan produk gym & riwayat transaksi'],
    reports: ['Laporan Keuangan', 'Statistik penjualan, membership & pendapatan'],
    membership: ['Membership Saya', 'Detail paket aktif dan riwayat langganan'],
    attendance: ['Kehadiran Saya', 'Kalender dan riwayat check-in gym'],
    profile: ['Profil Saya', 'Kelola informasi pribadi & sesi login']
  };
  const [title, sub] = pageTitles[state.page] || ['AyoFitness', 'Your Fitness, Your Hub'];
  const initial = esc((state.user.name || state.user.full_name || 'U')[0].toUpperCase());
  const firstName = (state.user.name || state.user.full_name || '').trim().split(/\s+/)[0];
  const welcome = state.page === 'dashboard' && !isAdmin && firstName;

  const collapsed = localStorage.getItem('af_sidebar_collapsed') === '1';
  app.innerHTML = `
    <div class="app-shell${collapsed ? ' sidebar-collapsed' : ''}" id="app-shell">
      <aside class="sidebar" id="desktop-nav" aria-label="Menu utama">
        <div class="sidebar-brand">
          <div class="brand-badge"><img class="brand-logo-img" src="/assets/ayo_brand_emblem.png" alt="AyoFitness" /></div>
          <div>
            <div class="title">AyoFitness</div>
            <div class="subtitle">Your Fitness, Your Hub</div>
          </div>
        </div>
        <div class="nav-section">${isAdmin ? 'Panel Admin' : 'Menu Member'}</div>
        ${navItems.map(n => `
          <button class="nav-item ${state.page === n.id ? 'active' : ''}" data-nav="${n.id}" ${state.page === n.id ? 'aria-current="page"' : ''}>
            <span class="icon">${n.icon}</span><span>${n.label}</span>
          </button>`).join('')}
        <div class="sidebar-footer">
          <button class="nav-item" id="sidebar-logout">
            <span class="icon">${ico('logout')}</span><span>Keluar</span>
          </button>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar ${state.page === 'profile' ? 'profile-topbar' : ''}">
          ${state.page === 'profile' ? `<button class="profile-back" type="button" data-nav="dashboard" aria-label="Kembali ke beranda">${ico('arrowLeft')}</button>` : ''}
          <div class="topbar-left">
            <button class="sidebar-toggle-btn" id="sidebar-toggle-btn" type="button" title="Tutup / buka sidebar" aria-label="Tutup atau buka sidebar" aria-controls="desktop-nav" aria-expanded="${!collapsed}">${ico('panelLeft')}</button>
            <div>
              ${welcome ? `<div class="mobile-welcome">
                <span>${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
                <strong>Halo, ${esc(firstName)}</strong>
              </div>` : ''}
              <h2>${esc(title)}</h2>
              <div class="sub">${esc(sub)}</div>
            </div>
          </div>
          <div class="topbar-actions">
            <span class="desktop-date">${ico('calendar')}${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
            <button type="button" class="user-chip" data-nav="profile" aria-label="Buka profil saya">
              <span class="avatar-circle">${initial}</span>
              <span class="account-details">
                <span class="name">${esc(state.user.name || state.user.full_name)}</span>
                <span class="role">${isAdmin ? 'Admin' : 'Member'}</span>
              </span>
              ${ico('arrowLeft')}
            </button>
            <button class="account-shortcut" data-nav="profile" type="button" aria-label="Buka profil saya">${initial}</button>
            <button class="btn btn-danger-solid btn-sm" id="topbar-logout">${ico('logout')} Keluar</button>
          </div>
        </header>
        <main class="content" id="page-content">
          <div class="loading">Memuat data...</div>
        </main>
      </div>

      <nav class="bottom-nav">
        ${navItems.slice(0, 5).map(n => `
          <button class="bnav-btn ${state.page === n.id ? 'active' : ''} ${isAdmin && n.id === 'checkin' ? 'qr-center' : ''}" data-nav="${n.id}" ${state.page === n.id ? 'aria-current="page"' : ''}>
            <span class="ico">${n.icon}</span>
            <span>${n.label}</span>
          </button>`).join('')}
      </nav>
      ${isAdmin ? '' : '<div class="chat-widget"></div>'}
      <dialog id="logout-dialog" aria-labelledby="logout-title" aria-describedby="logout-description">
        <form method="dialog">
          <div class="logout-icon" aria-hidden="true">${ico('logout')}</div>
          <h3 id="logout-title">Yakin ingin keluar?</h3>
          <p id="logout-description">Anda perlu masuk lagi untuk mengakses akun di perangkat ini.</p>
          <div class="logout-actions">
            <button class="btn btn-outline" value="cancel" autofocus>Batal</button>
            <button class="btn btn-danger-solid" value="logout">Keluar</button>
          </div>
        </form>
      </dialog>
    </div>
  `;

  document.querySelectorAll('[data-nav]').forEach(btn => {
    btn.onclick = () => {
      if (isAdmin && btn.dataset.nav === 'checkin' && btn.classList.contains('qr-center')) {
        openFullScreenQrScanner();
        return;
      }
      stopQrScanner();
      if (state.page !== btn.dataset.nav) window.scrollTo(0, 0);
      state.page = btn.dataset.nav;
      saveRoute();
      render();
    };
  });
  document.getElementById('sidebar-logout').onclick = confirmLogout;
  document.getElementById('topbar-logout').onclick = confirmLogout;
  const logoutDialog = document.getElementById('logout-dialog');
  logoutDialog.onclick = event => {
    if (event.target === logoutDialog) logoutDialog.close('cancel');
  };
  logoutDialog.onclose = () => {
    if (logoutDialog.returnValue === 'logout') logout();
  };
  const toggleBtn = document.getElementById('sidebar-toggle-btn');
  if (toggleBtn) {
    toggleBtn.onclick = () => {
      const shell = document.getElementById('app-shell');
      const isCol = shell.classList.toggle('sidebar-collapsed');
      toggleBtn.setAttribute('aria-expanded', String(!isCol));
      localStorage.setItem('af_sidebar_collapsed', isCol ? '1' : '0');
    };
  }

  if (!isAdmin) {
    leaveChat = mountChat(app.querySelector('.chat-widget'), {
      api, ico, user: state.user,
      showMembership: () => app.querySelector('[data-nav="membership"]').click()
    });
  }
  loadPageContent(section);
}

/* ==================== AUTH VIEW ==================== */
function renderAuth() {
  return `
    <div class="auth-page">
      <section class="auth-hero">
        <div class="brand-mark">
          <div class="brand-badge"><img class="brand-logo-img" src="/assets/ayo_brand_emblem.png" alt="AyoFitness" /></div>
          <div>
            AyoFitness
            <span class="brand-sub">Your Fitness, Your Hub</span>
          </div>
        </div>
        <div class="auth-hero-body">
          <h1>Your Fitness,<br/><span>Your Hub.</span></h1>
          <p>Platform resmi keanggotaan digital dan manajemen operasional gym. Akses kartu member QR, pantau riwayat kehadiran, transaksi kasir, dan laporan dalam satu tempat.</p>
        </div>
        <div class="auth-hero-footer">
          <span>&copy; 2026 AyoFitness. All rights reserved.</span>
        </div>
      </section>

      <section class="auth-panel">
        <div class="auth-stack">
          <div class="auth-card">
            <h2 class="auth-panel-title">${state.authTab === 'login' ? 'Masuk ke AyoFitness' : 'Buat akun AyoFitness'}</h2>
            <div class="auth-brand-center">
              <div class="brand-badge-lg"><img class="brand-logo-img" src="/assets/ayo_brand_emblem.png" alt="AyoFitness" /></div>
              <div class="brand-name">AyoFitness</div>
              <div class="brand-desc">${state.authTab === 'login' ? 'Masuk ke akun Member atau Admin Anda' : 'Daftar untuk mendapatkan kartu digital & akses gym'}</div>
            </div>

            ${state.authTab === 'login' ? `
              <form id="login-form" novalidate>
                <div class="form-group">
                  <input class="form-input" type="email" name="email" placeholder="Email" autocomplete="email" maxlength="254" required aria-label="Email" />
                </div>
                <div class="form-group">
                  ${pwField('password', 'Kata sandi', 'autocomplete="current-password" maxlength="64" required aria-label="Kata sandi"')}
                </div>
                <button class="btn btn-primary btn-block mt-2" type="submit">Masuk</button>
              </form>
              <div class="auth-or">atau</div>
              <div style="text-align:center">
                <button class="auth-link-btn" id="forgot-btn" type="button">Lupa kata sandi?</button>
              </div>
            ` : `
              <form id="register-form" novalidate>
                <div class="form-group">
                  <input class="form-input" type="text" name="name" placeholder="Nama lengkap" autocomplete="name" minlength="2" maxlength="50" required aria-label="Nama lengkap" />
                </div>
                <div class="form-group">
                  <input class="form-input" type="email" name="email" placeholder="Email" autocomplete="email" maxlength="254" required aria-label="Email" />
                </div>
                <div class="form-group">
                  <input class="form-input" type="tel" name="phone" placeholder="Nomor telepon (opsional)" autocomplete="tel" maxlength="16" aria-label="Nomor telepon" />
                </div>
                <div class="form-group">
                  ${pwField('password', 'Kata sandi', 'autocomplete="new-password" minlength="8" maxlength="64" required aria-label="Kata sandi"')}
                </div>
                <div class="form-group">
                  ${pwField('confirm_password', 'Konfirmasi kata sandi', 'autocomplete="new-password" minlength="8" maxlength="64" required aria-label="Konfirmasi kata sandi"')}
                </div>
                <button class="btn btn-primary btn-block mt-2" type="submit">Daftar</button>
              </form>
              <div class="auth-card-footer">
                Dengan mendaftar, Anda dapat langsung mengakses kartu digital member AyoFitness.
              </div>
            `}
          </div>

          <div class="auth-switch-card">
            ${state.authTab === 'login'
              ? `Belum punya akun? <button type="button" data-authtab="register"><span class="auth-register-short">Daftar</span><span class="auth-register-long">Buat akun baru</span></button>`
              : `Sudah punya akun? <button type="button" data-authtab="login">Masuk</button>`}
          </div>

          <div class="auth-footer-note">
            &copy; 2026 AyoFitness · Butuh bantuan? Hubungi resepsionis.
          </div>
        </div>
      </section>
    </div>
  `;
}

function bindAuthEvents() {
  document.querySelectorAll('[data-authtab]').forEach(btn => {
    btn.onclick = () => { state.authTab = btn.dataset.authtab; render(); };
  });

  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('input', ({ target }) => {
      if (target.classList.contains('invalid')) setFieldError(loginForm, target.name, '');
    });
    loginForm.onsubmit = async (e) => {
      e.preventDefault();
      clearFieldErrors(loginForm);
      const fd = new FormData(loginForm);
      const email = String(fd.get('email') || '').trim();
      const password = String(fd.get('password') || '');
      const eErr = validateEmailVal(email);
      const pErr = !password ? 'Kata sandi wajib diisi.' : '';
      if (eErr) setFieldError(loginForm, 'email', eErr);
      if (pErr) setFieldError(loginForm, 'password', pErr);
      if (eErr || pErr) return;

      const btn = loginForm.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const res = await api('/auth/login', { method: 'POST', body: { email, password } });
        saveTokens(res.data.accessToken, res.data.refreshToken);
        state.user = res.data.user;
        state.page = 'dashboard';
        toast(`Selamat datang, ${state.user.name}!`, 'success');
        render();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        if (btn) btn.disabled = false;
      }
    };
  }

  const regForm = document.getElementById('register-form');
  if (regForm) {
    const { password: passwordInput, confirm_password: confirmInput } = regForm.elements;
    function confirmationError() {
      if (!confirmInput.value) return 'Konfirmasi kata sandi wajib diisi.';
      return confirmInput.value === passwordInput.value ? '' : 'Konfirmasi kata sandi tidak cocok.';
    }
    let submitted = false;
    regForm.addEventListener('input', ({ target }) => {
      if (!submitted) return;
      if (target === passwordInput || target === confirmInput) {
        setFieldError(regForm, 'confirm_password', confirmationError());
      }
      if (target !== confirmInput && target.classList.contains('invalid')) {
        setFieldError(regForm, target.name, '');
      }
    });
    regForm.onsubmit = async (e) => {
      e.preventDefault();
      submitted = true;
      clearFieldErrors(regForm);
      const fd = new FormData(regForm);
      const name = String(fd.get('name') || '').trim();
      const email = String(fd.get('email') || '').trim().toLowerCase();
      const phone = String(fd.get('phone') || '').trim();
      const password = String(fd.get('password') || '');

      const errs = {
        name: validateFullName(name),
        email: validateEmailVal(email),
        phone: validatePhoneID(phone),
        password: validatePasswordVal(password),
        confirm_password: confirmationError()
      };
      let hasErr = false;
      for (const [k, msg] of Object.entries(errs)) {
        if (msg) { setFieldError(regForm, k, msg); hasErr = true; }
      }
      if (hasErr) {
        regForm.querySelector('.invalid')?.focus();
        return;
      }

      const body = { name, email, password };
      if (phone) body.phone = phone;
      const btn = regForm.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        await api('/auth/register', { method: 'POST', body });
        toast('Registrasi berhasil! Silakan masuk dengan akun Anda.', 'success');
        state.authTab = 'login';
        render();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        if (btn) btn.disabled = false;
      }
    };
  }

  const forgotBtn = document.getElementById('forgot-btn');
  if (forgotBtn) {
    forgotBtn.onclick = () => {
      let fpEmail = '';
      let fpCode = '';

      function showStep(step) {
        if (step === 1) {
          openModal('', `
            <div class="ig-fp-wrap">
              <div class="ig-fp-icon">${ico('lock')}</div>
              <div class="ig-fp-title">Kesulitan masuk?</div>
              <div class="ig-fp-desc">Masukkan email Anda dan kami akan mengirimkan kode 6 digit untuk memulihkan akses akun Anda.</div>
              <form id="fp-req-form" novalidate>
                <div class="form-group">
                  <input class="form-input" name="email" type="email" placeholder="Email terdaftar" autocomplete="email" value="${esc(fpEmail)}" required aria-label="Alamat email" />
                </div>
                <button class="btn btn-primary btn-block" type="submit">Kirim kode login</button>
              </form>
              <div class="auth-or">atau</div>
              <button type="button" class="auth-link-btn" id="fp-has-code">Sudah punya kode 6 digit?</button>
              <div class="ig-fp-footer">
                <button type="button" id="fp-back-login">Kembali ke Masuk</button>
              </div>
            </div>
          `, (root) => {
            root.querySelector('#fp-back-login').onclick = closeModal;
            root.querySelector('#fp-has-code').onclick = () => {
              fpEmail = String(root.querySelector('#fp-req-form [name="email"]').value || '').trim();
              showStep(2);
            };
            root.querySelector('#fp-req-form').onsubmit = async (e) => {
              e.preventDefault();
              const form = e.target;
              clearFieldErrors(form);
              const email = String(new FormData(form).get('email') || '').trim();
              const errMsg = validateEmailVal(email);
              if (errMsg) return setFieldError(form, 'email', errMsg);
              const btn = form.querySelector('button[type="submit"]');
              if (btn) btn.disabled = true;
              try {
                const r = await api('/auth/forgot-password', { method: 'POST', body: { email } });
                fpEmail = email;
                toast(r.message || 'Kode dikirim jika email terdaftar.', 'success');
                showStep(2);
              } catch (err) {
                toast(err.message, 'error');
              } finally {
                if (btn) btn.disabled = false;
              }
            };
          });
        } else if (step === 2) {
          openModal('', `
            <div class="ig-fp-wrap">
              <div class="ig-fp-icon is-orange">${ico('mail')}</div>
              <div class="ig-fp-title">Masukkan kode keamanan</div>
              <div class="ig-fp-desc">
                ${fpEmail ? `Kami telah mengirim kode 6 digit ke <b>${esc(fpEmail)}</b>.` : 'Masukkan alamat email dan kode verifikasi 6 digit Anda.'}
              </div>
              <form id="fp-verify-form" novalidate>
                ${fpEmail ? `<input type="hidden" name="email" value="${esc(fpEmail)}" />` : `
                  <div class="form-group">
                    <input class="form-input" name="email" type="email" placeholder="Email terdaftar" autocomplete="email" required />
                  </div>
                `}
                <div class="form-group">
                  <input class="form-input mono" name="code" inputmode="numeric" maxlength="6" placeholder="000000" value="${esc(fpCode)}" style="letter-spacing:0.35em;text-align:center;font-size:21px;font-weight:800;padding:12px 14px" autocomplete="one-time-code" required aria-label="Kode verifikasi 6 digit" />
                </div>
                <button class="btn btn-primary btn-block" type="submit">Lanjutkan</button>
              </form>
              <div class="mt-3">
                <button type="button" class="auth-link-btn" id="fp-resend">Kirim ulang kode atau ganti email</button>
              </div>
              <div class="ig-fp-footer">
                <button type="button" id="fp-back-login">Kembali ke Masuk</button>
              </div>
            </div>
          `, (root) => {
            root.querySelector('#fp-back-login').onclick = closeModal;
            root.querySelector('#fp-resend').onclick = () => showStep(1);
            const codeInput = root.querySelector('[name="code"]');
            if (codeInput) {
              codeInput.oninput = () => { codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6); };
              codeInput.focus();
            }
            root.querySelector('#fp-verify-form').onsubmit = async (e) => {
              e.preventDefault();
              const form = e.target;
              clearFieldErrors(form);
              const fd = new FormData(form);
              const email = String(fd.get('email') || '').trim();
              const code = String(fd.get('code') || '').trim();
              const eErr = validateEmailVal(email);
              const cErr = !/^\d{6}$/.test(code) ? 'Kode verifikasi harus 6 digit angka.' : '';
              if (eErr) { setFieldError(form, 'email', eErr); if (!form.querySelector('[name="email"][type="email"]')) toast(eErr, 'error'); }
              if (cErr) setFieldError(form, 'code', cErr);
              if (eErr || cErr) return;
              const btn = form.querySelector('button[type="submit"]');
              if (btn) btn.disabled = true;
              try {
                await api('/auth/verify-reset-code', { method: 'POST', body: { email, code } });
                fpEmail = email;
                fpCode = code;
                toast('Kode valid! Silakan buat kata sandi baru.', 'success');
                showStep(3);
              } catch (err) {
                setFieldError(form, 'code', err.message);
                toast(err.message, 'error');
              } finally {
                if (btn) btn.disabled = false;
              }
            };
          });
        } else {
          openModal('', `
            <div class="ig-fp-wrap">
              <div class="ig-fp-icon is-green">${ico('shieldCheck')}</div>
              <div class="ig-fp-title">Buat kata sandi baru</div>
              <div class="ig-fp-desc">
                Amankan kembali akses akun Anda
                <div><span class="ig-fp-email-pill">${esc(fpEmail)}</span></div>
              </div>
              <form id="fp-reset-form" novalidate>
                <div class="form-group" style="margin-bottom:8px">
                  <label class="form-label">Kata sandi baru</label>
                  ${pwField('password', 'Kata sandi baru', 'autocomplete="new-password" minlength="8" maxlength="64" required aria-label="Kata sandi baru"')}
                  <div class="pw-strength-wrap">
                    <div class="pw-strength-bar"><div class="pw-strength-fill" id="fp-str-fill"></div></div>
                    <span class="pw-strength-lbl" id="fp-str-lbl">—</span>
                  </div>
                </div>
                <div class="pw-rules" id="fp-rules">
                  <div class="pw-rule" data-rule="len"><span class="dot">✓</span> 8–64 karakter</div>
                  <div class="pw-rule" data-rule="letter"><span class="dot">✓</span> Mengandung huruf</div>
                  <div class="pw-rule" data-rule="num"><span class="dot">✓</span> Mengandung angka</div>
                  <div class="pw-rule" data-rule="match"><span class="dot">✓</span> Konfirmasi cocok</div>
                </div>
                <div class="form-group">
                  <label class="form-label">Konfirmasi kata sandi</label>
                  ${pwField('confirm_password', 'Ulangi kata sandi baru', 'autocomplete="new-password" minlength="8" maxlength="64" required aria-label="Konfirmasi kata sandi baru"')}
                </div>
                <button class="btn btn-primary btn-block mt-2" type="submit">Simpan kata sandi baru</button>
              </form>
              <div class="ig-fp-note">Setelah berhasil, seluruh sesi login lama akan otomatis dikeluarkan demi keamanan akun.</div>
              <div class="ig-fp-footer">
                <button type="button" id="fp-back-login">Batal & kembali ke Masuk</button>
              </div>
            </div>
          `, (root) => {
            root.querySelector('#fp-back-login').onclick = closeModal;
            const form = root.querySelector('#fp-reset-form');
            const pwInput = form.querySelector('[name="password"]');
            const cfInput = form.querySelector('[name="confirm_password"]');
            const strFill = root.querySelector('#fp-str-fill');
            const strLbl = root.querySelector('#fp-str-lbl');

            function updateRules() {
              const p = pwInput.value || '';
              const c = cfInput.value || '';
              const rules = {
                len: p.length >= 8 && p.length <= 64,
                letter: /[a-zA-Z]/.test(p),
                num: /\d/.test(p),
                match: Boolean(p && c && p === c)
              };
              for (const [key, ok] of Object.entries(rules)) {
                const el = root.querySelector(`[data-rule="${key}"]`);
                if (el) el.classList.toggle('ok', ok);
              }
              const score = (rules.len ? 1 : 0) + (rules.letter ? 1 : 0) + (rules.num ? 1 : 0) + (p.length >= 12 ? 1 : 0) + (/[^a-zA-Z0-9]/.test(p) ? 1 : 0);
              if (!p) {
                strFill.style.width = '0%';
                strLbl.textContent = '—';
                strLbl.style.color = 'var(--text-muted)';
              } else if (score <= 2) {
                strFill.style.width = '33%';
                strFill.style.background = 'var(--red)';
                strLbl.textContent = 'Lemah';
                strLbl.style.color = 'var(--red)';
              } else if (score <= 3) {
                strFill.style.width = '66%';
                strFill.style.background = 'var(--amber)';
                strLbl.textContent = 'Cukup';
                strLbl.style.color = '#B45309';
              } else {
                strFill.style.width = '100%';
                strFill.style.background = 'var(--green)';
                strLbl.textContent = 'Kuat';
                strLbl.style.color = 'var(--green)';
              }
            }
            pwInput.oninput = updateRules;
            cfInput.oninput = updateRules;
            pwInput.focus();

            form.onsubmit = async (e) => {
              e.preventDefault();
              clearFieldErrors(form);
              const fd = new FormData(form);
              const password = String(fd.get('password') || '');
              const confirmPw = String(fd.get('confirm_password') || '');
              const pErr = validatePasswordVal(password);
              const cfErr = password !== confirmPw ? 'Konfirmasi kata sandi tidak cocok.' : '';
              if (pErr) setFieldError(form, 'password', pErr);
              if (cfErr) setFieldError(form, 'confirm_password', cfErr);
              if (pErr || cfErr) return;
              const btn = form.querySelector('button[type="submit"]');
              if (btn) btn.disabled = true;
              try {
                const r = await api('/auth/reset-password', { method: 'POST', body: { email: fpEmail, code: fpCode, password } });
                toast(r.message || 'Kata sandi berhasil direset. Silakan masuk.', 'success');
                closeModal();
              } catch (err) {
                toast(err.message, 'error');
              } finally {
                if (btn) btn.disabled = false;
              }
            };
          });
        }
      }

      showStep(1);
    };
  }
}

/* ==================== PAGE DISPATCHER ==================== */
async function loadPageContent(section) {
  const el = document.getElementById('page-content');
  if (!el) return;
  try {
    if (state.user.role === 'admin') {
      if (state.page === 'dashboard') return await renderAdminDashboard(el);
      if (state.page === 'manage') return await renderAdminManage(el);
      if (state.page === 'checkin') return await renderAdminCheckIn(el);
      if (state.page === 'pos') return await renderAdminPos(el);
      if (state.page === 'reports') return await renderAdminReports(el);
      if (state.page === 'profile') return renderProfile(el);
    } else {
      if (state.page === 'dashboard') return await renderMemberDashboard(el);
      if (state.page === 'membership') return await renderMemberMembership(el);
      if (state.page === 'attendance') {
        await renderMemberAttendance(el);
        if (section === 'history') el.querySelector('#attendance-history')?.scrollIntoView({ block: 'start' });
        return;
      }
      if (state.page === 'profile') return renderProfile(el);
    }
  } catch (err) {
    el.innerHTML = `<div class="card empty-state"><div class="ico">${ico('alert')}</div><div class="font-bold">Gagal memuat halaman</div><p class="text-sm mt-2">${esc(err.message)}</p><button class="btn btn-primary btn-sm mt-3" onclick="location.reload()">Muat Ulang</button></div>`;
  }
}

/* ==================== MEMBER PORTAL ==================== */
function memberCheckins(items) {
  return `<div class="table-wrap member-records">
    <table>
      <thead><tr><th>Tanggal</th><th>Waktu Check-in</th><th>Metode</th><th>Status</th></tr></thead>
      <tbody>
        ${items.map(a => {
          const date = new Date(a.check_in_at);
          const time = a.check_in_at && !Number.isNaN(date.getTime())
            ? date.toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'}) : '-';
          return `<tr>
            <td>${esc(fmtDate(a.attendance_date))}</td>
            <td><span class="record-datetime">${esc(fmtDateTime(a.check_in_at))}</span><span class="record-time">${time}</span></td>
            <td><span class="badge badge-blue">${esc(a.method || 'QR')}</span></td>
            <td>${statusBadge(a.status)}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
  </div>`;
}

async function renderMemberDashboard(el) {
  const [detailRes, subRes, attRes] = await Promise.all([
    api(`/members/${state.user.id}`),
    api('/subscriptions/me'),
    api(`/attendance?user_id=${state.user.id}&from=${monthStartISO()}&to=${todayISO()}&limit=100`)
  ]);
  const member = detailRes.data;
  const subs = subRes.data?.items || subRes.data || [];
  const activeSub = Array.isArray(subs) ? subs.find(s => (s.effective_status ?? s.status) === 'active') : null;
  const qrToken = member?.qr_token?.token_value || member?.qrToken?.token_value || member?.active_qr_token || '';
  const monthCount = attRes.data?.pagination?.total ?? (attRes.data?.items?.length || 0);
  const daysLeft = activeSub ? Math.max(0, Math.ceil((new Date(activeSub.end_date) - new Date(todayISO())) / 86400000) + 1) : 0;

  el.innerHTML = `
    <div class="stack member-dashboard">
      <section class="member-card" aria-label="Kartu member digital">
        <div class="member-card-head">
          <div class="member-brand"><img src="/assets/ayo_brand_emblem.png" alt="">AyoFitness</div>
          <span class="member-status ${activeSub ? 'is-active' : ''}">${activeSub ? 'Aktif' : 'Tidak aktif'}</span>
        </div>
        <div class="member-card-info">
          <div class="member-card-name">${esc(member.name || member.full_name || state.user.name)}</div>
          <div class="member-card-code">ID · ${esc(member.member_code || state.user.member_code || 'AF-MEMBER')}</div>
          <div class="member-card-plan">${activeSub ? esc(activeSub.plan_name || 'Membership') : 'Belum ada paket aktif'}</div>
          <div class="member-validity">${ico('calendar')} ${activeSub ? 'Berlaku s.d. ' + esc(fmtDate(activeSub.end_date)) : 'Hubungi admin untuk aktivasi'}</div>
        </div>
        ${activeSub && qrToken ? `
          <button type="button" class="qr-box clickable" id="member-qr-wrap" aria-label="Perbesar QR check-in" aria-haspopup="dialog">
            <span id="member-qr"></span>
            <span class="qr-caption"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4"/></svg>Perbesar QR</span>
          </button>
        ` : `
          <div class="qr-locked">${ico('qr')}${activeSub ? 'QR belum tersedia' : 'QR belum aktif'}</div>
        `}
      </section>

      <div class="grid-3 member-summary">
        <div class="stat-card">
          <div>
            <div class="stat-label">Hadir bulan ini</div>
            <div class="stat-value">${monthCount}</div>
            <div class="stat-meta">Check-in tercatat</div>
          </div>
          <div class="stat-icon" style="background:var(--green-soft);color:var(--green)">${ico('calendar')}</div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Sisa masa aktif</div>
            <div class="stat-value">${daysLeft} hari</div>
            <div class="stat-meta">${activeSub ? `Berakhir ${fmtDate(activeSub.end_date)}` : 'Hubungi admin untuk aktivasi'}</div>
          </div>
          <div class="stat-icon" style="background:var(--orange-soft);color:var(--orange)">${ico('clock')}</div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Status akun</div>
            <div class="stat-value">${member.is_active ? 'Aktif' : 'Nonaktif'}</div>
            <div class="stat-meta">Role: Member</div>
          </div>
          <div class="stat-icon" style="background:var(--blue-soft);color:var(--blue)">${ico('card')}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Check-in terbaru</div><div class="card-subtitle">Bulan berjalan</div></div>
          <button class="btn btn-outline btn-sm" id="go-att-btn">Lihat Kalender</button>
        </div>
        ${attRes.data?.items?.length ? memberCheckins(attRes.data.items.slice(0, 6))
          : `<div class="empty-state"><div class="ico">${ico('activity')}</div>Belum ada check-in bulan ini.</div>`}
      </div>
    </div>
  `;
  if (activeSub && qrToken) {
    drawQr('member-qr', qrToken, 256);
    const wrap = document.getElementById('member-qr-wrap');
    if (wrap) {
      wrap.onclick = () => {
        openModal('Kartu Digital QR Member', `
          <div style="display:flex;flex-direction:column;align-items:center;gap:14px;padding:8px 0">
            <div id="member-qr-zoom" style="padding:14px;background:#fff;border:1px solid var(--border);border-radius:16px"></div>
            <div class="text-center" style="text-align:center">
              <div class="font-bold" style="font-size:16px;color:var(--navy)">${esc(member.name || member.full_name || state.user.name)}</div>
              <div class="mono text-sm text-muted">${esc(member.member_code || '')}</div>
              <div class="text-sm text-muted mt-2">Tunjukkan kode QR ini ke Admin untuk check-in.</div>
            </div>
          </div>
        `, () => drawQr('member-qr-zoom', qrToken, 240));
      };
    }
  }
  document.getElementById('go-att-btn').onclick = () => { state.page = 'attendance'; render(); };
}

async function renderMemberMembership(el) {
  const res = await api('/subscriptions/me');
  const subs = res.data?.items || res.data || [];
  el.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">Riwayat & Status Membership</div>
          <div class="card-subtitle">Untuk aktivasi atau perpanjangan paket, hubungi admin gym.</div>
        </div>
      </div>
      ${subs.length ? `
        <div class="table-wrap member-plans">
          <table>
            <thead><tr><th>Paket</th><th>Mulai</th><th>Berakhir</th><th>Harga</th><th>Status</th></tr></thead>
            <tbody>
              ${subs.map(s => {
                const price = s.price_snapshot ?? s.legacy_payment_amount;
                return `<tr>
                  <td class="font-bold">${esc(s.plan_name || s.plan_id)}</td>
                  <td>${fmtDate(s.start_date)}</td>
                  <td>${fmtDate(s.end_date)}</td>
                  <td>${price == null ? 'Tidak tercatat' : fmtRupiah(price)}</td>
                  <td>${statusBadge(s.effective_status || s.status)}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `<div class="empty-state"><div class="ico">${ico('card')}</div>Belum ada riwayat membership.</div>`}
    </div>
  `;
}

async function renderMemberAttendance(el) {
  const y = state.calDate.getFullYear();
  const m = state.calDate.getMonth();
  const from = `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(y, m + 1, 0).getDate();
  const to = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  const res = await api(`/attendance?user_id=${state.user.id}&from=${from}&to=${to}&limit=100`);
  const items = res.data?.items || [];
  const presentSet = new Set(items.map(i => String(i.attendance_date).slice(0, 10)));
  const firstDow = (new Date(y, m, 1).getDay() + 6) % 7; // Monday start
  const monthLabel = state.calDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const todayStr = todayISO();

  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += `<div class="cal-day empty"></div>`;
  for (let d = 1; d <= lastDay; d++) {
    const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const cls = ['cal-day'];
    if (presentSet.has(ds)) cls.push('present');
    if (ds === todayStr) cls.push('today');
    cells += `<div class="${cls.join(' ')}">${d}</div>`;
  }

  el.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div class="card-title">${esc(monthLabel)}</div>
          <div class="flex gap-2">
            <button class="btn btn-outline btn-sm" id="cal-prev">←</button>
            <button class="btn btn-outline btn-sm" id="cal-next">→</button>
          </div>
        </div>
        <div class="cal-grid">
          ${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(h => `<div class="cal-head">${h}</div>`).join('')}
          ${cells}
        </div>
        <div class="text-sm text-muted mt-3">Total hadir bulan ini: <b>${items.length} hari</b></div>
      </div>

      <div class="card" id="attendance-history">
        <div class="card-header"><div class="card-title">Riwayat Check-in</div></div>
        ${items.length ? memberCheckins(items)
          : `<div class="empty-state"><div class="ico">${ico('calendar')}</div>Tidak ada check-in di bulan ini.</div>`}
      </div>
    </div>
  `;
  document.getElementById('cal-prev').onclick = () => { state.calDate = new Date(y, m - 1, 1); renderMemberAttendance(el); };
  document.getElementById('cal-next').onclick = () => { state.calDate = new Date(y, m + 1, 1); renderMemberAttendance(el); };
}

/* ==================== ADMIN DASHBOARD ==================== */
async function renderAdminDashboard(el) {
  const from = monthStartISO();
  const to = todayISO();
  const [membersRes, attRes, revRes, memRepRes] = await Promise.all([
    api('/members?is_active=true&limit=1'),
    api(`/attendance?date=${to}&limit=10`),
    api(`/reports/revenue/combined?from=${from}&to=${to}`),
    api(`/reports/membership?from=${from}&to=${to}`)
  ]);
  const totalMembers = membersRes.data?.pagination?.total || 0;
  const todayCheckIns = attRes.data?.pagination?.total || 0;
  const comb = revRes.data || {};
  const series = comb.daily || [];
  const activeUnique = memRepRes.data?.subscriptions?.active ?? 0;

  el.innerHTML = `
    <div class="stack">
      <div class="grid-4">
        <div class="stat-card">
          <div>
            <div class="stat-label">Member Aktif</div>
            <div class="stat-value">${totalMembers}</div>
            <div class="stat-meta">Membership aktif: ${esc(activeUnique)}</div>
          </div>
          <div class="stat-icon" style="background:var(--blue-soft);color:var(--blue)">${ico('users')}</div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Check-in Hari Ini</div>
            <div class="stat-value">${todayCheckIns}</div>
            <div class="stat-meta">${fmtDate(to)}</div>
          </div>
          <div class="stat-icon" style="background:var(--green-soft);color:var(--green)">${ico('checkCircle')}</div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Pendapatan POS (Bulan)</div>
            <div class="stat-value" style="font-size:20px">${fmtRupiah(comb.pos?.total_pendapatan ?? 0)}</div>
            <div class="stat-meta">${comb.pos?.total_transaksi ?? 0} transaksi terkonfirmasi</div>
          </div>
          <div class="stat-icon" style="background:var(--orange-soft);color:var(--orange)">${ico('cart')}</div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Pendapatan Gabungan</div>
            <div class="stat-value" style="font-size:20px">${fmtRupiah(comb.total_pendapatan ?? 0)}</div>
            <div class="stat-meta">Membership (${fmtRupiah(comb.membership?.total_pendapatan ?? 0)}) + POS</div>
          </div>
          <div class="stat-icon" style="background:var(--teal-soft);color:var(--teal)">${ico('wallet')}</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div><div class="card-title">Grafik Pendapatan Bulan Ini</div><div class="card-subtitle">${fmtDate(from)} – ${fmtDate(to)}</div></div>
            <button class="btn btn-outline btn-sm" id="dash-go-rep">Detail Laporan</button>
          </div>
          ${renderBarChart(series)}
        </div>
        <div class="card">
          <div class="card-header">
            <div><div class="card-title">Check-in Terbaru Hari Ini</div><div class="card-subtitle">Zona waktu Asia/Jakarta</div></div>
            <button class="btn btn-primary btn-sm" id="dash-go-ci">+ Check-in</button>
          </div>
          ${(attRes.data?.items || []).length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Member</th><th>Jam</th><th>Metode</th></tr></thead>
                <tbody>
                  ${attRes.data.items.slice(0, 6).map(a => `
                    <tr>
                      <td class="font-bold">${esc(a.member_name || a.full_name || '-')}</td>
                      <td>${fmtDateTime(a.check_in_at)}</td>
                      <td><span class="badge badge-blue">${esc(a.method || 'QR')}</span></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          ` : `<div class="empty-state"><div class="ico">${ico('clipboard')}</div>Belum ada check-in hari ini.</div>`}
        </div>
      </div>
    </div>
  `;
  document.getElementById('dash-go-rep').onclick = () => { state.page = 'reports'; render(); };
  document.getElementById('dash-go-ci').onclick = () => { state.page = 'checkin'; render(); };
}

function renderBarChart(series) {
  if (!Array.isArray(series) || !series.length) {
    return `<div class="empty-state"><div class="ico">${ico('chart')}</div>Belum ada data pendapatan pada periode ini.</div>`;
  }
  const slice = series.slice(-10);
  const maxVal = Math.max(1, ...slice.map(s => Number(s.total_pendapatan ?? s.total_revenue ?? s.total ?? s.amount ?? 0)));
  return `<div class="bar-chart">
    ${slice.map(s => {
      const val = Number(s.total_pendapatan ?? s.total_revenue ?? s.total ?? s.amount ?? 0);
      const pct = Math.max(4, Math.round((val / maxVal) * 100));
      const lbl = String(s.date || s.day || s.period || '').slice(-5);
      return `<div class="bar-col" title="${esc(lbl)}: ${fmtRupiah(val)}">
        <div class="bar-val">${val > 0 ? Math.round(val / 1000) + 'k' : '0'}</div>
        <div class="bar-fill" style="height:${pct}%"></div>
        <div class="bar-lbl">${esc(lbl)}</div>
      </div>`;
    }).join('')}
  </div>`;
}

/* ==================== ADMIN MANAGE HUB (4 GRUP ANDROID) ==================== */
async function renderAdminManage(el) {
  const groups = [
    { id: 'members', title: 'Member', sub: 'Kelola akun dan data member', icon: ico('users'), bg: 'var(--orange-soft)', color: 'var(--orange)', tabs: ['members'] },
    { id: 'subscriptions', title: 'Membership', sub: 'Keanggotaan, paket, dan riwayat', icon: ico('card'), bg: 'var(--purple-soft)', color: 'var(--purple)', tabs: ['subscriptions', 'plans', 'payments', 'daypass'] },
    { id: 'products', title: 'Kelola Produk', sub: 'Kelola produk dan kategori', icon: ico('box'), bg: 'var(--teal-soft)', color: 'var(--teal)', tabs: ['products', 'categories'] },
    { id: 'attendance', title: 'Kehadiran', sub: 'Riwayat dan koreksi check-in', icon: ico('calendar'), bg: 'var(--green-soft)', color: 'var(--green)', tabs: ['attendance'] }
  ];
  const activeGroup = groups.find(g => g.tabs.includes(state.manageTab)) || groups[0];
  const subTabs = {
    subscriptions: [
      { id: 'subscriptions', label: 'Data Membership' },
      { id: 'plans', label: 'Paket' },
      { id: 'payments', label: 'Riwayat Pembayaran' },
      { id: 'daypass', label: 'Day Pass' }
    ],
    products: [
      { id: 'products', label: 'Produk & Upload Foto' },
      { id: 'categories', label: 'Kategori' }
    ]
  }[activeGroup.id] || null;

  el.innerHTML = `
    <div class="manage-hub-grid">
      ${groups.map(g => `
        <button class="manage-card ${activeGroup.id === g.id ? 'active' : ''}" data-mgroup="${g.id}">
          <div class="manage-card-icon" style="background:${g.bg};color:${g.color}">${g.icon}</div>
          <div>
            <div class="manage-card-title">${g.title}</div>
            <div class="manage-card-sub">${g.sub}</div>
          </div>
          <span class="manage-card-arrow">›</span>
        </button>`).join('')}
    </div>
    ${subTabs ? `
      <div class="tabs">
        ${subTabs.map(t => `<button class="tab-btn ${state.manageTab === t.id ? 'active' : ''}" data-mtab="${t.id}">${t.label}</button>`).join('')}
      </div>
    ` : ''}
    <div id="manage-body"><div class="loading">Memuat data...</div></div>
  `;
  el.querySelectorAll('[data-mgroup]').forEach(b => {
    b.onclick = () => { state.manageTab = b.dataset.mgroup; saveRoute(); renderAdminManage(el); };
  });
  el.querySelectorAll('[data-mtab]').forEach(b => {
    b.onclick = () => { state.manageTab = b.dataset.mtab; saveRoute(); renderAdminManage(el); };
  });
  const body = document.getElementById('manage-body');
  if (state.manageTab === 'members') return loadMembersTab(body);
  if (state.manageTab === 'plans') return loadPlansTab(body);
  if (state.manageTab === 'subscriptions') return loadSubscriptionsTab(body);
  if (state.manageTab === 'payments') return loadMembershipPaymentsTab(body);
  if (state.manageTab === 'daypass') return loadDayPassTab(body);
  if (state.manageTab === 'categories') return loadCategoriesTab(body);
  if (state.manageTab === 'products') return loadProductsTab(body);
  if (state.manageTab === 'attendance') return loadAttendanceTab(body);
}

/* --- TAB: MEMBERSHIP PAYMENTS HISTORY --- */
async function loadMembershipPaymentsTab(body, q = '') {
  const res = await api(`/membership-payments?limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const items = res.data?.items || [];
  body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="search-box"><span class="search-ico">${ico('search')}</span><input class="form-input" id="pay-search" placeholder="Cari kode transaksi / member..." value="${esc(q)}" /></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Kode</th><th>Member</th><th>Paket</th><th>Nominal</th><th>Metode</th><th>Status</th><th>Waktu</th></tr></thead>
          <tbody>
            ${items.length ? items.map(p => `
              <tr>
                <td class="mono font-bold">${esc(p.transaction_code || '-')}</td>
                <td>${esc(p.member_name || '-')}</td>
                <td>${esc(p.plan_name || '-')}</td>
                <td class="font-bold">${fmtRupiah(p.amount)}</td>
                <td><span class="badge badge-blue">${esc(p.payment_method || '-')}</span></td>
                <td>${statusBadge(p.status)}</td>
                <td>${fmtDateTime(p.created_at)}</td>
              </tr>`).join('') : `<tr><td colspan="7" class="empty-state">Belum ada riwayat pembayaran membership.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  let t;
  body.querySelector('#pay-search').oninput = (e) => { clearTimeout(t); t = setTimeout(() => loadMembershipPaymentsTab(body, e.target.value), 350); };
}

/* --- TAB: DAY PASS --- */
async function loadDayPassTab(body) {
  const res = await api('/members?limit=100');
  const members = (res.data?.items || []).filter(m => m.is_active !== false);
  body.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">Jual Day Pass</div>
          <div class="card-subtitle">Harga tetap ${fmtRupiah(25000)} per member per hari. Check-in hanya lewat manual, kartu member tetap nonaktif.</div>
        </div>
      </div>
      <form id="dp-form">
        <div class="form-group"><label class="form-label">Member</label>
          <select class="form-select" name="member_id" required>
            <option value="">-- Pilih Member --</option>
            ${members.map(m => `<option value="${m.id}">${esc(m.name || m.full_name)} (${esc(m.member_code || m.email)})</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">Metode Pembayaran</label>
          <select class="form-select" name="payment_method" id="dp-pm">
            <option value="cash">Tunai (Cash)</option>
            <option value="qris">QRIS</option>
          </select>
        </div>
        <button class="btn btn-primary" type="submit">Catat Day Pass (${fmtRupiah(25000)})</button>
      </form>
      <div id="dp-result" class="mt-3"></div>
    </div>
  `;
  body.querySelector('#dp-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = { member_id: fd.get('member_id'), payment_method: fd.get('payment_method') };
    if (payload.payment_method === 'qris') payload.payment_confirmed = true;
    try {
      const r = await api('/day-passes', { method: 'POST', body: payload });
      toast('Day pass berhasil dicatat.', 'success');
      body.querySelector('#dp-result').innerHTML = `<div class="card" style="background:var(--green-soft);border-color:#A7F3D0"><b>Day pass aktif hari ini</b><div class="text-sm mt-2">${esc(r.data?.transaction_code || '')} · ${fmtRupiah(r.data?.amount || 25000)}</div></div>`;
    } catch (err) { toast(err.message, 'error'); }
  };
}

/* --- TAB: MEMBERS --- */
async function loadMembersTab(body, q = '') {
  const res = await api(`/members?limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const items = res.data?.items || [];
  state.cache.members = items;
  body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="search-box"><span class="search-ico">${ico('search')}</span><input class="form-input" id="mem-search" placeholder="Cari nama, email, kode member..." value="${esc(q)}" /></div>
        <button class="btn btn-primary" id="mem-add">+ Tambah Member</button>
      </div>
      <div class="table-wrap member-directory">
        <table>
          <thead><tr><th>Kode</th><th>Nama</th><th>Email</th><th>Telepon</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${items.length ? items.map(m => `
              <tr>
                <td class="mono font-bold">${esc(m.member_code || '-')}</td>
                <td class="font-bold">${esc(m.name || m.full_name)}</td>
                <td>${esc(m.email)}</td>
                <td>${esc(m.phone || '-')}</td>
                <td>${statusBadge(m.is_active)}</td>
                <td>
                  <div class="flex gap-2">
                    <button class="btn btn-outline btn-sm btn-edit" data-medit="${m.id}">Edit</button>
                    <button class="btn btn-outline btn-sm" data-mqr="${m.id}" title="Regenerasi QR">Regen QR</button>
                    <button class="btn btn-outline btn-sm" data-mqrrev="${m.id}" title="Cabut QR">Cabut QR</button>
                    <button class="btn btn-danger btn-sm" data-mdel="${m.id}">Nonaktifkan</button>
                  </div>
                </td>
              </tr>`).join('') : `<tr><td colspan="6" class="empty-state">Tidak ada member ditemukan.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  let t;
  body.querySelector('#mem-search').oninput = (e) => { clearTimeout(t); t = setTimeout(() => loadMembersTab(body, e.target.value), 350); };
  body.querySelector('#mem-add').onclick = () => openMemberForm(() => loadMembersTab(body, q));
  body.querySelectorAll('[data-medit]').forEach(b => b.onclick = () => openMemberForm(() => loadMembersTab(body, q), items.find(x => x.id === b.dataset.medit)));
  body.querySelectorAll('[data-mqr]').forEach(b => b.onclick = async () => {
    try { await api(`/members/${b.dataset.mqr}/qr/regenerate`, { method: 'POST' }); toast('Token QR berhasil diregenerasi.', 'success'); }
    catch (err) { toast(err.message, 'error'); }
  });
  body.querySelectorAll('[data-mqrrev]').forEach(b => b.onclick = async () => {
    if (!confirm('Cabut token QR member ini? Member tidak dapat check-in sampai QR diregenerasi.')) return;
    try { await api(`/members/${b.dataset.mqrrev}/qr`, { method: 'DELETE' }); toast('Token QR berhasil dicabut.', 'success'); }
    catch (err) { toast(err.message, 'error'); }
  });
  body.querySelectorAll('[data-mdel]').forEach(b => b.onclick = async () => {
    if (!confirm('Nonaktifkan/hapus member ini?')) return;
    try { await api(`/members/${b.dataset.mdel}`, { method: 'DELETE' }); toast('Member berhasil diproses.', 'success'); loadMembersTab(body, q); }
    catch (err) { toast(err.message, 'error'); }
  });
}

function openMemberForm(onDone, existing = null) {
  openModal(existing ? 'Edit Member' : 'Tambah Member Baru', `
    <form id="mem-form" novalidate>
      <div class="form-group"><label class="form-label">Nama Lengkap</label><input class="form-input" name="name" placeholder="Nama lengkap" minlength="2" maxlength="50" required value="${esc(existing?.name || existing?.full_name || '')}" /></div>
      ${existing ? '' : `
        <div class="form-group"><label class="form-label">Email</label><input class="form-input" name="email" type="email" placeholder="Email" required /></div>
        <div class="form-group"><label class="form-label">Kata Sandi Awal</label>${pwField('password', 'Kata sandi awal', 'minlength="8" maxlength="64" required')}</div>
      `}
      <div class="form-group"><label class="form-label">Nomor Telepon <span class="text-muted" style="font-weight:500">(opsional)</span></label><input class="form-input" name="phone" value="${esc(existing?.phone || '')}" placeholder="Nomor telepon" /></div>
      <div class="form-group"><label class="form-label">Status Akun</label>
        <select class="form-select" name="is_active">
          <option value="true" ${existing?.is_active !== false ? 'selected' : ''}>Aktif</option>
          <option value="false" ${existing?.is_active === false ? 'selected' : ''}>Nonaktif</option>
        </select>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" type="button" id="cancel-m">Batal</button>
        <button class="btn btn-primary" type="submit">Simpan</button>
      </div>
    </form>
  `, (root) => {
    root.querySelector('#cancel-m').onclick = closeModal;
    root.querySelector('#mem-form').onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target;
      clearFieldErrors(form);
      const fd = new FormData(form);
      const name = String(fd.get('name') || '').trim();
      const phone = String(fd.get('phone') || '').trim();
      const nErr = validateFullName(name);
      const phErr = validatePhoneID(phone);
      let hasErr = Boolean(nErr || phErr);
      if (nErr) setFieldError(form, 'name', nErr);
      if (phErr) setFieldError(form, 'phone', phErr);
      const body = { name, is_active: fd.get('is_active') === 'true' };
      if (phone) body.phone = phone;
      if (!existing) {
        const email = String(fd.get('email') || '').trim();
        const password = String(fd.get('password') || '');
        const eErr = validateEmailVal(email);
        const pErr = validatePasswordVal(password);
        if (eErr) { setFieldError(form, 'email', eErr); hasErr = true; }
        if (pErr) { setFieldError(form, 'password', pErr); hasErr = true; }
        body.email = email;
        body.password = password;
      }
      if (hasErr) return;
      try {
        await api(existing ? `/members/${existing.id}` : '/members', { method: existing ? 'PUT' : 'POST', body });
        toast(existing ? 'Member diperbarui.' : 'Member ditambahkan.', 'success');
        closeModal(); onDone();
      } catch (err) { toast(err.message, 'error'); }
    };
  });
}

/* --- TAB: PLANS --- */
async function loadPlansTab(body, q = '') {
  const res = await api(`/membership-plans?limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const items = res.data?.items || [];
  state.cache.plans = items;
  body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="search-box"><span class="search-ico">${ico('search')}</span><input class="form-input" id="plan-search" placeholder="Cari paket membership..." value="${esc(q)}" /></div>
        <button class="btn btn-primary" id="plan-add">+ Tambah Paket</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Nama Paket</th><th>Durasi</th><th>Harga</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${items.length ? items.map(p => `
              <tr>
                <td><div class="font-bold">${esc(p.name)}</div><div class="text-sm text-muted">${esc(p.description || '')}</div></td>
                <td>${p.duration_days} hari</td>
                <td>${p.price != null ? fmtRupiah(p.price) : '-'}</td>
                <td>${statusBadge(p.is_active)}</td>
                <td>
                  <div class="flex gap-2">
                    <button class="btn btn-outline btn-sm btn-edit" data-pedit="${p.id}">Edit</button>
                    <button class="btn btn-danger btn-sm" data-pdel="${p.id}">Hapus</button>
                  </div>
                </td>
              </tr>`).join('') : `<tr><td colspan="5" class="empty-state">Belum ada paket membership.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  let t;
  body.querySelector('#plan-search').oninput = (e) => { clearTimeout(t); t = setTimeout(() => loadPlansTab(body, e.target.value), 350); };
  body.querySelector('#plan-add').onclick = () => openPlanForm(() => loadPlansTab(body, q));
  body.querySelectorAll('[data-pedit]').forEach(b => b.onclick = () => openPlanForm(() => loadPlansTab(body, q), items.find(x => x.id === b.dataset.pedit)));
  body.querySelectorAll('[data-pdel]').forEach(b => b.onclick = async () => {
    if (!confirm('Hapus / nonaktifkan paket ini?')) return;
    try { await api(`/membership-plans/${b.dataset.pdel}`, { method: 'DELETE' }); toast('Paket diproses.', 'success'); loadPlansTab(body, q); }
    catch (err) { toast(err.message, 'error'); }
  });
}

function openPlanForm(onDone, existing = null) {
  openModal(existing ? 'Edit Paket Membership' : 'Tambah Paket Membership', `
    <form id="plan-form">
      <div class="form-group"><label class="form-label">Nama Paket</label><input class="form-input" name="name" required value="${esc(existing?.name || '')}" /></div>
      <div class="form-group"><label class="form-label">Deskripsi</label><textarea class="form-textarea" name="description">${esc(existing?.description || '')}</textarea></div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Durasi (hari)</label><input class="form-input" name="duration_days" type="number" min="1" required value="${esc(existing?.duration_days || 30)}" /></div>
        <div class="form-group"><label class="form-label">Harga (Rp)</label><input class="form-input" name="price" type="number" min="0" value="${esc(existing?.price ?? '')}" /></div>
      </div>
      <div class="form-group"><label class="form-label">Status</label>
        <select class="form-select" name="is_active">
          <option value="true" ${existing?.is_active !== false ? 'selected' : ''}>Aktif</option>
          <option value="false" ${existing?.is_active === false ? 'selected' : ''}>Nonaktif</option>
        </select>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" type="button" id="cancel-p">Batal</button>
        <button class="btn btn-primary" type="submit">Simpan</button>
      </div>
    </form>
  `, (root) => {
    root.querySelector('#cancel-p').onclick = closeModal;
    root.querySelector('#plan-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const body = {
        name: fd.get('name'),
        description: String(fd.get('description') || '').trim() || null,
        duration_days: Number(fd.get('duration_days')),
        price: fd.get('price') === '' ? null : Number(fd.get('price')),
        is_active: fd.get('is_active') === 'true'
      };
      try {
        await api(existing ? `/membership-plans/${existing.id}` : '/membership-plans', { method: existing ? 'PUT' : 'POST', body });
        toast('Paket berhasil disimpan.', 'success');
        closeModal(); onDone();
      } catch (err) { toast(err.message, 'error'); }
    };
  });
}

/* --- TAB: SUBSCRIPTIONS --- */
async function loadSubscriptionsTab(body, q = '') {
  const [subRes, memRes, planRes] = await Promise.all([
    api(`/subscriptions?limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`),
    api('/members?is_active=true&limit=100'),
    api('/membership-plans?is_active=true&limit=100')
  ]);
  const items = subRes.data?.items || [];
  state.cache.members = memRes.data?.items || [];
  state.cache.plans = planRes.data?.items || [];
  body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="search-box"><span class="search-ico">${ico('search')}</span><input class="form-input" id="sub-search" placeholder="Cari member atau paket..." value="${esc(q)}" /></div>
        <button class="btn btn-primary" id="sub-add">+ Tetapkan Membership</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Member</th><th>Paket</th><th>Mulai</th><th>Berakhir</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${items.length ? items.map(s => `
              <tr>
                <td><div class="font-bold">${esc(s.member_name || s.user_name || '-')}</div><div class="text-sm text-muted">${esc(s.member_email || '')}</div></td>
                <td>${esc(s.plan_name || '-')}</td>
                <td>${fmtDate(s.start_date)}</td>
                <td>${fmtDate(s.end_date)}</td>
                <td>${statusBadge(s.effective_status || s.status)}</td>
                <td><button class="btn btn-danger btn-sm" data-sdel="${s.id}" ${s.status === 'cancelled' ? 'disabled' : ''}>Batalkan</button></td>
              </tr>`).join('') : `<tr><td colspan="6" class="empty-state">Belum ada data membership.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  let t;
  body.querySelector('#sub-search').oninput = (e) => { clearTimeout(t); t = setTimeout(() => loadSubscriptionsTab(body, e.target.value), 350); };
  body.querySelector('#sub-add').onclick = () => openSubForm(() => loadSubscriptionsTab(body, q));
  body.querySelectorAll('[data-sdel]').forEach(b => b.onclick = async () => {
    if (!confirm('Batalkan periode membership ini?')) return;
    try { await api(`/subscriptions/${b.dataset.sdel}`, { method: 'DELETE' }); toast('Membership dibatalkan.', 'success'); loadSubscriptionsTab(body, q); }
    catch (err) { toast(err.message, 'error'); }
  });
}

function openSubForm(onDone) {
  openModal('Tetapkan / Perpanjang Membership', `
    <form id="sub-form">
      <div class="form-group"><label class="form-label">Member Aktif</label>
        <select class="form-select" name="user_id" required>
          <option value="">-- Pilih Member --</option>
          ${state.cache.members.map(m => `<option value="${m.id}">${esc(m.name || m.full_name)} (${esc(m.member_code || m.email)})</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label class="form-label">Paket Membership</label>
        <select class="form-select" name="plan_id" required>
          <option value="">-- Pilih Paket --</option>
          ${state.cache.plans.map(p => `<option value="${p.id}">${esc(p.name)} · ${p.duration_days} hari (${fmtRupiah(p.price || 0)})</option>`).join('')}
        </select>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Tanggal Mulai</label><input class="form-input" name="start_date" type="date" value="${todayISO()}" /></div>
        <div class="form-group"><label class="form-label">Metode Pembayaran</label>
          <select class="form-select" name="payment_method" id="sub-pm">
            <option value="cash">Tunai (Cash)</option>
            <option value="qris">QRIS</option>
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" type="button" id="cancel-s">Batal</button>
        <button class="btn btn-primary" type="submit">Simpan Membership</button>
      </div>
    </form>
  `, (root) => {
    root.querySelector('#cancel-s').onclick = closeModal;
    root.querySelector('#sub-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const body = { user_id: fd.get('user_id'), plan_id: fd.get('plan_id'), payment_method: fd.get('payment_method') };
      if (fd.get('start_date')) body.start_date = fd.get('start_date');
      if (body.payment_method === 'qris') body.payment_confirmed = true;
      try {
        await api('/subscriptions', { method: 'POST', body });
        toast('Membership berhasil ditetapkan.', 'success');
        closeModal(); onDone();
      } catch (err) { toast(err.message, 'error'); }
    };
  });
}

/* --- TAB: CATEGORIES --- */
async function loadCategoriesTab(body, q = '') {
  const res = await api(`/categories?limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const items = res.data?.items || [];
  state.cache.categories = items;
  body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="search-box"><span class="search-ico">${ico('search')}</span><input class="form-input" id="cat-search" placeholder="Cari kategori..." value="${esc(q)}" /></div>
        <button class="btn btn-primary" id="cat-add">+ Tambah Kategori</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Nama</th><th>Deskripsi</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${items.length ? items.map(c => `
              <tr>
                <td class="font-bold">${esc(c.name)}</td>
                <td>${esc(c.description || '-')}</td>
                <td>${statusBadge(c.is_active)}</td>
                <td>
                  <div class="flex gap-2">
                    <button class="btn btn-outline btn-sm btn-edit" data-cedit="${c.id}">Edit</button>
                    <button class="btn btn-danger btn-sm" data-cdel="${c.id}">Hapus</button>
                  </div>
                </td>
              </tr>`).join('') : `<tr><td colspan="4" class="empty-state">Belum ada kategori.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  let t;
  body.querySelector('#cat-search').oninput = (e) => { clearTimeout(t); t = setTimeout(() => loadCategoriesTab(body, e.target.value), 350); };
  body.querySelector('#cat-add').onclick = () => openCategoryForm(() => loadCategoriesTab(body, q));
  body.querySelectorAll('[data-cedit]').forEach(b => b.onclick = () => openCategoryForm(() => loadCategoriesTab(body, q), items.find(x => x.id === b.dataset.cedit)));
  body.querySelectorAll('[data-cdel]').forEach(b => b.onclick = async () => {
    if (!confirm('Hapus / nonaktifkan kategori ini?')) return;
    try { await api(`/categories/${b.dataset.cdel}`, { method: 'DELETE' }); toast('Kategori diproses.', 'success'); loadCategoriesTab(body, q); }
    catch (err) { toast(err.message, 'error'); }
  });
}

function openCategoryForm(onDone, existing = null) {
  openModal(existing ? 'Edit Kategori' : 'Tambah Kategori', `
    <form id="cat-form">
      <div class="form-group"><label class="form-label">Nama Kategori</label><input class="form-input" name="name" required value="${esc(existing?.name || '')}" /></div>
      <div class="form-group"><label class="form-label">Deskripsi</label><textarea class="form-textarea" name="description">${esc(existing?.description || '')}</textarea></div>
      <div class="form-group"><label class="form-label">Status</label>
        <select class="form-select" name="is_active">
          <option value="true" ${existing?.is_active !== false ? 'selected' : ''}>Aktif</option>
          <option value="false" ${existing?.is_active === false ? 'selected' : ''}>Nonaktif</option>
        </select>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" type="button" id="cancel-c">Batal</button>
        <button class="btn btn-primary" type="submit">Simpan</button>
      </div>
    </form>
  `, (root) => {
    root.querySelector('#cancel-c').onclick = closeModal;
    root.querySelector('#cat-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const body = { name: fd.get('name'), description: String(fd.get('description') || '').trim() || null, is_active: fd.get('is_active') === 'true' };
      try {
        await api(existing ? `/categories/${existing.id}` : '/categories', { method: existing ? 'PUT' : 'POST', body });
        toast('Kategori berhasil disimpan.', 'success');
        closeModal(); onDone();
      } catch (err) { toast(err.message, 'error'); }
    };
  });
}

/* --- TAB: PRODUCTS + MULTER IMAGE UPLOAD --- */
async function loadProductsTab(body, q = '') {
  const [prodRes, catRes] = await Promise.all([
    api(`/products?limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`),
    api('/categories?limit=100')
  ]);
  const items = prodRes.data?.items || [];
  state.cache.products = items;
  state.cache.categories = catRes.data?.items || [];
  body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="search-box"><span class="search-ico">${ico('search')}</span><input class="form-input" id="prod-search" placeholder="Cari produk..." value="${esc(q)}" /></div>
        <button class="btn btn-primary" id="prod-add">+ Tambah Produk</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Produk</th><th>Kategori</th><th>Harga</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${items.length ? items.map(p => `
              <tr>
                <td>
                  <div class="flex items-center gap-3">
                    <div class="prod-thumb">${p.image_path ? `<img src="${esc(p.image_path)}" alt="${esc(p.name)}" />` : ico('box')}</div>
                    <div>
                      <div class="font-bold">${esc(p.name)}</div>
                      <div class="text-sm text-muted">${esc(p.description || '')}</div>
                    </div>
                  </div>
                </td>
                <td>${esc(p.category_name || '-')}</td>
                <td class="font-bold">${fmtRupiah(p.price)}</td>
                <td>${statusBadge(p.is_active)}</td>
                <td>
                  <div class="flex gap-2">
                    <button class="btn btn-outline btn-sm" data-primg="${p.id}">${ico('camera')} Foto</button>
                    <button class="btn btn-outline btn-sm btn-edit" data-predit="${p.id}">Edit</button>
                    <button class="btn btn-danger btn-sm" data-prdel="${p.id}">Hapus</button>
                  </div>
                </td>
              </tr>`).join('') : `<tr><td colspan="5" class="empty-state">Belum ada produk.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  let t;
  body.querySelector('#prod-search').oninput = (e) => { clearTimeout(t); t = setTimeout(() => loadProductsTab(body, e.target.value), 350); };
  body.querySelector('#prod-add').onclick = () => openProductForm(() => loadProductsTab(body, q));
  body.querySelectorAll('[data-predit]').forEach(b => b.onclick = () => openProductForm(() => loadProductsTab(body, q), items.find(x => x.id === b.dataset.predit)));
  body.querySelectorAll('[data-primg]').forEach(b => b.onclick = () => openProductImageModal(items.find(x => x.id === b.dataset.primg), () => loadProductsTab(body, q)));
  body.querySelectorAll('[data-prdel]').forEach(b => b.onclick = async () => {
    if (!confirm('Hapus / nonaktifkan produk ini?')) return;
    try { await api(`/products/${b.dataset.prdel}`, { method: 'DELETE' }); toast('Produk diproses.', 'success'); loadProductsTab(body, q); }
    catch (err) { toast(err.message, 'error'); }
  });
}

function openProductForm(onDone, existing = null) {
  openModal(existing ? 'Edit Produk' : 'Tambah Produk Baru', `
    <form id="prod-form">
      <div class="form-group"><label class="form-label">Kategori</label>
        <select class="form-select" name="category_id" required>
          ${state.cache.categories.filter(c => c.is_active || c.id === existing?.category_id).map(c => `<option value="${c.id}" ${c.id === existing?.category_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label class="form-label">Nama Produk</label><input class="form-input" name="name" required value="${esc(existing?.name || '')}" /></div>
      <div class="form-group"><label class="form-label">Harga (Rp)</label><input class="form-input" name="price" type="number" min="0" required value="${esc(existing?.price ?? 0)}" /></div>
      <div class="form-group"><label class="form-label">Deskripsi</label><textarea class="form-textarea" name="description">${esc(existing?.description || '')}</textarea></div>
      <div class="form-group"><label class="form-label">Status</label>
        <select class="form-select" name="is_active">
          <option value="true" ${existing?.is_active !== false ? 'selected' : ''}>Aktif</option>
          <option value="false" ${existing?.is_active === false ? 'selected' : ''}>Nonaktif</option>
        </select>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" type="button" id="cancel-pr">Batal</button>
        <button class="btn btn-primary" type="submit">Simpan</button>
      </div>
    </form>
  `, (root) => {
    root.querySelector('#cancel-pr').onclick = closeModal;
    root.querySelector('#prod-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const body = {
        category_id: fd.get('category_id'),
        name: fd.get('name'),
        price: Number(fd.get('price')),
        description: String(fd.get('description') || '').trim() || null,
        is_active: fd.get('is_active') === 'true'
      };
      try {
        await api(existing ? `/products/${existing.id}` : '/products', { method: existing ? 'PUT' : 'POST', body });
        toast('Produk berhasil disimpan.', 'success');
        closeModal(); onDone();
      } catch (err) { toast(err.message, 'error'); }
    };
  });
}

function openProductImageModal(product, onDone) {
  openModal(`Upload Foto — ${product.name}`, `
    <div class="stack">
      ${product.image_path ? `<img src="${esc(product.image_path)}" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px;border:1px solid var(--border)" />` : `<div class="empty-state" style="padding:18px;background:var(--soft);border-radius:12px">Belum ada foto produk.</div>`}
      <form id="img-upload-form">
        <div class="form-group">
          <label class="form-label">Pilih Gambar (JPG / PNG / WEBP, maks. 2 MB)</label>
          <input class="form-input" type="file" name="image" accept="image/jpeg,image/png,image/webp" required />
        </div>
        <div class="modal-footer">
          ${product.image_path ? `<button class="btn btn-danger" type="button" id="img-del-btn">Hapus Foto</button>` : ''}
          <button class="btn btn-primary" type="submit">Upload</button>
        </div>
      </form>
    </div>
  `, (root) => {
    root.querySelector('#img-upload-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api(`/products/${product.id}/image`, { method: 'POST', body: fd });
        toast('Gambar produk berhasil diunggah!', 'success');
        closeModal(); onDone();
      } catch (err) { toast(err.message, 'error'); }
    };
    const delBtn = root.querySelector('#img-del-btn');
    if (delBtn) delBtn.onclick = async () => {
      if (!confirm('Hapus foto produk ini?')) return;
      try {
        await api(`/products/${product.id}/image`, { method: 'DELETE' });
        toast('Foto produk dihapus.', 'success');
        closeModal(); onDone();
      } catch (err) { toast(err.message, 'error'); }
    };
  });
}

/* --- TAB: ATTENDANCE --- */
async function loadAttendanceTab(body, q = '') {
  const res = await api(`/attendance?limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const items = res.data?.items || [];
  body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="search-box"><span class="search-ico">${ico('search')}</span><input class="form-input" id="att-search" placeholder="Cari nama member..." value="${esc(q)}" /></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Member</th><th>Tanggal</th><th>Waktu</th><th>Metode</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${items.length ? items.map(a => `
              <tr>
                <td class="font-bold">${esc(a.member_name || a.full_name || '-')}</td>
                <td>${fmtDate(a.attendance_date)}</td>
                <td>${fmtDateTime(a.check_in_at)}</td>
                <td><span class="badge badge-blue">${esc(a.method || 'QR')}</span></td>
                <td>${statusBadge(a.status)}</td>
                <td>
                  <div class="flex gap-2">
                    <button class="btn btn-outline btn-sm" data-aedit="${a.id}">Koreksi</button>
                    <button class="btn btn-danger btn-sm" data-adel="${a.id}">Hapus</button>
                  </div>
                </td>
              </tr>`).join('') : `<tr><td colspan="6" class="empty-state">Belum ada riwayat kehadiran.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  let t;
  body.querySelector('#att-search').oninput = (e) => { clearTimeout(t); t = setTimeout(() => loadAttendanceTab(body, e.target.value), 350); };
  body.querySelectorAll('[data-aedit]').forEach(b => b.onclick = () => {
    const row = items.find(x => x.id === b.dataset.aedit);
    openModal('Koreksi Kehadiran', `
      <form id="att-edit-form">
        <div class="form-group">
          <label class="form-label">Status</label>
          <select class="form-select" name="status">
            <option value="present" ${row.status === 'present' ? 'selected' : ''}>present</option>
            <option value="corrected" ${row.status === 'corrected' ? 'selected' : ''}>corrected</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Waktu Check-in (ISO Datetime)</label>
          <input class="form-input mono" name="check_in_at" value="${esc(row.check_in_at ? new Date(row.check_in_at).toISOString() : '')}" required />
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" type="button" id="cancel-a">Batal</button>
          <button class="btn btn-primary" type="submit">Simpan Koreksi</button>
        </div>
      </form>
    `, (root) => {
      root.querySelector('#cancel-a').onclick = closeModal;
      root.querySelector('#att-edit-form').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await api(`/attendance/${row.id}`, { method: 'PUT', body: { status: fd.get('status'), check_in_at: fd.get('check_in_at') } });
          toast('Kehadiran berhasil dikoreksi.', 'success');
          closeModal(); loadAttendanceTab(body, q);
        } catch (err) { toast(err.message, 'error'); }
      };
    });
  });
  body.querySelectorAll('[data-adel]').forEach(b => b.onclick = async () => {
    if (!confirm('Hapus catatan kehadiran ini?')) return;
    try { await api(`/attendance/${b.dataset.adel}`, { method: 'DELETE' }); toast('Catatan kehadiran dihapus.', 'success'); loadAttendanceTab(body, q); }
    catch (err) { toast(err.message, 'error'); }
  });
}

/* ==================== ADMIN CHECK-IN ==================== */
let activeQrScanner = null;
let lastScannedToken = '';
let lastScannedAt = 0;

async function stopQrScanner() {
  if (!activeQrScanner) return;
  const sc = activeQrScanner;
  activeQrScanner = null;
  try {
    if (sc.isScanning) await sc.stop();
    await sc.clear();
  } catch { /* ignore stop errors */ }
}

async function openFullScreenQrScanner() {
  await stopQrScanner();
  const existing = document.getElementById('fs-scanner-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'fs-scanner-overlay';
  overlay.className = 'fs-scanner';
  overlay.innerHTML = `
    <div class="fs-scanner-header">
      <button type="button" class="fs-scanner-back" id="fs-scan-back" aria-label="Kembali">${ico('arrowLeft')}</button>
      <div class="fs-scanner-title-wrap">
        <div class="fs-scanner-title">Scan QR Member</div>
        <div class="fs-scanner-sub">Arahkan kamera ke kartu member</div>
      </div>
      <span class="fs-live-pill"><span class="fs-live-dot"></span>LIVE</span>
    </div>
    <div class="fs-scanner-body">
      <div id="fs-qr-reader"></div>
      <div class="fs-scanner-hint-pill">Arahkan kamera ke QR member</div>
      <div class="fs-scanner-frame"><div class="fs-scan-line"></div></div>
      <div class="fs-scanner-status" id="fs-scan-status"></div>
    </div>
    <div class="fs-scanner-footer">
      <button type="button" class="fs-scanner-manual-btn" id="fs-scan-manual">${ico('users')} Check-in Manual • Pilih Member</button>
    </div>
  `;
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  let fsScanner = null;
  const statusEl = overlay.querySelector('#fs-scan-status');

  function setStatus(msg, type = '') {
    statusEl.textContent = msg;
    statusEl.className = 'fs-scanner-status' + (msg ? ' show ' + type : '');
  }

  async function closeOverlay() {
    if (fsScanner) {
      const sc = fsScanner;
      fsScanner = null;
      try { if (sc.isScanning) await sc.stop(); await sc.clear(); } catch { /* ignore */ }
    }
    overlay.remove();
    document.body.style.overflow = '';
  }

  overlay.querySelector('#fs-scan-back').onclick = closeOverlay;
  overlay.querySelector('#fs-scan-manual').onclick = async () => {
    await closeOverlay();
    state.page = 'checkin';
    saveRoute();
    render();
  };

  if (!window.Html5Qrcode) {
    setStatus('Library scanner belum termuat. Periksa koneksi internet.', 'err');
    return;
  }

  try {
    fsScanner = new window.Html5Qrcode('fs-qr-reader');
    await fsScanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 240 } },
      async (decodedText) => {
        const clean = String(decodedText || '').trim();
        const now = Date.now();
        if (clean === lastScannedToken && now - lastScannedAt < 3500) return;
        lastScannedToken = clean;
        lastScannedAt = now;
        if (clean.length !== 32) {
          setStatus('Token QR tidak valid.', 'err');
          return;
        }
        try {
          const r = await api('/attendance/check-in', { method: 'POST', body: { token_value: clean } });
          setStatus(`Berhasil check-in: ${r.data?.member_name || r.data?.user_name || 'Member'}`, 'ok');
          toast('Check-in QR berhasil!', 'success');
        } catch (err) {
          setStatus(err.message, 'err');
          toast(err.message, 'error');
        }
      },
      () => {}
    );
  } catch (err) {
    setStatus('Kamera tidak tersedia atau izin ditolak. Gunakan Check-in Manual.', 'err');
  }
}

async function renderAdminCheckIn(el) {
  await stopQrScanner();
  const memRes = await api('/attendance/check-in/members?limit=50');
  const members = memRes.data?.items || memRes.data || [];
  el.innerHTML = `
    <div class="checkin-grid">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Scan QR Code Kamera</div>
            <div class="card-subtitle">Arahkan kamera ke kartu digital member untuk check-in otomatis.</div>
          </div>
          <span class="badge badge-orange" id="qr-status-badge">Siap</span>
        </div>
        <div id="qr-reader" class="qr-viewport">
          <div class="qr-placeholder">
            <div class="qr-placeholder-ico">${ico('camera')}</div>
            <div class="text-sm" style="color:rgba(255,255,255,0.78);line-height:1.45">Klik tombol di bawah untuk mengaktifkan kamera</div>
          </div>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-primary" id="qr-start-btn" type="button" style="flex:1">${ico('camera')} Mulai Scanner Kamera</button>
          <button class="btn btn-outline" id="qr-stop-btn" type="button" disabled>Hentikan</button>
        </div>

        <div class="or-divider">Atau Input Token Manual</div>
        <form id="qr-ci-form" class="flex gap-2" style="align-items:stretch">
          <input class="form-input mono" style="flex:1" name="token_value" id="qr-token-input" minlength="32" maxlength="32" required placeholder="Token QR (32 karakter)" />
          <button class="btn btn-dark" type="submit">Check-in</button>
        </form>
        <div id="ci-result" class="mt-3"></div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Check-in Manual</div>
            <div class="card-subtitle">Pilih member aktif yang berhak check-in hari ini.</div>
          </div>
          <span class="badge badge-green">${members.length} siap check-in</span>
        </div>
        <div class="search-box mb-3" style="max-width:100%">
          <span class="search-ico">${ico('search')}</span>
          <input class="form-input" id="mci-search" placeholder="Cari nama atau kode member..." />
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Member</th><th>Kode</th><th style="text-align:right">Aksi</th></tr></thead>
            <tbody id="mci-tbody">
              ${members.length ? members.map(m => `
                <tr data-mci-row="${esc((m.name || m.full_name || '').toLowerCase())} ${esc((m.member_code || '').toLowerCase())}">
                  <td class="font-bold">${esc(m.name || m.full_name)}</td>
                  <td class="mono text-sm text-muted">${esc(m.member_code || '-')}</td>
                  <td style="text-align:right"><button class="btn btn-success btn-sm" data-mci="${m.id}">Check-in</button></td>
                </tr>`).join('') : `<tr><td colspan="3" class="empty-state">Tidak ada member yang dapat check-in saat ini.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  const resultEl = document.getElementById('ci-result');
  const startBtn = document.getElementById('qr-start-btn');
  const stopBtn = document.getElementById('qr-stop-btn');
  const tokenInput = document.getElementById('qr-token-input');

  async function submitQrToken(token) {
    const clean = String(token || '').trim();
    if (clean.length !== 32) {
      resultEl.innerHTML = `<div class="card" style="background:var(--red-soft);border-color:#FECACA"><b>${ico('xCircle')} Token QR tidak valid (harus 32 karakter).</b></div>`;
      return;
    }
    try {
      const r = await api('/attendance/check-in', { method: 'POST', body: { token_value: clean } });
      resultEl.innerHTML = `<div class="card" style="background:var(--green-soft);border-color:#A7F3D0"><b>${ico('checkCircle')} Check-in Berhasil!</b><div class="text-sm mt-2">${esc(r.data?.member_name || r.data?.user_name || 'Member')} · ${fmtDateTime(r.data?.check_in_at)}</div></div>`;
      toast('Check-in QR berhasil!', 'success');
      if (tokenInput) tokenInput.value = '';
    } catch (err) {
      resultEl.innerHTML = `<div class="card" style="background:var(--red-soft);border-color:#FECACA"><b>${ico('xCircle')} ${esc(err.message)}</b></div>`;
      toast(err.message, 'error');
    }
  }

  async function startCamera() {
    if (!window.Html5Qrcode) {
      toast('Library scanner QR belum termuat. Periksa koneksi internet lalu refresh.', 'error');
      return;
    }
    try {
      const readerEl = document.getElementById('qr-reader');
      readerEl.innerHTML = '';
      readerEl.style.display = 'block';
      const scanner = new window.Html5Qrcode('qr-reader');
      activeQrScanner = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const now = Date.now();
          if (decodedText === lastScannedToken && now - lastScannedAt < 3500) return;
          lastScannedToken = decodedText;
          lastScannedAt = now;
          if (tokenInput) tokenInput.value = decodedText.trim();
          submitQrToken(decodedText);
        },
        () => {}
      );
      startBtn.disabled = true;
      stopBtn.disabled = false;
      stopBtn.className = 'btn btn-danger-solid';
      const badge = document.getElementById('qr-status-badge');
      if (badge) { badge.textContent = 'Aktif'; badge.className = 'badge badge-green'; }
    } catch (err) {
      toast('Gagal membuka kamera: ' + (err?.message || 'izin kamera ditolak.'), 'error');
      activeQrScanner = null;
    }
  }

  startBtn.onclick = startCamera;
  if (state.autoStartScanner) {
    state.autoStartScanner = false;
    setTimeout(startCamera, 120);
  }

  stopBtn.onclick = async () => {
    await stopQrScanner();
    startBtn.disabled = false;
    stopBtn.disabled = true;
    stopBtn.className = 'btn btn-outline';
    const badge = document.getElementById('qr-status-badge');
    if (badge) { badge.textContent = 'Siap'; badge.className = 'badge badge-orange'; }
  };

  const mciSearch = document.getElementById('mci-search');
  if (mciSearch) {
    mciSearch.oninput = (e) => {
      const term = e.target.value.trim().toLowerCase();
      el.querySelectorAll('[data-mci-row]').forEach(tr => {
        tr.style.display = !term || tr.dataset.mciRow.includes(term) ? '' : 'none';
      });
    };
  }

  document.getElementById('qr-ci-form').onsubmit = async (e) => {
    e.preventDefault();
    await submitQrToken(new FormData(e.target).get('token_value'));
  };

  el.querySelectorAll('[data-mci]').forEach(b => b.onclick = async () => {
    try {
      const r = await api('/attendance/check-in/manual', { method: 'POST', body: { member_id: b.dataset.mci } });
      toast(`Check-in manual berhasil: ${r.data?.member_name || 'Member'}`, 'success');
      renderAdminCheckIn(el);
    } catch (err) { toast(err.message, 'error'); }
  });
}

/* ==================== ADMIN POS ==================== */
async function renderAdminPos(el) {
  el.innerHTML = `
    <div class="tabs">
      <button class="tab-btn ${state.posTab === 'catalog' ? 'active' : ''}" data-postab="catalog">${ico('cart')} Katalog & Kasir</button>
      <button class="tab-btn ${state.posTab === 'history' ? 'active' : ''}" data-postab="history">${ico('receipt')} Riwayat Penjualan</button>
    </div>
    <div id="pos-body"><div class="loading">Memuat POS...</div></div>
  `;
  el.querySelectorAll('[data-postab]').forEach(b => b.onclick = () => { state.posTab = b.dataset.postab; saveRoute(); renderAdminPos(el); });
  const body = document.getElementById('pos-body');
  if (state.posTab === 'history') return renderSalesHistory(body);
  return renderPosCatalog(body);
}

async function renderPosCatalog(body) {
  const [prodRes, memRes] = await Promise.all([
    api('/products?is_active=true&limit=100'),
    api('/members?is_active=true&limit=100')
  ]);
  const products = prodRes.data?.items || [];
  const members = memRes.data?.items || [];
  const total = state.cart.reduce((s, i) => s + i.price * i.quantity, 0);

  body.innerHTML = `
    <div class="pos-layout">
      <div class="card">
        <div class="card-header"><div class="card-title">Produk Aktif</div></div>
        ${products.length ? `
          <div class="pos-grid">
            ${products.map(p => `
              <div class="pos-item" data-addcart="${p.id}">
                <div class="pos-item-img">${p.image_path ? `<img src="${esc(p.image_path)}" alt="${esc(p.name)}" />` : ico('box')}</div>
                <div class="pos-item-cat">${esc(p.category_name || '')}</div>
                <div class="pos-item-name">${esc(p.name)}</div>
                <div class="pos-item-price">${fmtRupiah(p.price)}</div>
              </div>`).join('')}
          </div>
        ` : `<div class="empty-state"><div class="ico">${ico('cart')}</div>Belum ada produk aktif.</div>`}
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Keranjang Belanja</div></div>
        ${state.cart.length ? state.cart.map(i => `
          <div class="cart-row">
            <div><div class="font-bold text-sm">${esc(i.name)}</div><div class="text-sm text-muted">${fmtRupiah(i.price)}</div></div>
            <div class="qty-ctrl">
              <button class="qty-btn" data-qdec="${i.product_id}">−</button>
              <span class="font-bold">${i.quantity}</span>
              <button class="qty-btn" data-qinc="${i.product_id}">+</button>
            </div>
          </div>`).join('') : `<div class="empty-state" style="padding:18px">Klik produk untuk menambahkan ke keranjang.</div>`}

        <div class="form-group mt-3">
          <label class="form-label">Pembeli (Opsional)</label>
          <select class="form-select" id="pos-member">
            <option value="">Umum / Non-Member</option>
            ${members.map(m => `<option value="${m.id}" ${state.cartMemberId === m.id ? 'selected' : ''}>${esc(m.name || m.full_name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Metode Pembayaran</label>
          <div class="seg-toggle">
            <button type="button" class="seg-btn ${state.cartPaymentMethod === 'cash' ? 'active' : ''}" data-pospm="cash">${ico('wallet')} Tunai (Cash)</button>
            <button type="button" class="seg-btn ${state.cartPaymentMethod === 'qris' ? 'active' : ''}" data-pospm="qris">${ico('qr')} QRIS</button>
          </div>
        </div>
        <div class="flex justify-between items-center mb-3" style="font-size:17px;font-weight:800;color:var(--navy)">
          <span>Total</span><span style="color:var(--orange)">${fmtRupiah(total)}</span>
        </div>
        <button class="btn btn-primary btn-block" id="pos-submit" ${state.cart.length ? '' : 'disabled'}>Konfirmasi Transaksi</button>
      </div>
    </div>
  `;

  body.querySelectorAll('[data-addcart]').forEach(el => el.onclick = () => {
    const p = products.find(x => x.id === el.dataset.addcart);
    const ex = state.cart.find(c => c.product_id === p.id);
    if (ex) ex.quantity += 1; else state.cart.push({ product_id: p.id, name: p.name, price: Number(p.price), quantity: 1 });
    renderPosCatalog(body);
  });
  body.querySelectorAll('[data-qinc]').forEach(b => b.onclick = () => { const c = state.cart.find(x => x.product_id === b.dataset.qinc); c.quantity += 1; renderPosCatalog(body); });
  body.querySelectorAll('[data-qdec]').forEach(b => b.onclick = () => {
    const idx = state.cart.findIndex(x => x.product_id === b.dataset.qdec);
    if (state.cart[idx].quantity > 1) state.cart[idx].quantity -= 1; else state.cart.splice(idx, 1);
    renderPosCatalog(body);
  });
  body.querySelector('#pos-member').onchange = (e) => { state.cartMemberId = e.target.value; };
  body.querySelectorAll('[data-pospm]').forEach(btn => {
    btn.onclick = () => { state.cartPaymentMethod = btn.dataset.pospm; renderPosCatalog(body); };
  });

  body.querySelector('#pos-submit').onclick = async () => {
    try {
      const payload = {
        member_id: state.cartMemberId || null,
        payment_method: state.cartPaymentMethod,
        items: state.cart.map(i => ({ product_id: i.product_id, quantity: i.quantity }))
      };
      if (state.cartPaymentMethod === 'qris') payload.payment_confirmed = true;
      const r = await api('/sales', { method: 'POST', body: payload });
      toast(`Transaksi ${r.data?.transaction_code || ''} berhasil!`, 'success');
      state.cart = []; state.cartMemberId = ''; state.cartQrisConfirmed = false;
      renderPosCatalog(body);
    } catch (err) { toast(err.message, 'error'); }
  };
}

async function renderSalesHistory(body) {
  const res = await api('/sales?limit=50');
  const items = res.data?.items || [];
  body.innerHTML = `
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Kode</th><th>Waktu</th><th>Pembeli</th><th>Metode</th><th>Total</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${items.length ? items.map(s => `
              <tr>
                <td class="mono font-bold">${esc(s.transaction_code)}</td>
                <td>${fmtDateTime(s.transaction_at)}</td>
                <td>${esc(s.member_name || 'Umum')}</td>
                <td><span class="badge badge-blue">${esc(s.payment_method || '-')}</span></td>
                <td class="font-bold">${fmtRupiah(s.total_amount)}</td>
                <td>${statusBadge(s.status)}</td>
                <td>
                  <div class="flex gap-2">
                    <button class="btn btn-outline btn-sm" data-sdetail="${s.id}">Detail</button>
                    <button class="btn btn-danger btn-sm" data-scancel="${s.id}" ${s.status === 'cancelled' ? 'disabled' : ''}>Batalkan</button>
                  </div>
                </td>
              </tr>`).join('') : `<tr><td colspan="7" class="empty-state">Belum ada transaksi penjualan.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  body.querySelectorAll('[data-sdetail]').forEach(b => b.onclick = async () => {
    try {
      const d = await api(`/sales/${b.dataset.sdetail}`);
      const sale = d.data;
      const lines = sale.items || [];
      openModal(`Detail Transaksi — ${sale.transaction_code}`, `
        <div class="stack" style="gap:10px">
          <div class="text-sm"><b>Waktu:</b> ${fmtDateTime(sale.transaction_at)}</div>
          <div class="text-sm"><b>Pembeli:</b> ${esc(sale.member_name || 'Umum')}</div>
          <div class="text-sm"><b>Kasir:</b> ${esc(sale.cashier_name || '-')}</div>
          <div class="text-sm"><b>Metode:</b> ${esc(sale.payment_method || '-')} · ${statusBadge(sale.status)}</div>
          ${sale.cancellation_reason ? `<div class="text-sm" style="color:var(--red)"><b>Alasan Batal:</b> ${esc(sale.cancellation_reason)}</div>` : ''}
          <div class="table-wrap mt-2">
            <table>
              <thead><tr><th>Item</th><th>Qty</th><th>Harga</th><th>Subtotal</th></tr></thead>
              <tbody>
                ${lines.map(l => `
                  <tr>
                    <td>${esc(l.product_name_snapshot || l.product_name || '-')}</td>
                    <td>${l.quantity}</td>
                    <td>${fmtRupiah(l.unit_price)}</td>
                    <td class="font-bold">${fmtRupiah(l.subtotal)}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div class="flex justify-between items-center mt-2" style="font-size:16px;font-weight:800">
            <span>Total</span><span style="color:var(--orange)">${fmtRupiah(sale.total_amount)}</span>
          </div>
        </div>
      `);
    } catch (err) { toast(err.message, 'error'); }
  });
  body.querySelectorAll('[data-scancel]').forEach(b => b.onclick = () => {
    const reason = prompt('Masukkan alasan pembatalan transaksi:');
    if (!reason) return;
    api(`/sales/${b.dataset.scancel}/cancel`, { method: 'POST', body: { reason } })
      .then(() => { toast('Transaksi dibatalkan.', 'success'); renderSalesHistory(body); })
      .catch(err => toast(err.message, 'error'));
  });
}

/* ==================== ADMIN REPORTS ==================== */
async function renderAdminReports(el, from = monthStartISO(), to = todayISO(), jenis = 'semua', metode = 'semua') {
  const qs = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&jenis=${encodeURIComponent(jenis)}&metode=${encodeURIComponent(metode)}`;
  const [combRes, salesRes, memRes] = await Promise.all([
    api(`/reports/revenue/combined?${qs}&limit=50`),
    api(`/reports/sales?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&metode=${encodeURIComponent(metode)}`),
    api(`/reports/membership?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
  ]);
  const comb = combRes.data || {};
  const salesSum = salesRes.data || {};
  const memSum = memRes.data || {};
  const series = comb.daily || [];
  const historyItems = comb.history?.items || [];
  const topProducts = salesSum.per_produk || [];

  el.innerHTML = `
    <div class="stack">
      <div class="card">
        <div class="toolbar" style="margin-bottom:0">
          <div class="flex gap-2 items-center" style="flex-wrap:wrap">
            <label class="text-sm font-bold">Dari:</label>
            <input class="form-input" style="width:auto" type="date" id="rep-from" value="${esc(from)}" />
            <label class="text-sm font-bold">Sampai:</label>
            <input class="form-input" style="width:auto" type="date" id="rep-to" value="${esc(to)}" />
            <select class="form-select" style="width:auto" id="rep-jenis">
              <option value="semua" ${jenis === 'semua' ? 'selected' : ''}>Semua Sumber</option>
              <option value="pos" ${jenis === 'pos' ? 'selected' : ''}>Penjualan POS</option>
              <option value="membership" ${jenis === 'membership' ? 'selected' : ''}>Membership</option>
            </select>
            <select class="form-select" style="width:auto" id="rep-metode">
              <option value="semua" ${metode === 'semua' ? 'selected' : ''}>Semua Metode</option>
              <option value="cash" ${metode === 'cash' ? 'selected' : ''}>Tunai (Cash)</option>
              <option value="qris" ${metode === 'qris' ? 'selected' : ''}>QRIS</option>
            </select>
            <button class="btn btn-primary btn-sm" id="rep-apply">Terapkan</button>
          </div>
        </div>
      </div>

      <div class="grid-4">
        <div class="stat-card">
          <div>
            <div class="stat-label">Pendapatan Gabungan</div>
            <div class="stat-value" style="font-size:20px">${fmtRupiah(comb.total_pendapatan ?? 0)}</div>
            <div class="stat-meta">${comb.total_transaksi ?? 0} total transaksi</div>
          </div>
          <div class="stat-icon" style="background:var(--orange-soft);color:var(--orange)">${ico('wallet')}</div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Pendapatan POS</div>
            <div class="stat-value" style="font-size:20px">${fmtRupiah(comb.pos?.total_pendapatan ?? 0)}</div>
            <div class="stat-meta">${comb.pos?.total_transaksi ?? 0} transaksi · ${salesSum.jumlah_item_terjual ?? 0} item</div>
          </div>
          <div class="stat-icon" style="background:var(--blue-soft);color:var(--blue)">${ico('cart')}</div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Pendapatan Membership</div>
            <div class="stat-value" style="font-size:20px">${fmtRupiah(comb.membership?.total_pendapatan ?? 0)}</div>
            <div class="stat-meta">${comb.membership?.total_transaksi ?? 0} pembayaran</div>
          </div>
          <div class="stat-icon" style="background:var(--green-soft);color:var(--green)">${ico('card')}</div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Status Member</div>
            <div class="stat-value">${memSum.subscriptions?.active ?? 0} aktif</div>
            <div class="stat-meta">Total ${memSum.jumlah_member ?? 0} member · Expired: ${memSum.subscriptions?.expired ?? 0}</div>
          </div>
          <div class="stat-icon" style="background:var(--teal-soft);color:var(--teal)">${ico('users')}</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Grafik Pendapatan Harian</div><div class="card-subtitle">${fmtDate(from)} – ${fmtDate(to)}</div></div>
          ${renderBarChart(series)}
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Produk Terlaris</div><div class="card-subtitle">Berdasarkan kuantitas terjual</div></div>
          ${topProducts.length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Produk</th><th>Terjual</th><th>Pendapatan</th></tr></thead>
                <tbody>
                  ${topProducts.slice(0, 6).map(p => `
                    <tr>
                      <td class="font-bold">${esc(p.product_name_snapshot)}</td>
                      <td>${p.quantity_sold} pcs</td>
                      <td class="font-bold">${fmtRupiah(p.revenue)}</td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          ` : `<div class="empty-state"><div class="ico">${ico('box')}</div>Belum ada penjualan produk di periode ini.</div>`}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Riwayat Pendapatan Gabungan</div><div class="card-subtitle">${historyItems.length} transaksi ditampilkan</div></div>
        </div>
        ${historyItems.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Kode</th><th>Sumber</th><th>Waktu</th><th>Member</th><th>Keterangan</th><th>Metode</th><th>Nominal</th></tr></thead>
              <tbody>
                ${historyItems.map(h => `
                  <tr>
                    <td class="mono font-bold">${esc(h.transaction_code || '-')}</td>
                    <td><span class="badge ${h.jenis === 'membership' ? 'badge-orange' : 'badge-blue'}">${esc(h.jenis === 'membership' ? 'Membership' : 'POS')}</span></td>
                    <td>${fmtDateTime(h.transaction_at)}</td>
                    <td>${esc(h.member_name || 'Umum')}</td>
                    <td>${esc(h.description || '-')}</td>
                    <td style="text-transform:uppercase">${esc(h.payment_method || '-')}</td>
                    <td class="font-bold">${fmtRupiah(h.amount)}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state"><div class="ico">${ico('receipt')}</div>Belum ada transaksi pendapatan pada periode ini.</div>`}
      </div>
    </div>
  `;
  document.getElementById('rep-apply').onclick = () => {
    renderAdminReports(
      el,
      document.getElementById('rep-from').value,
      document.getElementById('rep-to').value,
      document.getElementById('rep-jenis').value,
      document.getElementById('rep-metode').value
    );
  };
}

/* ==================== PROFILE (BOTH ROLES) ==================== */
function renderProfile(el) {
  const u = state.user;
  const name = u.name || u.full_name || 'Pengguna';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const admin = u.role === 'admin';
  const links = [
    ['edit', 'user', 'Ubah profil', 'Nama dan nomor telepon'],
    ...(admin ? [] : [
      ['dashboard', 'qr', 'Kartu digital', 'Tampilkan QR untuk check-in'],
      ['membership', 'card', 'Membership', 'Paket dan masa berlaku'],
      ['history', 'clock', 'Riwayat kehadiran', 'Lihat catatan check-in'],
      ['attendance', 'calendar', 'Kalender kehadiran', 'Cek kehadiran per bulan']
    ]),
    ['logout', 'logout', 'Keluar dari akun', 'Akhiri sesi di perangkat ini']
  ];
  el.innerHTML = `
    <div class="profile-page">
      <section class="profile-identity">
        <div class="profile-cover">
          <span class="member-brand"><img src="/assets/ayo_brand_emblem.png" alt="">AyoFitness</span>
          <span class="profile-role">${admin ? 'Admin' : 'Member'}</span>
        </div>
        <div class="profile-avatar" aria-hidden="true">${esc(initials)}</div>
        <h3>${esc(name)}</h3>
        <p>${esc(u.email)}</p>
        ${u.member_code ? `<button type="button" id="copy-member" aria-label="Salin ID member ${esc(u.member_code)}">ID Member <b>${esc(u.member_code)}</b>${ico('clipboard')}</button>` : ''}
      </section>
      <section class="profile-menu" aria-label="Menu profil">
        ${links.map(([action, icon, title, description]) => `
          <button type="button" data-profile="${action}">
            <span class="profile-symbol">${ico(icon)}</span>
            <span><strong>${title}</strong><small>${description}</small></span>
            ${ico('arrowLeft')}
          </button>`).join('')}
      </section>
    </div>`;
  el.querySelector('#copy-member')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(u.member_code);
      toast('ID member disalin', 'success');
    } catch {
      openModal('Salin ID member', `<input class="form-input" aria-label="ID member" readonly value="${esc(u.member_code)}">`,
        root => root.querySelector('input').select());
    }
  });
  el.querySelectorAll('[data-profile]').forEach(button => {
    button.onclick = () => {
      const action = button.dataset.profile;
      if (action === 'edit') return editProfile(u);
      if (action === 'logout') return confirmLogout();
      state.page = action === 'history' ? 'attendance' : action;
      window.scrollTo(0, 0);
      render(action);
    };
  });
}

function editProfile(u) {
  openModal('Ubah profil', `
      <form id="profile-form" novalidate>
        <div class="form-group"><label class="form-label">Email</label><input class="form-input" value="${esc(u.email)}" disabled /></div>
        ${u.member_code ? `<div class="form-group"><label class="form-label">Kode Member</label><input class="form-input mono" value="${esc(u.member_code)}" disabled /></div>` : ''}
        <div class="form-group"><label class="form-label">Nama Lengkap</label><input class="form-input" name="name" placeholder="Nama lengkap" minlength="2" maxlength="50" required value="${esc(u.name || u.full_name || '')}" /></div>
        <div class="form-group"><label class="form-label">Nomor Telepon</label><input class="form-input" name="phone" value="${esc(u.phone || '')}" placeholder="Nomor telepon" maxlength="16" /></div>
        <div class="flex gap-2">
          <button class="btn btn-primary" type="submit">Simpan Perubahan</button>
        </div>
      </form>
  `);
  document.getElementById('profile-form').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    clearFieldErrors(form);
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const phone = String(fd.get('phone') || '').trim();
    const nErr = validateFullName(name);
    const phErr = validatePhoneID(phone);
    if (nErr) setFieldError(form, 'name', nErr);
    if (phErr) setFieldError(form, 'phone', phErr);
    if (nErr || phErr) return;
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      const r = await api('/auth/me', { method: 'PUT', body: { name, phone } });
      state.user = { ...state.user, ...r.data };
      if (form.isConnected) closeModal();
      toast('Profil berhasil diperbarui!', 'success');
      render();
    } catch (err) { toast(err.message, 'error'); }
    finally { if (btn) btn.disabled = false; }
  };
}

init();
