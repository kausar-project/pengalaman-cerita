const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbySuEYCF2YYUaJf-qW2u-MKnCohWDba3sEOrtmfHNpD967DtXEdSU18mVQxPSBy9DdEJw/exec';
const STORAGE_KEY = 'pengalaman_cerita_state_v4';
const SESSION_USER_KEY = 'pengalaman_cerita_active_user_v4';

const DEFAULT_AVATAR_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' fill='%23252630'/%3E%3Ccircle cx='60' cy='46' r='22' fill='%23d4d4dc'/%3E%3Cpath d='M22 108c4-22 20-34 38-34s34 12 38 34' fill='%23d4d4dc'/%3E%3C/svg%3E";

const DEFAULT_STATE = {
  theme: 'hitam',
  users: [
    {
      username: 'kausar.af',
      role: 'founder',
      status: 'active',
      displayName: 'Kausar AF',
      bio: 'Founder Pengalaman Cerita — Berbagi kisah, pengalaman, dan panduan bermanfaat.',
      location: 'Indonesia',
      avatar: DEFAULT_AVATAR_SVG,
      joined: '2026'
    }
  ],
  books: [
    {
      id: 'fiksi-1',
      title: 'Jejak di Ujung Senja',
      category: 'Cerita Fiksi',
      status: 'On Going',
      episodes: 1,
      pages: [
        {
          id: 'p1',
          text: 'Raka menatap lampu kota yang mulai menyala dari balik jendela. "Kamu yakin ingin pergi malam ini?" tanya Nabila dengan suara pelan.',
          safeArtNote: 'Ilustrasi garis hitam-putih: dua tokoh di dekat jendela senja',
          layout: 'layout-top'
        },
        {
          id: 'p2',
          text: 'Raka menarik napas panjang lalu mengangguk tegas. "Aku harus memastikan semuanya selesai sebelum pagi."',
          safeArtNote: 'Ilustrasi garis hitam-putih: ekspresi tegas dan siluet pintu keluar',
          layout: 'layout-side'
        }
      ]
    },
    {
      id: 'horor-1',
      title: 'Lorong Jam Tiga',
      category: 'Horor',
      status: 'On Going',
      episodes: 1,
      pages: [
        {
          id: 'h1',
          text: 'Suara langkah kaki terdengar berulang di ujung lorong kosong. "Jangan menoleh," bisik Tari sambil menggenggam senter yang mulai meredup.',
          safeArtNote: 'Ilustrasi garis hitam-putih: sorot senter dan bayangan lorong',
          layout: 'layout-bottom'
        }
      ]
    },
    {
      id: 'tips-1',
      title: 'Seni Mengatur Fokus Harian',
      category: 'Tips Kehidupan',
      status: 'Tamat',
      episodes: 1,
      pages: [
        {
          id: 't1',
          text: 'Pilih satu prioritas utama setiap pagi sebelum membuka notifikasi. Langkah kecil yang konsisten mengalahkan rencana panjang yang tertunda.',
          safeArtNote: 'Ilustrasi garis hitam-putih: meja kerja bersih, jam, dan catatan',
          layout: 'layout-side'
        }
      ]
    }
  ]
};

let appState = loadState();
let currentView = 'home'; // 'home' | 'profile' | 'reader' | 'subpage'
let currentBookId = null;
let currentPageIndex = 0;
let isSpeaking = false;
let pendingGeneratedBook = null;
let editingBookId = null;
let pendingAvatarDataUrl = '';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
      return structuredClone(DEFAULT_STATE);
    }
    const parsed = JSON.parse(raw);
    if (!parsed.users || parsed.users.length === 0) parsed.users = structuredClone(DEFAULT_STATE.users);
    if (!parsed.books) parsed.books = structuredClone(DEFAULT_STATE.books);
    if (!parsed.theme) parsed.theme = 'hitam';
    return parsed;
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
}

function getCurrentUser() {
  const uname = sessionStorage.getItem(SESSION_USER_KEY);
  if (!uname) return null;
  return appState.users.find((u) => u.username === uname && u.status === 'active') || null;
}

function isFounder() {
  const u = getCurrentUser();
  return Boolean(u && u.role === 'founder');
}

function applyTheme(themeName) {
  const valid = ['merah', 'biru', 'hitam', 'putih'];
  const chosen = valid.includes(themeName) ? themeName : 'hitam';
  appState.theme = chosen;
  document.body.setAttribute('data-theme', chosen);
  saveState();

  document.querySelectorAll('.theme-choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.themeChoice === chosen);
  });
}

async function callBackendPost(payload) {
  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { ok: false, message: text || 'Respons server tidak valid' };
  }
}

async function syncFromServer() {
  try {
    const res = await fetch(`${APPS_SCRIPT_URL}?action=getBootstrap`, {
      cache: 'no-store',
      redirect: 'follow'
    });
    const data = await res.json();
    if (data && data.ok) {
      if (Array.isArray(data.books) && data.books.length > 0) {
        appState.books = data.books;
      }
      if (Array.isArray(data.users) && data.users.length > 0) {
        // Gabungkan avatar lokal bila ada
        const localAvatarMap = new Map(appState.users.map((u) => [u.username, u.avatar]));
        appState.users = data.users.map((srvUser) => ({
          ...srvUser,
          avatar: srvUser.avatar || localAvatarMap.get(srvUser.username) || DEFAULT_AVATAR_SVG
        }));
      }
      saveState();
      refreshAllUI();
    }
  } catch {
    // Tetap berjalan lancar dari penyimpanan lokal
  }
}

/* ==================== NAVIGASI VIEW & HEADER ==================== */
function showView(viewName) {
  currentView = viewName;
  document.getElementById('homeView').classList.toggle('hidden', viewName !== 'home');
  document.getElementById('profileView').classList.toggle('hidden', viewName !== 'profile');
  document.getElementById('readerView').classList.toggle('hidden', viewName !== 'reader');
  document.getElementById('subPageView').classList.toggle('hidden', viewName !== 'subpage');
  updateHeaderControls();
}

function updateHeaderControls() {
  const user = getCurrentUser();
  const openAuthBtn = document.getElementById('openAuthBtn');
  const homeHeaderActions = document.getElementById('homeHeaderActions');
  const hamburgerBtn = document.getElementById('hamburgerDrawerBtn');

  if (!user) {
    openAuthBtn.classList.remove('hidden');
    homeHeaderActions.classList.add('hidden');
    hamburgerBtn.classList.add('hidden');
    return;
  }

  openAuthBtn.classList.add('hidden');
  const avatarSrc = user.avatar || DEFAULT_AVATAR_SVG;
  document.getElementById('headerAvatarImg').src = avatarSrc;
  document.getElementById('drawerAvatarImg').src = avatarSrc;
  document.getElementById('drawerUserName').textContent = user.displayName || user.username;
  document.getElementById('drawerUserRole').textContent = user.role === 'founder' ? 'Founder' : 'Member';

  if (currentView === 'profile') {
    // Di halaman profil: menu garis 3 menggantikan posisi foto profil di kanan atas
    homeHeaderActions.classList.add('hidden');
    hamburgerBtn.classList.remove('hidden');
  } else {
    // Di beranda/lainnya: lonceng + foto profil bulat
    homeHeaderActions.classList.remove('hidden');
    hamburgerBtn.classList.add('hidden');
  }

  // Hak akses Founder
  document.querySelectorAll('.founder-only-el').forEach((el) => {
    el.classList.toggle('hidden', !isFounder());
  });

  updateNotificationBadge();
}

function updateNotificationBadge() {
  const pendingUsers = isFounder()
    ? appState.users.filter((u) => u.status === 'pending')
    : [];
  const count = pendingUsers.length;

  const badge = document.getElementById('notifBadge');
  const drawerPill = document.getElementById('drawerPendingPill');
  badge.textContent = String(count);
  badge.classList.toggle('hidden', count === 0);
  drawerPill.textContent = String(count);
  drawerPill.classList.toggle('hidden', count === 0);
}

function renderNotifications() {
  const list = document.getElementById('notifList');
  if (!isFounder()) {
    list.innerHTML = `<p class="hint-text">Tidak ada notifikasi baru.</p>`;
    return;
  }

  const pending = appState.users.filter((u) => u.status === 'pending');
  if (pending.length === 0) {
    list.innerHTML = `<p class="hint-text">Semua pendaftaran user sudah dikonfirmasi.</p>`;
    return;
  }

  list.innerHTML = pending
    .map(
      (u) => `
      <div class="notif-item">
        <div>
          <strong>Pendaftaran User Baru:</strong> @${escapeHtml(u.username)}
          <div class="list-row-sub">Menunggu konfirmasi Founder</div>
        </div>
        <div class="notif-actions">
          <button class="btn-primary btn-sm" type="button" onclick="approveUser('${escapeHtml(u.username)}')">Konfirmasi</button>
          <button class="btn-ghost btn-sm" type="button" onclick="removeUser('${escapeHtml(u.username)}')">Tolak</button>
        </div>
      </div>
    `
    )
    .join('');
}

/* ==================== BERANDA & ILUSTRASI ==================== */
function createCleanInkSvg(seedText) {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) % 1000;
  }
  const cx = 75 + (hash % 155);
  const cy = 48 + (hash % 42);
  const peakX = 65 + (hash % 60);
  return `
    <svg viewBox="0 0 320 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="6" y="6" width="308" height="128" rx="6" fill="#fff" stroke="#141416" stroke-width="2.5"/>
      <circle cx="${cx}" cy="${cy}" r="20" fill="none" stroke="#141416" stroke-width="2.5"/>
      <line x1="26" y1="110" x2="294" y2="110" stroke="#141416" stroke-width="2.5"/>
      <path d="M 38 110 L ${peakX} 64 L ${peakX + 42} 110" fill="none" stroke="#141416" stroke-width="2.5"/>
      <line x1="168" y1="26" x2="278" y2="26" stroke="#141416" stroke-width="2"/>
      <line x1="168" y1="38" x2="246" y2="38" stroke="#141416" stroke-width="2"/>
    </svg>
  `;
}

function renderHome() {
  const container = document.getElementById('categoryRows');
  const categories = [...new Set(appState.books.map((b) => b.category))];

  container.innerHTML = categories
    .map((cat) => {
      const booksInCat = appState.books.filter((b) => b.category === cat);
      const cardsHtml = booksInCat
        .map(
          (book) => `
          <button class="book-card" type="button" onclick="openBook('${book.id}')">
            <div class="book-cover-frame">
              <div class="book-cover-svg">${createCleanInkSvg(book.title)}</div>
              <div class="book-cover-title">${escapeHtml(book.title)}</div>
            </div>
            <div class="book-card-meta">
              <span>Ep. ${book.episodes}</span>
              <span class="status-pill">${escapeHtml(book.status)}</span>
            </div>
          </button>
        `
        )
        .join('');

      return `
        <section>
          <h2 class="category-heading">${escapeHtml(cat)}</h2>
          <div class="book-shelf">${cardsHtml}</div>
        </section>
      `;
    })
    .join('');
}

/* ==================== PROFIL ALA FACEBOOK ==================== */
function renderProfileCard() {
  const user = getCurrentUser();
  if (!user) return;

  document.getElementById('profileCardAvatar').src = user.avatar || DEFAULT_AVATAR_SVG;
  document.getElementById('profileDisplayName').textContent = user.displayName || user.username;
  document.getElementById('profileUsernameTag').textContent = `@${user.username}`;
  document.getElementById('profileRoleBadge').textContent = user.role === 'founder' ? 'Founder' : 'Member Terverifikasi';
  document.getElementById('profileBioText').textContent = user.bio || 'Belum ada biodata.';
  document.getElementById('profileLocationText').textContent = user.location || 'Indonesia';
  document.getElementById('profileJoinedText').textContent = `Bergabung ${user.joined || '2026'}`;
}

/* ==================== SLIDE-IN DRAWER MENU GARIS 3 ==================== */
function openDrawer() {
  document.getElementById('drawerBackdrop').classList.remove('hidden');
  document.getElementById('sideDrawer').classList.add('open');
  document.getElementById('sideDrawer').setAttribute('aria-hidden', 'false');
}

function closeDrawer() {
  document.getElementById('drawerBackdrop').classList.add('hidden');
  document.getElementById('sideDrawer').classList.remove('open');
  document.getElementById('sideDrawer').setAttribute('aria-hidden', 'true');
}

function openSubPage(action) {
  closeDrawer();
  showView('subpage');

  document.querySelectorAll('.subpanel').forEach((p) => p.classList.add('hidden'));

  const titleEl = document.getElementById('subPageTitle');
  if (action === 'settings') {
    titleEl.textContent = 'Pengaturan';
    document.getElementById('panelSettings').classList.remove('hidden');
    populateSettingsForms();
    switchSettingsTab('tabProfile');
  } else if (action === 'theme') {
    titleEl.textContent = 'Edit Tema';
    document.getElementById('panelTheme').classList.remove('hidden');
    applyTheme(appState.theme);
  } else if (action === 'users') {
    titleEl.textContent = 'User Management';
    document.getElementById('panelUserMgmt').classList.remove('hidden');
    renderUserManagement();
  } else if (action === 'add-book') {
    titleEl.textContent = 'Tambah Buku Baru';
    document.getElementById('panelAddBook').classList.remove('hidden');
    pendingGeneratedBook = null;
    document.getElementById('generatedBookPreview').classList.add('hidden');
    document.getElementById('smartProcessProgress').classList.add('hidden');
  } else if (action === 'edit-book') {
    titleEl.textContent = 'Edit Buku';
    document.getElementById('panelEditBook').classList.remove('hidden');
    document.getElementById('editBookListCard').classList.remove('hidden');
    document.getElementById('editBookDetailCard').classList.add('hidden');
    renderBooksManageList();
  }
}

/* ==================== PENGATURAN (1. PROFIL, 2. AKUN, 3. USER) ==================== */
function switchSettingsTab(tabId) {
  document.querySelectorAll('.tab-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.settingsTab === tabId);
  });

  document.getElementById('editProfileForm').classList.toggle('hidden', tabId !== 'tabProfile');
  document.getElementById('editAccountForm').classList.toggle('hidden', tabId !== 'tabAccount');
  document.getElementById('tabUsers').classList.toggle('hidden', tabId !== 'tabUsers');

  if (tabId === 'tabUsers') {
    renderSettingsUsersSummary();
  }
}

function populateSettingsForms() {
  const user = getCurrentUser();
  if (!user) return;
  pendingAvatarDataUrl = user.avatar || DEFAULT_AVATAR_SVG;
  document.getElementById('settingsAvatarPreview').src = pendingAvatarDataUrl;
  document.getElementById('inputDisplayName').value = user.displayName || user.username;
  document.getElementById('inputBio').value = user.bio || '';
  document.getElementById('inputLocation').value = user.location || '';
  document.getElementById('inputNewUsername').value = user.username;
  document.getElementById('inputNewPassword').value = '';
}

document.getElementById('avatarFileInput').addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 240;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      pendingAvatarDataUrl = canvas.toDataURL('image/jpeg', 0.82);
      document.getElementById('settingsAvatarPreview').src = pendingAvatarDataUrl;
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

document.getElementById('editProfileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user) return;

  user.displayName = document.getElementById('inputDisplayName').value.trim() || user.username;
  user.bio = document.getElementById('inputBio').value.trim();
  user.location = document.getElementById('inputLocation').value.trim();
  user.avatar = pendingAvatarDataUrl || user.avatar || DEFAULT_AVATAR_SVG;

  saveState();
  renderProfileCard();
  updateHeaderControls();
  alert('Biodata & foto profil berhasil diperbarui.');

  try {
    await callBackendPost({
      action: 'updateProfile',
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      location: user.location
    });
  } catch {
    // Tersimpan di lokal
  }
});

document.getElementById('editAccountForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user) return;

  const oldUsername = user.username;
  const newUsername = document.getElementById('inputNewUsername').value.trim();
  const newPassword = document.getElementById('inputNewPassword').value.trim();

  if (!newUsername) {
    alert('Username tidak boleh kosong.');
    return;
  }

  user.username = newUsername;
  sessionStorage.setItem(SESSION_USER_KEY, newUsername);
  saveState();
  renderProfileCard();
  updateHeaderControls();
  document.getElementById('inputNewPassword').value = '';

  try {
    const res = await callBackendPost({
      action: 'updateCredentials',
      oldUsername,
      newUsername,
      newPassword
    });
    if (res && res.ok) {
      alert('Username / password akun berhasil disimpan.');
      return;
    }
  } catch {
    // Fallback
  }
  alert('Perubahan akun tersimpan.');
});

/* ==================== USER MANAGEMENT & KONFIRMASI ==================== */
function renderUserManagement() {
  const pending = appState.users.filter((u) => u.status === 'pending');
  const active = appState.users.filter((u) => u.status === 'active');

  document.getElementById('pendingCountLabel').textContent = String(pending.length);

  const pendingEl = document.getElementById('pendingUsersList');
  pendingEl.innerHTML =
    pending.length === 0
      ? `<p class="hint-text">Tidak ada user baru yang menunggu konfirmasi.</p>`
      : pending
          .map(
            (u) => `
          <div class="list-row-card">
            <div class="list-row-info">
              <strong>@${escapeHtml(u.username)}</strong>
              <span class="list-row-sub">Status: Menunggu Konfirmasi</span>
            </div>
            <div class="row-btn-group">
              <button class="btn-primary btn-sm" type="button" onclick="approveUser('${escapeHtml(u.username)}')">Konfirmasi</button>
              <button class="btn-ghost btn-sm" type="button" onclick="removeUser('${escapeHtml(u.username)}')">Hapus</button>
            </div>
          </div>
        `
          )
          .join('');

  const activeEl = document.getElementById('activeUsersList');
  activeEl.innerHTML = active
    .map(
      (u) => `
      <div class="list-row-card">
        <div class="list-row-info">
          <strong>${escapeHtml(u.displayName || u.username)} (@${escapeHtml(u.username)})</strong>
          <span class="list-row-sub">Peran: ${u.role === 'founder' ? 'Founder' : 'Member'}</span>
        </div>
        ${
          u.role === 'founder'
            ? `<span class="status-pill">Utama</span>`
            : `<button class="btn-ghost btn-sm" type="button" onclick="removeUser('${escapeHtml(u.username)}')">Hapus</button>`
        }
      </div>
    `
    )
    .join('');
}

function renderSettingsUsersSummary() {
  const box = document.getElementById('settingsUserContainer');
  box.innerHTML = `
    <button class="btn-primary" type="button" onclick="openSubPage('users')">
      Buka Panel Lengkap User Management (${appState.users.length} User)
    </button>
  `;
}

async function approveUser(username) {
  const target = appState.users.find((u) => u.username === username);
  if (!target) return;
  target.status = 'active';
  saveState();
  updateNotificationBadge();
  renderNotifications();
  renderUserManagement();

  try {
    await callBackendPost({ action: 'approveUser', username });
  } catch {
    // Tersimpan di lokal
  }
}

async function removeUser(username) {
  const target = appState.users.find((u) => u.username === username);
  if (!target || target.role === 'founder') return;

  appState.users = appState.users.filter((u) => u.username !== username);
  saveState();
  updateNotificationBadge();
  renderNotifications();
  renderUserManagement();

  try {
    await callBackendPost({ action: 'deleteUser', username });
  } catch {
    // Tersimpan di lokal
  }
}

document.getElementById('manualAddUserForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('manualNewUser').value.trim();
  const password = document.getElementById('manualNewPass').value.trim();
  if (!username || !password) return;

  if (appState.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    alert('Username sudah terdaftar.');
    return;
  }

  appState.users.push({
    username,
    role: 'member',
    status: 'active',
    displayName: username,
    bio: 'Pembaca Pengalaman Cerita',
    location: 'Indonesia',
    avatar: DEFAULT_AVATAR_SVG,
    joined: '2026'
  });
  saveState();
  document.getElementById('manualAddUserForm').reset();
  renderUserManagement();
  alert(`User @${username} berhasil ditambahkan & langsung aktif.`);

  try {
    await callBackendPost({ action: 'addUser', username, password, status: 'active' });
  } catch {
    // Tersimpan di lokal
  }
});

/* ==================== TAMBAH BUKU (PROSES CERDAS LEMBARAN + GAMBAR) ==================== */
function autoCutNonStoryText(rawText) {
  const noisePatterns = [
    /^halaman\s+\d+(\s+dari\s+\d+)?$/i,
    /^page\s+\d+(\s+of\s+\d+)?$/i,
    /^chapter\s+\d+\s*[-–—:]*\s*$/i,
    /^https?:\/\//i,
    /^www\./i,
    /^copyright\b/i,
    /^all rights reserved/i,
    /^disalin dari\b/i,
    /^sumber:\s*/i,
    /^[-=*_~]{3,}$/
  ];

  const normalized = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return normalized
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !noisePatterns.some((rx) => rx.test(l)))
    .join('\n\n')
    .trim();
}

function smartGenerateSheets(cleanText, bookTitle) {
  const paragraphs = cleanText.split('\n\n').filter(Boolean);
  const layouts = ['layout-top', 'layout-side', 'layout-bottom'];
  const sheets = [];
  let buffer = [];

  for (let i = 0; i < paragraphs.length; i++) {
    buffer.push(paragraphs[i]);
    const joined = buffer.join('\n\n');
    if (joined.length >= 165 || i === paragraphs.length - 1) {
      const idx = sheets.length;
      sheets.push({
        id: `pg-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        text: joined,
        safeArtNote: `Ilustrasi adegan lembar ${idx + 1} (${bookTitle})`,
        layout: layouts[idx % layouts.length]
      });
      buffer = [];
    }
  }
  return sheets;
}

document.getElementById('smartProcessBookBtn').addEventListener('click', () => {
  const title = document.getElementById('newBookTitle').value.trim();
  const category = document.getElementById('newBookCategory').value;
  const episode = Math.max(1, parseInt(document.getElementById('newBookEpisode').value || '1', 10));
  const status = document.getElementById('newBookStatus').value;
  const rawText = document.getElementById('newBookRawText').value;

  if (!title || !rawText.trim()) {
    alert('Judul buku dan isi cerita wajib diisi terlebih dahulu.');
    return;
  }

  const progressBox = document.getElementById('smartProcessProgress');
  const previewBox = document.getElementById('generatedBookPreview');
  const stepText = document.getElementById('processStepText');
  const percentText = document.getElementById('processPercentText');
  const barFill = document.getElementById('processBarFill');

  previewBox.classList.add('hidden');
  progressBox.classList.remove('hidden');

  const steps = [
    { pct: 25, msg: 'Memotong teks non-cerita (Auto-Cut)...' },
    { pct: 55, msg: 'Memecah naskah menjadi lembaran terstruktur...' },
    { pct: 85, msg: 'Menghasilkan ilustrasi garis hitam-putih per lembar...' },
    { pct: 100, msg: 'Selesai! Siap disimpan ke pustaka.' }
  ];

  let stepIdx = 0;
  const timer = setInterval(() => {
    const current = steps[stepIdx++];
    stepText.textContent = current.msg;
    percentText.textContent = `${current.pct}%`;
    barFill.style.width = `${current.pct}%`;

    if (stepIdx >= steps.length) {
      clearInterval(timer);
      const clean = autoCutNonStoryText(rawText);
      const sheets = smartGenerateSheets(clean, title);
      pendingGeneratedBook = {
        id: `book-${Date.now()}`,
        title,
        category,
        status,
        episodes: episode,
        pages: sheets
      };

      document.getElementById('generatedSheetCount').textContent = String(sheets.length);
      document.getElementById('generatedSheetsGrid').innerHTML = sheets
        .map(
          (sh, i) => `
          <div class="mini-sheet-card">
            <strong>Lembar ${i + 1}</strong>
            ${createCleanInkSvg(`${title}-${i}-${sh.text}`)}
            <div>${escapeHtml(sh.text.slice(0, 110))}${sh.text.length > 110 ? '...' : ''}</div>
          </div>
        `
        )
        .join('');
      previewBox.classList.remove('hidden');
    }
  }, 320);
});

document.getElementById('saveGeneratedBookBtn').addEventListener('click', async () => {
  if (!pendingGeneratedBook) return;

  const bookToSave = pendingGeneratedBook;
  appState.books.unshift(bookToSave);
  saveState();
  renderHome();

  try {
    await callBackendPost({ action: 'createBook', book: bookToSave });
  } catch {
    // Tersimpan di lokal
  }

  pendingGeneratedBook = null;
  document.getElementById('newBookTitle').value = '';
  document.getElementById('newBookRawText').value = '';
  document.getElementById('generatedBookPreview').classList.add('hidden');
  document.getElementById('smartProcessProgress').classList.add('hidden');

  alert(`Buku "${bookToSave.title}" (${bookToSave.pages.length} lembar) berhasil disimpan!`);
  showView('home');
});

/* ==================== EDIT BUKU (LIST -> EDIT / TAMBAH EPISODE) ==================== */
function renderBooksManageList() {
  const listEl = document.getElementById('booksManageList');
  listEl.innerHTML = appState.books
    .map(
      (b) => `
      <div class="list-row-card">
        <div class="list-row-info">
          <strong>${escapeHtml(b.title)}</strong>
          <span class="list-row-sub">${escapeHtml(b.category)} • ${b.episodes} Episode • ${b.pages.length} Lembar • ${escapeHtml(b.status)}</span>
        </div>
        <button class="btn-secondary btn-sm" type="button" onclick="openEditBookDetail('${b.id}')">Edit / + Episode</button>
      </div>
    `
    )
    .join('');
}

function openEditBookDetail(bookId) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;

  editingBookId = book.id;
  document.getElementById('editBookListCard').classList.add('hidden');
  document.getElementById('editBookDetailCard').classList.remove('hidden');

  document.getElementById('editingBookHeading').textContent = `Edit: ${book.title}`;
  document.getElementById('editBookTitleInput').value = book.title;
  document.getElementById('editBookCategoryInput').value = book.category;
  document.getElementById('editBookStatusInput').value = book.status;
  document.getElementById('appendEpisodeRawText').value = '';
  renderEditBookPagesList();
}

function renderEditBookPagesList() {
  const book = appState.books.find((b) => b.id === editingBookId);
  if (!book) return;

  document.getElementById('editBookPagesList').innerHTML = book.pages
    .map(
      (pg, idx) => `
      <li class="page-manage-item">
        <span><strong>Lembar ${idx + 1}:</strong> ${escapeHtml(pg.text.slice(0, 75))}${pg.text.length > 75 ? '...' : ''}</span>
        <button class="btn-ghost btn-sm" type="button" onclick="deletePageFromBook('${book.id}', '${pg.id}')">Hapus</button>
      </li>
    `
    )
    .join('');
}

document.getElementById('updateBookMetaForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const book = appState.books.find((b) => b.id === editingBookId);
  if (!book) return;

  book.title = document.getElementById('editBookTitleInput').value.trim() || book.title;
  book.category = document.getElementById('editBookCategoryInput').value;
  book.status = document.getElementById('editBookStatusInput').value;

  saveState();
  renderHome();
  alert('Informasi buku berhasil diperbarui.');

  try {
    await callBackendPost({
      action: 'updateBookMeta',
      bookId: book.id,
      title: book.title,
      category: book.category,
      status: book.status
    });
  } catch {
    // Tersimpan di lokal
  }
});

document.getElementById('appendEpisodeBtn').addEventListener('click', async () => {
  const book = appState.books.find((b) => b.id === editingBookId);
  const rawText = document.getElementById('appendEpisodeRawText').value;
  if (!book || !rawText.trim()) return;

  const clean = autoCutNonStoryText(rawText);
  const newSheets = smartGenerateSheets(clean, book.title);
  book.pages.push(...newSheets);
  book.episodes += 1;

  saveState();
  renderHome();
  renderEditBookPagesList();
  document.getElementById('appendEpisodeRawText').value = '';
  alert(`Berhasil menambahkan ${newSheets.length} lembar baru (Episode ${book.episodes}).`);

  try {
    await callBackendPost({ action: 'addEpisode', bookId: book.id, rawText });
  } catch {
    // Tersimpan di lokal
  }
});

async function deletePageFromBook(bookId, pageId) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;

  book.pages = book.pages.filter((p) => p.id !== pageId);
  saveState();
  renderEditBookPagesList();
  renderHome();

  try {
    await callBackendPost({ action: 'deletePage', bookId, pageId });
  } catch {
    // Tersimpan di lokal
  }
}

/* ==================== PEMBACA BUKU & SUARA ==================== */
function openBook(bookId, pageIdx = 0) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book || !book.pages || book.pages.length === 0) return;

  stopSpeech();
  currentBookId = book.id;
  currentPageIndex = Math.max(0, Math.min(pageIdx, book.pages.length - 1));
  showView('reader');
  renderCurrentPage('none');
}

function renderCurrentPage(direction = 'next') {
  const book = appState.books.find((b) => b.id === currentBookId);
  if (!book) return;

  const page = book.pages[currentPageIndex];
  const card = document.getElementById('sheetCard');
  const content = document.getElementById('sheetContent');

  if (direction === 'next') card.classList.add('flip-next');
  else if (direction === 'prev') card.classList.add('flip-prev');

  setTimeout(() => {
    const layouts = ['layout-top', 'layout-side', 'layout-bottom'];
    const layoutClass = page.layout || layouts[currentPageIndex % layouts.length];

    content.className = `sheet-inner ${layoutClass}`;
    content.innerHTML = `
      <div class="sheet-art-box">
        ${createCleanInkSvg(`${book.title}-${currentPageIndex}-${page.text}`)}
        <div class="sheet-caption-note">${escapeHtml(page.safeArtNote || 'Ilustrasi garis hitam-putih')}</div>
      </div>
      <div class="sheet-text">${escapeHtml(page.text)}</div>
    `;

    document.getElementById('readerBookTitle').textContent = book.title;
    document.getElementById('readerPageIndicator').textContent =
      `Lembar ${currentPageIndex + 1} dari ${book.pages.length}`;

    card.classList.remove('flip-next', 'flip-prev');
  }, direction === 'none' ? 0 : 180);
}

function goNextPage() {
  const book = appState.books.find((b) => b.id === currentBookId);
  if (!book) return;
  stopSpeech();
  if (currentPageIndex < book.pages.length - 1) {
    currentPageIndex += 1;
    renderCurrentPage('next');
  }
}

function goPrevPage() {
  const book = appState.books.find((b) => b.id === currentBookId);
  if (!book) return;
  stopSpeech();
  if (currentPageIndex > 0) {
    currentPageIndex -= 1;
    renderCurrentPage('prev');
  }
}

function toggleSpeakCurrentPage() {
  if (isSpeaking) {
    stopSpeech();
    return;
  }
  const book = appState.books.find((b) => b.id === currentBookId);
  if (!book || !('speechSynthesis' in window)) return;

  const page = book.pages[currentPageIndex];
  const parts = page.text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const rate = parseFloat(document.getElementById('speedSelect').value || '1');
  const autoNext = document.getElementById('autoNextToggle').checked;
  const voices = window.speechSynthesis.getVoices();

  isSpeaking = true;
  document.getElementById('playAudioBtn').textContent = '⏸ Jeda Suara';
  let idx = 0;

  function nextUtter() {
    if (!isSpeaking || idx >= parts.length) {
      isSpeaking = false;
      document.getElementById('playAudioBtn').textContent = '▶ Putar Suara';
      if (autoNext && currentPageIndex < book.pages.length - 1) goNextPage();
      return;
    }
    const line = parts[idx++];
    const utter = new SpeechSynthesisUtterance(line);
    utter.lang = 'id-ID';
    utter.rate = rate;
    if (voices.length > 0) {
      const idVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('id'));
      const pool = idVoices.length > 0 ? idVoices : voices;
      utter.voice = pool[idx % pool.length];
    }
    utter.onend = nextUtter;
    utter.onerror = nextUtter;
    window.speechSynthesis.speak(utter);
  }
  nextUtter();
}

function stopSpeech() {
  isSpeaking = false;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const btn = document.getElementById('playAudioBtn');
  if (btn) btn.textContent = '▶ Putar Suara';
}

/* ==================== AUTH: LOGIN & DAFTAR USER BARU ==================== */
document.getElementById('openAuthBtn').addEventListener('click', () => {
  document.getElementById('authModal').classList.remove('hidden');
});

document.getElementById('closeAuthModalBtn').addEventListener('click', () => {
  document.getElementById('authModal').classList.add('hidden');
});

document.getElementById('switchLoginTab').addEventListener('click', () => {
  document.getElementById('switchLoginTab').classList.add('active');
  document.getElementById('switchRegisterTab').classList.remove('active');
  document.getElementById('loginForm').classList.remove('hidden');
  document.getElementById('registerForm').classList.add('hidden');
});

document.getElementById('switchRegisterTab').addEventListener('click', () => {
  document.getElementById('switchRegisterTab').classList.add('active');
  document.getElementById('switchLoginTab').classList.remove('active');
  document.getElementById('registerForm').classList.remove('hidden');
  document.getElementById('loginForm').classList.add('hidden');
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value.trim();

  // Cek di backend terlebih dahulu
  try {
    const res = await callBackendPost({ action: 'login', username, password });
    if (res && res.ok) {
      let existing = appState.users.find((u) => u.username === username);
      if (!existing) {
        existing = {
          username,
          role: res.role || (username === 'kausar.af' ? 'founder' : 'member'),
          status: 'active',
          displayName: res.displayName || username,
          bio: res.bio || '',
          location: res.location || 'Indonesia',
          avatar: DEFAULT_AVATAR_SVG,
          joined: '2026'
        };
        appState.users.push(existing);
      } else {
        existing.status = 'active';
        if (res.role) existing.role = res.role;
      }
      saveState();
      sessionStorage.setItem(SESSION_USER_KEY, existing.username);
      document.getElementById('authModal').classList.add('hidden');
      document.getElementById('loginForm').reset();
      showView('home');
      renderHome();
      return;
    }
    if (res && res.pending) {
      alert('Akunmu sedang menunggu konfirmasi dari Founder.');
      return;
    }
    alert((res && res.message) ? res.message : 'Username atau password salah.');
  } catch {
    alert('Tidak dapat terhubung ke server Apps Script.');
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('regUsername').value.trim();
  const password = document.getElementById('regPassword').value.trim();
  if (!username || !password) return;

  if (appState.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    alert('Username sudah dipakai, silakan pilih username lain.');
    return;
  }

  appState.users.push({
    username,
    role: 'member',
    status: 'pending',
    displayName: username,
    bio: 'Member baru Pengalaman Cerita',
    location: 'Indonesia',
    avatar: DEFAULT_AVATAR_SVG,
    joined: '2026'
  });
  saveState();
  updateNotificationBadge();

  try {
    await callBackendPost({ action: 'registerUser', username, password });
  } catch {
    // Tersimpan di antrean lokal
  }

  document.getElementById('registerForm').reset();
  document.getElementById('switchLoginTab').click();
  alert('Pendaftaran terkirim! Notifikasi sudah dikirim ke Founder untuk konfirmasi akunmu.');
});

/* ==================== EVENT LISTENERS UMUM ==================== */
document.getElementById('brandHomeTrigger').addEventListener('click', () => {
  stopSpeech();
  showView('home');
  renderHome();
});

document.getElementById('headerProfileBtn').addEventListener('click', () => {
  renderProfileCard();
  showView('profile');
});

document.getElementById('notifBellBtn').addEventListener('click', () => {
  const pop = document.getElementById('notifPopover');
  pop.classList.toggle('hidden');
  if (!pop.classList.contains('hidden')) renderNotifications();
});

document.getElementById('closeNotifBtn').addEventListener('click', () => {
  document.getElementById('notifPopover').classList.add('hidden');
});

document.getElementById('hamburgerDrawerBtn').addEventListener('click', openDrawer);
document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);
document.getElementById('drawerBackdrop').addEventListener('click', closeDrawer);

document.querySelectorAll('.drawer-item').forEach((btn) => {
  btn.addEventListener('click', () => openSubPage(btn.dataset.drawerAction));
});

document.getElementById('drawerLogoutBtn').addEventListener('click', () => {
  closeDrawer();
  sessionStorage.removeItem(SESSION_USER_KEY);
  showView('home');
});

document.getElementById('quickEditProfileBtn').addEventListener('click', () => {
  openSubPage('settings');
  switchSettingsTab('tabProfile');
});

document.getElementById('profileBackHomeBtn').addEventListener('click', () => {
  showView('home');
  renderHome();
});

document.getElementById('subPageBackBtn').addEventListener('click', () => {
  renderProfileCard();
  showView('profile');
});

document.querySelectorAll('.tab-pill').forEach((btn) => {
  btn.addEventListener('click', () => switchSettingsTab(btn.dataset.settingsTab));
});

document.querySelectorAll('.theme-choice').forEach((btn) => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.themeChoice));
});

document.getElementById('backToBookListBtn').addEventListener('click', () => {
  document.getElementById('editBookDetailCard').classList.add('hidden');
  document.getElementById('editBookListCard').classList.remove('hidden');
  renderBooksManageList();
});

document.getElementById('backHomeBtn').addEventListener('click', () => {
  stopSpeech();
  showView('home');
});

document.getElementById('nextPageBtn').addEventListener('click', goNextPage);
document.getElementById('prevPageBtn').addEventListener('click', goPrevPage);
document.getElementById('playAudioBtn').addEventListener('click', toggleSpeakCurrentPage);

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function refreshAllUI() {
  applyTheme(appState.theme);
  renderHome();
  updateHeaderControls();
  if (currentView === 'profile') renderProfileCard();
}

refreshAllUI();
syncFromServer();
