/**
 * QuickDrop — app.js
 * Vanilla JS SPA yang mengonsumsi QuickDrop Flask API.
 *
 * Struktur:
 *  1. CONFIG & STATE
 *  2. UI HELPERS  (toast, spinner, tab, ext-color)
 *  3. AUTH HELPERS (token, checkAuth)
 *  4. AUTH ACTIONS (login, register, logout)
 *  5. FILE ACTIONS (uploadFile, loadPublicFiles, loadMyFiles)
 *  6. DOM HELPERS  (render functions)
 *  7. INIT
 */

'use strict';

/* ──────────────────────────────────────────────────────────
   1. CONFIG & STATE
────────────────────────────────────────────────────────── */
const API_BASE    = '';           // same-origin; ubah jika backend berbeda host
const TOKEN_KEY   = 'qd_jwt_token';
const USERNAME_KEY = 'qd_username';

const EXT_COLORS = {
  pdf:  '#f87171', docx: '#60a5fa', xlsx: '#34d399',
  pptx: '#fb923c', zip:  '#a78bfa', rar:  '#c084fc',
  png:  '#38bdf8', jpg:  '#f472b6',
};

/* ──────────────────────────────────────────────────────────
   2. UI HELPERS
────────────────────────────────────────────────────────── */

/**
 * Tampilkan toast notifikasi di pojok kanan bawah.
 * @param {string} message
 * @param {'success'|'error'|'info'} type
 */
function showToast(message, type = 'info') {
  const icons = {
    success: 'bi-check-circle-fill',
    error:   'bi-x-circle-fill',
    info:    'bi-info-circle-fill',
  };
  const colors = {
    success: '#34d399',
    error:   '#f87171',
    info:    '#5b7cfa',
  };

  const toast = document.createElement('div');
  toast.className = `qd-toast ${type}`;
  toast.innerHTML = `
    <i class="bi ${icons[type]}" style="color:${colors[type]};font-size:1.1rem;flex-shrink:0;"></i>
    <span style="flex:1;line-height:1.4;">${escapeHtml(message)}</span>
    <button onclick="this.parentElement.remove()" style="background:none;border:none;color:var(--text-muted);font-size:1.1rem;cursor:pointer;padding:0;line-height:1;">
      <i class="bi bi-x"></i>
    </button>
  `;

  document.getElementById('toast-container').appendChild(toast);

  // Auto-dismiss setelah 4 detik
  setTimeout(() => {
    toast.style.transition = 'opacity .3s';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

/**
 * Escape HTML untuk mencegah XSS saat insert teks ke DOM.
 */
function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Tampilkan/sembunyikan tombol loading pada elemen button.
 * @param {string} btnId   - id tombol (tanpa #)
 * @param {boolean} loading
 */
function setLoading(btnId, loading) {
  const btnText    = document.getElementById(`btn-${btnId}-text`);
  const btnSpinner = document.getElementById(`btn-${btnId}-spinner`);
  const btn        = document.getElementById(`btn-${btnId}`);
  if (!btn) return;

  btn.disabled = loading;
  if (btnText)    btnText.classList.toggle('d-none', loading);
  if (btnSpinner) btnSpinner.classList.toggle('d-none', !loading);
}

/**
 * Kembalikan warna hex berdasarkan ekstensi file.
 */
function extColor(filename) {
  const ext = (filename || '').split('.').pop().toLowerCase();
  return EXT_COLORS[ext] || '#6b7280';
}

/**
 * Kembalikan ekstensi dari nama file.
 */
function getExt(filename) {
  return (filename || '').split('.').pop().toLowerCase();
}

/**
 * Format tanggal ISO ke "20 Jun 2025, 14:30"
 */
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/* ──────────────────────────────────────────────────────────
   Tab Navigation (halaman utama)
────────────────────────────────────────────────────────── */

const PANES = ['public', 'mine', 'upload'];

function switchTab(name) {
  PANES.forEach(p => {
    document.getElementById(`pane-${p}`)?.classList.toggle('d-none', p !== name);
    document.getElementById(`tab-${p}`)?.classList.toggle('active', p === name);
  });

  // Muat data sesuai tab yang dibuka
  if (name === 'public') loadPublicFiles();
  if (name === 'mine')   loadMyFiles();
}

/* Auth Tab Switcher (Login / Register card) */
function switchAuthTab(tab) {
  const isLogin = tab === 'login';
  document.getElementById('form-login')?.classList.toggle('d-none', !isLogin);
  document.getElementById('form-register')?.classList.toggle('d-none', isLogin);
  document.getElementById('tab-login')?.classList.toggle('active', isLogin);
  document.getElementById('tab-register')?.classList.toggle('active', !isLogin);
}

function showAuthSection() {
  document.getElementById('section-auth').classList.remove('d-none');
  document.getElementById('section-app').classList.add('d-none');
}

/* ──────────────────────────────────────────────────────────
   3. AUTH HELPERS
────────────────────────────────────────────────────────── */

function getToken()            { return localStorage.getItem(TOKEN_KEY); }
function saveToken(token)      { localStorage.setItem(TOKEN_KEY, token); }
function clearToken()          { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USERNAME_KEY); }
function getSavedUsername()    { return localStorage.getItem(USERNAME_KEY) || 'User'; }
function saveUsername(name)    { localStorage.setItem(USERNAME_KEY, name); }

/**
 * Periksa status login dan atur visibilitas elemen UI.
 */
function checkAuth() {
  const token = getToken();

  const navLoggedIn  = document.getElementById('nav-logged-in');
  const navLoggedOut = document.getElementById('nav-logged-out');
  const tabMine      = document.getElementById('tab-mine');
  const tabUpload    = document.getElementById('tab-upload');

  if (token) {
    /* ── User sudah login ── */
    navLoggedIn.classList.remove('d-none');
    navLoggedOut.classList.add('d-none');

    document.getElementById('nav-username').textContent = getSavedUsername();

    tabMine.classList.remove('d-none');
    tabUpload.classList.remove('d-none');

    document.getElementById('section-auth').classList.add('d-none');
    document.getElementById('section-app').classList.remove('d-none');

    switchTab('public');
  } else {
    /* ── Belum login ── */
    navLoggedIn.classList.add('d-none');
    navLoggedOut.classList.remove('d-none');

    tabMine.classList.add('d-none');
    tabUpload.classList.add('d-none');

    document.getElementById('section-auth').classList.remove('d-none');
    document.getElementById('section-app').classList.add('d-none');

    loadPublicFiles(); // tetap muat daftar publik di background
  }
}

/* ──────────────────────────────────────────────────────────
   Shared fetch wrapper dengan auth header
────────────────────────────────────────────────────────── */

/**
 * Wrapper fetch yang otomatis menyisipkan Authorization header
 * jika token tersedia.
 * @param {string} url
 * @param {RequestInit} options
 * @returns {Promise<Response>}
 */
async function apiFetch(url, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return fetch(`${API_BASE}${url}`, { ...options, headers });
}

/* ──────────────────────────────────────────────────────────
   4. AUTH ACTIONS
────────────────────────────────────────────────────────── */

/**
 * Handle login form submission.
 * Endpoint: POST /api/auth/login
 */
async function login(e) {
  e.preventDefault();

  const identifier = document.getElementById('login-identifier').value.trim();
  const password   = document.getElementById('login-password').value;

  if (!identifier || !password) {
    showToast('Harap isi email/username dan password.', 'error');
    return;
  }

  setLoading('login', true);

  try {
    const res  = await apiFetch('/api/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ username: identifier, email: identifier, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Login gagal.');
    }

    saveToken(data.access_token);
    saveUsername(data.user?.username || identifier);
    showToast(`Selamat datang, ${data.user?.username || 'User'}! 👋`, 'success');
    checkAuth();

    // Reset form
    document.getElementById('login-identifier').value = '';
    document.getElementById('login-password').value   = '';

  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading('login', false);
  }
}

/**
 * Handle register form submission.
 * Endpoint: POST /api/auth/register
 */
async function register(e) {
  e.preventDefault();

  const username = document.getElementById('reg-username').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;

  if (!username || !email || !password) {
    showToast('Semua field wajib diisi.', 'error');
    return;
  }

  if (password.length < 6) {
    showToast('Password minimal 6 karakter.', 'error');
    return;
  }

  setLoading('register', true);

  try {
    const res  = await apiFetch('/api/auth/register', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ username, email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Registrasi gagal.');
    }

    showToast('Akun berhasil dibuat! Silakan login.', 'success');
    switchAuthTab('login');

    // Reset form
    document.getElementById('reg-username').value = '';
    document.getElementById('reg-email').value    = '';
    document.getElementById('reg-password').value = '';

  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading('register', false);
  }
}

/**
 * Hapus token dan kembalikan UI ke state belum login.
 */
function logout() {
  clearToken();
  showToast('Kamu telah keluar dari akun.', 'info');
  checkAuth();
}

/* ──────────────────────────────────────────────────────────
   5. FILE ACTIONS
────────────────────────────────────────────────────────── */

/** Callback saat user memilih file di input */
function onFileChosen(e) {
  const file  = e.target.files[0];
  const label = document.getElementById('file-chosen');

  if (!file) { label.textContent = ''; return; }

  label.innerHTML = `
    <i class="bi bi-file-earmark-check" style="color:var(--accent);"></i>
    ${escapeHtml(file.name)}
    <span style="color:var(--text-muted);">(${(file.size / 1024 / 1024).toFixed(2)} MB)</span>
  `;
}

/**
 * Handle upload form submission.
 * Endpoint: POST /api/files/upload  (multipart/form-data)
 * ⚠️  JANGAN set Content-Type manual — browser akan set boundary otomatis.
 */
async function uploadFile(e) {
  e.preventDefault();

  const fileInput = document.getElementById('upload-file-input');
  const title     = document.getElementById('upload-title').value.trim();
  const desc      = document.getElementById('upload-desc').value.trim();
  const isPublic  = document.getElementById('upload-public').checked;

  if (!fileInput.files[0]) {
    showToast('Pilih file terlebih dahulu.', 'error');
    return;
  }

  if (!title) {
    showToast('Judul wajib diisi.', 'error');
    return;
  }

  const formData = new FormData();
  formData.append('file',        fileInput.files[0]);
  formData.append('title',       title);
  formData.append('description', desc);
  formData.append('is_public',   isPublic ? 'true' : 'false');

  setLoading('upload', true);

  // Animasi progress bar palsu (tidak ada real progress di Fetch API biasa)
  const progressBar = document.getElementById('upload-progress-bar');
  let fakeProgress  = 0;
  const fakeTimer   = setInterval(() => {
    fakeProgress = Math.min(fakeProgress + Math.random() * 12, 85);
    progressBar.style.width = `${fakeProgress}%`;
  }, 200);

  try {
    const res  = await apiFetch('/api/files/upload', {
      method: 'POST',
      body:   formData,
      // ⚠️ TIDAK ada headers Content-Type di sini — browser yang mengurus boundary
    });

    const data = await res.json();

    if (!res.ok) {
      // Error 413 ditangani global, tapi kita handle juga di sini
      if (res.status === 413) throw new Error('File terlalu besar. Maksimum 15 MB.');
      throw new Error(data.error || 'Upload gagal.');
    }

    // Progress bar selesai
    clearInterval(fakeTimer);
    progressBar.style.width = '100%';
    setTimeout(() => { progressBar.style.width = '0%'; }, 800);

    showToast(`"${data.file?.title}" berhasil diupload! ✅`, 'success');

    // Reset form
    document.getElementById('form-upload').reset();
    document.getElementById('file-chosen').textContent = '';

    // Pindah ke tab yang relevan dan refresh
    if (isPublic) {
      switchTab('public');
    } else {
      switchTab('mine');
    }

  } catch (err) {
    clearInterval(fakeTimer);
    progressBar.style.width = '0%';
    showToast(err.message, 'error');
  } finally {
    setLoading('upload', false);
  }
}

/**
 * Muat daftar file publik.
 * Endpoint: GET /api/files/public
 */
async function loadPublicFiles() {
  const grid = document.getElementById('public-files-grid');
  const badge = document.getElementById('public-count-badge');
  const tabBadge = document.getElementById('tab-public-count');

  // Tampilkan skeleton
  grid.innerHTML = Array(3).fill(
    '<div class="skeleton skeleton-card"></div>'
  ).join('');

  try {
    const res  = await apiFetch('/api/files/public');
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Gagal memuat file publik.');

    const files = data.files || [];
    const total = data.total ?? files.length;

    badge.textContent    = total;
    tabBadge.textContent = total;

    grid.innerHTML = files.length
      ? files.map(f => renderFileCard(f)).join('')
      : renderEmptyState('bi-globe2', 'Belum ada materi publik tersedia.');

  } catch (err) {
    grid.innerHTML = renderEmptyState('bi-wifi-off', `Gagal memuat: ${err.message}`);
    showToast(err.message, 'error');
  }
}

/**
 * Muat daftar file milik user yang sedang login.
 * Endpoint: GET /api/files/me
 */
async function loadMyFiles() {
  const wrapper  = document.getElementById('my-files-wrapper');
  const badge    = document.getElementById('mine-count-badge');
  const tabBadge = document.getElementById('tab-mine-count');

  wrapper.innerHTML = '<div class="skeleton skeleton-card"></div>';

  try {
    const res  = await apiFetch('/api/files/me');
    const data = await res.json();

    if (res.status === 401) {
      showToast('Sesi berakhir. Silakan login kembali.', 'error');
      logout();
      return;
    }

    if (!res.ok) throw new Error(data.error || 'Gagal memuat file Anda.');

    const files = data.files || [];
    const total = data.total ?? files.length;

    badge.textContent    = total;
    tabBadge.textContent = total;

    wrapper.innerHTML = files.length
      ? renderMyFilesTable(files)
      : renderEmptyState('bi-folder2-open', 'Anda belum mengupload materi apapun.');

  } catch (err) {
    wrapper.innerHTML = renderEmptyState('bi-wifi-off', `Gagal memuat: ${err.message}`);
    showToast(err.message, 'error');
  }
}

/* ──────────────────────────────────────────────────────────
   6. DOM RENDER HELPERS
────────────────────────────────────────────────────────── */

/**
 * Render satu card untuk daftar materi publik.
 * @param {Object} file - data file dari API
 * @returns {string} HTML string
 */
function renderFileCard(file) {
  const ext   = getExt(file.filename_original || '');
  const color = extColor(file.filename_original || '');

  return `
    <div class="file-card">
      <div class="file-card-header">
        <div class="file-card-ext" style="background:${color}22;color:${color};border:1px solid ${color}44;">
          ${escapeHtml(ext) || '?'}
        </div>
        <div class="file-card-title" title="${escapeHtml(file.title)}">
          ${escapeHtml(file.title)}
        </div>
      </div>

      <div class="file-card-desc">
        ${file.description ? escapeHtml(file.description) : '<span style="color:var(--text-muted);font-style:italic;">Tidak ada deskripsi.</span>'}
      </div>

      <div class="file-card-meta">
        <span class="file-card-uploader">
          <i class="bi bi-person-circle"></i>
          ${escapeHtml(file.uploader || file.username || `User #${file.user_id}`)}
          &nbsp;·&nbsp;
          <i class="bi bi-clock"></i>
          ${fmtDate(file.created_at)}
        </span>
        <a href="${API_BASE}/api/download/${encodeURIComponent(file.uuid)}"
           class="btn-download" target="_blank" rel="noopener noreferrer">
          <i class="bi bi-download"></i> Unduh
        </a>
      </div>
    </div>
  `;
}

/**
 * Render tabel untuk "Materi Saya".
 * @param {Object[]} files
 * @returns {string} HTML string
 */
function renderMyFilesTable(files) {
  const rows = files.map(f => {
    const ext   = getExt(f.filename_original || '');
    const color = extColor(f.filename_original || '');

    const statusBadge = f.is_public
      ? `<span class="status-badge status-public"><i class="bi bi-globe2"></i> Publik</span>`
      : `<span class="status-badge status-private"><i class="bi bi-lock-fill"></i> Privat</span>`;

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:.65rem;">
            <div class="file-card-ext"
              style="background:${color}22;color:${color};border:1px solid ${color}44;
                     width:32px;height:32px;font-size:.6rem;">
              ${escapeHtml(ext) || '?'}
            </div>
            <div>
              <div style="font-family:var(--font-display);font-weight:600;font-size:.9rem;">
                ${escapeHtml(f.title)}
              </div>
              <div style="font-size:.75rem;color:var(--text-muted);font-family:var(--font-mono);">
                ${escapeHtml(f.filename_original || '')}
              </div>
            </div>
          </div>
        </td>
        <td style="white-space:nowrap;">${statusBadge}</td>
        <td style="font-family:var(--font-mono);font-size:.75rem;color:var(--text-muted);white-space:nowrap;">
          ${fmtDate(f.created_at)}
        </td>
        <td>
          <a href="${API_BASE}/api/download/${encodeURIComponent(f.uuid)}"
             class="btn-download" target="_blank" rel="noopener noreferrer">
            <i class="bi bi-download"></i> Unduh
          </a>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div style="overflow-x:auto;">
      <table class="qd-table">
        <thead>
          <tr>
            <th>File</th>
            <th>Status</th>
            <th>Tanggal Upload</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

/**
 * Render tampilan empty state.
 * @param {string} icon  - nama Bootstrap Icon (tanpa "bi-")
 * @param {string} message
 * @returns {string} HTML string
 */
function renderEmptyState(icon, message) {
  return `
    <div class="empty-state">
      <i class="bi ${icon}"></i>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

/* ──────────────────────────────────────────────────────────
   Drag-and-drop enhancement untuk Upload Zone
────────────────────────────────────────────────────────── */
function initDragDrop() {
  const zone = document.getElementById('upload-zone');
  if (!zone) return;

  ['dragenter', 'dragover'].forEach(evt => {
    zone.addEventListener(evt, e => {
      e.preventDefault();
      zone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(evt => {
    zone.addEventListener(evt, e => {
      e.preventDefault();
      zone.classList.remove('dragover');
    });
  });

  zone.addEventListener('drop', e => {
    const file  = e.dataTransfer?.files?.[0];
    const input = document.getElementById('upload-file-input');
    if (!file || !input) return;

    // Inject file ke dalam input element
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;

    // Trigger tampilan nama file
    input.dispatchEvent(new Event('change'));
  });
}

/* ──────────────────────────────────────────────────────────
   7. INIT
────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initDragDrop();
  checkAuth();

  // Jika tidak login, tetap tampilkan public files di background
  if (!getToken()) {
    document.getElementById('section-app').classList.remove('d-none');
    loadPublicFiles();
  }
});