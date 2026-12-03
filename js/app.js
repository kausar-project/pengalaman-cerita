const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbySuEYCF2YYUaJf-qW2u-MKnCohWDba3sEOrtmfHNpD967DtXEdSU18mVQxPSBy9DdEJw/exec';
const STORAGE_KEY = 'pengalaman_cerita_state_v5';
const SESSION_USER_KEY = 'pengalaman_cerita_active_user_v5';

const VOICE_MODELS = [
  // 5 Model Suara Perempuan
  { id: 'f-narator', name: 'Nadia Narator', gender: 'Perempuan', style: 'Lembut & Jelas', pitch: 1.18, rateBoost: 0.98 },
  { id: 'f-ceria', name: 'Sora Ceria', gender: 'Perempuan', style: 'Ceria & Ekspresif', pitch: 1.32, rateBoost: 1.06 },
  { id: 'f-tenang', name: 'Rania Tenang', gender: 'Perempuan', style: 'Tenang & Santai', pitch: 1.12, rateBoost: 0.93 },
  { id: 'f-tegas', name: 'Mira Tegas', gender: 'Perempuan', style: 'Tegas & Fokus', pitch: 1.06, rateBoost: 1.02 },
  { id: 'f-dramatis', name: 'Kirana Dramatis', gender: 'Perempuan', style: 'Penuh Penjiwaan', pitch: 1.24, rateBoost: 0.95 },
  // 3 Model Suara Laki-Laki
  { id: 'm-narator', name: 'Raka Narator', gender: 'Laki-Laki', style: 'Berwibawa & Jelas', pitch: 0.92, rateBoost: 1.0 },
  { id: 'm-misteri', name: 'Bima Berat', gender: 'Laki-Laki', style: 'Dalam & Misterius', pitch: 0.78, rateBoost: 0.92 },
  { id: 'm-santai', name: 'Damar Santai', gender: 'Laki-Laki', style: 'Hangat & Kasual', pitch: 0.98, rateBoost: 1.04 }
];

const DEFAULT_AVATAR_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' fill='%23252630'/%3E%3Ccircle cx='60' cy='46' r='22' fill='%23d4d4dc'/%3E%3Cpath d='M22 108c4-22 20-34 38-34s34 12 38 34' fill='%23d4d4dc'/%3E%3C/svg%3E";

const DEFAULT_STATE = {
  theme: 'hitam',
  selectedVoiceId: 'm-narator',
  users: [
    {
      username: 'kausar.af',
      role: 'founder',
      status: 'active',
      displayName: 'Kausar AF',
      bio: 'Founder Pengalaman Cerita — Berbagi kisah, komik narasi, dan panduan bermanfaat.',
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
          episode: 1,
          text: 'Raka berdiri di dekat jendela saat senja mulai memerah. "Kamu yakin ingin pergi malam ini?" tanya Nabila dengan suara pelan.',
          sceneType: 'dialog-senja',
          customImageDataUrl: ''
        },
        {
          id: 'p2',
          episode: 1,
          text: 'Raka melangkah menuju pintu utama sambil menggenggam ranselnya. "Aku harus memastikan semuanya beres sebelum malam makin larut."',
          sceneType: 'aksi-perjalanan',
          customImageDataUrl: ''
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
          episode: 1,
          text: 'Lampu lorong berkedip pelan saat jam dinding berdentang tiga kali. Tari menyorotkan senter ke bayangan di ujung ruangan.',
          sceneType: 'malam-misteri',
          customImageDataUrl: ''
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
          episode: 1,
          text: 'Di meja kerjanya, sebuah buku catatan terbuka menandai tiga target utama hari ini sebelum ia memulai aktivitas.',
          sceneType: 'refleksi-catatan',
          customImageDataUrl: ''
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
let autoPlayChainActive = false;
let pendingGeneratedBook = null;
let selectedPopupBookId = null;
let editingBookId = null;
let editingEpisodeNumber = 1;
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
    if (!parsed.selectedVoiceId) parsed.selectedVoiceId = 'm-narator';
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

function getSelectedVoiceModel() {
  return VOICE_MODELS.find((v) => v.id === appState.selectedVoiceId) || VOICE_MODELS[5];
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
        const localPageMap = new Map();
        appState.books.forEach((b) => {
          (b.pages || []).forEach((p) => localPageMap.set(p.id, p));
        });
        appState.books = data.books.map((srvBook) => ({
          ...srvBook,
          pages: (srvBook.pages || []).map((pg) => {
            const loc = localPageMap.get(pg.id);
            return {
              ...pg,
              episode: pg.episode || (loc && loc.episode) || 1,
              sceneType: pg.sceneType || (loc && loc.sceneType) || detectSceneFromText(pg.text).type,
              customImageDataUrl: (loc && loc.customImageDataUrl) || ''
            };
          })
        }));
      }
      if (Array.isArray(data.users) && data.users.length > 0) {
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

/* ==================== KOMIK KONTEKSTUAL SESUAI ISI CERITA ==================== */
function detectSceneFromText(text) {
  const lower = String(text || '').toLowerCase();

  if (/(malam|gelap|senter|bayangan|lorong|hantu|jam tiga|sunyi|sepi|menoleh|bisik)/.test(lower)) {
    return { type: 'malam-misteri', label: 'Panel Komik: Suasana Malam & Misteri' };
  }
  if (/(".*?"|\btanya\b|\bjawab\b|\bkata\b|\bujar\b|\bbicara\b|\bdialog\b|\bbertanya\b)/.test(lower)) {
    return { type: 'dialog-tokoh', label: 'Panel Komik: Percakapan & Ekspresi Tokoh' };
  }
  if (/(jalan|perjalanan|berangkat|lari|melangkah|pintu|motor|mobil|kapal|pelabuhan|kota|senja)/.test(lower)) {
    return { type: 'aksi-perjalanan', label: 'Panel Komik: Pergerakan & Perjalanan Adegan' };
  }
  if (/(catatan|buku|meja|belajar|tips|langkah|fokus|rencana|kerja|menulis|panduan)/.test(lower)) {
    return { type: 'refleksi-catatan', label: 'Panel Komik: Fokus, Catatan & Panduan' };
  }
  return { type: 'suasana-alam', label: 'Panel Komik: Suasana Latar & Adegan Cerita' };
}

function renderComicSceneSvg(text, sceneTypeOverride = '') {
  const detected = detectSceneFromText(text);
  const sceneType = sceneTypeOverride || detected.type;
  const label = detected.label;

  let artwork = '';
  if (sceneType === 'malam-misteri') {
    artwork = `
      <rect x="4" y="4" width="352" height="172" fill="#181920" stroke="#141418" stroke-width="3"/>
      <circle cx="285" cy="42" r="18" fill="#fff8d6" stroke="#141418" stroke-width="2.5"/>
      <polygon points="82,112 225,55 225,155" fill="#fff5b8" opacity="0.28"/>
      <circle cx="72" cy="112" r="14" fill="#fff" stroke="#141418" stroke-width="2.5"/>
      <path d="M52 156 Q72 126 92 156 Z" fill="#fff" stroke="#141418" stroke-width="2.5"/>
      <rect x="218" y="45" width="76" height="114" fill="#0d0e12" stroke="#9ca3af" stroke-width="2"/>
      <line x1="12" y1="158" x2="348" y2="158" stroke="#e5e7eb" stroke-width="3"/>
    `;
  } else if (sceneType === 'dialog-tokoh') {
    artwork = `
      <rect x="4" y="4" width="352" height="172" fill="#fff" stroke="#141418" stroke-width="3"/>
      <circle cx="96" cy="72" r="22" fill="#f5f5f7" stroke="#141418" stroke-width="2.8"/>
      <path d="M62 156 Q96 106 130 156 Z" fill="#e5e7eb" stroke="#141418" stroke-width="2.8"/>
      <circle cx="264" cy="72" r="22" fill="#f5f5f7" stroke="#141418" stroke-width="2.8"/>
      <path d="M230 156 Q264 106 298 156 Z" fill="#d1d5db" stroke="#141418" stroke-width="2.8"/>
      <rect x="42" y="16" width="112" height="32" rx="12" fill="#fff" stroke="#141418" stroke-width="2.4"/>
      <polygon points="94,48 106,48 98,58" fill="#fff" stroke="#141418" stroke-width="2"/>
      <rect x="206" y="16" width="112" height="32" rx="12" fill="#fff" stroke="#141418" stroke-width="2.4"/>
      <polygon points="256,48 268,48 262,58" fill="#fff" stroke="#141418" stroke-width="2"/>
      <line x1="12" y1="158" x2="348" y2="158" stroke="#141418" stroke-width="3"/>
    `;
  } else if (sceneType === 'aksi-perjalanan') {
    artwork = `
      <rect x="4" y="4" width="352" height="172" fill="#fff" stroke="#141418" stroke-width="3"/>
      <line x1="26" y1="34" x2="96" y2="34" stroke="#141418" stroke-width="2.5"/>
      <line x1="42" y1="46" x2="88" y2="46" stroke="#141418" stroke-width="2.2"/>
      <circle cx="176" cy="72" r="20" fill="#fff" stroke="#141418" stroke-width="2.8"/>
      <path d="M148 152 L176 96 L204 152 Z" fill="#e5e7eb" stroke="#141418" stroke-width="2.8"/>
      <path d="M24 156 L120 124 L336 156 Z" fill="#f3f4f6" stroke="#141418" stroke-width="2.5"/>
      <line x1="12" y1="158" x2="348" y2="158" stroke="#141418" stroke-width="3"/>
    `;
  } else if (sceneType === 'refleksi-catatan') {
    artwork = `
      <rect x="4" y="4" width="352" height="172" fill="#fff" stroke="#141418" stroke-width="3"/>
      <rect x="54" y="34" width="116" height="104" rx="6" fill="#fef9c3" stroke="#141418" stroke-width="2.6"/>
      <line x1="72" y1="58" x2="152" y2="58" stroke="#141418" stroke-width="2.2"/>
      <line x1="72" y1="78" x2="142" y2="78" stroke="#141418" stroke-width="2.2"/>
      <line x1="72" y1="98" x2="128" y2="98" stroke="#141418" stroke-width="2.2"/>
      <circle cx="256" cy="86" r="34" fill="#fff" stroke="#141418" stroke-width="2.6"/>
      <line x1="256" y1="86" x2="256" y2="62" stroke="#141418" stroke-width="2.6"/>
      <line x1="256" y1="86" x2="276" y2="86" stroke="#141418" stroke-width="2.6"/>
      <line x1="12" y1="158" x2="348" y2="158" stroke="#141418" stroke-width="3"/>
    `;
  } else {
    artwork = `
      <rect x="4" y="4" width="352" height="172" fill="#fff" stroke="#141418" stroke-width="3"/>
      <circle cx="276" cy="48" r="20" fill="#fef08a" stroke="#141418" stroke-width="2.6"/>
      <path d="M24 156 L112 72 L196 156 Z" fill="#e5e7eb" stroke="#141418" stroke-width="2.6"/>
      <path d="M148 156 L236 86 L326 156 Z" fill="#d1d5db" stroke="#141418" stroke-width="2.6"/>
      <line x1="12" y1="158" x2="348" y2="158" stroke="#141418" stroke-width="3"/>
    `;
  }

  return {
    label,
    svg: `<svg viewBox="0 0 360 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${artwork}</svg>`
  };
}

function renderPageArtworkHtml(page, fallbackText) {
  if (page && page.customImageDataUrl) {
    return `
      <img src="${page.customImageDataUrl}" alt="Ilustrasi Komik Lembaran" style="width:100%;height:235px;object-fit:cover;display:block;" />
      <div class="sheet-caption-bar">Ilustrasi Kustom Lembaran</div>
    `;
  }
  const comic = renderComicSceneSvg(fallbackText, page ? page.sceneType : '');
  return `
    ${comic.svg}
    <div class="sheet-caption-bar">${escapeHtml(comic.label)}</div>
  `;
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
    homeHeaderActions.classList.add('hidden');
    hamburgerBtn.classList.remove('hidden');
  } else {
    homeHeaderActions.classList.remove('hidden');
    hamburgerBtn.classList.add('hidden');
  }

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

/* ==================== BERANDA ==================== */
function renderHome() {
  const container = document.getElementById('categoryRows');
  const categories = [...new Set(appState.books.map((b) => b.category))];

  container.innerHTML = categories
    .map((cat) => {
      const booksInCat = appState.books.filter((b) => b.category === cat);
      const cardsHtml = booksInCat
        .map((book) => {
          const firstText = (book.pages && book.pages[0] && book.pages[0].text) || book.title;
          const comic = renderComicSceneSvg(firstText, (book.pages && book.pages[0] && book.pages[0].sceneType) || '');
          return `
            <button class="book-card" type="button" onclick="openBook('${book.id}')">
              <div class="book-cover-frame">
                <div class="book-cover-svg">${comic.svg}</div>
                <div class="book-cover-title">${escapeHtml(book.title)}</div>
              </div>
              <div class="book-card-meta">
                <span>Ep. ${book.episodes}</span>
                <span class="status-pill">${escapeHtml(book.status)}</span>
              </div>
            </button>
          `;
        })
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

  const voice = getSelectedVoiceModel();
  document.getElementById('profileCardAvatar').src = user.avatar || DEFAULT_AVATAR_SVG;
  document.getElementById('profileDisplayName').textContent = user.displayName || user.username;
  document.getElementById('profileUsernameTag').textContent = `@${user.username}`;
  document.getElementById('profileRoleBadge').textContent = user.role === 'founder' ? 'Founder' : 'Member Terverifikasi';
  document.getElementById('profileBioText').textContent = user.bio || 'Belum ada biodata.';
  document.getElementById('profileLocationText').textContent = user.location || 'Indonesia';
  document.getElementById('profileJoinedText').textContent = `Bergabung ${user.joined || '2026'}`;
  document.getElementById('profileVoiceLabel').textContent = `Suara: ${voice.name}`;
}

/* ==================== MENU SLIDE ==================== */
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
  } else if (action === 'voices') {
    titleEl.textContent = 'Model Suara';
    document.getElementById('panelVoices').classList.remove('hidden');
    renderVoiceCatalog();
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
    showEditBookListView();
  }
}

/* ==================== LIST MODEL SUARA (5 PEREMPUAN, 3 LAKI-LAKI) ==================== */
function renderVoiceCatalog() {
  const container = document.getElementById('voiceCatalogContainer');
  container.innerHTML = VOICE_MODELS.map((v) => {
    const isSelected = v.id === appState.selectedVoiceId;
    return `
      <div class="voice-card ${isSelected ? 'active-voice' : ''}">
        <div class="voice-top-row">
          <strong>${escapeHtml(v.name)}</strong>
          <span class="gender-tag">${escapeHtml(v.gender)}</span>
        </div>
        <div class="list-row-sub">Gaya: ${escapeHtml(v.style)}</div>
        <div class="row-btn-group">
          <button class="${isSelected ? 'btn-primary' : 'btn-secondary'} btn-sm" type="button" onclick="selectVoiceModel('${v.id}')">
            ${isSelected ? '✓ Aktif' : 'Pilih Suara'}
          </button>
          <button class="btn-ghost btn-sm" type="button" onclick="previewVoiceModel('${v.id}')">▶ Tes</button>
        </div>
      </div>
    `;
  }).join('');
}

function selectVoiceModel(voiceId) {
  appState.selectedVoiceId = voiceId;
  saveState();
  renderVoiceCatalog();
  renderProfileCard();
}

function previewVoiceModel(voiceId) {
  const model = VOICE_MODELS.find((v) => v.id === voiceId);
  if (!model || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(
    `Halo, ini suara ${model.name}, karakter ${model.gender} dengan gaya ${model.style}.`
  );
  utter.lang = 'id-ID';
  utter.pitch = model.pitch;
  utter.rate = Math.max(0.75, Math.min(1.5, model.rateBoost));
  window.speechSynthesis.speak(utter);
}

/* ==================== PENGATURAN ==================== */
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
  } catch {}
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
    await callBackendPost({
      action: 'updateCredentials',
      oldUsername,
      newUsername,
      newPassword
    });
  } catch {}
  alert('Perubahan akun tersimpan.');
});

/* ==================== USER MANAGEMENT ==================== */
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
  } catch {}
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
  } catch {}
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
  alert(`User @${username} berhasil ditambahkan & aktif.`);

  try {
    await callBackendPost({ action: 'addUser', username, password, status: 'active' });
  } catch {}
});

/* ==================== TAMBAH BUKU (PROSES CERDAS LEMBARAN + KOMIK) ==================== */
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

function smartGenerateSheets(cleanText, episodeNum = 1) {
  const paragraphs = cleanText.split('\n\n').filter(Boolean);
  const sheets = [];
  let buffer = [];

  for (let i = 0; i < paragraphs.length; i++) {
    buffer.push(paragraphs[i]);
    const joined = buffer.join('\n\n');
    if (joined.length >= 160 || i === paragraphs.length - 1) {
      const idx = sheets.length;
      const scene = detectSceneFromText(joined);
      sheets.push({
        id: `pg-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        episode: episodeNum,
        text: joined,
        sceneType: scene.type,
        customImageDataUrl: ''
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
    { pct: 58, msg: 'Membagi cerita panjang menjadi lembaran...' },
    { pct: 88, msg: 'Menyesuaikan panel komik dengan konteks tiap adegan...' },
    { pct: 100, msg: 'Selesai! Siap disimpan.' }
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
      const sheets = smartGenerateSheets(clean, episode);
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
        .map((sh, i) => {
          const comic = renderComicSceneSvg(sh.text, sh.sceneType);
          return `
            <div class="mini-sheet-card">
              <strong>Lembar ${i + 1} • ${escapeHtml(comic.label)}</strong>
              ${comic.svg}
              <div>${escapeHtml(sh.text.slice(0, 105))}${sh.text.length > 105 ? '...' : ''}</div>
            </div>
          `;
        })
        .join('');
      previewBox.classList.remove('hidden');
    }
  }, 300);
});

document.getElementById('saveGeneratedBookBtn').addEventListener('click', async () => {
  if (!pendingGeneratedBook) return;

  const bookToSave = pendingGeneratedBook;
  appState.books.unshift(bookToSave);
  saveState();
  renderHome();

  try {
    await callBackendPost({ action: 'createBook', book: bookToSave });
  } catch {}

  pendingGeneratedBook = null;
  document.getElementById('newBookTitle').value = '';
  document.getElementById('newBookRawText').value = '';
  document.getElementById('generatedBookPreview').classList.add('hidden');
  document.getElementById('smartProcessProgress').classList.add('hidden');

  alert(`Buku "${bookToSave.title}" (${bookToSave.pages.length} lembar komik) berhasil disimpan!`);
  showView('home');
});

/* ==================== EDIT BUKU: POP-UP -> LIST EPISODE -> EDIT ISI & GAMBAR ==================== */
function showEditBookListView() {
  document.getElementById('editBookListCard').classList.remove('hidden');
  document.getElementById('episodeListCard').classList.add('hidden');
  document.getElementById('addEpisodeCard').classList.add('hidden');
  document.getElementById('editEpisodeContentCard').classList.add('hidden');
  renderBooksManageList();
}

function renderBooksManageList() {
  const listEl = document.getElementById('booksManageList');
  if (appState.books.length === 0) {
    listEl.innerHTML = `<p class="hint-text">Belum ada buku tersimpan.</p>`;
    return;
  }

  listEl.innerHTML = appState.books
    .map(
      (b) => `
      <button class="list-row-card clickable-card" type="button" onclick="openBookActionPopup('${b.id}')">
        <div class="list-row-info">
          <strong>${escapeHtml(b.title)}</strong>
          <span class="list-row-sub">${escapeHtml(b.category)} • ${b.episodes} Episode • ${b.pages.length} Lembar • ${escapeHtml(b.status)}</span>
        </div>
        <span class="btn-secondary btn-sm">Pilih ▾</span>
      </button>
    `
    )
    .join('');
}

function openBookActionPopup(bookId) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;
  selectedPopupBookId = book.id;
  document.getElementById('bookActionTitle').textContent = book.title;
  document.getElementById('bookActionSubInfo').textContent =
    `${book.category} • ${book.episodes} Episode • ${book.pages.length} Lembar`;
  document.getElementById('bookActionModal').classList.remove('hidden');
}

function closeBookActionPopup() {
  document.getElementById('bookActionModal').classList.add('hidden');
}

document.getElementById('closeBookActionModalBtn').addEventListener('click', closeBookActionPopup);

document.getElementById('popupActionEditBtn').addEventListener('click', () => {
  const bookId = selectedPopupBookId;
  closeBookActionPopup();
  if (bookId) openBookEpisodesList(bookId);
});

document.getElementById('popupActionAddEpsBtn').addEventListener('click', () => {
  const bookId = selectedPopupBookId;
  closeBookActionPopup();
  if (bookId) openAddEpisodeForm(bookId);
});

document.getElementById('popupActionDeleteBtn').addEventListener('click', async () => {
  const bookId = selectedPopupBookId;
  closeBookActionPopup();
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;

  const ok = confirm(`Yakin ingin menghapus buku "${book.title}"?`);
  if (!ok) return;

  appState.books = appState.books.filter((b) => b.id !== bookId);
  saveState();
  renderHome();
  renderBooksManageList();

  try {
    await callBackendPost({ action: 'deleteBook', bookId });
  } catch {}
});

function openBookEpisodesList(bookId) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;
  editingBookId = book.id;

  document.getElementById('editBookListCard').classList.add('hidden');
  document.getElementById('addEpisodeCard').classList.add('hidden');
  document.getElementById('editEpisodeContentCard').classList.add('hidden');
  document.getElementById('episodeListCard').classList.remove('hidden');

  document.getElementById('episodeListHeading').textContent = `List Episode — ${book.title}`;

  const epsNumbers = new Set();
  for (let e = 1; e <= Math.max(1, Number(book.episodes) || 1); e++) epsNumbers.add(e);
  (book.pages || []).forEach((p) => epsNumbers.add(Number(p.episode) || 1));

  const sortedEps = [...epsNumbers].sort((a, b) => a - b);
  document.getElementById('episodeItemsContainer').innerHTML = sortedEps
    .map((epNum) => {
      const countInEp = (book.pages || []).filter((p) => (Number(p.episode) || 1) === epNum).length;
      return `
        <button class="list-row-card clickable-card" type="button" onclick="openEpisodeContentEditor('${book.id}', ${epNum})">
          <div class="list-row-info">
            <strong>Episode ${epNum}</strong>
            <span class="list-row-sub">${countInEp} Lembar cerita & komik</span>
          </div>
          <span class="btn-primary btn-sm">Edit Isi</span>
        </button>
      `;
    })
    .join('');
}

function openAddEpisodeForm(bookId) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;
  editingBookId = book.id;

  document.getElementById('editBookListCard').classList.add('hidden');
  document.getElementById('episodeListCard').classList.add('hidden');
  document.getElementById('editEpisodeContentCard').classList.add('hidden');
  document.getElementById('addEpisodeCard').classList.remove('hidden');

  document.getElementById('addEpisodeHeading').textContent = `Tambah Episode — ${book.title}`;
  document.getElementById('appendEpisodeRawText').value = '';
}

document.getElementById('appendEpisodeBtn').addEventListener('click', async () => {
  const book = appState.books.find((b) => b.id === editingBookId);
  const rawText = document.getElementById('appendEpisodeRawText').value;
  if (!book || !rawText.trim()) {
    alert('Tempel teks episode baru terlebih dahulu.');
    return;
  }

  const nextEpisodeNum = Math.max(1, Number(book.episodes) || 1) + 1;
  const clean = autoCutNonStoryText(rawText);
  const newSheets = smartGenerateSheets(clean, nextEpisodeNum);

  book.pages.push(...newSheets);
  book.episodes = nextEpisodeNum;
  saveState();
  renderHome();
  openBookEpisodesList(book.id);
  alert(`Episode ${nextEpisodeNum} (${newSheets.length} lembar komik) berhasil ditambahkan.`);

  try {
    await callBackendPost({ action: 'addEpisode', bookId: book.id, rawText });
  } catch {}
});

function openEpisodeContentEditor(bookId, epNum) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;
  editingBookId = book.id;
  editingEpisodeNumber = Number(epNum) || 1;

  document.getElementById('episodeListCard').classList.add('hidden');
  document.getElementById('editEpisodeContentCard').classList.remove('hidden');

  document.getElementById('editingEpisodeHeading').textContent = `${book.title} — Episode ${editingEpisodeNumber}`;
  document.getElementById('editBookTitleInput').value = book.title;
  document.getElementById('editBookCategoryInput').value = book.category;
  document.getElementById('editBookStatusInput').value = book.status;

  renderEpisodePagesEditor();
}

function renderEpisodePagesEditor() {
  const book = appState.books.find((b) => b.id === editingBookId);
  if (!book) return;

  const epPages = (book.pages || []).filter((p) => (Number(p.episode) || 1) === editingEpisodeNumber);
  const wrap = document.getElementById('episodePagesEditorList');

  if (epPages.length === 0) {
    wrap.innerHTML = `<p class="hint-text">Belum ada lembar pada episode ini.</p>`;
    return;
  }

  wrap.innerHTML = epPages
    .map((pg, idx) => {
      const sceneOptions = [
        { val: 'dialog-tokoh', label: 'Komik: Percakapan Tokoh' },
        { val: 'malam-misteri', label: 'Komik: Malam & Misteri' },
        { val: 'aksi-perjalanan', label: 'Komik: Perjalanan & Aksi' },
        { val: 'refleksi-catatan', label: 'Komik: Catatan & Panduan' },
        { val: 'suasana-alam', label: 'Komik: Suasana Latar' }
      ]
        .map((opt) => `<option value="${opt.val}" ${pg.sceneType === opt.val ? 'selected' : ''}>${opt.label}</option>`)
        .join('');

      return `
        <div class="page-edit-card">
          <strong>Lembar ${idx + 1}</strong>
          <div class="page-edit-comic-box">
            ${renderPageArtworkHtml(pg, pg.text)}
          </div>
          <div class="row-btn-group">
            <select onchange="changePageSceneType('${book.id}', '${pg.id}', this.value)">
              ${sceneOptions}
            </select>
            <label class="btn-secondary btn-sm file-upload-label">
              Ganti Gambar
              <input type="file" accept="image/*" hidden onchange="uploadPageImage('${book.id}', '${pg.id}', this.files[0])" />
            </label>
            <button class="btn-ghost btn-sm" type="button" onclick="deletePageFromBook('${book.id}', '${pg.id}')">Hapus</button>
          </div>
          <textarea rows="3" onchange="updatePageText('${book.id}', '${pg.id}', this.value)">${escapeHtml(pg.text)}</textarea>
        </div>
      `;
    })
    .join('');
}

function updatePageText(bookId, pageId, newText) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;
  const pg = book.pages.find((p) => p.id === pageId);
  if (!pg) return;
  pg.text = newText;
  if (!pg.customImageDataUrl) {
    pg.sceneType = detectSceneFromText(newText).type;
  }
  saveState();
  renderHome();
  renderEpisodePagesEditor();
}

function changePageSceneType(bookId, pageId, newSceneType) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;
  const pg = book.pages.find((p) => p.id === pageId);
  if (!pg) return;
  pg.customImageDataUrl = '';
  pg.sceneType = newSceneType;
  saveState();
  renderHome();
  renderEpisodePagesEditor();
}

function uploadPageImage(bookId, pageId, file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 270;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const book = appState.books.find((b) => b.id === bookId);
      const pg = book && book.pages.find((p) => p.id === pageId);
      if (pg) {
        pg.customImageDataUrl = canvas.toDataURL('image/jpeg', 0.82);
        saveState();
        renderHome();
        renderEpisodePagesEditor();
      }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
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
  } catch {}
});

async function deletePageFromBook(bookId, pageId) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book) return;

  book.pages = book.pages.filter((p) => p.id !== pageId);
  saveState();
  renderEpisodePagesEditor();
  renderHome();

  try {
    await callBackendPost({ action: 'deletePage', bookId, pageId });
  } catch {}
}

/* ==================== PEMBACA BUKU + AUTO-PLAY BERKELANJUTAN ==================== */
function openBook(bookId, pageIdx = 0) {
  const book = appState.books.find((b) => b.id === bookId);
  if (!book || !book.pages || book.pages.length === 0) return;

  stopSpeech(false);
  currentBookId = book.id;
  currentPageIndex = Math.max(0, Math.min(pageIdx, book.pages.length - 1));
  showView('reader');
  renderCurrentPage('none', false);
}

function renderCurrentPage(direction = 'next', shouldAutoSpeak = false) {
  const book = appState.books.find((b) => b.id === currentBookId);
  if (!book) return;

  const page = book.pages[currentPageIndex];
  const card = document.getElementById('sheetCard');
  const content = document.getElementById('sheetContent');

  if (direction === 'next') card.classList.add('flip-next');
  else if (direction === 'prev') card.classList.add('flip-prev');

  setTimeout(() => {
    content.className = 'sheet-inner';
    content.innerHTML = `
      <div class="sheet-art-box">
        ${renderPageArtworkHtml(page, page.text)}
      </div>
      <div class="sheet-text">${escapeHtml(page.text)}</div>
    `;

    const epNum = page.episode || 1;
    document.getElementById('readerBookTitle').textContent = `${book.title} • Ep.${epNum}`;
    document.getElementById('readerPageIndicator').textContent =
      `Lembar ${currentPageIndex + 1} / ${book.pages.length}`;

    card.classList.remove('flip-next', 'flip-prev');

    if (shouldAutoSpeak && autoPlayChainActive) {
      startSpeakCurrentPage();
    }
  }, direction === 'none' ? 0 : 180);
}

function goNextPage(fromAutoChain = false) {
  const book = appState.books.find((b) => b.id === currentBookId);
  if (!book) return;

  if (currentPageIndex < book.pages.length - 1) {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    currentPageIndex += 1;
    renderCurrentPage('next', fromAutoChain && autoPlayChainActive);
  } else {
    stopSpeech(true);
  }
}

function goPrevPage() {
  const book = appState.books.find((b) => b.id === currentBookId);
  if (!book) return;
  stopSpeech(true);
  if (currentPageIndex > 0) {
    currentPageIndex -= 1;
    renderCurrentPage('prev', false);
  }
}

function startSpeakCurrentPage() {
  const book = appState.books.find((b) => b.id === currentBookId);
  if (!book || !('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();
  const page = book.pages[currentPageIndex];
  const parts = page.text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const speedBase = parseFloat(document.getElementById('speedSelect').value || '1');
  const voiceModel = getSelectedVoiceModel();
  const finalRate = Math.max(0.7, Math.min(1.6, speedBase * (voiceModel.rateBoost || 1)));
  const voices = window.speechSynthesis.getVoices();

  isSpeaking = true;
  document.getElementById('playAudioBtn').textContent = '⏸ Jeda Suara';
  let idx = 0;

  function nextUtter() {
    if (!isSpeaking) return;
    if (idx >= parts.length) {
      const autoNextChecked = document.getElementById('autoNextToggle').checked;
      if (autoNextChecked && autoPlayChainActive && currentPageIndex < book.pages.length - 1) {
        goNextPage(true);
      } else {
        stopSpeech(true);
      }
      return;
    }

    const line = parts[idx++];
    const utter = new SpeechSynthesisUtterance(line);
    utter.lang = 'id-ID';
    utter.pitch = voiceModel.pitch || 1;
    utter.rate = finalRate;

    if (voices.length > 0) {
      const idVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('id'));
      const pool = idVoices.length > 0 ? idVoices : voices;
      const genderOffset = voiceModel.gender === 'Perempuan' ? 1 : 0;
      utter.voice = pool[(idx + genderOffset) % pool.length];
    }

    utter.onend = nextUtter;
    utter.onerror = nextUtter;
    window.speechSynthesis.speak(utter);
  }

  nextUtter();
}

function toggleSpeakCurrentPage() {
  if (isSpeaking) {
    stopSpeech(true);
    return;
  }
  autoPlayChainActive = document.getElementById('autoNextToggle').checked;
  startSpeakCurrentPage();
}

function stopSpeech(resetChain = true) {
  isSpeaking = false;
  if (resetChain) autoPlayChainActive = false;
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
  } catch {}

  document.getElementById('registerForm').reset();
  document.getElementById('switchLoginTab').click();
  alert('Pendaftaran terkirim! Notifikasi sudah dikirim ke Founder untuk konfirmasi akunmu.');
});

/* ==================== EVENT LISTENERS UMUM ==================== */
document.getElementById('brandHomeTrigger').addEventListener('click', () => {
  stopSpeech(true);
  showView('home');
  renderHome();
});

document.getElementById('headerProfileBtn').addEventListener('click', () => {
  stopSpeech(true);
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

document.getElementById('backToBookListFromEpsBtn').addEventListener('click', showEditBookListView);
document.getElementById('backToBookListFromAddEpsBtn').addEventListener('click', showEditBookListView);
document.getElementById('backToEpisodesListBtn').addEventListener('click', () => {
  if (editingBookId) openBookEpisodesList(editingBookId);
  else showEditBookListView();
});

document.getElementById('backHomeBtn').addEventListener('click', () => {
  stopSpeech(true);
  showView('home');
});

document.getElementById('nextPageBtn').addEventListener('click', () => goNextPage(false));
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
