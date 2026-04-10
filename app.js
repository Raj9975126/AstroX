const API_KEY  = 'YAhPTSFv1HAHvHYpObWo42IjzQvOma8YQMVPmmhi';
const API_URL  = 'https://api.nasa.gov/planetary/apod';
const MIN_DATE = '1995-06-16';
const FAV_KEY  = 'nasa_favorites';

let currentApod = null;
let isHD = false;

const $ = id => document.getElementById(id);

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function randomDate() {
  const start = new Date(MIN_DATE).getTime();
  const end   = new Date(today()).getTime();
  const r     = new Date(start + Math.random() * (end - start));
  return `${r.getFullYear()}-${String(r.getMonth()+1).padStart(2,'0')}-${String(r.getDate()).padStart(2,'0')}`;
}

let lastDate = null;

function showError(msg) {
  const el = $('error');
  el.innerHTML = `⚠️ ${msg} <button id="btn-retry" class="retry-btn">↺ Retry</button>`;
  el.classList.add('show');
  $('btn-retry').addEventListener('click', () => fetchAPOD(lastDate));
}

function hideError() { $('error').classList.remove('show'); }

function showLoading(yes) {
  $('loading').classList.toggle('show', yes);
  $('apod-card').classList.toggle('show', !yes && !!currentApod);
}

function getFavorites() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; }
  catch { return []; }
}

function saveFavorites(favs) {
  localStorage.setItem(FAV_KEY, JSON.stringify(favs));
}

async function fetchAPOD(date, attempt = 1) {
  lastDate = date;
  hideError();
  showLoading(true);

  const MAX_ATTEMPTS = 3;
  const RETRY_DELAY  = 4;

  try {
    let url = `${API_URL}?api_key=${API_KEY}`;
    if (date) url += `&date=${date}`;

    const res = await fetch(url);

    let data = {};
    try { data = await res.json(); } catch (_) {}

    if (!res.ok) {
      const msg = data.msg || data.error?.message || '';

      if (res.status === 400) {
        throw new Error('Invalid date. Please choose a date between 1995-06-16 and today.');
      }

      if (res.status === 429) {
        throw new Error('API rate limit reached. Please wait a moment and retry.');
      }

      if ((res.status === 500 || res.status === 503) && attempt < MAX_ATTEMPTS) {
        autoRetry(date, attempt, RETRY_DELAY);
        return;
      }

      throw new Error(msg || `Request failed (${res.status}). Please retry.`);
    }

    currentApod = data;
    render(data);

  } catch (err) {
    if (err.name === 'TypeError') {
      showError('Network error — check your internet connection and retry.');
    } else {
      showError(err.message);
    }
  } finally {
    showLoading(false);
  }
}

function autoRetry(date, attempt, delaySecs) {
  showLoading(false);
  let countdown = delaySecs;

  const el = $('error');
  el.classList.add('show');

  const tick = () => {
    el.innerHTML = `⚠️ NASA API unavailable. Auto-retrying in <strong>${countdown}s</strong>… (attempt ${attempt} of 3) <button id="btn-retry" class="retry-btn">↺ Retry Now</button>`;
    $('btn-retry').addEventListener('click', () => {
      clearInterval(timer);
      hideError();
      fetchAPOD(date, attempt + 1);
    });
  };

  tick();
  const timer = setInterval(() => {
    countdown--;
    if (countdown <= 0) {
      clearInterval(timer);
      hideError();
      fetchAPOD(date, attempt + 1);
    } else {
      tick();
    }
  }, 1000);
}

function render(apod) {
  const video = apod.media_type === 'video';
  const imgUrl = (isHD && apod.hdurl) ? apod.hdurl : apod.url;
  $('apod-img').style.display   = video ? 'none' : 'block';
  $('apod-iframe').style.display = video ? 'block' : 'none';

  if (video) {
    $('apod-iframe').src = apod.url;
  } else {
    $('apod-img').src = imgUrl;
    $('apod-img').alt = apod.title;
  }

  $('apod-date').textContent        = '📅 ' + apod.date;
  $('apod-title').textContent       = apod.title;
  $('apod-copyright').textContent   = apod.copyright ? '© ' + apod.copyright.trim() : '';
  $('apod-explanation').textContent = apod.explanation;

  const stamp = apod.date.replace(/-/g, '').slice(2);
  $('btn-nasa').href = `https://apod.nasa.gov/apod/ap${stamp}.html`;
  $('btn-fullscreen').style.display = video ? 'none' : 'inline-block';

  $('apod-card').classList.add('show');
  $('date-input').value = apod.date;
}

function openModal() {
  if (!currentApod || currentApod.media_type === 'video') return;
  const url = (isHD && currentApod.hdurl) ? currentApod.hdurl : currentApod.url;
  $('modal-img').src = url;
  $('modal').classList.add('show');
}

function closeModal() {
  $('modal').classList.remove('show');
  $('modal-img').src = '';
}

function showHome() {
  $('home-section').style.display = 'block';
  $('fav-section').classList.remove('show');
}

function showFavs() {
  $('home-section').style.display = 'none';
  $('fav-section').classList.add('show');
  renderFavs();
}

function renderFavs() {
  const favs = getFavorites();
  const grid = $('fav-grid');

  if (favs.length === 0) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1">
      <div style="font-size:2.5rem">🌌</div>
      <p>No saved missions yet. Go explore and hit ⭐ Save!</p>
    </div>`;
    return;
  }

  grid.innerHTML = '';
  favs.forEach(apod => {
    const card = document.createElement('div');
    card.className = 'fav-card';

    const thumb = apod.media_type === 'video' ? '' :
      `<img src="${apod.url}" alt="${apod.title}" loading="lazy" />`;

    card.innerHTML = `
      ${thumb}
      <div class="fav-info">
        <h3>${apod.title}</h3>
        <p>📅 ${apod.date}</p>
        <div>
          <button onclick="loadFav('${apod.date}')">▶ View</button>
          <button class="red" onclick="removeFav('${apod.date}')">✕ Remove</button>
        </div>
      </div>`;

    grid.appendChild(card);
  });
}

function loadFav(date) {
  showHome();
  fetchAPOD(date);
}

function removeFav(date) {
  const favs = getFavorites().filter(f => f.date !== date);
  saveFavorites(favs);
  renderFavs();
}

function saveFav() {
  if (!currentApod) return;
  const favs = getFavorites();
  if (favs.some(f => f.date === currentApod.date)) {
    alert('Already saved!');
    return;
  }
  favs.unshift(currentApod);
  saveFavorites(favs);
  alert('✅ Saved to favorites!');
}

$('btn-today').addEventListener('click', () => {
  $('date-input').value = '';
  fetchAPOD(null);
});

$('btn-random').addEventListener('click', () => fetchAPOD(randomDate()));

$('date-input').addEventListener('change', () => {
  const d = $('date-input').value;
  if (!d) return;
  if (d < MIN_DATE) { showError('APOD data starts from ' + MIN_DATE); return; }
  if (d > today())  { showError('Cannot use a future date.'); return; }
  fetchAPOD(d);
});

$('hd-toggle').addEventListener('change', () => {
  isHD = $('hd-toggle').checked;
  if (currentApod) render(currentApod);
});

$('btn-fullscreen').addEventListener('click', openModal);
$('apod-img').addEventListener('click', openModal);
$('modal-close').addEventListener('click', closeModal);
$('modal').addEventListener('click', e => { if (e.target === $('modal')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

$('btn-save').addEventListener('click', saveFav);
$('btn-clear').addEventListener('click', () => {
  if (confirm('Clear all saved missions?')) { saveFavorites([]); renderFavs(); }
});

$('nav-home').addEventListener('click', showHome);
$('nav-favs').addEventListener('click', showFavs);

$('date-input').min = MIN_DATE;
$('date-input').max = today();
fetchAPOD(null);
