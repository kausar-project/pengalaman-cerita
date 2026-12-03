const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbySuEYCF2YYUaJf-qW2u-MKnCohWDba3sEOrtmfHNpD967DtXEdSU18mVQxPSBy9DdEJw/exec';
const STORAGE_KEY = 'pengalaman_cerita_cache_v3';
const FOUNDER_SESSION_KEY = 'pengalaman_cerita_founder_session';
const FOUNDER_USER_CACHE_KEY = 'pengalaman_cerita_founder_user';

const DEFAULT_DATA = {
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

let appData = loadCachedData();
let currentBookId = null;
let currentPageIndex = 0;
let isSpeaking = false;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

function loadCachedData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DATA));
      return structuredClone(DEFAULT_DATA);
    }
    return JSON.parse(raw);
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

function saveCachedData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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

async function syncBooksFromServer() {
  try {
    const res = await fetch(`${APPS_SCRIPT_URL}?action=getBooks`, {
      cache: 'no-store',
      redirect: 'follow'
    });
    const data = await res.json();
    if (data && data.ok && Array.isArray(data.books) && data.books.length > 0) {
      appData.books = data.books;
      saveCachedData(appData);
      renderHome();
    }
  } catch {
    // Tetap gunakan cache memori HP bila offline atau belum tersinkron
  }
}

function isFounderLoggedIn() {
  return sessionStorage.getItem(FOUNDER_SESSION_KEY) === 'true';
}

function createCleanInkSvg(seedText) {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) % 1000;
  }
  const cx = 80 + (hash % 140);
  const cy = 55 + (hash % 45);
  return `
    <svg viewBox="0 0 320 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="6" y="6" width="308" height="128" rx="6" fill="#fff" stroke="#141416" stroke-width="2.5"/>
      <circle cx="${cx}" cy="${cy}" r="22" fill="none" stroke="#141416" stroke-width="2.5"/>
      <line x1="28" y1="108" x2="292" y2="108" stroke="#141416" stroke-width="2.5"/>
      <path d="M 42 108 L 78 66 L 114 108" fill="none" stroke="#141416" stroke-width="2.5"/>
      <line x1="160" y1="26" x2="276" y2="26" stroke="#141416" stroke-width="2"/>
      <line x1="160" y1="38" x2="245" y2="38" stroke="#141416" stroke-width="2"/>
    </svg>
  `;
}

function renderHome() {
  const container = document.getElementById('categoryRows');
  const categories = [...new Set(appData.books.map((b) => b.category))];

  container.innerHTML = categories
    .map((cat) => {
      const booksInCat = appData.books.filter((b) => b.category === cat);
      const cardsHtml = booksInCat
        .map(
          (book) => `
          <button class="book-card" type="button" onclick="openBook('${book.id}')">
            <div class="book-cover-frame">
              <div class="book-cover-svg">${createCleanInkSvg(book.title)}</div>
              <div class="book-cover-title">${escapeHtml(book.title)}</div>
            </div>
            <div class="book-card-meta">
              <span>${book.episodes} Episode</span>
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

function openBook(bookId, pageIdx = 0) {
  const book = appData.books.find((b) => b.id === bookId);
  if (!book || !book.pages || book.pages.length === 0) return;

  stopSpeech();
  currentBookId = book.id;
  currentPageIndex = Math.max(0, Math.min(pageIdx, book.pages.length - 1));

  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('readerView').classList.remove('hidden');
  renderCurrentPage('none');
}

function renderCurrentPage(direction = 'next') {
  const book = appData.books.find((b) => b.id === currentBookId);
  if (!book) return;

  const page = book.pages[currentPageIndex];
  const card = document.getElementById('sheetCard');
  const content = document.getElementById('sheetContent');

  if (direction === 'next') {
    card.classList.add('flip-next');
  } else if (direction === 'prev') {
    card.classList.add('flip-prev');
  }

  setTimeout(() => {
    const layouts = ['layout-top', 'layout-side', 'layout-bottom'];
    const layoutClass = page.layout || layouts[currentPageIndex % layouts.length];

    content.className = `sheet-inner ${layoutClass}`;
    content.innerHTML = `
      <div class="sheet-art-box">
        ${createCleanInkSvg(`${book.title}-${currentPageIndex}-${page.text}`)}
        <div class="sheet-caption-note">${escapeHtml(page.safeArtNote || 'Ilustrasi kartun hitam-putih garis tegas')}</div>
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
  const book = appData.books.find((b) => b.id === currentBookId);
  if (!book) return;
  stopSpeech();
  if (currentPageIndex < book.pages.length - 1) {
    currentPageIndex += 1;
    renderCurrentPage('next');
  }
}

function goPrevPage() {
  const book = appData.books.find((b) => b.id === currentBookId);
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

  const book = appData.books.find((b) => b.id === currentBookId);
  if (!book || !('speechSynthesis' in window)) return;

  const page = book.pages[currentPageIndex];
  const segments = splitIntoVoiceSegments(page.text);
  const rate = parseFloat(document.getElementById('speedSelect').value || '1');
  const autoNext = document.getElementById('autoNextToggle').checked;
  const voices = window.speechSynthesis.getVoices();

  isSpeaking = true;
  document.getElementById('playAudioBtn').textContent = '⏸ Jeda Suara';

  let idx = 0;

  function speakNextSegment() {
    if (!isSpeaking || idx >= segments.length) {
      isSpeaking = false;
      document.getElementById('playAudioBtn').textContent = '▶ Putar Suara';
      if (autoNext && currentPageIndex < book.pages.length - 1) {
        goNextPage();
      }
      return;
    }

    const seg = segments[idx++];
    const utter = new SpeechSynthesisUtterance(seg.text);
    utter.lang = 'id-ID';
    utter.rate = rate * seg.rateMod;
    utter.pitch = seg.pitchMod;

    if (voices.length > 0) {
      const idVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('id'));
      const pool = idVoices.length > 0 ? idVoices : voices;
      utter.voice = pool[seg.voiceSlot % pool.length];
    }

    utter.onend = speakNextSegment;
    utter.onerror = speakNextSegment;
    window.speechSynthesis.speak(utter);
  }

  speakNextSegment();
}

function stopSpeech() {
  isSpeaking = false;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  const btn = document.getElementById('playAudioBtn');
  if (btn) btn.textContent = '▶ Putar Suara';
}

function splitIntoVoiceSegments(text) {
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const speakerMap = new Map();
  let nextSlot = 0;

  return parts.map((line) => {
    const nameMatch = line.match(/\b([A-Z][a-z]{2,15})\b/);
    const speakerKey = nameMatch ? nameMatch[1] : 'narator';
    if (!speakerMap.has(speakerKey)) {
      speakerMap.set(speakerKey, nextSlot++);
    }

    let pitchMod = 1.0;
    let rateMod = 1.0;
    const lower = line.toLowerCase();

    if (lower.includes('bisik') || lower.includes('pelan') || lower.includes('menangis') || lower.includes('sedih')) {
      pitchMod = 0.9;
      rateMod = 0.88;
    } else if (lower.includes('marah') || lower.includes('tegas') || lower.includes('meremehkan') || line.includes('!')) {
      pitchMod = 1.12;
      rateMod = 1.08;
    }

    return {
      text: line,
      voiceSlot: speakerMap.get(speakerKey),
      pitchMod,
      rateMod
    };
  });
}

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

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !noisePatterns.some((rx) => rx.test(l)));

  return lines.join('\n\n').trim();
}

function splitStoryIntoSheets(cleanText, bookTitle) {
  const paragraphs = cleanText.split(/\n\n+/).filter(Boolean);
  const layouts = ['layout-top', 'layout-side', 'layout-bottom'];
  const sheets = [];
  let buffer = [];

  for (const para of paragraphs) {
    buffer.push(para);
    const joined = buffer.join('\n\n');
    if (joined.length >= 160 || para === paragraphs[paragraphs.length - 1]) {
      sheets.push({
        id: `pg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text: joined,
        safeArtNote: `Ilustrasi garis hitam-putih (${bookTitle}) — perwakilan aman`,
        layout: layouts[sheets.length % layouts.length]
      });
      buffer = [];
    }
  }

  return sheets;
}

document.getElementById('backHomeBtn').addEventListener('click', () => {
  stopSpeech();
  document.getElementById('readerView').classList.add('hidden');
  document.getElementById('homeView').classList.remove('hidden');
  renderHome();
});

document.getElementById('nextPageBtn').addEventListener('click', goNextPage);
document.getElementById('prevPageBtn').addEventListener('click', goPrevPage);
document.getElementById('playAudioBtn').addEventListener('click', toggleSpeakCurrentPage);

let touchStartX = 0;
const bookStage = document.getElementById('bookStage');
bookStage.addEventListener('touchstart', (e) => {
  touchStartX = e.changedTouches[0].screenX;
}, { passive: true });

bookStage.addEventListener('touchend', (e) => {
  const diffX = e.changedTouches[0].screenX - touchStartX;
  if (Math.abs(diffX) > 55) {
    if (diffX < 0) goNextPage();
    else goPrevPage();
  }
}, { passive: true });

document.getElementById('openFounderBtn').addEventListener('click', () => {
  if (isFounderLoggedIn()) {
    openFounderPanel();
  } else {
    const savedUser = localStorage.getItem(FOUNDER_USER_CACHE_KEY) || 'kausar.af';
    document.getElementById('founderUsername').value = savedUser;
    document.getElementById('founderLoginModal').classList.remove('hidden');
  }
});

document.getElementById('closeLoginModalBtn').addEventListener('click', () => {
  document.getElementById('founderLoginModal').classList.add('hidden');
});

document.getElementById('closePanelModalBtn').addEventListener('click', () => {
  document.getElementById('founderPanelModal').classList.add('hidden');
});

document.getElementById('founderLoginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('founderUsername').value.trim();
  const password = document.getElementById('founderPassword').value.trim();

  try {
    const res = await callBackendPost({ action: 'login', username, password });
    if (res && res.ok) {
      sessionStorage.setItem(FOUNDER_SESSION_KEY, 'true');
      localStorage.setItem(FOUNDER_USER_CACHE_KEY, username);
      document.getElementById('founderLoginModal').classList.add('hidden');
      document.getElementById('founderLoginForm').reset();
      openFounderPanel();
      return;
    }
    alert((res && res.message) ? res.message : 'Username atau password tidak sesuai.');
  } catch (err) {
    alert('Gagal terhubung ke server: ' + (err && err.message ? err.message : 'Cek koneksi'));
  }
});

document.getElementById('logoutFounderBtn').addEventListener('click', () => {
  sessionStorage.removeItem(FOUNDER_SESSION_KEY);
  document.getElementById('founderPanelModal').classList.add('hidden');
});

function openFounderPanel() {
  const select = document.getElementById('founderBookSelect');
  select.innerHTML = appData.books
    .map((b) => `<option value="${b.id}">${escapeHtml(b.title)} (${escapeHtml(b.category)})</option>`)
    .join('');
  const savedUser = localStorage.getItem(FOUNDER_USER_CACHE_KEY) || 'kausar.af';
  document.getElementById('newFounderUsername').value = savedUser;
  document.getElementById('newFounderPassword').value = '';
  renderFounderPagesList();
  document.getElementById('founderPanelModal').classList.remove('hidden');
}

document.getElementById('founderBookSelect').addEventListener('change', renderFounderPagesList);

document.getElementById('processEpisodeBtn').addEventListener('click', async () => {
  const bookId = document.getElementById('founderBookSelect').value;
  const rawText = document.getElementById('founderRawText').value;
  const book = appData.books.find((b) => b.id === bookId);
  if (!book || !rawText.trim()) return;

  try {
    const res = await callBackendPost({ action: 'addEpisode', bookId, rawText });
    if (res && res.ok && Array.isArray(res.pages)) {
      book.pages.push(...res.pages);
      book.episodes = res.episodes || (book.episodes + 1);
      saveCachedData(appData);
      document.getElementById('founderRawText').value = '';
      renderHome();
      renderFounderPagesList();
      alert(`Berhasil diproses & disimpan ke server: ${res.pages.length} lembar baru.`);
      return;
    }
  } catch {
    // Fallback ke pemrosesan lokal bila gagal konek
  }

  const cleaned = autoCutNonStoryText(rawText);
  const newSheets = splitStoryIntoSheets(cleaned, book.title);
  book.pages.push(...newSheets);
  book.episodes += 1;
  saveCachedData(appData);
  document.getElementById('founderRawText').value = '';
  renderHome();
  renderFounderPagesList();
  alert(`Diproses ke cache lokal (${newSheets.length} lembar).`);
});

document.getElementById('founderSettingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const newUsername = document.getElementById('newFounderUsername').value.trim();
  const newPassword = document.getElementById('newFounderPassword').value.trim();

  if (!newUsername) {
    alert('Username founder tidak boleh kosong.');
    return;
  }

  try {
    const res = await callBackendPost({
      action: 'updateCredentials',
      newUsername,
      newPassword
    });
    if (res && res.ok) {
      localStorage.setItem(FOUNDER_USER_CACHE_KEY, newUsername);
      document.getElementById('newFounderPassword').value = '';
      alert('Pengaturan akun founder berhasil diperbarui.');
      return;
    }
    alert(res && res.error ? res.error : 'Gagal memperbarui pengaturan.');
  } catch {
    alert('Gagal menghubungi server untuk menyimpan pengaturan.');
  }
});

function renderFounderPagesList() {
  const bookId = document.getElementById('founderBookSelect').value;
  const book = appData.books.find((b) => b.id === bookId);
  const listEl = document.getElementById('founderPagesList');
  if (!book) return;

  listEl.innerHTML = book.pages
    .map(
      (pg, idx) => `
      <li class="page-manage-item">
        <span><strong>Lembar ${idx + 1}:</strong> ${escapeHtml(pg.text.slice(0, 72))}${pg.text.length > 72 ? '...' : ''}</span>
        <button class="btn-ghost" type="button" onclick="deleteBookPage('${book.id}', '${pg.id}')">Hapus</button>
      </li>
    `
    )
    .join('');
}

async function deleteBookPage(bookId, pageId) {
  const book = appData.books.find((b) => b.id === bookId);
  if (!book) return;

  book.pages = book.pages.filter((p) => p.id !== pageId);
  saveCachedData(appData);
  renderFounderPagesList();
  renderHome();

  try {
    await callBackendPost({ action: 'deletePage', bookId, pageId });
  } catch {
    // Cache lokal sudah diperbarui
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

renderHome();
syncBooksFromServer();
