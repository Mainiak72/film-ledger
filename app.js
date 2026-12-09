let movies = JSON.parse(localStorage.getItem('movies') || '[]');
let currentMode = localStorage.getItem('currentMode') || 'movie'; // 'movie' or 'tv'
let suggestTimer = null;

// Drop a commercial TMDB key here only if you are not using the backend yet.
// Leave it empty once the Supabase function holds the key.
const APP_TMDB_KEY = '';
const USE_BACKEND_KEY = true;

function tmdbKey() {
  if (USE_BACKEND_KEY) return 'backend';
  return APP_TMDB_KEY || localStorage.getItem('tmdbKey') || '';
}

function tmdbFetch(path) {
  const headers = USE_BACKEND_KEY ? { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY } : {};
  return fetch(tmdbUrl(path), { headers });
}

function tmdbUrl(path) {
  if (path.includes('&') && !path.includes('?')) path = path.replace('&', '?');
  if (USE_BACKEND_KEY) {
    return SUPABASE_URL + '/functions/v1/tmdb?path=' + encodeURIComponent(path);
  }
  const join = path.includes('?') ? '&' : '?';
  return 'https://api.themoviedb.org/3/' + path + join + 'api_key=' + encodeURIComponent(tmdbKey());
}

function exploring() {
  return localStorage.getItem('exploring') === '1' && !sbSession()?.user;
}

function startExplore() {
  localStorage.setItem('exploring', '1');
  applyDisplayName();
  showTab('search');
  setTimeout(() => startTour(false), 400);
}

function languageCode(details) {
  const map = {
    en: 'ENG', fr: 'FRA', es: 'SPA', de: 'GER', it: 'ITA', ja: 'JPN', ko: 'KOR',
    zh: 'CHI', cn: 'CHI', pt: 'POR', ru: 'RUS', sv: 'SWE', da: 'DAN', nl: 'DUT',
    pl: 'POL', hi: 'HIN', ar: 'ARA', tr: 'TUR', th: 'THA', vi: 'VIE', el: 'GRE',
    he: 'HEB', cs: 'CZE', hu: 'HUN', fi: 'FIN', no: 'NOR', ro: 'RUM'
  };
  const raw = details.original_language || '';
  if (!raw) return '';
  return map[raw] || raw.toUpperCase();
}

function backfillLanguages() {
  const apiKey = tmdbKey();
  if (!apiKey) return;
  const missing = movies.filter(m => m.tmdbId && (!m.language || !m.country)).slice(0, 10);
  missing.forEach(m => {
    const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
    tmdbFetch(`${endpoint}/${m.tmdbId}&language=en-US`)
      .then(r => r.json())
      .then(data => {
        const code = languageCode(data);
        if (code) m.language = code;
        const country = (data.production_countries && data.production_countries[0]?.name)
          || (data.origin_country && data.origin_country[0])
          || '';
        if (country) m.country = country;
        if (code || country) save();
      })
      .catch(() => {});
  });
}

let accountReady = false;
let syncTimer = null;

function save() {
  try {
    localStorage.setItem('movies', JSON.stringify(movies));
  } catch (err) {
    showToast('Could not save. Storage may be full.');
  }
  if (accountReady) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncMovies(); saveLibrary(); }, 600);
  }
}

const undoStack = [];
function pushUndo() {
  undoStack.push(JSON.stringify(movies));
  if (undoStack.length > 15) undoStack.shift();
}
function undo() {
  if (!undoStack.length) { showToast('Nothing to undo'); return; }
  movies = JSON.parse(undoStack.pop());
  save();
  render();
  showToast('Undone');
}

function setMode(mode) {
  currentMode = mode === 'tv' ? 'tv' : 'movie';
  localStorage.setItem('currentMode', currentMode);
  document.getElementById('btnMovies').classList.toggle('active', currentMode === 'movie');
  document.getElementById('btnTV').classList.toggle('active', currentMode === 'tv');
  render();
  const q = document.getElementById('searchQuery');
  if (q && q.value.trim()) searchMovies(1);
}

function filtered() {
  return movies.filter(m => (m.mediaType || 'movie') === currentMode);
}

function languageLabel(m) {
  if (!m || !m.language) return '';
  return ' (' + m.language + ')';
}

function getViewMode(tabId) {
  const views = JSON.parse(localStorage.getItem('viewModes') || '{}');
  return views[tabId] || 'large';
}

function setViewMode(tabId, mode) {
  const views = JSON.parse(localStorage.getItem('viewModes') || '{}');
  views[tabId] = mode;
  localStorage.setItem('viewModes', JSON.stringify(views));
  if (accountReady) saveLibrary();
  if (tabId === 'alltime') renderAllTime();
  else if (tabId === 'top10') renderTop10();
  else if (tabId === 'decades') renderDecades();
  else if (tabId === 'seasonal') renderSeasonal(seasonalPage);
  else if (tabId === 'recs') renderRecommendations(recsPage);
  else if (tabId === 'watchlist') renderList('watchlist', m => m.status === 'watchlist');
  else if (tabId === 'watching') renderWatching();
  else if (tabId === 'worst') renderWorst10();
  else if (tabId === 'search') refreshSearchView();
  else render();
}

function tabHead(titleHtml, tabId, refreshKind) {
  const refresh = refreshKind === 'seasonal'
    ? `<button type="button" class="refresh-btn" onclick="renderSeasonal(seasonalPage + 1)">Refresh</button>`
    : refreshKind === 'recs'
    ? `<button type="button" class="refresh-btn" onclick="renderRecommendations(recsPage + 1)">Refresh</button>`
    : '';
  return `<div class="tab-head"><div class="tab-title">${titleHtml}</div><div class="tab-tools">${viewToggle(tabId)}${refresh}</div></div>`;
}

function libraryButtons(m, rank, moves, view) {
  const arrows = moves || {};
  const del = `<button onclick="deleteMovie('${m.id}')" class="del">Del</button>`;
  const movesRow = view === 'medium'
    ? `${arrows.up || ''}${del}${arrows.down || ''}`
    : `<span class="rank-moves">${arrows.up || ''}${del}${arrows.down || ''}</span>`;
  const rate = `<button onclick="editRating('${m.id}')">${m.rating != null ? 'Re-rate' : 'Rate'}</button>`;
  if (m.status === 'watched') {
    const fav = `<button onclick="toggleFavorite('${m.id}')">${m.favorite ? 'Unfav' : 'Fav'}</button>`;
    const drop = watchedFilters.folder ? `<button onclick="removeFromThisFolder('${m.id}', ${escapeHtml(JSON.stringify(watchedFilters.folder))})">Remove</button>` : '';
    return `<button onclick="showDetails('${m.id}')">Details</button>${rate}${fav}<button onclick="assignFolder('${m.id}')">Folder</button>${drop}${movesRow}`;
  }
  if (m.status === 'watchlist') {
    return `<button onclick="showDetails('${m.id}')">Details</button>`
      + `<button onclick="assignFolder('${m.id}')">Folder</button>`
      + `<button onclick="setStatus('${m.id}', 'next')">Next</button>`
      + `<button onclick="setStatus('${m.id}', 'watching')">Now</button>`
      + rate
      + `<button onclick="deleteMovie('${m.id}')" class="del">Del</button>`
      + (watchlistFilters.folder ? `<button onclick="removeFromThisFolder('${m.id}', ${escapeHtml(JSON.stringify(watchlistFilters.folder))})">Remove</button>` : '');
  }
  return `<button onclick="showDetails('${m.id}')">Details</button>`
    + (m.status !== 'watchlist' ? `<button onclick="setStatus('${m.id}', 'watchlist')">Watchlist</button>` : '')
    + (m.status !== 'next' ? `<button onclick="setStatus('${m.id}', 'next')">Next</button>` : '')
    + (m.status !== 'watching' ? `<button onclick="setStatus('${m.id}', 'watching')">Now</button>` : '')
    + rate + movesRow;
}
function viewToggle(tabId) {
  const mode = getViewMode(tabId);
  return `<div class="view-toggle">
    <button class="${mode==='bullet'?'active':''}" onclick="setViewMode('${tabId}','bullet')" title="Bullet"><span class="vt vt-dot"></span></button>
    <button class="${mode==='medium'?'active':''}" onclick="setViewMode('${tabId}','medium')" title="List"><span class="vt vt-list"></span></button>
    <button class="${mode==='large'?'active':''}" onclick="setViewMode('${tabId}','large')" title="Posters"><span class="vt vt-sq"></span></button>
  </div>`;
}

function rankedWatched(list) {
  return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0) || (a.order || 0) - (b.order || 0) || (a.title || '').localeCompare(b.title || ''));
}

function buildTop(candidates, pinKey) {
  const sorted = rankedWatched(candidates.filter(m => m.rating != null && m.status === 'watched'));
  const forced = sorted.filter(m => m[pinKey] && sorted.indexOf(m) >= 10).slice(0, 10);
  const room = 10 - forced.length;
  const head = sorted.filter(m => !forced.some(f => f.id === m.id)).slice(0, room);
  const list = [...head, ...forced];
  const rankKey = pinKey === 'pinAllTime' ? 'rankAllTime' : pinKey === 'pinDecade' ? 'rankDecade' : null;
  if (rankKey && list.some(m => m[rankKey] != null)) {
    return list.sort((a, b) => {
      const ao = a[rankKey], bo = b[rankKey];
      if (ao != null && bo != null) return ao - bo;
      if (ao != null) return -1;
      if (bo != null) return 1;
      return (b.rating || 0) - (a.rating || 0);
    });
  }
  return rankedWatched(list);
}

function refreshTopSets() {
  const all = buildTop(filtered(), 'pinAllTime');
  window._allTimeIds = new Set(all.map(m => m.id));
  const decades = {};
  filtered().forEach(m => {
    if (!m.year || m.rating == null || m.status !== 'watched') return;
    const d = Math.floor(m.year / 10) * 10;
    (decades[d] = decades[d] || []).push(m);
  });
  const decadeIds = new Set();
  Object.values(decades).forEach(group => {
    buildTop(group, 'pinDecade').forEach(m => decadeIds.add(m.id));
  });
  window._decadeIds = decadeIds;
}

function topActions(m) {
  if (m.status !== 'watched' || m.rating == null) return '';
  const inAll = window._allTimeIds && window._allTimeIds.has(m.id);
  const dec = m.year ? Math.floor(m.year / 10) * 10 : null;
  const inDec = dec && window._decadeIds && window._decadeIds.has(m.id);
  return `<button class="top-add${inAll ? ' on' : ''}" onclick="addToTop('${m.id}','alltime')">${inAll ? 'In All Time' : 'All Time'}</button>`
    + (dec ? `<button class="top-add${inDec ? ' on' : ''}" onclick="addToTop('${m.id}','decade')">${inDec ? 'In ' + dec + 's' : dec + 's'}</button>` : '');
}

function addToTop(id, which) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  if (m.status !== 'watched' || m.rating == null) {
    alert('Rate it first.');
    return;
  }
  if (which === 'decade' && !m.year) {
    alert('No year on this one, so it can’t go on a decade list.');
    return;
  }
  const key = which === 'decade' ? 'pinDecade' : 'pinAllTime';
  const label = which === 'decade' ? (Math.floor(m.year / 10) * 10 + 's') : 'All Time';
  refreshTopSets();
  const already = which === 'decade' ? window._decadeIds.has(m.id) : window._allTimeIds.has(m.id);
  if (m[key] || already) {
    if (!m[key] && already) {
      alert(`"${m.title}" is already in your ${label} Top 10 because of its score.`);
      return;
    }
    askConfirm(`Remove "${m.title}" from your ${label} Top 10?`, () => {
      m[key] = false;
      save();
      render();
    });
    return;
  }
  const pool = which === 'decade'
    ? filtered().filter(x => x.year && Math.floor(x.year / 10) * 10 === Math.floor(m.year / 10) * 10)
    : filtered();
  const sorted = rankedWatched(pool.filter(x => x.rating != null && x.status === 'watched'));
  const natural = new Set(sorted.slice(0, 10).map(x => x.id));
  const extra = sorted.filter(x => x[key] && !natural.has(x.id));
  if (!natural.has(m.id) && extra.length >= 10) {
    alert(`Your ${label} Top 10 is full of ones you added. Take one off first.`);
    return;
  }
  m[key] = true;
  save();
  render();
}

function rankArrows(id, i, total, kind, extra) {
  const call = (dir) => `event.stopPropagation(); moveRank('${kind}', '${id}', '${dir}', '${extra || ''}')`;
  return {
    up: i > 0 ? `<button type="button" onclick="${call('up')}">▲</button>` : '',
    down: i < total - 1 ? `<button type="button" onclick="${call('down')}">▼</button>` : ''
  };
}

function moveRank(kind, id, direction, extra) {
  if (kind === 'top') moveTop10(id, direction);
  else if (kind === 'worst') moveWorst(id, direction);
  else if (kind === 'decade') moveDecade(id, extra, direction);
}

function renderItem(m, view, rank, moves) {
  const title = escapeHtml(m.title || '');
  const year = (m.year || '') + languageLabel(m);
  const rating = m.rating != null ? `<span class="rating">${m.rating}%</span>` : '';
  const folders = movieFolders(m);
  const folderLabel = view === 'large' && m.status === 'watchlist' && folders.length
    ? ` <span class="folder-tag">${escapeHtml(folders.join(', '))}</span>`
    : '';
  const titleHtml = `<span>${rank ? rank + '. ' : ''}${title}</span>${view === 'large' && m.status === 'watchlist' ? folderLabel : ''}`;
  const posterUrl = m.poster ? `https://image.tmdb.org/t/p/w342${m.poster}` : '';
  const posterImg = posterUrl
    ? `<img src="${posterUrl}" alt="" class="poster">`
    : '<div class="poster poster-placeholder"></div>';

  if (view === 'bullet') {
    return `<div class="bullet-item" onclick="showDetails('${m.id}')">
      <span class="bullet-title">${titleHtml}${rating ? `<span class="bullet-rating">${m.rating}%</span>` : ''}</span>
      <span class="bullet-actions" onclick="event.stopPropagation()"><button onclick="showDetails('${m.id}')">Details</button></span>
    </div>`;
  }

  if (view === 'large') {
    const shortDesc = (m.overview || m.notes || '').slice(0, 80);
    const isFirst = rank === 1;
    const firstFacts = [year, m.genre, m.country || m.origin || '', m.runtime ? m.runtime + ' min' : '', rating].filter(Boolean).join(' · ');
    const firstDesc = (m.overview || m.notes || '').slice(0, 280);
    return `<div class="poster-card ${isFirst ? 'first-place' : ''} ${isFirst && bannerMode(m.id) === 'poster' ? 'no-banner' : ''}">
      ${isFirst ? '<div class="laurel"></div>' : ''}
      <div onclick="showDetails('${m.id}')" style="cursor:pointer; position:relative;">
        ${rank ? `<div class="poster-rank ${isFirst ? 'gold' : ''}">${rank}</div>` : ''}
        ${posterImg}
        <div class="poster-title">${titleHtml}</div>
        <div class="poster-meta">${isFirst ? firstFacts : year + ' ' + rating}</div>
        ${isFirst && m.director ? `<div class="poster-meta">${escapeHtml(m.director)}</div>` : ''}
        ${isFirst
          ? (firstDesc ? `<div class="poster-desc">${escapeHtml(firstDesc)}${firstDesc.length >= 280 ? '…' : ''}</div>` : '')
          : (shortDesc ? `<div class="poster-desc">${escapeHtml(shortDesc)}${shortDesc.length >= 80 ? '…' : ''}</div>` : '')}
      </div>
      ${isFirst ? `<button type="button" class="banner-toggle" onclick="event.preventDefault(); event.stopPropagation(); toggleBanner('${m.id}', this)">${bannerMode(m.id) === 'poster' ? 'Wide' : 'Poster'}</button>` : ''}
      <div class="poster-actions" onclick="event.stopPropagation()">${libraryButtons(m, rank, moves)}</div>
      ${isFirst ? `<div class="first-extra" data-id="${m.id}"></div>` : ''}
    </div>`;
  }

  // medium — full info card
  const medDesc = (m.overview || m.notes || '').slice(0, 160);
  const country = m.country || m.origin || '';
  const facts = [year, m.genre, country, m.runtime ? m.runtime + ' min' : ''].filter(Boolean).join(' · ');
  const medPoster = m.poster
    ? `<img src="https://image.tmdb.org/t/p/w342${m.poster}" alt="" class="med-poster">`
    : '<div class="med-poster med-ph"></div>';
  return `
    <div class="card med-card" onclick="showDetails('${m.id}')">
      <div class="med-top">
        ${medPoster}
        <div class="med-body">
          <div class="title">${titleHtml}</div>
          <div class="meta">${facts} ${rating}</div>
          ${medDesc ? `<div class="med-desc">${escapeHtml(medDesc)}${medDesc.length >= 160 ? '…' : ''}</div>` : ''}
        </div>
      </div>
      <div class="item-actions" onclick="event.stopPropagation()">${libraryButtons(m, rank, moves, 'medium')}</div>
    </div>`;
}


function allFolders() {
  const fromMovies = movies.flatMap(m => Array.isArray(m.folders) ? m.folders : (m.folder ? [m.folder] : []));
  const known = [...new Set([...(customFolders || []), ...fromMovies])].filter(Boolean);
  const ordered = (customFolders || []).filter(f => known.includes(f));
  const extra = known.filter(f => !ordered.includes(f));
  return [...ordered, ...extra];
}

function saveFolders() {
  localStorage.setItem('customFolders', JSON.stringify(customFolders || []));
}

function shortDecade(name) {
  return name;
}

function usedDecades(scope) {
  const years = movies
    .filter(m => (!scope || m.status === scope) && m.year)
    .map(m => decadeFolder(m.year))
    .filter(Boolean);
  return [...new Set(years)].sort((a, b) => parseInt(b, 10) - parseInt(a, 10));
}

function folderBarHtml(scope) {
  const filters = scope === 'watched' ? watchedFilters : watchlistFilters;
  const active = filters.folder || '';
  const custom = allFolders().filter(f => !/^\d{4}s$/.test(f));
  const btn = f => {
    const on = active === f ? ' on' : '';
    const safe = escapeHtml(f.replace(/'/g, "\\'"));
    return `<button type="button" class="decade-chip${on}" onclick="setFolder('${safe}', '${scope}')">${escapeHtml(shortDecade(f))}</button>`;
  };
  if (scope === 'watched') {
    return `<div class="decade-row">
      <button type="button" class="decade-chip${active === '' ? ' on' : ''}" onclick="setFolder('', 'watched')">All</button>
      ${custom.map(btn).join('')}
      <button type="button" class="decade-chip" onclick="createFolder('watched')">+ Folder</button>
    </div>`;
  }
  const decades = usedDecades(scope);
  return `<div class="decade-row">
    <button type="button" class="decade-chip${active === '' ? ' on' : ''}" onclick="setFolder('', '${scope}')">All</button>
    ${decades.map(btn).join('')}
    ${custom.map(btn).join('')}
    <button type="button" class="decade-chip" onclick="createFolder('${scope}')">+ Folder</button>
  </div>`;
}
function openMenu(title, items) {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  window._menuItems = items;
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:10px; max-width:240px; width:100%; padding:10px;">
      <div class="folder-pick">
        ${items.map((it, i) => `<button type="button" class="folder-item" onclick="runMenu(${i})">${escapeHtml(it.label)}</button>`).join('')}
      </div>
    </div>`;
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
}
function runMenu(i) {
  const item = (window._menuItems || [])[i];
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  if (item && item.fn) item.fn();
}
function folderMenu(name) {
  openMenu(name, [
    { label: 'Rename', fn: () => renameFolder(name) },
    { label: 'Delete', fn: () => deleteFolder(name) }
  ]);
}

function reorderFolders() {
  const folders = allFolders();
  if (folders.length < 2) { showToast('Need two folders to reorder'); return; }
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  const rows = folders.map((f, i) => `
    <div class="folder-item">
      <span>${escapeHtml(f)}</span>
      <span>
        ${i > 0 ? `<span class="folder-move" onclick="moveFolder(${i}, -1); reorderFolders()">▲</span>` : ''}
        ${i < folders.length - 1 ? `<span class="folder-move" onclick="moveFolder(${i}, 1); reorderFolders()">▼</span>` : ''}
      </span>
    </div>`).join('');
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:10px; max-width:260px; width:100%; padding:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <h3 style="font-size:1rem; color:#d4af37;">Order</h3>
        <button type="button" onclick="this.closest('.sheet').remove()" style="background:none; border:none; color:#a89880; font-size:1.3rem;">×</button>
      </div>
      <div class="folder-pick">${rows}</div>
    </div>`;
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
}

function moveFolder(index, dir) {
  const folders = allFolders();
  const next = index + dir;
  if (next < 0 || next >= folders.length) return;
  const copy = folders.slice();
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  customFolders = copy;
  saveFolders();
  render();
}

function createFolder(scope) {
  const name = prompt('Folder name:');
  if (!name || !name.trim()) return;
  const clean = name.trim();
  if (!customFolders.includes(clean)) customFolders.push(clean);
  saveFolders();
  setFolder(clean, scope || 'watchlist');
}

function setFolder(name, scope) {
  if (scope === 'watched') {
    watchedFilters.folder = name || '';
    renderAllTime();
    return;
  }
  watchlistFilters.folder = name || '';
  watchlistFilters.scope = scope || 'watchlist';
  renderList(scope || 'watchlist', m => m.status === (scope || 'watchlist'));
}

function deleteFolder(name) {
  if (!name) return;
  if (!confirm('Delete folder "' + name + '"?')) return;
  pushUndo();
  movies.forEach(m => { if (Array.isArray(m.folders)) m.folders = m.folders.filter(f => f !== name); if (m.folder === name) m.folder = ''; });
  customFolders = customFolders.filter(f => f !== name);
  saveFolders();
  if (watchlistFilters.folder === name) watchlistFilters.folder = '';
  save();
  render();
  showToast('Folder deleted. <button onclick="undo()">Undo</button>');
}

function renameFolder(name) {
  const next = prompt('Rename folder:', name);
  if (next === null) return;
  const clean = next.trim();
  if (!clean || clean === name) return;
  pushUndo();
  movies.forEach(m => {
    if (Array.isArray(m.folders)) m.folders = m.folders.map(f => f === name ? clean : f);
    if (m.folder === name) m.folder = clean;
  });
  const idx = customFolders.indexOf(name);
  if (idx >= 0) customFolders[idx] = clean;
  else if (!customFolders.includes(clean)) customFolders.push(clean);
  if (watchlistFilters.folder === name) watchlistFilters.folder = clean;
  saveFolders();
  save();
  render();
  showToast('Renamed. <button onclick="undo()">Undo</button>');
}

function assignFolder(id) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const mine = movieFolders(m);
  const custom = allFolders().filter(f => !/^\d{4}s$/.test(f));
  const options = custom.map(f => {
    const safe = escapeHtml(f.replace(/'/g, "\\'"));
    const on = mine.includes(f) ? ' on' : '';
    return `<button type="button" class="folder-item${on}" onclick="toggleFolder('${m.id}', '${safe}')">${escapeHtml(shortDecade(f))}${on ? ' ✓' : ''}</button>`;
  }).join('');
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:360px; width:100%; padding:18px; max-height:80vh; overflow-y:auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <h3 style="font-size:1.05rem; color:#d4af37;">Folders</h3>
        <button type="button" onclick="this.closest('.sheet').remove()" style="background:none; border:none; color:#a89880; font-size:1.4rem; cursor:pointer;">×</button>
      </div>
      <div class="folder-pick">
        ${options}
        <button type="button" class="folder-add" onclick="createFolderAndAssign('${m.id}')">+ Folder</button>
      </div>
    </div>
  `;
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
}

function setMovieFolder(id, name) {
  toggleFolder(id, name);
}

function createFolderAndAssign(id) {
  const name = prompt('Folder name:');
  if (!name || !name.trim()) return;
  const clean = name.trim();
  if (!customFolders.includes(clean)) customFolders.push(clean);
  saveFolders();
  setMovieFolder(id, clean);
}

function removeFromFolder(id) {
  const name = watchlistFilters.folder;
  if (name) removeFromThisFolder(id, name);
}

function setSearchSub(which) {
  localStorage.setItem('searchSub', which);
  document.querySelectorAll('#search .sub-tab').forEach(b => b.classList.toggle('on', b.dataset.sub === which));
  const recs = document.getElementById('searchRecs');
  const seasonal = document.getElementById('searchSeasonal');
  const ask = document.getElementById('searchAsk');
  if (recs) recs.hidden = which !== 'recs';
  if (seasonal) seasonal.hidden = which !== 'seasonal';
  if (ask) ask.hidden = which !== 'ask';
  if (which === 'seasonal') renderSeasonal(seasonalPage);
  else if (which === 'ask') renderAsk();
  else renderRecommendations(recsPage);
}

const PAID_EMAILS = ['teague.n@icloud.com'];

function isPaid() {
  const session = sbSession();
  const email = (session?.user?.email || savedLogin().email || '').toLowerCase();
  return PAID_EMAILS.includes(email);
}

async function loadPaid() {
  const session = await ensureSession();
  if (!session?.user?.id) return;
  const res = await fetch(SUPABASE_URL + '/rest/v1/profiles?id=eq.' + session.user.id + '&select=paid', { headers: sbHeaders(true) });
  const rows = res.ok ? await res.json() : [];
  const paid = !!rows[0]?.paid;
  localStorage.setItem('ledgerPaid', paid ? '1' : '0');
  if (isPaid()) localStorage.setItem('ledgerPaid', '1');
}

function askLog() {
  return JSON.parse(localStorage.getItem('askLog') || '[]');
}

function saveAsk(list) {
  localStorage.setItem('askLog', JSON.stringify(list.slice(-30)));
}

function askCards(hits) {
  return (hits || []).map((m) => {
    const already = movies.some(x => String(x.tmdbId) === String(m.id) && (x.mediaType || 'movie') === 'movie');
    const blurb = (m.overview || '').slice(0, 110);
    return `<div class="search-box${already ? ' added-halo' : ''}" data-ask="${m.id}" style="margin-top:6px;">
      <div class="title">${escapeHtml(m.title)} <span style="color:#a89880; font-size:0.7rem;">(${(m.release_date || '').slice(0, 4)})</span></div>
      ${blurb ? `<div class="meta" style="margin:2px 0 6px;">${escapeHtml(blurb)}${m.overview && m.overview.length > 110 ? '…' : ''}</div>` : ''}
      <button type="button" class="${already ? 'added-btn' : 'add-btn'}" data-id="${m.id}" ${already ? 'disabled' : ''} onclick="addFromAskId(${m.id})">${already ? 'Added' : 'Add'}</button>
    </div>`;
  }).join('');
}

function renderAsk() {
  const box = document.getElementById('searchAsk');
  if (!box) return;
  if (!isPaid()) {
    box.innerHTML = `<div class="backup-box"><p class="backup-note">Ask uses the owner's Grok subscription. The rest of the app is open.</p></div>`;
    return;
  }
  const log = askLog();
  const withHits = [...log].reverse().find(m => m.hits && m.hits.length);
  if (withHits) window._askHits = withHits.hits;
  const messages = log.length
    ? log.map(m => `<div class="ask-line ${m.role}"><span class="ask-who">${m.role === 'user' ? 'You' : 'Ask'}</span><p>${escapeHtml(m.content)}</p>${m.hits ? askCards(m.hits) : (m.cards || '')}</div>`).join('')
    : `<div class="backup-box">
        <p class="backup-note"><b>Find a film.</b> You half remember it. Tell me a scene, an actor, or a decade. I will ask until we land on it.</p>
        <p class="backup-note" style="margin-top:6px;"><b>Pick a mood.</b> You want something to watch. Say sci-fi, a quiet western, a funny one. I will ask, then offer titles you do not already have.</p>
      </div>`;
  box.innerHTML = `
    <div id="askThread" class="ask-thread">${messages}</div>
    <div class="search-row" style="margin-top:8px;">
      <input id="askInput" type="text" placeholder="A scene you remember, or a mood..." style="flex:1;" onkeydown="if(event.key==='Enter'){event.preventDefault();sendAsk();}">
      <button type="button" onclick="sendAsk()">Send</button>
    </div>
    <label class="backup-note" style="display:flex; align-items:center; gap:8px; margin-top:8px;">
      <input id="askFromLibrary" type="checkbox" ${localStorage.getItem('askFromLibrary') === '1' ? 'checked' : ''} onchange="localStorage.setItem('askFromLibrary', this.checked ? '1' : '0')">
      Recommend from my library
    </label>
    <div class="backup-actions" style="margin-top:6px;">
      <button type="button" onclick="clearAsk()">Clear chat</button>
    </div>`;
  const thread = document.getElementById('askThread');
  if (thread) thread.scrollIntoView({ block: 'end' });
}

function clearAsk() {
  localStorage.removeItem('askLog');
  renderAsk();
}

async function sendAsk() {
  if (!isPaid()) { showToast('Ask is not available on this account'); return; }
  const input = document.getElementById('askInput');
  const text = input?.value.trim();
  if (!text) return;
  const log = askLog();
  log.push({ role: 'user', content: text });
  saveAsk(log);
  input.value = '';
  renderAsk();
  const thinking = askLog();
  thinking.push({ role: 'assistant', content: 'Looking...' });
  saveAsk(thinking);
  renderAsk();
  try {
    const session = sbSession();
    const fromLibrary = localStorage.getItem('askFromLibrary') === '1';
    const mine = movies.map(m => m.title).filter(Boolean).slice(0, 40);
    const res = await fetch(SUPABASE_URL + '/functions/v1/ask', {
      method: 'POST',
      headers: { ...sbHeaders(!!session), 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: log.map(m => ({ role: m.role, content: m.content })), fromLibrary, library: fromLibrary ? mine : [] })
    });
    const data = await res.json().catch(() => ({}));
    const raw = data.text || data.error || data.message || ('Ask failed (' + res.status + ')');
    const reply = typeof raw === 'string' ? raw : JSON.stringify(raw);
    const titles = [...reply.matchAll(/TITLE:\s*([^\n(]+)(?:\((\d{4})\))?/g)].map(m => ({ title: m[1].trim(), year: m[2] || '' }));
    const found = [];
    const allowMine = localStorage.getItem('askFromLibrary') === '1';
    if (titles.length) {
      for (const t of titles.slice(0, 5)) {
        const hits = await tmdbFetch(`search/movie?query=${encodeURIComponent(t.title)}&year=${t.year || ''}`).then(r => r.json()).catch(() => ({ results: [] }));
        const hit = hits.results?.[0];
        if (!hit) continue;
        const owned = movies.some(x => String(x.tmdbId) === String(hit.id));
        if (!allowMine && owned) continue;
        found.push(hit);
      }
    }
    const cards = found.length ? askCards(found) : '';
    const next = askLog().filter(m => m.content !== 'Looking...');
    next.push({ role: 'assistant', content: reply, cards, hits: found });
    saveAsk(next);
  } catch (err) {
    const next = askLog().filter(m => m.content !== 'Looking...');
    next.push({ role: 'assistant', content: 'Could not reach Ask. Deploy the ask function and set the XAI_KEY secret.' });
    saveAsk(next);
  }
  renderAsk();
}

function addFromAskId(id) {
  const hit = askLog().flatMap(m => m.hits || []).find(m => String(m.id) === String(id));
  if (!hit) return;
  confirmAdd('ask:' + hit.id, () => {
    addFromSearch(hit.id, hit.title, (hit.release_date || '').slice(0, 4), (hit.genre_ids || []).join(','), hit.overview || '', 'movie', hit.poster_path || '', '', false);
  });
  const box = document.querySelector(`[data-ask="${hit.id}"]`);
  if (box) {
    box.classList.add('added-halo');
    const btn = box.querySelector('button');
    if (btn) { btn.textContent = 'Added'; btn.disabled = true; btn.className = 'added-btn'; }
  }
}

function renderSearchPicks() {
  const el = document.getElementById('searchPicks');
  if (!el) return;
  el.innerHTML = `
    <label>Genre
      <select onchange="setGenreSelect(this)">
        <option value="">Any</option>
        ${MAIN_GENRES.map(([name]) => `<option value="${name}" ${searchGenres[0] === name ? 'selected' : ''}>${name}</option>`).join('')}
      </select>
    </label>
    <label>Decade
      <select onchange="setGenreDecade(this.value)">
        <option value="" ${searchDecade ? '' : 'selected'}>Any</option>
        ${DECADES.map(d => `<option value="${d}" ${searchDecade === d ? 'selected' : ''}>${d}</option>`).join('')}
      </select>
    </label>`;
}

function setGenreSelect(select) {
  searchGenres = select.value ? [select.value] : [];
  searchMovies(1);
}

function setGenreDecade(decade) {
  searchDecade = decade;
  searchMovies(1);
}

function renderSearchTab() {
  const el = document.getElementById('search');
  if (!el) return;
  renderGenreChips();
  setSearchSub(localStorage.getItem('searchSub') || 'recs');
}

function render() {
  refreshTopSets();
  renderList('watchlist', m => m.status === 'watchlist');
  renderWatching();
  renderAllTime();
  renderTop10();
  renderDecades();
  renderWorst10();
  renderSeasonal(seasonalPage);
  renderRecommendations(recsPage);
  renderStats();
  renderSettings();
}

function watchingSub() {
  return localStorage.getItem('watchingSub') || 'now';
}

function setWatchingSub(which) {
  localStorage.setItem('watchingSub', which);
  renderWatching();
}

function renderWatching() {
  const el = document.getElementById('watching');
  if (!el) return;
  const sub = watchingSub();
  const status = sub === 'next' ? 'next' : 'watching';
  let list = filtered().filter(m => m.status === status);
  const q = (window._watchingQuery || '').toLowerCase();
  if (q) list = list.filter(m => (m.title || '').toLowerCase().includes(q));
  list = sortWatchlist(list);
  const view = getViewMode('watching');
  const empty = sub === 'next'
    ? 'Nothing next. Move a title here when it is the one you will start.'
    : 'Nothing in progress. Move a title here when you start it.';
  el.innerHTML = `
    ${tabHead(`<span class="tab-count">${list.length} ${sub === 'next' ? 'next' : 'now'}</span>`, 'watching')}
    <div class="search-sub">
      <button type="button" class="sub-tab${sub === 'next' ? ' on' : ''}" onclick="setWatchingSub('next')">Up Next</button>
      <button type="button" class="sub-tab${sub === 'now' ? ' on' : ''}" onclick="setWatchingSub('now')">Now</button>
    </div>
    <div class="watch-main">
      ${leanOn() ? '' : `<input id="watchingQuery" type="text" inputmode="search" autocomplete="off" placeholder="Search" value="${escapeHtml(window._watchingQuery || '')}" oninput="setWatchingQuery(this.value)" style="width:100%; margin-bottom:8px; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:10px; border-radius:8px;">`}
      <div class="sort-chips">
        <button type="button" class="${watchSort() === 'recent' ? 'on' : ''}" onclick="setWatchSort('recent')">Recent</button>
        <button type="button" class="${watchSort() === 'oldest' ? 'on' : ''}" onclick="setWatchSort('oldest')">Oldest</button>
        <button type="button" class="${watchSort() === 'title' ? 'on' : ''}" onclick="setWatchSort('title')">Title</button>
      </div>
      <div class="list-container ${view}">
        ${list.length ? list.map(m => renderItem(m, view)).join('') : `<div class="empty">${empty}</div>`}
      </div>
    </div>`;
}

function decadeFolder(year) {
  const y = Number(year);
  if (!y) return '';
  return (Math.floor(y / 10) * 10) + 's';
}

function movieFolders(m) {
  if (!Array.isArray(m.folders)) m.folders = m.folder ? [m.folder] : [];
  const decade = decadeFolder(m.year);
  if (decade && m.folders.length === 0) m.folders.push(decade);
  return m.folders;
}

function inFolder(m, name) {
  return movieFolders(m).includes(name);
}

function toggleFolder(id, name) {
  const m = movies.find(x => x.id === id);
  if (!m || !name) return;
  const list = movieFolders(m);
  const i = list.indexOf(name);
  if (i >= 0) list.splice(i, 1);
  else list.push(name);
  m.folder = list[0] || '';
  if (name && !customFolders.includes(name)) customFolders.push(name);
  saveFolders();
  save();
  assignFolder(id);
  render();
}

function removeFromThisFolder(id, name) {
  const m = movies.find(x => x.id === id);
  if (!m || !name) return;
  const list = movieFolders(m);
  m.folders = list.filter(f => f !== name);
  m.folder = m.folders[0] || '';
  save();
  render();
  showToast('Removed from folder');
}

function ensureFolder(name) {
  if (!name) return;
  if (!customFolders.includes(name)) {
    customFolders.push(name);
    localStorage.setItem('customFolders', JSON.stringify(customFolders));
  }
}
function watchSort() {
  return localStorage.getItem('watchSort') || 'recent';
}

function setWatchSort(mode) {
  localStorage.setItem('watchSort', mode);
  if (mode === 'longest' || mode === 'shortest') backfillRuntime();
  renderList('watchlist', m => m.status === 'watchlist');
}

function watchedSort() {
  return localStorage.getItem('watchedSort') || 'best';
}

function setWatchedSort(mode) {
  localStorage.setItem('watchedSort', mode);
  if (mode === 'longest' || mode === 'shortest') backfillRuntime();
  renderAllTime();
}

async function backfillRuntime() {
  const apiKey = tmdbKey();
  if (!apiKey) { showToast('Need a TMDB key for runtime'); return; }
  const missing = movies.filter(m => !m.runtime && m.tmdbId);
  if (!missing.length) return;
  showToast('Loading runtimes…');
  for (const m of missing.slice(0, 40)) {
    try {
      const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
      const det = await tmdbFetch(`${endpoint}/${m.tmdbId}`).then(r => r.json());
      if (det.runtime) m.runtime = det.runtime;
      else if (det.episode_run_time && det.episode_run_time[0]) m.runtime = det.episode_run_time[0];
    } catch {}
  }
  save();
  render();
  showToast('Runtimes loaded');
}
function sortByMode(list, mode) {
  const stamp = m => Date.parse(m.added || '') || m.addedAt || 0;
  const copy = [...list];
  if (mode === 'title') return copy.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  if (mode === 'oldest') return copy.sort((a, b) => stamp(a) - stamp(b));
  if (mode === 'longest') return copy.sort((a, b) => (b.runtime || 0) - (a.runtime || 0));
  if (mode === 'shortest') return copy.sort((a, b) => (a.runtime || 9999) - (b.runtime || 9999));
  if (mode === 'year') return copy.sort((a, b) => (b.year || 0) - (a.year || 0));
  if (mode === 'least') return copy.sort((a, b) => (a.rating ?? 101) - (b.rating ?? 101));
  if (mode === 'best') return copy.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  return copy.sort((a, b) => stamp(b) - stamp(a));
}

function sortWatchlist(list) {
  return sortByMode(list, watchSort());
}

function renderList(tabId, filter) {
  const el = document.getElementById(tabId);
  let list = filtered().filter(filter);
  if (tabId === 'watchlist') list = sortWatchlist(list);
  else list = list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if (tabId === 'watchlist') {
    if (watchlistFilters.genres.length) list = list.filter(m => watchlistFilters.genres.every(g => (m.genre || '').split(',').map(x => x.trim()).includes(g)));
    if (watchlistFilters.folder) list = list.filter(m => inFolder(m, watchlistFilters.folder));
    if (watchlistFilters.folder && watchlistFilters.narrow) {
      const n = watchlistFilters.narrow.toLowerCase();
      list = list.filter(m => [m.title, m.genre, m.director, m.cast, m.series].filter(Boolean).join(' ').toLowerCase().includes(n));
    }
    if (watchlistFilters.narrowGenre) list = list.filter(m => (m.genre || '').toLowerCase().includes(watchlistFilters.narrowGenre.toLowerCase()));
  }
  const view = getViewMode(tabId);
  
  let html = tabHead(`<span class="tab-count">${list.length} total</span>`, tabId);
  if (tabId === 'watchlist') {
    const q = (window._watchQuery || '').toLowerCase();
    if (q) list = list.filter(m => (m.title || '').toLowerCase().includes(q));
    html += `<div class="watch-main">
        ${leanOn() ? '' : `<input id="watchQuery" type="text" inputmode="search" autocomplete="off" placeholder="Search watchlist" value="${escapeHtml(window._watchQuery || '')}" oninput="setWatchQuery(this.value)" style="width:100%; margin-bottom:8px; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:10px; border-radius:8px;">`}
        ${leanOn() ? '' : folderBarHtml('watchlist')}
        ${leanOn() ? '' : watchlistFilterBar()}
        <div class="sort-chips">
          <button type="button" class="${watchSort() === 'recent' ? 'on' : ''}" onclick="setWatchSort('recent')">Recent</button>
          <button type="button" class="${watchSort() === 'oldest' ? 'on' : ''}" onclick="setWatchSort('oldest')">Oldest</button>
          <button type="button" class="${watchSort() === 'title' ? 'on' : ''}" onclick="setWatchSort('title')">Title</button>
          ${leanOn() ? '' : `<button type="button" class="${watchSort() === 'year' ? 'on' : ''}" onclick="setWatchSort('year')">Year</button>
          <button type="button" class="${watchSort() === 'longest' ? 'on' : ''}" onclick="setWatchSort('longest')">Longest</button>
          <button type="button" class="${watchSort() === 'shortest' ? 'on' : ''}" onclick="setWatchSort('shortest')">Shortest</button>`}
        </div>
        ${!leanOn() && watchlistFilters.folder ? decadeNarrowHtml() : ''}
        <div id="${tabId}List" class="list-container ${view}">`;
    html += list.length ? list.map(m => renderItem(m, view)).join('') : '<div class="empty">Nothing here yet.</div>';
    html += `</div></div>`;
    el.innerHTML = html;
    return;
  }
  html += `<div class="list-container ${view}">`;

  if (tabId === 'watching') {
    const q = (window._watchingQuery || '').toLowerCase();
    if (q) list = list.filter(m => (m.title || '').toLowerCase().includes(q));
    html = tabHead(`<span class="tab-count">${list.length} watching</span>`, tabId);
    html += `<div class="watch-main">
      ${leanOn() ? '' : `<input id="watchingQuery" type="text" placeholder="Search watching" value="${escapeHtml(window._watchingQuery || '')}" oninput="window._watchingQuery=this.value; renderList('watching', m => m.status === 'watching')" style="width:100%; margin-bottom:8px; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:10px; border-radius:8px;">`}
      ${leanOn() ? '' : folderBarHtml('watching')}
      <div class="sort-chips">
        <button type="button" class="${watchSort() === 'recent' ? 'on' : ''}" onclick="setWatchSort('recent')">Recent</button>
        <button type="button" class="${watchSort() === 'oldest' ? 'on' : ''}" onclick="setWatchSort('oldest')">Oldest</button>
        <button type="button" class="${watchSort() === 'title' ? 'on' : ''}" onclick="setWatchSort('title')">Title</button>
        ${leanOn() ? '' : `<button type="button" class="${watchSort() === 'year' ? 'on' : ''}" onclick="setWatchSort('year')">Year</button>`}
      </div>
      <div id="${tabId}List" class="list-container ${view}">`;
    html += list.length ? list.map(m => renderItem(m, view)).join('') : '<div class="empty">Nothing here yet.</div>';
    html += `</div></div>`;
    el.innerHTML = html;
    return;
  }

  if (list.length === 0) {
    html += '<div class="empty">Nothing here yet.</div>';
  } else {
    html += list.map(m => renderItem(m, view)).join('');
  }
  html += '</div>';
  el.innerHTML = html;
}

let watchlistFilters = { genres: [], folder: '', narrow: '', narrowGenre: '' };
let watchedFilters = { folder: '' };
let customFolders = JSON.parse(localStorage.getItem('customFolders') || '[]');

function decadeNarrowHtml() {
  const inFolderList = movies.filter(m => m.status === 'watchlist' && inFolder(m, watchlistFilters.folder));
  const genres = [...new Set(inFolderList.flatMap(m => (m.genre || '').split(',').map(g => g.trim()).filter(Boolean)))].sort();
  return `<div class="narrow-row">
    <input id="narrowQuery" type="text" placeholder="Genre, actor, series, director" value="${escapeHtml(watchlistFilters.narrow || '')}" oninput="setNarrowQuery(this.value)" style="width:100%; margin-bottom:6px; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:8px; border-radius:8px;">
    <div class="sort-chips">${genres.map(g => `<button type="button" class="genre-chip${watchlistFilters.narrowGenre === g ? ' on' : ''}" onclick="watchlistFilters.narrowGenre = watchlistFilters.narrowGenre === '${escapeHtml(g)}' ? '' : '${escapeHtml(g)}'; renderList('watchlist', m => m.status === 'watchlist')">${escapeHtml(g)}</button>`).join('')}</div>
  </div>`;
}

function addWatchlistFilter(genre) {
  if (!watchlistFilters.genres.includes(genre)) watchlistFilters.genres.push(genre);
  renderList('watchlist', m => m.status === 'watchlist');
}
function removeWatchlistFilter(genre) {
  watchlistFilters.genres = watchlistFilters.genres.filter(g => g !== genre);
  renderList('watchlist', m => m.status === 'watchlist');
}
function watchlistFilterBar() {
  const allGenres = [...new Set(movies.filter(m => m.status === 'watchlist').flatMap(m => (m.genre || '').split(',').map(g => g.trim()).filter(Boolean)))].sort();
  const active = watchlistFilters.genres.map(g => `<span class="filter-chip" onclick="removeWatchlistFilter('${escapeHtml(g)}')">${escapeHtml(g)} ×</span>`).join('');
  const available = allGenres.filter(g => !watchlistFilters.genres.includes(g));
  return `<div class="free-filters">
    <button type="button" class="folder-add" onclick="document.getElementById('watchlistAdd').classList.toggle('hide')">+ Filter</button>
    <div id="watchlistAdd" class="hide">
      ${available.map(g => `<button type="button" class="folder-item" onclick="addWatchlistFilter('${escapeHtml(g)}')">${escapeHtml(g)}</button>`).join('')}
    </div>
    <div>${active}</div>
  </div>`;
}
function filterTab(tabId) {
  refreshTopSets();
  const query = document.getElementById(tabId + 'Search').value.toLowerCase().trim();
  const genres = tabId === 'watchlist' ? watchlistFilters.genres : [];
  const listEl = document.getElementById(tabId + 'List');
  const view = getViewMode(tabId);
  let list = filtered();
  if (tabId === 'watchlist') list = list.filter(m => m.status === 'watchlist');
  else if (tabId === 'watching') list = list.filter(m => m.status === 'watching');
  else if (tabId === 'alltime') list = list.filter(m => m.status === 'watched');
  list = list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if (genres.length) list = list.filter(m => genres.some(g => (m.genre || '').split(',').map(x => x.trim()).includes(g)));

  const filteredList = query 
    ? list.filter(m => m.title.toLowerCase().includes(query) || (m.genre && m.genre.toLowerCase().includes(query)))
    : list;

  listEl.className = `list-container ${view}`;
  listEl.innerHTML = filteredList.length
    ? filteredList.map(m => renderItem(m, view)).join('')
    : '<div class="empty">No matches.</div>';
}

function movieCard(m, rank) {
  const poster = m.poster
    ? `<img src="https://image.tmdb.org/t/p/w92${m.poster}" style="width:42px; height:63px; border-radius:4px; object-fit:cover; margin-right:10px; flex-shrink:0;">`
    : '<div style="width:42px; height:63px; background:#222; border-radius:4px; margin-right:10px; flex-shrink:0;"></div>';
  const rating = m.rating != null ? `<span class="rating">${m.rating}%</span>` : '';
  const origin = m.origin 
    ? (m.origin === 'theatrical' 
        ? '<span style="background:#d4af37; color:#a89880; padding:1px 6px; border-radius:8px; font-size:0.65rem; margin-left:6px; font-weight:600;">Theatrical</span>'
        : '<span style="background:#4b5563; color:#a89880; padding:1px 6px; border-radius:8px; font-size:0.65rem; margin-left:6px;">Streaming</span>')
    : '';
  return `
    <div class="card" style="cursor:pointer;" onclick="showDetails('${m.id}')">
      <div class="movie-item">
        ${poster}
        <div class="movie-info">
          <div class="title">${rank ? rank + '. ' : ''}${escapeHtml(m.title)}${origin}</div>
          <div class="meta">${(m.year || '') + languageLabel(m)} ${m.genre ? '· ' + m.genre : ''}</div>
        </div>
        ${rating}
      </div>
      <div class="item-actions" onclick="event.stopPropagation()">${libraryButtons(m, rank)}</div>
    </div>
  `;
}

function showSearchDetails(tmdbId, mediaType) {
  const apiKey = tmdbKey();
  if (!apiKey) return alert('Add your TMDB key first.');
  const endpoint = mediaType === 'tv' ? 'tv' : 'movie';
  Promise.all([
    tmdbFetch(`${endpoint}/${tmdbId}&language=en-US&append_to_response=credits,release_dates,videos`).then(r => r.json()),
    tmdbFetch(`${endpoint}/${tmdbId}/watch/providers`).then(r => r.json())
  ]).then(([details, providers]) => {
    if (!details || details.success === false) { alert('Could not load details.'); return; }
    const tempId = 'search-' + tmdbId;
    const existing = movies.find(x => x.tmdbId === Number(tmdbId) && (x.mediaType || 'movie') === endpoint);
    if (existing) { showDetails(existing.id); return; }
    const temp = { id: tempId, tmdbId: Number(tmdbId), mediaType: endpoint, title: details.title || details.name, poster: details.poster_path, status: 'search' };
    movies.push(temp);
    showDetails(tempId);
    setTimeout(() => { movies = movies.filter(x => x.id !== tempId); }, 0);
  }).catch(() => alert('Could not load details.'));
}

function showDetails(id) {
  const m = movies.find(x => x.id === id);
  if (!m || !m.tmdbId) {
    alert('No details available for this entry.');
    return;
  }
  const apiKey = tmdbKey();
  if (!apiKey) {
    alert('Add your TMDB API key first.');
    return;
  }
  refreshTopSets();
  const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
  
  Promise.all([
    tmdbFetch(`${endpoint}/${m.tmdbId}&language=en-US&append_to_response=credits,release_dates,videos,recommendations,similar`).then(r => r.json()),
    tmdbFetch(`${endpoint}/${m.tmdbId}/watch/providers`).then(r => r.json())
  ]).then(async ([details, providers]) => {
    let collectionParts = [];
    if (endpoint === 'movie' && details.belongs_to_collection?.id) {
      const col = await tmdbFetch(`collection/${details.belongs_to_collection.id}&language=en-US`).then(r => r.json()).catch(() => ({}));
      collectionParts = col.parts || [];
    }
    const overview = details.overview || 'No description available.';
    const releaseDate = details.release_date || details.first_air_date || '—';
    const usProviders = providers.results?.US || {};
    const flatrate = usProviders.flatrate || [];
    const free = [...(usProviders.free || []), ...(usProviders.ads || [])];
    const rent = usProviders.rent || [];
    const buy = usProviders.buy || [];

    // Credits
    const cast = (details.credits?.cast || []).slice(0, 8).map(c => c.name).join(', ') || '—';
    const directors = (details.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name).join(', ') || '—';
    const writers = (details.credits?.crew || []).filter(c => ['Writer', 'Screenplay', 'Story'].includes(c.job)).map(c => c.name).filter((v, i, a) => a.indexOf(v) === i).slice(0, 5).join(', ') || '—';
    const producers = (details.credits?.crew || []).filter(c => c.job === 'Producer').slice(0, 5).map(c => c.name).join(', ') || '—';

    const videos = (details.videos?.results || []).filter(v => v.site === 'YouTube');
    const trailer = videos.find(v => v.type === 'Trailer' && v.official) || videos.find(v => v.type === 'Trailer') || videos.find(v => v.type === 'Teaser') || videos[0];
    const trailerLink = trailer ? `<a class="trailer-link" href="https://www.youtube.com/watch?v=${trailer.key}" target="_blank" rel="noopener">▶ ${escapeHtml(trailer.name || 'Trailer')}</a>` : '';

    let originBadge = '';
    if (endpoint === 'movie' && details.release_dates?.results) {
      const us = details.release_dates.results.find(r => r.iso_3166_1 === 'US');
      if (us && us.release_dates.some(d => d.type === 3)) originBadge = '<span style="background:#d4af37; color:#a89880; padding:3px 8px; border-radius:12px; font-size:0.75rem; font-weight:600; margin-right:6px;">Theatrical</span>';
    }
    if (!originBadge) originBadge = '<span style="background:#4b5563; color:#a89880; padding:3px 8px; border-radius:12px; font-size:0.75rem; margin-right:6px;">Streaming</span>';

    // Included services as colored bubbles
    const colorMap = {
      'netflix': '#E50914',
      'prime video': '#00A8E1',
      'amazon': '#00A8E1',
      'disney': '#113CCF',
      'max': '#6B2C91',
      'hbo': '#6B2C91',
      'hulu': '#1CE783',
      'apple': '#000000',
      'paramount': '#0064FF',
      'peacock': '#7B2D8E',
      'roku': '#B565D8',
      'youtube': '#FF0000',
      'tubi': '#FA382F',
      'pluto': '#333333',
      'freevee': '#232F3E',
      'crunchyroll': '#F47521',
      'starz': '#0033A0',
      'showtime': '#B22222',
      'amc': '#8B0000',
      'fubo': '#FF6B00',
      'philo': '#00C853'
    };
    const textColorMap = { 'hulu': '#000', 'apple': '#fff' };
    // Deduplicate and prefer base plans
    const seen = new Set();
    const uniqueProviders = [];
    [...free, ...flatrate].forEach(p => {
      let name = p.provider_name;
      // Normalize to base plan
      if (name.toLowerCase().includes('paramount')) name = 'Paramount+';
      else if (name.toLowerCase().includes('peacock')) name = 'Peacock';
      else if (name.toLowerCase().includes('roku')) name = 'Roku';
      else if (name.toLowerCase().includes('max') || name.toLowerCase().includes('hbo')) name = 'Max';
      else if (name.toLowerCase().includes('prime')) name = 'Prime Video';
      else if (name.toLowerCase().includes('disney')) name = 'Disney+';
      else if (name.toLowerCase().includes('hulu')) name = 'Hulu';
      else if (name.toLowerCase().includes('netflix')) name = 'Netflix';
      else if (name.toLowerCase().includes('apple')) name = 'Apple TV+';
      
      const key = name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        uniqueProviders.push({ ...p, provider_name: name });
      }
    });

    const serviceLinks = {
      'prime video': ['Included with an Amazon Prime or Prime Video subscription.', 'https://www.primevideo.com'],
      'max': ['Included with a Max subscription.', 'https://www.max.com'],
      'netflix': ['Included with a Netflix subscription.', 'https://www.netflix.com'],
      'disney+': ['Included with a Disney+ subscription.', 'https://www.disneyplus.com'],
      'hulu': ['Included with a Hulu subscription.', 'https://www.hulu.com'],
      'peacock': ['Included with a Peacock subscription.', 'https://www.peacocktv.com'],
      'paramount+': ['Included with a Paramount+ subscription.', 'https://www.paramountplus.com'],
      'apple tv+': ['Included with an Apple TV+ subscription.', 'https://tv.apple.com'],
      'roku': ['Available on Roku Channel.', 'https://therokuchannel.roku.com']
    };
    let includedBubbles = '';
    uniqueProviders.forEach(p => {
      const name = p.provider_name.toLowerCase();
      let color = '#16a34a';
      let textColor = '#fff';
      for (const key in colorMap) {
        if (name.includes(key)) { color = colorMap[key]; textColor = textColorMap[key] || '#fff'; break; }
      }
      const info = serviceLinks[name] || [`Included with a ${p.provider_name} subscription.`, ''];
      includedBubbles += `<button type="button" class="svc-bubble" style="background:${color}; color:${textColor};" onclick="showServiceInfo(this, '${escapeHtml(info[0]).replace(/'/g, "\\'")}', '${info[1]}')">${escapeHtml(p.provider_name)}</button>`;
    });
    const includedSection = includedBubbles ? `<div style="margin-bottom:10px; display:flex; flex-wrap:wrap; align-items:center; gap:4px;"><span style="color:#a89880; font-size:0.75rem; margin-right:4px;">With subscription:</span>${includedBubbles}</div><div id="svcInfo" class="svc-info" hidden></div>` : '';

    const extraItems = [];
    const seenExtra = new Set([String(m.tmdbId)]);
    const yearOf = p => String(p.release_date || p.first_air_date || '').slice(0, 4);
    const episodeNum = (title) => {
      const hit = String(title || '').match(/episode\s+([ivxlcdm]+|\d+)/i);
      if (!hit) return null;
      const raw = hit[1].toUpperCase();
      if (/^\d+$/.test(raw)) return Number(raw);
      const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
      let n = 0;
      for (let i = 0; i < raw.length; i++) {
        const a = map[raw[i]] || 0;
        const b = map[raw[i + 1]] || 0;
        n += a < b ? -a : a;
      }
      return n || null;
    };
    const mineEp = episodeNum(m.title);
    collectionParts.forEach(p => {
      if (seenExtra.has(String(p.id))) return;
      seenExtra.add(String(p.id));
      const y = Number(yearOf(p));
      const theirEp = episodeNum(p.title || p.name);
      let label = 'Series';
      if (mineEp && theirEp) label = theirEp < mineEp ? 'Prequel' : theirEp > mineEp ? 'Sequel' : 'Same series';
      else if (m.year && y) label = y < m.year ? 'Prequel' : y > m.year ? 'Sequel' : 'Same series';
      extraItems.push({ id: p.id, title: p.title || p.name, year: yearOf(p), overview: p.overview || '', poster: p.poster_path || '', type: 'movie', label, genres: (p.genre_ids || []).join(',') });
    });
    (details.recommendations?.results || []).slice(0, 8).forEach(p => {
      if (seenExtra.has(String(p.id))) return;
      seenExtra.add(String(p.id));
      extraItems.push({ id: p.id, title: p.title || p.name, year: yearOf(p), overview: p.overview || '', poster: p.poster_path || '', type: p.media_type === 'tv' || endpoint === 'tv' ? 'tv' : 'movie', label: 'Related', genres: (p.genre_ids || []).join(',') });
    });
    (details.similar?.results || []).slice(0, 6).forEach(p => {
      if (seenExtra.has(String(p.id))) return;
      seenExtra.add(String(p.id));
      extraItems.push({ id: p.id, title: p.title || p.name, year: yearOf(p), overview: p.overview || '', poster: p.poster_path || '', type: p.media_type === 'tv' || endpoint === 'tv' ? 'tv' : 'movie', label: 'Similar', genres: (p.genre_ids || []).join(',') });
    });
    window._extraMedia = extraItems;
    const extraHtml = extraItems.length ? extraItems.map((p, i) => {
      const inLib = movies.some(x => String(x.tmdbId) === String(p.id) && (x.mediaType || 'movie') === p.type);
      const poster = p.poster ? `<img src="https://image.tmdb.org/t/p/w92${p.poster}" alt="" style="width:40px; height:60px; object-fit:cover; border-radius:4px;">` : '<div style="width:40px; height:60px; background:#222; border-radius:4px;"></div>';
      const btn = inLib
        ? `<span style="color:#16a34a; font-size:0.75rem;">Added</span>`
        : `<button type="button" onclick="event.stopPropagation(); addExtraMedia(${i}, this)">Add</button>`;
      return `<div class="extra-row" onclick="openExtraMedia(${i})">${poster}<div class="extra-info"><div class="title">${escapeHtml(p.title)}</div><div class="meta">${p.year || '—'} · ${p.label}${p.type === 'tv' ? ' · TV' : ''}</div></div>${btn}</div>`;
    }).join('') : '<p class="backup-note">No sequels, prequels, or related titles found.</p>';

    const makeList = (arr) => arr.length ? arr.map(p => `<div style="font-size:0.8rem; margin:2px 0;">${escapeHtml(p.provider_name)}</div>`).join('') : '<div style="color:#a89880; font-size:0.75rem;">—</div>';

    const modal = document.createElement('div');
    modal.className = 'sheet';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
    const posterBlock = m.poster
      ? `<img src="https://image.tmdb.org/t/p/w342${m.poster}" alt="" style="width:92px; height:138px; object-fit:cover; border-radius:6px; flex-shrink:0;">`
      : '<div style="width:92px; height:138px; background:#222; border-radius:6px; flex-shrink:0;"></div>';

    modal.innerHTML = `
      <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:380px; width:100%; padding:14px; max-height:85vh; overflow-y:auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h3 style="font-size:1rem;">${escapeHtml(m.title)}</h3>
          <button type="button" onclick="this.closest('.sheet').remove()" style="background:none; border:none; color:#a89880; font-size:1.4rem; cursor:pointer;">×</button>
        </div>
        <div class="detail-pages" style="display:flex; gap:8px; margin-bottom:10px;">
          <button type="button" class="on" onclick="detailPage(this, 1)">About</button>
          <button type="button" onclick="detailPage(this, 2)">Where to watch</button>
          <button type="button" onclick="detailPage(this, 3)">Extra media</button>
        </div>
        <div class="detail-page" data-page="1">
          <div style="display:flex; gap:10px; margin-bottom:10px;">
            ${posterBlock}
            <div style="flex:1;">
              <div style="margin-bottom:6px;">${originBadge}${trailerLink}</div>
            </div>
          </div>
          <p style="color:#a89880; font-size:0.85rem; line-height:1.4; margin-bottom:10px;">${escapeHtml(overview)}</p>
          <div style="font-size:0.75rem; color:#a89880; margin-bottom:10px;">
            <div>${releaseDate} · ${escapeHtml(directors)}</div>
            <div>${escapeHtml(cast)}</div>
          </div>
          <div style="border-top:1px solid #2e2820; padding-top:10px;">
            <div class="item-actions" style="margin-bottom:8px;">
              <button onclick="editRating('${m.id}')">${m.rating != null ? 'Re-rate' : 'Rate'}</button>
              <button onclick="remindMovie('${m.id}')">Remind me</button>
              <button onclick="toggleFavorite('${m.id}')">${m.favorite ? 'Unfav' : 'Fav'}</button>
              ${m.status === 'watched' && m.rating != null ? topActions(m) : ''}
              <button onclick="deleteMovie('${m.id}')" class="del">Delete</button>
            </div>
            <textarea id="commentInput" placeholder="Note..." style="width:100%; min-height:40px; background:var(--surface); color:#a89880; border:1px solid #2e2820; border-radius:6px; padding:6px; font-size:0.8rem;">${escapeHtml(m.notes || '')}</textarea>
            <button onclick="saveComment('${m.id}')" style="margin-top:4px; font-size:0.75rem;">Save</button>
          </div>
        </div>
        <div class="detail-page" data-page="2" hidden>
          ${includedSection || '<p class="backup-note">No subscription places found.</p>'}
          <div style="margin-top:10px;">${makeList([...free, ...flatrate, ...rent, ...buy])}</div>
        </div>
        <div class="detail-page" data-page="3" hidden>
          ${extraHtml}
        </div>
      </div>
    `;
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    document.body.appendChild(modal);
  }).catch(() => alert('Could not load details.'));
}

function openExtraMedia(i) {
  const p = (window._extraMedia || [])[i];
  if (!p) return;
  const inLib = movies.some(x => String(x.tmdbId) === String(p.id) && (x.mediaType || 'movie') === p.type);
  const poster = p.poster
    ? `<img src="https://image.tmdb.org/t/p/w342${p.poster}" alt="" class="poster">`
    : '<div class="poster poster-placeholder"></div>';
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:1000; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div class="poster-card" style="max-width:220px; width:100%;">
      ${poster}
      <div class="poster-title">${escapeHtml(p.title)}</div>
      <div class="poster-meta">${p.year || '—'} · ${p.label}${p.type === 'tv' ? ' · TV' : ''}</div>
      <div class="poster-actions" onclick="event.stopPropagation()">
        ${inLib ? '<button type="button" disabled>Added</button>' : `<button type="button" onclick="addExtraMedia(${i}, this)">Add</button>`}
        <button type="button" onclick="this.closest('.sheet').remove()">Close</button>
      </div>
    </div>`;
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
}

function addExtraMedia(i, btn) {
  const p = (window._extraMedia || [])[i];
  if (!p) return;
  addFromSearch(p.id, p.title, p.year, p.genres, p.overview, p.type, p.poster, '', false);
  if (btn) { btn.textContent = 'Added'; btn.disabled = true; }
}

function detailPage(btn, page) {
  const sheet = btn.closest('.sheet');
  if (!sheet) return;
  sheet.querySelectorAll('.detail-pages button').forEach(b => b.classList.toggle('on', b === btn));
  sheet.querySelectorAll('.detail-page').forEach(p => { p.hidden = p.dataset.page !== String(page); });
}

function showServiceInfo(btn, text, url) {
  const box = btn.closest('.sheet')?.querySelector('#svcInfo');
  if (!box) return;
  box.hidden = false;
  box.innerHTML = url
    ? `${escapeHtml(text)} <a href="${url}" target="_blank" rel="noopener">Open ${escapeHtml(btn.textContent)}</a>`
    : escapeHtml(text);
}

function saveComment(id) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  const input = document.getElementById('commentInput');
  if (input) m.notes = input.value.trim();
  save();
  alert('Comment saved.');
  document.querySelector('div[style*="position:fixed"]')?.remove();
  render();
}

function watchedListHtml(list, view) {
  if (!list.length) return '<div class="empty">Nothing here yet.</div>';
  return list.map(m => renderItem(m, view)).join('');
}

function currentWatchedList() {
  let list = filtered().filter(m => m.status === 'watched');
  const sortBy = watchedSort();
  if (sortBy === 'favorites') list = sortByMode(list.filter(m => m.favorite), 'best');
  else list = sortByMode(list, sortBy === 'rating' ? 'best' : sortBy);
  if (watchedFilters.folder) list = list.filter(m => inFolder(m, watchedFilters.folder));
  if (window._watchedQuery) {
    const q = window._watchedQuery.toLowerCase();
    list = list.filter(m => [m.title, m.genre, m.director, m.cast, m.series].filter(Boolean).join(' ').toLowerCase().includes(q));
  }
  return list;
}

function paintWatchedList() {
  const box = document.getElementById('alltimeList');
  if (!box) return;
  box.innerHTML = watchedListHtml(currentWatchedList(), getViewMode('alltime'));
}

function renderAllTime() {
  refreshTopSets();
  const el = document.getElementById('alltime');
  const base = filtered().filter(m => m.status === 'watched');
  const rated = base.filter(m => m.rating != null);
  const avg = rated.length ? Math.round(rated.reduce((s, m) => s + m.rating, 0) / rated.length) : null;
  const favs = base.filter(m => m.favorite).length;
  const view = getViewMode('alltime');
  const sortBy = watchedSort();
  const list = currentWatchedList();

  let html = tabHead(`<span class="tab-count">${list.length} watched${avg != null ? ' · avg ' + avg + '%' : ''}${favs ? ' · ' + favs + ' favorites' : ''}</span>`, 'alltime');
  html += `<div class="watch-main">
    ${leanOn() ? '' : `<input id="watchedQuery" type="text" inputmode="search" autocomplete="off" placeholder="Search watched" value="${escapeHtml(window._watchedQuery || '')}" oninput="setWatchedQuery(this.value)" style="width:100%; margin-bottom:8px; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:10px; border-radius:8px;">`}
    ${folderBarHtml('watched')}
    <div class="sort-grid">
      <button type="button" class="genre-chip${sortBy === 'best' || sortBy === 'rating' ? ' on' : ''}" onclick="setWatchedSort('best')">Best</button>
      <button type="button" class="genre-chip${sortBy === 'least' ? ' on' : ''}" onclick="setWatchedSort('least')">Least</button>
      <button type="button" class="genre-chip${sortBy === 'recent' ? ' on' : ''}" onclick="setWatchedSort('recent')">Recent</button>
      <button type="button" class="genre-chip${sortBy === 'oldest' ? ' on' : ''}" onclick="setWatchedSort('oldest')">Oldest</button>
      <button type="button" class="genre-chip${sortBy === 'title' ? ' on' : ''}" onclick="setWatchedSort('title')">Title</button>
      ${leanOn() ? '' : `<button type="button" class="genre-chip${sortBy === 'year' ? ' on' : ''}" onclick="setWatchedSort('year')">Year</button>
      <button type="button" class="genre-chip${sortBy === 'longest' ? ' on' : ''}" onclick="setWatchedSort('longest')">Longest</button>
      <button type="button" class="genre-chip${sortBy === 'shortest' ? ' on' : ''}" onclick="setWatchedSort('shortest')">Shortest</button>`}
    </div>
  </div><div id="alltimeList" class="list-container ${view}">${watchedListHtml(list, view)}</div>`;
  el.innerHTML = html;
}

function lookupSeries() {
  const q = (document.getElementById('seriesQuery')?.value || '').trim();
  window._seriesQuery = q;
  const el = document.getElementById('alltimeList');
  if (!el) return;
  if (!q) { renderAllTime(); return; }
  const watched = filtered().filter(m => m.status === 'watched');
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const local = watched.filter(m => words.every(w => (m.title || '').toLowerCase().includes(w)));
  const apiKey = tmdbKey();
  const finish = ids => {
    const extra = ids ? watched.filter(m => ids.has(m.tmdbId) && !local.some(x => x.id === m.id)) : [];
    const found = [...local, ...extra].sort((a, b) => (b.rating || 0) - (a.rating || 0) || (a.title || '').localeCompare(b.title || ''));
    const view = getViewMode('alltime');
    el.className = `list-container ${view}`;
    el.innerHTML = found.length
      ? `<div class="section-divider">${found.length} ranked for “${escapeHtml(q)}”</div>` + found.map((m, i) => renderItem(m, view, i + 1)).join('')
      : `<div class="empty">None of your watched movies match “${escapeHtml(q)}”.</div>`;
  };
  if (!apiKey) { finish(null); return; }
  tmdbFetch(`search/movie&query=${encodeURIComponent(q)}&language=en-US`)
    .then(r => r.json())
    .then(data => {
      const hit = (data.results || [])[0];
      if (!hit) { finish(null); return; }
      return tmdbFetch(`movie/${hit.id}`).then(r => r.json());
    })
    .then(details => {
      const cid = details && details.belongs_to_collection && details.belongs_to_collection.id;
      if (!cid) { finish(null); return; }
      return tmdbFetch(`collection/${cid}`).then(r => r.json());
    })
    .then(col => finish(col && col.parts ? new Set(col.parts.map(p => p.id)) : null))
    .catch(() => finish(null));
}

function toggleFavorite(id) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  m.favorite = !m.favorite;
  save();
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  render();
}

function toggleFavoriteFilter() {
  window.showFavoritesOnly = !window.showFavoritesOnly;
  renderAllTime();
}

function setYouSub(which) {
  localStorage.setItem('youSub', which);
  document.querySelectorAll('#you .sub-tab').forEach(b => b.classList.toggle('on', b.dataset.sub === which));
  ['top10', 'decades', 'worst', 'stats'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.hidden = id !== which;
  });
  if (which === 'decades') renderDecades();
  else if (which === 'worst') renderWorst10();
  else if (which === 'stats') renderStats();
  else renderTop10();
}

function renderTop10() {
  const el = document.getElementById('top10');
  const allTime = buildTop(filtered(), 'pinAllTime');
  const view = getViewMode('top10');
  
  let html = tabHead('<h3>Top 10</h3>', 'top10');
  if (allTime.length === 0) {
    html += '<div class="empty">Rate some first.</div>';
  } else if (view === 'large') {
    const first = allTime[0];
    const rest = allTime.slice(1);
    html += `<div class="top10-pedestal">${renderItem(first, 'large', 1, rankArrows(first.id, 0, allTime.length, 'top'))}</div>`;
    if (rest.length) {
      html += `<div class="list-container large top10-rest" style="margin-top:16px;">` + rest.map((m, i) => renderItem(m, 'large', i + 2, rankArrows(m.id, i + 1, allTime.length, 'top'))).join('') + '</div>';
    }
    setTimeout(() => { fillBanner(first); fillFirstInfo(first); }, 0);
  } else if (view === 'bullet') {
    html += allTime.map((m, i) => renderItem(m, 'bullet', i + 1)).join('');
  } else {
    html += `<div class="list-container medium">` + allTime.map((m, i) => renderItem(m, 'medium', i + 1, rankArrows(m.id, i, allTime.length, 'top'))).join('') + '</div>';
  }
  el.innerHTML = html;
}

async function fillFirstInfo(m) {
  const box = document.querySelector('.first-extra');
  if (!box || !m?.tmdbId) return;
  const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
  const [details, providers] = await Promise.all([
    tmdbFetch(`${endpoint}/${m.tmdbId}&language=en-US&append_to_response=videos`).then(r => r.json()).catch(() => ({})),
    tmdbFetch(`${endpoint}/${m.tmdbId}/watch/providers`).then(r => r.json()).catch(() => ({}))
  ]);
  const videos = (details.videos?.results || []).filter(v => v.site === 'YouTube');
  const trailer = videos.find(v => v.type === 'Trailer' && v.official) || videos.find(v => v.type === 'Trailer') || videos[0];
  const trailerLink = trailer ? `<a class="trailer-link" href="https://www.youtube.com/watch?v=${trailer.key}" target="_blank" rel="noopener">▶ ${escapeHtml(trailer.name || 'Trailer')}</a>` : '';
  const us = providers.results?.US || {};
  const names = [...(us.flatrate || []), ...(us.free || []), ...(us.ads || []), ...(us.rent || []), ...(us.buy || [])]
    .map(p => p.provider_name)
    .filter((v, i, a) => a.indexOf(v) === i);
  box.innerHTML = `
    ${trailerLink ? `<div style="margin:8px 0;">${trailerLink}</div>` : ''}
    <div class="poster-meta">${names.length ? 'Where to watch · ' + escapeHtml(names.slice(0, 8).join(', ')) : 'No US places listed.'}</div>`;
}

function bannerMode(id) {
  try { return JSON.parse(localStorage.getItem('bannerMode') || '{}')[id] || 'wide'; }
  catch { return 'wide'; }
}

function toggleBanner(id, btn) {
  const map = JSON.parse(localStorage.getItem('bannerMode') || '{}');
  map[id] = map[id] === 'poster' ? 'wide' : 'poster';
  localStorage.setItem('bannerMode', JSON.stringify(map));
  const card = btn && btn.closest ? btn.closest('.poster-card') : document.querySelector('.top10-pedestal .poster-card');
  if (!card) { renderTop10(); renderWorst10(); return; }
  const poster = map[id] === 'poster';
  card.classList.toggle('no-banner', poster);
  if (btn) btn.textContent = poster ? 'Wide' : 'Poster';
  const img = card.querySelector('.poster');
  const m = movies.find(x => x.id === id);
  if (!img || !m) return;
  if (poster) {
    if (m.poster) img.src = `https://image.tmdb.org/t/p/w342${m.poster}`;
    return;
  }
  if (!m.tmdbId) return;
  const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
  tmdbFetch(`${endpoint}/${m.tmdbId}&language=en-US`).then(r => r.json()).then(data => {
    const path = data.backdrop_path || m.poster;
    if (path) img.src = `https://image.tmdb.org/t/p/w780${path}`;
  }).catch(() => {});
}

async function fillBanner(m) {
  const card = document.querySelector('#top10 .top10-pedestal .poster-card, #worst .top10-pedestal .poster-card');
  const img = card && card.querySelector('.poster');
  if (!card || !img) return;
  if (bannerMode(m.id) === 'poster') {
    card.classList.add('no-banner');
    if (m.poster) img.src = `https://image.tmdb.org/t/p/w342${m.poster}`;
    return;
  }
  card.classList.remove('no-banner');
  if (!m?.tmdbId) return;
  const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
  const data = await tmdbFetch(`${endpoint}/${m.tmdbId}&language=en-US`).then(r => r.json()).catch(() => ({}));
  const path = data.backdrop_path || m.poster;
  if (!path) return;
  const next = new Image();
  next.onload = () => { img.src = next.src; };
  next.src = `https://image.tmdb.org/t/p/w780${path}`;
}

function moveTop10(id, direction) {
  reorderRank(buildTop(filtered(), 'pinAllTime'), id, direction, 'rankAllTime');
}

function moveWorst(id, direction) {
  const rated = filtered().filter(m => m.rating != null && m.status === 'watched');
  const sorted = [...rated].sort((a, b) => (a.rating || 0) - (b.rating || 0) || (a.title || '').localeCompare(b.title || '')).slice(0, 10);
  reorderRank(sorted, id, direction, 'rankWorst');
}

function reorderRank(list, id, direction, key) {
  const idx = list.findIndex(m => m.id === id);
  if (idx === -1) return;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= list.length) return;
  const a = movies.find(x => x.id === list[idx].id);
  const b = movies.find(x => x.id === list[targetIdx].id);
  if (!a || !b) return;
  const temp = a.rating;
  a.rating = b.rating;
  b.rating = temp;
  const next = list.slice();
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  next.forEach((m, i) => {
    const real = movies.find(x => x.id === m.id);
    if (real) real[key] = i;
  });
  save();
  render();
}

function swapScores(list, id, direction) {
  const idx = list.findIndex(m => m.id === id);
  if (idx === -1) return;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= list.length) return;
  const moved = movies.find(m => m.id === list[idx].id);
  const target = movies.find(m => m.id === list[targetIdx].id);
  if (!moved || !target) return;
  const tempRating = moved.rating;
  moved.rating = target.rating;
  target.rating = tempRating;
  const tempOrder = moved.order || 0;
  moved.order = target.order || 0;
  target.order = tempOrder;
  save();
  render();
}

function renderWorst10() {
  const el = document.getElementById('worst');
  if (!el) return;
  const rated = filtered().filter(m => m.rating != null && m.status === 'watched');
  const sorted = [...rated].sort((a, b) => (a.rating || 0) - (b.rating || 0) || (a.title || '').localeCompare(b.title || '')).slice(0, 10);
  const view = getViewMode('worst');
  let html = tabHead('<h3>Worst 10</h3>', 'worst');
  if (!sorted.length) html += '<div class="empty">Rate some first.</div>';
  else if (view === 'large') {
    const first = sorted[0];
    const rest = sorted.slice(1);
    html += `<div class="top10-pedestal">${renderItem(first, 'large', 1, rankArrows(first.id, 0, sorted.length, 'worst'))}</div>`;
    if (rest.length) html += `<div class="list-container large top10-rest" style="margin-top:16px;">` + rest.map((m, i) => renderItem(m, 'large', i + 2, rankArrows(m.id, i + 1, sorted.length, 'worst'))).join('') + '</div>';
    setTimeout(() => { fillBanner(first); fillFirstInfo(first); }, 0);
  }
  else if (view === 'bullet') html += sorted.map((m, i) => renderItem(m, 'bullet', i + 1)).join('');
  else html += sorted.map((m, i) => renderItem(m, 'medium', i + 1)).join('');
  el.innerHTML = html;
}

function renderDecades() {
  const el = document.getElementById('decades');
  const rated = filtered().filter(m => m.rating != null && m.status === 'watched' && m.year);
  const view = getViewMode('decades');
  if (rated.length === 0) {
    el.innerHTML = tabHead('<h3>Top by Decade</h3>', 'decades') + '<div class="empty">No rated items with years.</div>';
    return;
  }
  const decades = {};
  rated.forEach(m => {
    const decade = Math.floor(m.year / 10) * 10;
    if (!decades[decade]) decades[decade] = [];
    decades[decade].push(m);
  });
  let html = tabHead('<h3>Top by Decade</h3>', 'decades');
  Object.keys(decades).sort((a, b) => b - a).forEach(dec => {
    const top = buildTop(decades[dec], 'pinDecade');
    html += `<div class="decade-header">${dec}s</div>`;
    if (view === 'large') {
      html += `<div class="list-container large">` + top.map((m, i) => renderItem(m, 'large', i + 1, rankArrows(m.id, i, top.length, 'decade', dec))).join('') + '</div>';
    } else if (view === 'bullet') {
      html += top.map((m, i) => renderItem(m, 'bullet', i + 1)).join('');
    } else {
      html += `<div class="list-container medium">` + top.map((m, i) => renderItem(m, 'medium', i + 1, rankArrows(m.id, i, top.length, 'decade', dec))).join('') + '</div>';
    }
  });
  el.innerHTML = html;
}

function setDecadeNarrow(dec, key, value) {
  window._decadeNarrow = window._decadeNarrow || {};
  const cur = window._decadeNarrow[dec] || { q: '', genre: '' };
  if (key === 'genre') cur.genre = cur.genre === value ? '' : value;
  else cur[key] = value;
  window._decadeNarrow[dec] = cur;
  renderDecades();
}

function moveDecade(id, decade, direction) {
  const group = filtered().filter(m => m.rating != null && m.status === 'watched' && m.year && Math.floor(m.year / 10) * 10 === parseInt(decade));
  const rated = buildTop(group, 'pinDecade');
  const idx = rated.findIndex(m => m.id === id);
  if (idx === -1) return;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= rated.length) return;

  const moved = rated[idx];
  const target = rated[targetIdx];
  const temp = moved.rating;
  moved.rating = target.rating;
  target.rating = temp;
  save();
  render();
}

let seasonalPage = 1;
let recsPage = 1;
const SEASONS = [
  ['auto', 'Auto'],
  ['halloween', 'Halloween'],
  ['christmas', 'Christmas'],
  ['valentine', "Valentine's"],
  ['summer', 'Summer'],
  ['family', 'Family']
];
function seasonalChoice() {
  return localStorage.getItem('seasonalTheme') || 'auto';
}
function setSeasonalTheme(id) {
  localStorage.setItem('seasonalTheme', id);
  renderSeasonal(1);
}
function renderSeasonal(page = 1) {
  seasonalPage = page;
  const el = document.getElementById('searchSeasonal');
  const apiKey = tmdbKey();
  if (!apiKey) { el.innerHTML = '<div class="empty">Search is not available right now.</div>'; return; }
  el.innerHTML = '<div class="empty">Loading seasonal...</div>';
  const month = new Date().getMonth();
  let theme = seasonalChoice();
  if (theme === 'auto') {
    if (month === 11 || month === 0) theme = 'christmas';
    else if (month >= 5 && month <= 7) theme = 'summer';
    else if (month === 1) theme = 'valentine';
    else if (month === 10) theme = 'family';
    else theme = 'halloween';
  }
  const map = { halloween: [27, 'Halloween'], christmas: [10749, 'Christmas / Romance'], valentine: [10749, "Valentine's"], summer: [12, 'Summer / Adventure'], family: [10751, 'Family'] };
  const [genreId, label] = map[theme] || map.halloween;
  const decade = localStorage.getItem('seasonalDecade') || 'all';
  const decadeLabel = decade === 'all' ? 'Any decade' : decade + 's';
  const menuBtn = '';
  const seasonPick = `<div class="pick-row">
    <label>Season
      <select onchange="setSeasonalTheme(this.value)">
        ${SEASONS.map(([id, name]) => `<option value="${id}" ${seasonalChoice()===id?'selected':''}>${name}</option>`).join('')}
      </select>
    </label>
    <label>Decade
      <select onchange="localStorage.setItem('seasonalDecade', this.value); renderSeasonal(1)">
        ${['all','2020','2010','2000','1990','1980','1970','1960','1950','1940'].map(d => `<option value="${d}" ${decade===d?'selected':''}>${d==='all'?'Any':d+'s'}</option>`).join('')}
      </select>
    </label>
  </div>`;
  const endpoint = currentMode === 'tv' ? 'tv' : 'movie';
  const typeLabel = currentMode === 'tv' ? 'TV Shows' : 'Movies';
  const decadeQ = decade === 'all' ? '' : (endpoint === 'tv'
    ? `&first_air_date.gte=${decade}-01-01&first_air_date.lte=${Number(decade)+9}-12-31`
    : `&primary_release_date.gte=${decade}-01-01&primary_release_date.lte=${Number(decade)+9}-12-31`);
  fetchUnaddedPage(
    p => `discover/${endpoint}&with_genres=${genreId}&language=en-US&page=${p}&sort_by=popularity.desc&include_adult=false${decadeQ}`,
    endpoint,
    page
  ).then(data => {
      const results = data.results || [];
      if (!results.length) { el.innerHTML = `<div class="empty">No new ${label} ${typeLabel.toLowerCase()} found.</div>`; return; }
      const view = getViewMode('seasonal');
      window.lastSearchResults = results.map(m => ({ ...m, media_type: endpoint }));
      el.innerHTML = tabHead(`<h3>${label} ${typeLabel}</h3>`, 'seasonal', 'seasonal') + seasonPick + `<div class="list-container ${view}">` + results.map(m => {
        const title = endpoint === 'tv' ? m.name : m.title;
        const year = endpoint === 'tv' ? (m.first_air_date || '').slice(0, 4) : (m.release_date || '').slice(0, 4);
        const posterPath = m.poster_path || '';
        const existing = movies.find(x => x.tmdbId === m.id && (x.mediaType || 'movie') === endpoint);
        const statusLabel = existing ? `<span style="color:#d4af37; font-size:0.7rem;"> · ${existing.status}</span>` : '';
        rememberResult(m, endpoint);
        const addBtn = existing ? `<button type="button" class="added-btn" disabled>Added</button>` : `<button type="button" class="add-btn" data-id="${m.id}" data-type="${endpoint}" onclick="addResult(this)">Add</button>`;
        const detailsBtn = `<button type="button" onclick="event.stopPropagation(); showSearchDetails(${m.id}, '${endpoint}')">Details</button>`;
        const poster = posterPath ? `<img src="https://image.tmdb.org/t/p/w342${posterPath}" class="poster">` : '<div class="poster poster-placeholder"></div>';
        const small = posterPath ? `<img src="https://image.tmdb.org/t/p/w92${posterPath}" style="width:36px; height:54px; border-radius:4px; object-fit:cover; margin-right:8px;">` : '<div style="width:36px; height:54px; background:#222; border-radius:4px; margin-right:8px;"></div>';
        const halo = existing ? ' added-halo' : '';
        if (view === 'bullet') return `<div class="bullet-item${halo}" onclick="showSearchDetails(${m.id}, '${endpoint}')"><span class="bullet-title">${escapeHtml(title)}${statusLabel}</span><span class="bullet-actions" onclick="event.stopPropagation()">${detailsBtn}${addBtn}</span></div>`;
        if (view === 'large') return `<div class="poster-card${halo}"><div onclick="showSearchDetails(${m.id}, '${endpoint}')" style="cursor:pointer;">${poster}<div class="poster-title">${escapeHtml(title)}</div><div class="poster-meta">${year}</div></div><div class="poster-actions">${detailsBtn}${addBtn}</div></div>`;
        return `<div class="card${halo}" style="padding:8px;"><div style="display:flex; align-items:center; cursor:pointer;" onclick="showSearchDetails(${m.id}, '${endpoint}')">${small}<div style="flex:1;"><div class="title">${escapeHtml(title)}${statusLabel}</div><div class="meta">${year}</div></div><div onclick="event.stopPropagation()">${detailsBtn}${addBtn}</div></div></div>`;
      }).join('') + '</div>';
    }).catch(() => el.innerHTML = '<div class="empty">Failed to load seasonal titles.</div>');
}

function setRecSeed(id) {
  localStorage.setItem('recSeed', id || '');
  window._recsCache = null;
  renderRecommendations(1);
}
function renderRecommendations(page = 1) {
  recsPage = page;
  const el = document.getElementById('searchRecs');
  if (!el) return;
  const apiKey = tmdbKey();
  if (!apiKey) { el.innerHTML = '<div class="empty">Recommendations are not available right now.</div>'; return; }
  const seeds = buildTop(filtered(), 'pinAllTime').filter(m => m.tmdbId);
  const watched = filtered().filter(m => m.status === 'watched' && m.tmdbId && !seeds.some(s => s.id === m.id)).sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 20);
  const added = filtered().filter(m => m.tmdbId && !seeds.some(s => s.id === m.id) && !watched.some(s => s.id === m.id)).slice(0, 20);
  const allSeeds = [...seeds, ...watched, ...added];
  if (!allSeeds.length) { loadPopularRecs(el, page); return; }
  const pick = localStorage.getItem('recSeed') || seeds[0]?.id || allSeeds[0].id;
  const seed = allSeeds.find(m => m.id === pick) || allSeeds[0];
  const decade = localStorage.getItem('recDecade') || 'all';
  const cacheKey = seed.id + '|' + decade;
  if (window._recsCache && window._recsCache.key === cacheKey) {
    paintRecommendations(el, window._recsCache.items, page, seed, seeds, watched, pick, decade);
    return;
  }
  el.innerHTML = '<div class="empty">Loading recommendations...</div>';
  const endpoint = seed.mediaType === 'tv' ? 'tv' : 'movie';
  const genreIds = genreIdsFromText(seed.genre);
  const jobs = [];
  for (let p = 1; p <= 5; p++) {
    jobs.push(tmdbFetch(`${endpoint}/${seed.tmdbId}/recommendations&language=en-US&page=${p}`).then(r => r.json()).then(d => (d.results || []).map(m => ({ ...m, endpoint }))).catch(() => []));
    jobs.push(tmdbFetch(`${endpoint}/${seed.tmdbId}/similar&language=en-US&page=${p}`).then(r => r.json()).then(d => (d.results || []).map(m => ({ ...m, endpoint }))).catch(() => []));
  }
  if (genreIds) {
    const dateQ = decade === 'all' ? '' : `&primary_release_date.gte=${decade}-01-01&primary_release_date.lte=${Number(decade) + 9}-12-31`;
    for (let p = 1; p <= 5; p++) {
      jobs.push(tmdbFetch(`discover/${endpoint}&with_genres=${genreIds}&language=en-US&page=${p}&sort_by=popularity.desc&include_adult=false${dateQ}`).then(r => r.json()).then(d => (d.results || []).map(m => ({ ...m, endpoint }))).catch(() => []));
    }
  }
  Promise.all(jobs).then(groups => {
    const seen = new Set();
    const combined = [];
    groups.flat().forEach(m => {
      const key = m.endpoint + '-' + m.id;
      if (seen.has(key) || movies.some(x => x.tmdbId === m.id && (x.mediaType || 'movie') === m.endpoint)) return;
      seen.add(key);
      combined.push(m);
    });
    const filteredCombined = decade === 'all' ? combined : combined.filter(m => {
      const y = Number(((m.endpoint === 'tv' ? m.first_air_date : m.release_date) || '').slice(0, 4));
      return y >= Number(decade) && y <= Number(decade) + 9;
    });
    window._recsCache = { key: cacheKey, items: filteredCombined };
    paintRecommendations(el, filteredCombined, page, seed, seeds, watched, pick, decade);
  });
}

function loadPopularRecs(el, page) {
  const apiKey = tmdbKey();
  const decade = localStorage.getItem('recDecade') || 'all';
  const endpoint = currentMode === 'tv' ? 'tv' : 'movie';
  const dateQ = decade === 'all' ? '' : (endpoint === 'tv'
    ? `&first_air_date.gte=${decade}-01-01&first_air_date.lte=${Number(decade) + 9}-12-31`
    : `&primary_release_date.gte=${decade}-01-01&primary_release_date.lte=${Number(decade) + 9}-12-31`);
  el.innerHTML = '<div class="empty">Loading popular titles...</div>';
  const jobs = [];
  for (let p = 1; p <= 5; p++) {
    jobs.push(tmdbFetch(`discover/${endpoint}&language=en-US&page=${p}&sort_by=popularity.desc&include_adult=false${dateQ}`).then(r => r.json()).then(d => (d.results || []).map(m => ({ ...m, endpoint }))).catch(() => []));
  }
  Promise.all(jobs).then(groups => {
    const items = groups.flat().filter(m => !movies.some(x => String(x.tmdbId) === String(m.id)));
    paintRecommendations(el, items, page, { title: 'Popular' }, [], [], '', decade);
  });
}

function paintRecommendations(el, items, page, seed, seeds, watched, pick, decade) {
  const view = getViewMode('recs');
  const fresh = items.filter(m => !alreadyAdded(m.id, m.endpoint));
  const per = 20;
  const total = Math.max(1, Math.ceil(fresh.length / per));
  const pageItems = fresh.slice((page - 1) * per, page * per);
  window.lastSearchResults = pageItems;
  const bar = pageBar(page, total, 'renderRecommendations');
  const cards = pageItems.map((m, idx) => {
    rememberResult(m, m.endpoint);
    const isTV = m.endpoint === 'tv';
    const title = isTV ? m.name : m.title;
    const year = isTV ? (m.first_air_date || '').slice(0, 4) : (m.release_date || '').slice(0, 4);
    const posterPath = m.poster_path || '';
    const already = movies.some(x => String(x.tmdbId) === String(m.id) && (x.mediaType || 'movie') === m.endpoint);
    const halo = already ? ' added-halo' : '';
    const poster = posterPath ? `<img src="https://image.tmdb.org/t/p/w342${posterPath}" class="poster">` : '<div class="poster poster-placeholder"></div>';
    const small = posterPath ? `<img src="https://image.tmdb.org/t/p/w92${posterPath}" style="width:36px; height:54px; border-radius:4px; object-fit:cover; margin-right:8px;">` : '<div style="width:36px; height:54px; background:#222; border-radius:4px; margin-right:8px;"></div>';
    const addBtn = already
      ? `<button type="button" class="added-btn" disabled>Added</button>`
      : `<button type="button" class="add-btn" data-id="${m.id}" data-type="${m.endpoint}" onclick="addResult(this)">Add</button>`;
    const detailsBtn = `<button type="button" onclick="event.stopPropagation(); showSearchDetails(${m.id}, '${m.endpoint}')">Details</button>`;
    if (view === 'bullet') return `<div class="bullet-item${halo}" onclick="showSearchDetails(${m.id}, '${m.endpoint}')"><span class="bullet-title">${escapeHtml(title)}</span><span class="bullet-actions" onclick="event.stopPropagation()">${detailsBtn}${addBtn}</span></div>`;
    if (view === 'large') return `<div class="poster-card${halo}"><div onclick="showSearchDetails(${m.id}, '${m.endpoint}')" style="cursor:pointer;">${poster}<div class="poster-title">${escapeHtml(title)}</div><div class="poster-meta">${year}</div></div><div class="poster-actions">${detailsBtn}${addBtn}</div></div>`;
    return `<div class="card${halo}" style="display:flex; align-items:center; padding:8px;"><div style="display:flex; align-items:center; cursor:pointer; flex:1;" onclick="showSearchDetails(${m.id}, '${m.endpoint}')">${small}<div style="flex:1;"><div class="title">${escapeHtml(title)}</div><div class="meta">${year}</div></div></div><div onclick="event.stopPropagation()">${detailsBtn}${addBtn}</div></div>`;
  }).join('');
  el.innerHTML = tabHead('<h3>Recommended</h3>', 'recs', 'recs') + `
    <div class="pick-row">
      <label>Based on
        <select onchange="setRecSeed(this.value)">
          ${seeds.length || watched.length
            ? `<optgroup label="Top 10">${seeds.map(s => `<option value="${s.id}" ${pick===s.id?'selected':''}>${escapeHtml(s.title)}</option>`).join('')}</optgroup>${watched.map(s => `<option value="${s.id}" ${pick===s.id?'selected':''}>${escapeHtml(s.title)}</option>`).join('')}`
            : `<option value="">Popular</option>`}
        </select>
      </label>
      <label>Decade
        <select onchange="localStorage.setItem('recDecade', this.value); window._recsCache=null; renderRecommendations(1)">
          ${['all','2020','2010','2000','1990','1980','1970','1960','1950','1940'].map(d => `<option value="${d}" ${decade===d?'selected':''}>${d==='all'?'Any':d+'s'}</option>`).join('')}
        </select>
      </label>
    </div>
    ${items.length ? bar : ''}
    <div class="list-container ${view}">${cards || '<div class="empty">No recommendations for that decade.</div>'}</div>
    ${items.length ? bar : ''}`;
}

function seasonalMenu() {
  const items = SEASONS.map(([id, name]) => ({ label: name, fn: () => setSeasonalTheme(id) }));
  items.push({ label: '— Decade —', fn: () => {} });
  ['all', '2020', '2010', '2000', '1990', '1980', '1970', '1960', '1950', '1940'].forEach(d => {
    items.push({ label: d === 'all' ? 'Any decade' : d + 's', fn: () => { localStorage.setItem('seasonalDecade', d); renderSeasonal(1); } });
  });
  openMenu('Seasonal', items);
}
function recsMenu() {
  const seeds = buildTop(filtered(), 'pinAllTime').filter(m => m.tmdbId);
  const items = seeds.map(s => ({ label: s.title, fn: () => setRecSeed(s.id) }));
  items.push({ label: '— Decade —', fn: () => {} });
  ['all', '2020', '2010', '2000', '1990', '1980', '1970', '1960', '1950', '1940'].forEach(d => {
    items.push({ label: d === 'all' ? 'Any decade' : d + 's', fn: () => { localStorage.setItem('recDecade', d); renderRecommendations(1); } });
  });
  openMenu('Recommended', items);
}

function onSearchInput() {
  clearTimeout(suggestTimer);
  const q = document.getElementById('searchQuery').value.trim();
  const box = document.getElementById('suggestions');
  if (!box) return;
  if (q.length < 2) {
    box.innerHTML = '';
    return;
  }
  suggestTimer = setTimeout(() => fetchSuggestions(q), 220);
}

function fetchSuggestions(q) {
  const apiKey = tmdbKey() || '';
  const box = document.getElementById('suggestions');
  if (!apiKey) { box.innerHTML = '<div class="empty">Search is not available right now.</div>'; return; }
  const variants = [q, ...titleVariants(q)];
  const fetches = variants.slice(0, 3).flatMap(v => [
    tmdbFetch(`search/multi&query=${encodeURIComponent(v)}&language=en-US&page=1`).then(r => r.json()).catch(() => ({ results: [] })),
    tmdbFetch(`search/person&query=${encodeURIComponent(v)}&language=en-US&page=1`).then(r => r.json()).catch(() => ({ results: [] }))
  ]);
  Promise.all(fetches).then(results => {
    if (document.getElementById('searchQuery').value.trim() !== q) return;
    const titles = [];
    const persons = [];
    results.forEach((data, i) => {
      if (i % 2 === 0) titles.push(...(data.results || []).filter(m => m.media_type === 'movie' || m.media_type === 'tv'));
      else persons.push(...(data.results || []));
    });
    const ranked = rankSuggestions(q, uniqueById(titles), uniquePersons(persons));
    if (!ranked.length) { box.innerHTML = ''; return; }
    window._suggestions = ranked;
    box.innerHTML = ranked.map((item, i) => {
      if (item.kind === 'person') {
        const p = item.data;
        const img = p.profile_path
          ? `<img src="https://image.tmdb.org/t/p/w92${p.profile_path}" alt="">`
          : '<div class="suggest-ph"></div>';
        return `<div class="suggest-item" onclick="pickSuggestion(${i})">${img}<div><div class="title">${escapeHtml(p.name)}</div><div class="suggest-kind">${escapeHtml(p.known_for_department || 'Person')}</div></div></div>`;
      }
      const m = item.data;
      const isTV = m.media_type === 'tv';
      const title = isTV ? m.name : m.title;
      const year = (isTV ? m.first_air_date : m.release_date || '').slice(0, 4);
      const img = m.poster_path
        ? `<img src="https://image.tmdb.org/t/p/w92${m.poster_path}" alt="">`
        : '<div class="suggest-ph"></div>';
      return `<div class="suggest-item" onclick="pickSuggestion(${i})">${img}<div><div class="title">${escapeHtml(title)}</div><div class="suggest-kind">${year}${isTV ? ' · TV' : ''}</div></div></div>`;
    }).join('');
  }).catch(() => { box.innerHTML = ''; });
}

function uniquePersons(list) {
  const seen = new Set();
  return list.filter(p => { if (seen.has(p.id)) return false; seen.add(p.id); return true; });
}

function rankSuggestions(query, titles, persons) {
  const q = query.toLowerCase().trim();
  const person = bestPersonMatch(persons, q);
  const exactTitle = titles.find(m => (m.title || m.name || '').toLowerCase() === q);
  const singleWord = q.split(/\s+/).length === 1;
  const items = [];
  if (person && (!exactTitle || singleWord)) items.push({ kind: 'person', data: person });
  titles
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 6)
    .forEach(m => items.push({ kind: 'title', data: m }));
  if (!person || exactTitle) {
    persons
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 2)
      .forEach(p => { if (!items.some(i => i.kind === 'person' && i.data.id === p.id)) items.push({ kind: 'person', data: p }); });
  }
  return items.slice(0, 8);
}

function pickSuggestion(i) {
  const item = (window._suggestions || [])[i];
  if (!item) return;
  document.getElementById('suggestions').innerHTML = '';
  const apiKey = tmdbKey() || '';
  const resultsEl = document.getElementById('searchResults');
  if (item.kind === 'person') {
    document.getElementById('searchQuery').value = item.data.name;
    showPersonCredits(item.data, apiKey, resultsEl, item.data.name);
    return;
  }
  const m = item.data;
  const isTV = m.media_type === 'tv';
  document.getElementById('searchQuery').value = isTV ? m.name : m.title;
  searchMovies();
}

function refreshSearchView() {
  const resultsEl = document.getElementById('searchResults');
  if (!resultsEl) return;
  if (window._personView && window._personCredits) {
    paintPersonCredits(window._personView.person, window._personCredits, resultsEl);
    return;
  }
  if (window._discover && window._discoverData) {
    paintDiscover(resultsEl, window._discoverData, window._discover.endpoint || (currentMode === 'tv' ? 'tv' : 'movie'), window._discover.name, window._discover.page || 1);
    return;
  }
  if (window._lastSearchData) {
    paintTitleResults(window._lastSearchData, window._lastSearch.page || 1);
  }
}

function paintTitleResults(data, page) {
  const resultsEl = document.getElementById('searchResults');
  if (!resultsEl) return;
  const endpoint = currentMode === 'tv' ? 'tv' : 'movie';
  const hits = (data.results || []).slice(0, 7);
  window.lastSearchResults = hits.map(m => ({ ...m, media_type: endpoint }));
  const boxes = searchBoxesHtml(window._lastSearch?.query || '', window._searchBoxes?.genre, window._searchBoxes?.person, window._searchBoxes?.company);
  const totalPages = data.total_pages || 1;
  const view = getViewMode('search');
  const items = hits.map((m, idx) => renderSearchItem(m, idx, endpoint, view)).join('');
  const bar = totalPages > 1 ? pageBar(page, totalPages) : '';
  resultsEl.innerHTML = `
    ${boxes}
    <div class="search-tools-sticky tab-tools-row" style="justify-content:space-between;">
      ${viewToggle('search')}
      <button type="button" onclick="clearSearch()">Done</button>
    </div>
    ${bar}
    <div class="list-container ${view}">${items || '<div class="empty">No title matches.</div>'}</div>
    ${bar}
  `;
}

function clearDiscover() {
  window._discover = null;
  searchMovies(window._lastSearch?.page || 1);
}

function searchMovies(page = 1) {
  clearTimeout(suggestTimer);
  if (page === 1) { window._discover = null; window._personView = null; }
  const sugg = document.getElementById('suggestions');
  if (sugg) sugg.innerHTML = '';
  const queryEl = document.getElementById('searchQuery');
  const query = queryEl ? queryEl.value.trim() : '';
  const apiKey = tmdbKey() || '';
  if (!query && !searchGenres.length) {
    showRecentSearches();
    return;
  }
  if (!apiKey) {
    alert('Please paste a free TMDB API key first.\nGet one at: https://www.themoviedb.org/settings/api');
    return;
  }
  localStorage.setItem('tmdbKey', apiKey);

  if (page === 1 && query) {
    let recent = JSON.parse(localStorage.getItem('recentSearches') || '[]');
    recent = recent.filter(r => r !== query);
    recent.unshift(query);
    if (recent.length > 8) recent = recent.slice(0, 8);
    localStorage.setItem('recentSearches', JSON.stringify(recent));
  }

  const resultsEl = document.getElementById('searchResults');
  if (!resultsEl) { alert('Search results area missing.'); return; }
  if (searchGenres.length && !query) {
    resultsEl.innerHTML = '<div class="empty">Searching ' + escapeHtml(searchGenres.join(' + ')) + '...</div>';
    searchByGenres(page, apiKey, resultsEl);
    return;
  }
  resultsEl.innerHTML = '<div class="empty">Searching for "' + escapeHtml(query) + '"...</div>';
  doTitleSearch(query, page, apiKey, resultsEl);
}

function titleMatches(m, query) {
  const title = (m.title || m.name || '').toLowerCase();
  const q = query.toLowerCase().trim();
  return title === q || title.startsWith(q + ' ') || title.includes(' ' + q);
}

function personNameMatches(person, query) {
  const q = query.toLowerCase().trim();
  const name = (person.name || '').toLowerCase();
  const parts = name.split(/\s+/).filter(Boolean);
  if (!parts.length) return false;
  if (name === q) return true;
  if (parts.some(p => p === q)) return true;
  if (q.length >= 4 && parts.some(p => p.startsWith(q))) return true;
  return false;
}

function bestPersonMatch(people, query) {
  const matches = (people || []).filter(p => personNameMatches(p, query));
  if (!matches.length) return null;
  return matches.sort((a, b) => (b.popularity || 0) - (a.popularity || 0))[0];
}

function creditYear(m) {
  const d = m.release_date || m.first_air_date || '';
  return d ? parseInt(d.slice(0, 4), 10) || 0 : 0;
}

function byYear(a, b) {
  return creditYear(b) - creditYear(a) || (b.popularity || 0) - (a.popularity || 0);
}

function uniqueById(list) {
  const seen = new Set();
  return list.filter(m => {
    const key = m.id + ':' + (m.media_type || '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function byKnown(a, b) {
  return (b.popularity || 0) - (a.popularity || 0) || creditYear(b) - creditYear(a);
}

function groupPersonCredits(person, credits) {
  const dept = person.known_for_department || '';
  const cast = credits.cast || [];
  const crew = credits.crew || [];
  const isMovie = m => m.media_type === 'movie';
  const isShow = m => m.media_type === 'tv';
  const job = (m, name) => (m.job || '') === name;
  const produced = m => /producer/i.test(m.job || '');
  const wrote = m => /writer|screenplay|story/i.test(m.job || '');

  const sections = [];
  const used = new Set();
  const add = (label, items) => {
    const list = uniqueById(items.filter(m => (isMovie(m) || isShow(m)) && !used.has(m.id + ':' + (m.media_type || '')))).sort(byKnown);
    const movies = list.filter(isMovie);
    const shows = list.filter(isShow);
    const ordered = [...movies, ...shows].slice(0, 20);
    ordered.forEach(m => used.add(m.id + ':' + (m.media_type || '')));
    if (ordered.length) sections.push({ label, items: ordered });
  };

  const isDirector = dept === 'Directing' || crew.filter(m => job(m, 'Director')).length >= 2;
  if (isDirector) {
    add('Directed', crew.filter(m => job(m, 'Director')));
    add('Produced', crew.filter(produced));
    add('Wrote', crew.filter(wrote));
    add('Other crew', crew.filter(m => !job(m, 'Director') && !produced(m) && !wrote(m)));
    add('Acted', cast);
  } else {
    const leads = cast.filter(m => (m.order == null ? 99 : m.order) <= 2);
    const other = cast.filter(m => (m.order == null ? 99 : m.order) > 2);
    add('Leading roles', leads);
    add('Other roles', other);
    add('Directed', crew.filter(m => job(m, 'Director')));
    add('Produced', crew.filter(produced));
    add('Wrote', crew.filter(wrote));
  }
  return sections;
}

function showPersonCredits(person, apiKey, resultsEl, query) {
  window._personView = { person, apiKey };
  resultsEl.innerHTML = '<div class="empty">Loading ' + escapeHtml(person.name) + '...</div>';
  tmdbFetch(`person/${person.id}/combined_credits`)
    .then(r => r.json())
    .then(credits => {
      window._personCredits = credits;
      paintPersonCredits(person, credits, resultsEl);
    })
    .catch(() => resultsEl.innerHTML = '<div class="empty">Search failed.</div>');
}

function paintPersonCredits(person, credits, resultsEl) {
  const sections = groupPersonCredits(person, credits);
  if (!sections.length) {
    resultsEl.innerHTML = '<div class="empty">No results.</div>';
    return;
  }
  const view = getViewMode('search');
  const flat = [];
  let items = '';
  sections.forEach(section => {
    items += `<div class="section-divider">${escapeHtml(section.label)}</div>`;
    section.items.forEach(m => {
      const idx = flat.length;
      flat.push(m);
      items += renderSearchItem(m, idx, m.media_type || 'movie', view);
    });
  });
  window.lastSearchResults = flat;
  resultsEl.innerHTML = `
    <div class="search-box-row"><button type="button" class="search-box" onclick="clearPerson()">Back</button></div>
    <div class="search-tools-sticky tab-tools-row" style="justify-content:space-between;">
      ${viewToggle('search')}
      <button type="button" onclick="clearSearch()">Done</button>
    </div>
    <div class="meta" style="margin-bottom:8px;">${escapeHtml(person.name)} · ${escapeHtml(person.known_for_department || 'Person')}</div>
    <div class="list-container ${view}">${items}</div>
  `;
}

function clearPerson() {
  window._personView = null;
  searchMovies(window._lastSearch?.page || 1);
}

function doPersonSearch(query, apiKey, resultsEl) {
  tmdbFetch(`search/person&query=${encodeURIComponent(query)}&language=en-US&page=1`)
    .then(r => r.json())
    .then(personData => {
      if (!personData.results || personData.results.length === 0) {
        resultsEl.innerHTML = '<div class="empty">No results.</div>';
        return;
      }
      showPersonCredits(personData.results[0], apiKey, resultsEl, query);
    })
    .catch(() => resultsEl.innerHTML = '<div class="empty">No results.</div>');
}


function pageBar(page, total, fn) {
  if (total <= 1) return '';
  const call = fn || 'searchMovies';
  const show = new Set([1, 2, 3, total - 1, total, page, page - 1, page + 1]);
  const nums = [...show].filter(n => n >= 1 && n <= total).sort((a, b) => a - b);
  let html = '';
  let prev = 0;
  nums.forEach(n => {
    if (prev && n - prev > 1) html += '<span>…</span>';
    html += `<button type="button" class="page-num${n === page ? ' on' : ''}" onclick="${call}(${n})">${n}</button>`;
    prev = n;
  });
  return `<div class="page-bar">${html}</div>`;
}

function clearSearch() {
  document.getElementById('searchQuery').value = '';
  document.getElementById('suggestions').innerHTML = '';
  document.getElementById('searchResults').innerHTML = '';
}

const GENRE_LIST = [
  ['Action', 28], ['Adventure', 12], ['Animation', 16], ['Comedy', 35], ['Crime', 80],
  ['Documentary', 99], ['Drama', 18], ['Family', 10751], ['Fantasy', 14], ['History', 36],
  ['Horror', 27], ['Music', 10402], ['Mystery', 9648], ['Romance', 10749], ['Sci-Fi', 878],
  ['Thriller', 53], ['War', 10752], ['Western', 37]
];
const MAIN_GENRES = [
  ['Action', 28], ['Comedy', 35], ['Drama', 18], ['Horror', 27], ['Sci-Fi', 878], ['Adventure', 12], ['Crime', 80],
  ['Western', 37], ['Thriller', 53], ['Anime', 16], ['Romance', 10749], ['Fantasy', 14], ['Mystery', 9648], ['Family', 10751],
  ['War', 10752], ['History', 36], ['Music', 10402], ['Documentary', 99], ['Noir', 0, 310], ['Superhero', 0, 9715], ['Sports', 0, 6075]
];
let searchGenres = [];
let searchDecade = '';
const DECADES = ['1920s','1930s','1940s','1950s','1960s','1970s','1980s','1990s','2000s','2010s','2020s'];

function renderGenreChips() {
  const el = document.getElementById('genreChips');
  if (!el) return;
  el.innerHTML = MAIN_GENRES.map(([name]) =>
    `<button type="button" class="genre-chip${searchGenres.includes(name) ? ' on' : ''}" onclick="toggleSearchGenre('${name}')">${name}</button>`
  ).join('') + (searchGenres.length ? `<button type="button" class="genre-chip clear" onclick="clearSearchGenres()">Clear</button>` : '');
}

function toggleSearchDecade(decade) {
  searchDecade = searchDecade === decade ? '' : decade;
  renderGenreChips();
  searchMovies(1);
}

function toggleSearchGenre(name) {
  searchGenres = searchGenres.includes(name) ? searchGenres.filter(g => g !== name) : [...searchGenres, name];
  renderGenreChips();
  searchMovies(1);
}

function clearSearchGenres() {
  searchGenres = [];
  searchDecade = '';
  renderGenreChips();
  searchMovies(1);
}

const GENRE_IDS = {
  action: 28, adventure: 12, animation: 16, comedy: 35, crime: 80,
  documentary: 99, drama: 18, family: 10751, fantasy: 14, history: 36,
  horror: 27, music: 10402, mystery: 9648, romance: 10749,
  'sci-fi': 878, 'science fiction': 878, scifi: 878,
  thriller: 53, war: 10752, western: 37
};

function genreIdsFromText(text) {
  const names = String(text || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  const ids = names.map(n => GENRE_IDS[n]).filter(Boolean);
  return ids.length ? ids.join(',') : '';
}

function matchGenre(query) {
  const q = query.toLowerCase().trim();
  if (GENRE_IDS[q]) return { name: q.replace(/\b\w/g, c => c.toUpperCase()), id: GENRE_IDS[q] };
  return null;
}

function searchByGenres(page, apiKey, resultsEl) {
  const endpoint = currentMode === 'tv' ? 'tv' : 'movie';
  const ids = searchGenres.map(name => MAIN_GENRES.find(([n]) => n === name)?.[1]).filter(Boolean).join(',');
  const label = searchGenres.join(' + ') + (searchDecade ? ' · ' + searchDecade : '');
  const from = searchDecade ? searchDecade.slice(0, 4) + '-01-01' : '';
  const to = searchDecade ? String(Number(searchDecade.slice(0, 4)) + 9) + '-12-31' : '';
  const date = from ? (endpoint === 'tv' ? `&first_air_date.gte=${from}&first_air_date.lte=${to}` : `&primary_release_date.gte=${from}&primary_release_date.lte=${to}`) : '';
  const anime = searchGenres.includes('Anime') ? '&with_original_language=ja' : '';
  const keywords = searchGenres.map(name => MAIN_GENRES.find(([n]) => n === name)?.[2]).filter(Boolean).join(',');
  const keyQ = keywords ? `&with_keywords=${keywords}` : '';
  window._discover = { type: 'genres', name: label, page, endpoint };
  fetchUnaddedPage(
    p => `discover/${endpoint}&with_genres=${ids}&language=en-US&page=${p}&sort_by=popularity.desc&include_adult=false${date}${anime}${keyQ}`,
    endpoint,
    page
  ).then(data => { window._discoverData = data; paintDiscover(resultsEl, data, endpoint, label, page); })
    .catch(() => resultsEl.innerHTML = '<div class="empty">Genre search failed.</div>');
}

function doTitleSearch(query, page, apiKey, resultsEl, tried = []) {
  const endpoint = currentMode === 'tv' ? 'tv' : 'movie';
  window._lastSearch = { query, page };
  const genre = matchGenre(query);
  const personP = tmdbFetch(`search/person&query=${encodeURIComponent(query)}&language=en-US&page=1`).then(r => r.json()).then(d => (d.results || [])[0]).catch(() => null);
  const companyP = tmdbFetch(`search/company&query=${encodeURIComponent(query)}&page=1`).then(r => r.json()).then(d => pickStudio(d.results || [], query)).catch(() => null);
  const titlesP = tmdbFetch(`search/${endpoint}&query=${encodeURIComponent(query)}&language=en-US&page=${page}`).then(r => r.json().then(data => ({ ok: r.ok, data }))).catch(err => ({ ok: false, data: { status_message: String(err) } }));
  Promise.all([personP, companyP, titlesP]).then(([person, company, titleRes]) => {
    if (!titleRes.ok || titleRes.data.status_code) {
      resultsEl.innerHTML = '<div class="empty">Search failed: ' + escapeHtml(titleRes.data.status_message || 'TMDB rejected the key') + '. Check the API key in Settings.</div>';
      return;
    }
    const hits = (titleRes.data.results || []).slice(0, 7).filter(m => {
      if (!searchGenres.length) return true;
      const ids = new Set(searchGenres.map(name => MAIN_GENRES.find(([n]) => n === name)?.[1]).filter(Boolean));
      return [...ids].every(id => (m.genre_ids || []).includes(id));
    });
    window.lastSearchResults = hits.map(m => ({ ...m, media_type: m.media_type || endpoint }));
    window._lastSearchData = titleRes.data;
    window._searchBoxes = { person, company, genre };
    paintTitleResults(titleRes.data, page);
  });
}

function pickStudio(results, query) {
  const known = {
    paramount: 4, disney: 2, 'walt disney': 2, lucasfilm: 1, 'lucas film': 1, 'lucas films': 1,
    'warner bros': 174, 'warner brothers': 174, universal: 33, columbia: 5,
    '20th century': 25, fox: 25, miramax: 14, 'a band apart': 59, 'band apart': 59
  };
  const q = query.toLowerCase().trim();
  if (known[q]) {
    const names = { 4: 'Paramount Pictures', 2: 'Walt Disney Pictures', 1: 'Lucasfilm', 174: 'Warner Bros. Pictures', 33: 'Universal Pictures', 5: 'Columbia Pictures', 25: '20th Century Fox', 14: 'Miramax', 59: 'A Band Apart' };
    return { id: known[q], name: names[known[q]] || query };
  }
  const scored = results.map(c => {
    const name = (c.name || '').toLowerCase();
    let score = 0;
    if (name === q) score += 12;
    if (name.startsWith(q)) score += 6;
    if (name.includes(q)) score += 3;
    if (/pictures|films|studios|productions/.test(name)) score += 8;
    if (/\+|network|channel|streaming|television|\btv\b/.test(name)) score -= 20;
    return { c, score };
  }).sort((a, b) => b.score - a.score);
  const best = scored.find(s => s.score > 0);
  return best ? best.c : null;
}

function searchBoxesHtml(query, genre, person, company) {
  const boxes = [];
  if (genre) boxes.push(`<button type="button" class="search-box" onclick="showGenreResults(${genre.id}, '${jsArg(genre.name)}')"><span>Genre</span>${escapeHtml(genre.name)}</button>`);
  if (person && person.name && person.name.toLowerCase().includes(query.toLowerCase().slice(0, 4))) {
    boxes.push(`<button type="button" class="search-box" onclick="openPersonBox()"><span>${escapeHtml(person.known_for_department || 'Person')}</span>${escapeHtml(person.name)}</button>`);
  }
  if (company && company.name && company.name.toLowerCase().includes(query.toLowerCase().slice(0, 4))) {
    boxes.push(`<button type="button" class="search-box" onclick="showCompanyResults(${company.id}, '${jsArg(company.name)}')"><span>Studio</span>${escapeHtml(company.name)}</button>`);
  }
  return boxes.length ? `<div class="search-box-row">${boxes.join('')}</div>` : '';
}

function openPersonBox() {
  const person = window._searchBoxes && window._searchBoxes.person;
  if (!person) return;
  showPersonCredits(person, tmdbKey() || '', document.getElementById('searchResults'), person.name);
}

function showGenreResults(genreId, name, page = 1) {
  const apiKey = tmdbKey() || '';
  const resultsEl = document.getElementById('searchResults');
  const endpoint = currentMode === 'tv' ? 'tv' : 'movie';
  window._discover = { type: 'genre', genreId, name, page };
  resultsEl.innerHTML = '<div class="empty">Loading ' + escapeHtml(name) + '...</div>';
  fetchUnaddedPage(
    p => `discover/${endpoint}&with_genres=${genreId}&language=en-US&page=${p}&sort_by=popularity.desc&include_adult=false`,
    endpoint,
    page
  ).then(data => { window._discover.endpoint = endpoint; window._discoverData = data; paintDiscover(resultsEl, data, endpoint, name, page); })
    .catch(() => resultsEl.innerHTML = '<div class="empty">Failed to load genre.</div>');
}

function showCompanyResults(companyId, name, page = 1) {
  const apiKey = tmdbKey() || '';
  const resultsEl = document.getElementById('searchResults');
  const endpoint = currentMode === 'tv' ? 'tv' : 'movie';
  window._discover = { type: 'company', companyId, name, page };
  resultsEl.innerHTML = '<div class="empty">Loading ' + escapeHtml(name) + '...</div>';
  fetchUnaddedPage(
    p => `discover/${endpoint}&with_companies=${companyId}&language=en-US&page=${p}&sort_by=popularity.desc&include_adult=false`,
    endpoint,
    page
  ).then(data => { window._discover.endpoint = endpoint; window._discoverData = data; paintDiscover(resultsEl, data, endpoint, name, page); })
    .catch(() => resultsEl.innerHTML = '<div class="empty">Failed to load studio.</div>');
}

function discoverPage(n) {
  const d = window._discover || {};
  if (d.type === 'genres') searchByGenres(n, tmdbKey() || '', document.getElementById('searchResults'));
  else if (d.type === 'company') showCompanyResults(d.companyId, d.name, n);
  else showGenreResults(d.genreId, d.name, n);
}

function alreadyAdded(id, endpoint) {
  return movies.some(x => String(x.tmdbId) === String(id) && (x.mediaType || 'movie') === (endpoint || 'movie'));
}

async function fetchUnaddedPage(buildPath, endpoint, displayPage, size = 20) {
  const need = displayPage * size;
  const collected = [];
  let tmdbPage = 1;
  let totalPages = 1;
  let more = true;
  while (collected.length < need && tmdbPage <= totalPages && tmdbPage <= 100) {
    const data = await tmdbFetch(buildPath(tmdbPage)).then(r => r.json()).catch(() => ({}));
    totalPages = Math.min(data.total_pages || 1, 500);
    const batch = data.results || [];
    if (!batch.length) { more = false; break; }
    for (const m of batch) {
      if (!alreadyAdded(m.id, endpoint)) collected.push(m);
    }
    tmdbPage++;
    more = tmdbPage <= totalPages;
  }
  const start = (displayPage - 1) * size;
  return {
    results: collected.slice(start, start + size),
    total_pages: more || collected.length > start + size ? displayPage + 1 : displayPage,
    page: displayPage
  };
}

function paintDiscover(resultsEl, data, endpoint, label, page) {
  const hits = data.results || [];
  window.lastSearchResults = hits.map(m => ({ ...m, media_type: endpoint }));
  const view = getViewMode('search');
  const items = hits.map((m, idx) => renderSearchItem(m, idx, endpoint, view)).join('');
  const total = data.total_pages || 1;
  const bar = pageBar(page, Math.min(total, 50), 'discoverPage');
  const decadePick = window._discover && window._discover.type === 'genres' ? `
    <div class="pick-row">
      <label>Decade
        <select onchange="setGenreDecade(this.value)">
          <option value="" ${searchDecade ? '' : 'selected'}>Any</option>
          ${DECADES.map(d => `<option value="${d}" ${searchDecade === d ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </label>
    </div>` : '';
  resultsEl.innerHTML = `
    <div class="search-box-row">
      <button type="button" class="search-box" onclick="clearDiscover()">Back</button>
      <button type="button" class="search-box" onclick="discoverPage(${page})">Refresh</button>
    </div>
    <div class="search-tools-sticky tab-tools-row" style="justify-content:space-between;">${viewToggle('search')}<button type="button" onclick="clearSearch()">Done</button></div>
    <div class="meta" style="margin-bottom:8px;">${escapeHtml(label)}</div>
    ${decadePick}
    ${bar}
    <div class="list-container ${view}">${items || '<div class="empty">Nothing new here. Try the next page.</div>'}</div>
    ${bar}
  `;
}

function renderSearchItem(m, idx, endpoint, view) {
  rememberResult(m, endpoint);
  const title = endpoint === 'tv' ? m.name : m.title;
  const year = endpoint === 'tv' ? (m.first_air_date || '').slice(0, 4) : (m.release_date || '').slice(0, 4);
  const existing = movies.find(x => String(x.tmdbId) === String(m.id) && (x.mediaType || 'movie') === (endpoint || 'movie'));
  const statusLabel = existing ? ' · Added' : '';
  const halo = existing ? ' added-halo' : '';
  const poster = m.poster_path
    ? `<img src="https://image.tmdb.org/t/p/w342${m.poster_path}" alt="" class="poster">`
    : '<div class="poster poster-placeholder"></div>';
  const small = m.poster_path
    ? `<img src="https://image.tmdb.org/t/p/w92${m.poster_path}" style="width:42px; height:63px; border-radius:4px; object-fit:cover; margin-right:8px;">`
    : '<div style="width:42px; height:63px; background:#222; border-radius:4px; margin-right:8px;"></div>';
  const fresh = justAdded && justAdded.key === ('btn:' + m.id + ':' + endpoint) && Date.now() - justAdded.at < 10000;
  const add = existing && !fresh
    ? `<button type="button" class="added-btn" disabled>Added</button>`
    : `<button type="button" class="add-btn" data-id="${m.id}" data-type="${endpoint}" onclick="addResult(this)">Add</button>`;
  const details = `<button onclick="showSearchDetails(${m.id}, '${endpoint}')">Details</button>`;

  if (view === 'bullet') {
    return `<div class="bullet-item${halo}" data-result="${idx}" data-media="${endpoint}">
      <span class="bullet-title">${escapeHtml(title)}${statusLabel}</span>
      <span class="bullet-actions" onclick="event.stopPropagation()">${details}${add}</span>
    </div>`;
  }
  if (view === 'large') {
    return `<div class="poster-card${halo}" data-result="${idx}" data-media="${endpoint}">
      <div onclick="showSearchDetails(${m.id}, '${endpoint}')" style="cursor:pointer;">
        ${poster}
        <div class="poster-title">${escapeHtml(title)}</div>
        <div class="poster-meta">${year}</div>
      </div>
      <div class="poster-actions" onclick="event.stopPropagation()">${details}${add}</div>
    </div>`;
  }
  return `<div class="card${halo}" data-result="${idx}" data-media="${endpoint}" style="display:flex; align-items:center; padding:8px;">
    ${small}
    <div style="flex:1;">
      <div class="title">${escapeHtml(title)}${statusLabel}</div>
      <div class="meta">${year}</div>
    </div>
    <div style="display:flex; gap:4px;">${details}${add}</div>
  </div>`;
}

function titleVariants(query) {
  const fixes = { resevior: 'reservoir', reservior: 'reservoir', resevoir: 'reservoir', reciev: 'receiv' };
  const words = query.toLowerCase().split(/\s+/);
  const out = new Set();
  words.forEach((w, i) => {
    if (fixes[w]) {
      const copy = words.slice();
      copy[i] = fixes[w];
      out.add(copy.join(' '));
    }
    if (w.includes('e') && w.includes('i')) {
      const swapped = w.replace('e', 'i').replace('i', 'e');
      if (swapped !== w) {
        const copy = words.slice();
        copy[i] = swapped;
        out.add(copy.join(' '));
      }
    }
  });
  return [...out];
}

function renderDiscoverResults(data, resultsEl, page, endpoint, apiKey) {
  if (!data.results || data.results.length === 0) {
    resultsEl.innerHTML = '<div class="empty">No results.</div>';
    return;
  }
  const items = data.results.slice(0, 10);
  window.lastSearchResults = items.map(m => ({ ...m, media_type: endpoint }));
  let html = items.map((m, idx) => {
    const title = endpoint === 'tv' ? m.name : m.title;
    const year = endpoint === 'tv' ? (m.first_air_date || '').slice(0, 4) : (m.release_date || '').slice(0, 4);
    const poster = m.poster_path
      ? `<img src="https://image.tmdb.org/t/p/w92${m.poster_path}" style="width:42px; height:63px; border-radius:4px; object-fit:cover; margin-right:8px;">`
      : '<div style="width:42px; height:63px; background:#222; border-radius:4px; margin-right:8px;"></div>';
    return `
      <div class="card" style="display:flex; align-items:center; padding:8px;">
        ${poster}
        <div style="flex:1;">
          <div class="title">${escapeHtml(title)} <span style="color:#a89880; font-size:0.7rem;">(${endpoint === 'tv' ? 'TV' : 'Movie'})</span></div>
          <div class="meta">${year}</div>
        </div>
        <div style="display:flex; gap:4px;">
          <button onclick="event.stopPropagation(); showSearchDetails(${m.id}, '${endpoint}')" style="font-size:0.7rem; padding:4px 8px;">Details</button>
          <button type="button" onclick="confirmAdd('box-${idx}', () => addFromSearchIndex(${idx}))" style="font-size:0.7rem; padding:4px 8px; background:#e50914;">Add</button>
        </div>
      </div>
    `;
  }).join('');
  const totalPages = data.total_pages || 1;
  const bar = pageBar(page, totalPages);
  const done = `<div class="page-bar"><button type="button" onclick="clearResults()">Done</button></div>`;
  resultsEl.innerHTML = done + bar + html + bar;
}

function renderPersonResults(items, resultsEl, apiKey) {
  window.lastSearchResults = items;
  const html = items.map((m, idx) => {
    const isTV = m.media_type === 'tv';
    const title = isTV ? m.name : m.title;
    const year = isTV ? (m.first_air_date || '').slice(0, 4) : (m.release_date || '').slice(0, 4);
    const poster = m.poster_path
      ? `<img src="https://image.tmdb.org/t/p/w92${m.poster_path}" style="width:42px; height:63px; border-radius:4px; object-fit:cover; margin-right:8px;">`
      : '<div style="width:42px; height:63px; background:#222; border-radius:4px; margin-right:8px;"></div>';
    return `
      <div class="card" style="display:flex; align-items:center; padding:8px;">
        ${poster}
        <div style="flex:1;">
          <div class="title">${escapeHtml(title)} <span style="color:#a89880; font-size:0.7rem;">(${isTV ? 'TV' : 'Movie'})</span></div>
          <div class="meta">${year}</div>
        </div>
        <div style="display:flex; gap:4px;">
          <button onclick="event.stopPropagation(); showSearchDetails(${m.id}, '${m.media_type}')" style="font-size:0.7rem; padding:4px 8px;">Details</button>
          <button type="button" onclick="confirmAdd('box-${idx}', () => addFromSearchIndex(${idx}))" style="font-size:0.7rem; padding:4px 8px; background:#e50914;">Add</button>
        </div>
      </div>
    `;
  }).join('');
  resultsEl.innerHTML = `<div class="page-bar"><button type="button" onclick="clearResults()">Done</button></div>` + html;
}


function showRecentSearches() {
  const resultsEl = document.getElementById('searchResults');
  const recent = JSON.parse(localStorage.getItem('recentSearches') || '[]');
  if (recent.length === 0) {
    resultsEl.innerHTML = '';
    return;
  }
  resultsEl.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
      <span style="color:#a89880; font-size:0.8rem;">Recent searches</span>
      <button onclick="clearSearchHistory()" style="font-size:0.7rem; padding:3px 8px; background:#5a1a1a;">Clear</button>
    </div>
  ` + recent.map(q => `
    <div class="card" style="cursor:pointer; padding:8px;" onclick="document.getElementById('searchQuery').value='${escapeHtml(q).replace(/'/g, "\\'")}'; searchMovies();">
      ${escapeHtml(q)}
    </div>
  `).join('');
}

function libraryPayload() {
  const session = sbSession();
  return {
    profile: {
      email: session?.user?.email || savedLogin().email || '',
      username: localStorage.getItem('ledgerName') || '',
      phone: localStorage.getItem('ledgerPhone') || '',
      bio: localStorage.getItem('ledgerBio') || '',
      avatar: localStorage.getItem('ledgerAvatar') || '',
      avatarRaw: localStorage.getItem('ledgerAvatarRaw') || ''
    },
    movies,
    folders: customFolders,
    views: JSON.parse(localStorage.getItem('viewModes') || '{}'),
    look: lookSnapshot(),
    reminders: getReminders(),
    remindTime: reminderTime(),
    house: houses()[0] || null,
    houses: houses(),
    tmdbKey: tmdbKey() || '',
    exportedAt: new Date().toISOString()
  };
}

async function saveLibrary() {
  const session = await ensureSession();
  if (!session?.user?.id) return false;
  const data = libraryPayload();
  const body = JSON.stringify(data);
  const res = await fetch(SUPABASE_URL + '/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    headers: { ...sbHeaders(true), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: session.user.id, library: body, email: session.user.email || '' })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    showToast(err.message || 'Could not save the library');
    return false;
  }
  localStorage.setItem('personalDefaults', JSON.stringify(lookSnapshot()));
  showToast('Saved');
  return true;
}

function exportData() {
  const data = libraryPayload();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'film-ledger-backup.json';
  a.click();
  URL.revokeObjectURL(a.href);
  saveLibrary();
}

function askConfirm(message, onYes) {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:360px; width:100%; padding:18px;">
      <p style="margin-bottom:14px; line-height:1.4;">${escapeHtml(message)}</p>
      <div style="display:flex; gap:8px;">
        <button type="button" id="confirmYes" style="flex:1; background:#d4af37; color:#1a1408; border-color:#d4af37; font-weight:700;">Yes</button>
        <button type="button" id="confirmNo" style="flex:1;">Cancel</button>
      </div>
    </div>`;
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
  modal.querySelector('#confirmNo').onclick = () => modal.remove();
  modal.querySelector('#confirmYes').onclick = () => { modal.remove(); onYes(); };
}

function importData(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      const list = Array.isArray(parsed) ? parsed : (parsed.movies || parsed.library || parsed.items);
      if (!Array.isArray(list)) throw new Error('No movie list in that file');
      const choice = confirm('Merge into your library?\n\nOK = merge (keep yours, add new)\nCancel = replace everything');
      pushUndo();
      if (choice) {
        const have = new Set(movies.map(m => (m.mediaType || 'movie') + ':' + m.tmdbId));
        let added = 0;
        list.forEach(m => {
          const key = (m.mediaType || 'movie') + ':' + m.tmdbId;
          if (!have.has(key)) { movies.push(m); have.add(key); added++; }
        });
        if (parsed && parsed.tmdbKey && !tmdbKey()) localStorage.setItem('tmdbKey', parsed.tmdbKey);
        if (parsed && parsed.views) localStorage.setItem('viewModes', JSON.stringify(parsed.views));
        if (parsed && Array.isArray(parsed.reminders)) localStorage.setItem('reminders', JSON.stringify(parsed.reminders));
        if (parsed && parsed.remindTime) localStorage.setItem('remindTime', parsed.remindTime);
        save();
        render();
        showToast('Merged ' + added + ' new items. <button onclick="undo()">Undo</button>');
      } else {
        movies = list;
        if (parsed && parsed.tmdbKey) localStorage.setItem('tmdbKey', parsed.tmdbKey);
        if (parsed && parsed.views) localStorage.setItem('viewModes', JSON.stringify(parsed.views));
        if (parsed && Array.isArray(parsed.reminders)) localStorage.setItem('reminders', JSON.stringify(parsed.reminders));
        if (parsed && parsed.remindTime) localStorage.setItem('remindTime', parsed.remindTime);
        save();
        render();
        showToast('Replaced with ' + movies.length + ' items. <button onclick="undo()">Undo</button>');
      }
    } catch (err) {
      alert('Could not import: ' + err.message);
    }
  };
  reader.onerror = () => alert('Could not read that file.');
  reader.readAsText(file);
}

function clearSearchHistory() {
  localStorage.removeItem('recentSearches');
  document.getElementById('searchResults').innerHTML = '';
}

// Show recent on focus
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('searchQuery');
  if (input) {
    input.addEventListener('focus', showRecentSearches);
  }
});

function removeFromLibrary(tmdbId, mediaType) {
  const m = movies.find(x => x.tmdbId === tmdbId && x.mediaType === mediaType);
  if (!m) return;
  askConfirm(`Remove "${m.title}" from your library?`, () => {
    movies = movies.filter(x => x.id !== m.id);
    save();
    render();
    searchMovies();
  });
}

function addFromSearchIndex(idx, forcedType) {
  const m = window.lastSearchResults?.[idx];
  if (!m) { showToast('Could not add'); return; }
  const isTV = forcedType === 'tv' || m.media_type === 'tv' || currentMode === 'tv';
  const title = (isTV ? m.name : m.title) || m.name || m.title || 'Untitled';
  const year = isTV ? (m.first_air_date || '').slice(0, 4) : (m.release_date || m.first_air_date || '').slice(0, 4);
  const mediaType = isTV ? 'tv' : 'movie';
  addFromSearch(m.id, title, year, (m.genre_ids || []).join(','), m.overview || '', mediaType, m.poster_path || '', 'streaming');
  const added = movies[movies.length - 1];
  if (added && added.tmdbId === m.id) added.language = languageCode(m.details || m);
}

function addFromSearch(tmdbId, title, year, genreIds, overview, mediaType, posterPath, origin, isFree) {
  try {
  if (movies.some(m => String(m.tmdbId) === String(tmdbId) && (m.mediaType || 'movie') === (mediaType || 'movie'))) {
    showToast('Already in your library');
    return;
  }
  const genreMap = {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
    99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
    27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
    53: 'Thriller', 10752: 'War', 37: 'Western',
    10759: 'Action & Adventure', 10762: 'Kids', 10765: 'Sci-Fi & Fantasy'
  };
  const genres = (genreIds || '').split(',').filter(Boolean)
    .map(id => genreMap[id] || '').filter(Boolean).join(', ');

  const text = (title + ' ' + (overview || '')).toLowerCase();
  let season = '';
  if (text.includes('christmas') || text.includes('xmas') || text.includes('holiday')) season = 'Christmas';
  else if (text.includes('halloween')) season = 'Halloween';
  else if (text.includes('valentine')) season = "Valentine's";
  else if (text.includes('summer')) season = 'Summer';
  else if (text.includes('thanksgiving')) season = 'Thanksgiving';

  const folder = decadeFolder(year);
  if (folder) ensureFolder(folder);
  const item = {
    id: Date.now().toString(),
    tmdbId,
    mediaType: mediaType || 'movie',
    title,
    year: year ? parseInt(year) : null,
    genre: genres,
    season,
    notes: '',
    overview: (overview || '').slice(0, 280),
    poster: posterPath || '',
    origin: origin || '',
    language: '',
    folder: decadeFolder(year) || '',
    folders: decadeFolder(year) ? [decadeFolder(year)] : [],
    director: '',
    cast: '',
    series: '',
    runtime: null,
    status: 'watchlist',
    rating: null,
    added: new Date().toISOString()
  };
  movies.push(item);
  save();
  fillCredits(item);
  renderList('watchlist', m => m.status === 'watchlist');
  markSearchResultAdded(tmdbId, mediaType, title);
  paintAdded(tmdbId, mediaType);
  paintAllAdded();
  } catch (err) {
    showToast('Could not add: ' + (err.message || 'error'));
  }
}

async function fillCredits(m) {
  const apiKey = tmdbKey();
  if (!apiKey || !m.tmdbId) return;
  try {
    const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
    const det = await tmdbFetch(`${endpoint}/${m.tmdbId}&append_to_response=credits`).then(r => r.json());
    if (det.runtime) m.runtime = det.runtime;
    else if (det.episode_run_time && det.episode_run_time[0]) m.runtime = det.episode_run_time[0];
    const director = (det.credits?.crew || []).find(c => c.job === 'Director' || c.job === 'Series Director');
    if (director) m.director = director.name;
    const created = (det.created_by || [])[0];
    if (!m.director && created) m.director = created.name;
    const cast = (det.credits?.cast || []).slice(0, 6).map(c => c.name);
    if (cast.length) m.cast = cast.join(', ');
    if (det.belongs_to_collection) m.series = det.belongs_to_collection.name;
    save();
  } catch {}
}

function markSearchResultAdded(tmdbId, mediaType, title) {
  const id = String(tmdbId);
  document.querySelectorAll(`[data-id="${id}"]`).forEach(btn => {
    const card = btn.closest('.poster-card, .card, .bullet-item, .search-box');
    if (card) card.classList.add('added-halo');
    btn.textContent = 'Added';
    btn.disabled = true;
    btn.className = 'added-btn';
  });
}

function showToast(message) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.innerHTML = message;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    const box = document.getElementById('toast');
    if (box) box.classList.remove('show');
  }, 3500);
}

function editRating(id) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:360px; width:100%; padding:18px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
        <h3 style="font-size:1.05rem;">Rate ${escapeHtml(m.title)}</h3>
        <button type="button" onclick="this.closest('.sheet').remove()" style="background:none; border:none; color:#a89880; font-size:1.4rem; cursor:pointer;">×</button>
      </div>
      <p style="color:#a89880; font-size:0.82rem; margin-bottom:12px;">0–100. Saving marks it watched.</p>
      <div class="rate-row">
        <button type="button" class="rate-step" onclick="stepRating(-1)">−</button>
        <input id="rateInput" type="number" min="0" max="100" inputmode="numeric" value="${m.rating != null ? m.rating : ''}" placeholder="0–100">
        <button type="button" class="rate-step" onclick="stepRating(1)">+</button>
      </div>
      <div style="display:flex; gap:8px;">
        <button type="button" onclick="saveRating('${m.id}')" style="flex:1; background:#d4af37; color:#1a1408; border-color:#d4af37; font-weight:700;">Save</button>
        <button type="button" onclick="this.closest('.sheet').remove()" style="flex:1;">Cancel</button>
      </div>
    </div>
  `;
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
  const input = document.getElementById('rateInput');
  if (input) {
    input.focus();
    input.select();
    input.addEventListener('keydown', e => { if (e.key === 'Enter') saveRating(id); });
  }
}

function stepRating(delta) {
  const input = document.getElementById('rateInput');
  if (!input) return;
  let n = parseInt(input.value, 10);
  if (isNaN(n)) n = 0;
  n = Math.max(0, Math.min(100, n + delta));
  input.value = n;
}

function saveRating(id) {
  const m = movies.find(x => x.id === id);
  const input = document.getElementById('rateInput');
  if (!m || !input) return;
  const num = parseInt(input.value, 10);
  if (isNaN(num) || num < 0 || num > 100) {
    alert('Enter a number between 0 and 100');
    return;
  }
  m.rating = num;
  m.status = 'watched';
  if (!m.watchedDate) m.watchedDate = new Date().toISOString().slice(0, 10);
  save();
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  render();
  showToast('Rated ' + num + '% · watched');
}

function setStatus(id, status) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  askConfirm(`Move "${m.title}" to ${status}?`, () => {
    m.status = status;
    if (status === 'watched' && !m.watchedDate) m.watchedDate = new Date().toISOString().slice(0, 10);
    save();
    render();
  });
}

function deleteMovie(id) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  askConfirm(`Delete "${m.title}" permanently?`, () => {
    pushUndo();
    movies = movies.filter(x => x.id !== id);
    save();
    document.querySelectorAll('.sheet').forEach(el => el.remove());
    render();
    showToast('Deleted. <button onclick="undo()">Undo</button>');
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '\u0026amp;')
    .replace(/</g, '\u0026lt;')
    .replace(/>/g, '\u0026gt;')
    .replace(/"/g, '\u0026quot;')
    .replace(/'/g, '&#39;');
}

function jsArg(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ').replace(/</g, '\\u003c');
}

function renderStats() {
  const el = document.getElementById('stats');
  if (!el) return;
  const list = filtered();
  const watched = list.filter(m => m.status === 'watched');
  const rated = watched.filter(m => m.rating != null);
  const avg = rated.length ? Math.round(rated.reduce((s, m) => s + m.rating, 0) / rated.length) : null;
  const favs = watched.filter(m => m.favorite).length;
  const watchlist = list.filter(m => m.status === 'watchlist').length;
  const watching = list.filter(m => m.status === 'watching').length;
  const highest = rated.length ? rated.reduce((a, b) => (a.rating > b.rating ? a : b)) : null;
  const lowest = rated.length ? rated.reduce((a, b) => (a.rating < b.rating ? a : b)) : null;
  const theatrical = watched.filter(m => m.origin === 'theatrical').length;
  const moviesN = watched.filter(m => (m.mediaType || 'movie') !== 'tv').length;
  const tvN = watched.filter(m => m.mediaType === 'tv').length;
  const runtime = watched.reduce((s, m) => s + (Number(m.runtime) || 0), 0);
  const runtimeLabel = runtime ? Math.round(runtime / 60) + 'h' : '—';

  const bands = [
    ['90+', rated.filter(m => m.rating >= 90).length],
    ['80s', rated.filter(m => m.rating >= 80 && m.rating < 90).length],
    ['70s', rated.filter(m => m.rating >= 70 && m.rating < 80).length],
    ['Under 70', rated.filter(m => m.rating < 70).length]
  ].filter(([, n]) => n);

  const genreOf = (items) => {
    const bag = {};
    items.forEach(m => {
      (m.genre || '').split(',').forEach(g => {
        const name = g.trim();
        if (name) bag[name] = (bag[name] || 0) + 1;
      });
    });
    return Object.entries(bag).sort((a, b) => b[1] - a[1]);
  };
  const movieGenres = genreOf(watched.filter(m => (m.mediaType || 'movie') !== 'tv'));
  const tvGenres = genreOf(watched.filter(m => m.mediaType === 'tv'));

  const countryOf = (items) => {
    const bag = {};
    items.forEach(m => {
      const name = (m.country || '').trim();
      if (!name) return;
      bag[name] = (bag[name] || 0) + 1;
    });
    return Object.entries(bag).sort((a, b) => b[1] - a[1]);
  };
  const movieCountries = countryOf(watched.filter(m => (m.mediaType || 'movie') !== 'tv'));
  const tvCountries = countryOf(watched.filter(m => m.mediaType === 'tv'));

  const decadeBag = {};
  watched.forEach(m => {
    if (!m.year) return;
    const dec = Math.floor(m.year / 10) * 10;
    if (!decadeBag[dec]) decadeBag[dec] = { n: 0, sum: 0, rated: 0, best: null };
    decadeBag[dec].n += 1;
    if (m.rating != null) {
      decadeBag[dec].sum += m.rating;
      decadeBag[dec].rated += 1;
      if (!decadeBag[dec].best || m.rating > decadeBag[dec].best.rating) decadeBag[dec].best = m;
    }
  });
  const decadeRows = Object.entries(decadeBag)
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([d, v]) => {
      const avgD = v.rated ? Math.round(v.sum / v.rated) + '%' : '—';
      const best = v.best ? escapeHtml(v.best.title) : '';
      return `<div style="display:flex; justify-content:space-between; gap:8px; padding:6px 0; border-bottom:1px solid #2a2a2a; font-size:0.9rem;">
        <span>${d}s <span class="meta">· ${v.n}</span></span>
        <span style="color:#d4af37;">${avgD}</span>
        ${best ? `<span class="meta" style="flex:1; text-align:right; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${best}</span>` : ''}
      </div>`;
    });

  const recent = [...watched].sort((a, b) => (Date.parse(b.added || '') || 0) - (Date.parse(a.added || '') || 0)).slice(0, 5);
  const row = (label, n) => `<div style="display:flex; justify-content:space-between; padding:5px 0; border-bottom:1px solid #2a2a2a; font-size:0.9rem;"><span>${escapeHtml(label)}</span><span style="color:#d4af37;">${n}</span></div>`;

  el.innerHTML = `
    <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; margin-bottom:16px;">
      <div class="stat-card"><div class="stat-num">${watched.length}</div><div class="stat-label">Watched</div></div>
      <div class="stat-card"><div class="stat-num">${avg != null ? avg + '%' : '—'}</div><div class="stat-label">Avg Rating</div></div>
      <div class="stat-card"><div class="stat-num">${favs}</div><div class="stat-label">Favorites</div></div>
      <div class="stat-card"><div class="stat-num">${watchlist}</div><div class="stat-label">Watchlist</div></div>
      <div class="stat-card"><div class="stat-num">${watching}</div><div class="stat-label">Watching</div></div>
      <div class="stat-card"><div class="stat-num">${runtimeLabel}</div><div class="stat-label">Runtime</div></div>
    </div>
    ${highest ? `<div style="margin-bottom:12px;"><div class="stat-label" style="margin-bottom:4px;">Highest Rated</div><div style="font-weight:600;">${escapeHtml(highest.title)} <span style="color:#d4af37;">${highest.rating}%</span></div></div>` : ''}
    ${lowest ? `<div style="margin-bottom:16px;"><div class="stat-label" style="margin-bottom:4px;">Lowest Rated</div><div style="font-weight:600;">${escapeHtml(lowest.title)} <span style="color:#d4af37;">${lowest.rating}%</span></div></div>` : ''}
    ${bands.length ? `<div style="margin-bottom:16px;"><div class="stat-label" style="margin-bottom:6px;">Scores</div>${bands.map(([g, n]) => row(g, n)).join('')}</div>` : ''}
    ${movieGenres.length ? `<div style="margin-bottom:16px;"><div class="stat-label" style="margin-bottom:6px;">Movie Genres</div>${movieGenres.map(([g, n]) => row(g, n)).join('')}</div>` : ''}
    ${tvGenres.length ? `<div style="margin-bottom:16px;"><div class="stat-label" style="margin-bottom:6px;">TV Genres</div>${tvGenres.map(([g, n]) => row(g, n)).join('')}</div>` : ''}
    ${decadeRows.length ? `<div style="margin-bottom:16px;"><div class="stat-label" style="margin-bottom:6px;">By Decade <span class="meta">count · avg · best</span></div>${decadeRows.join('')}</div>` : ''}
    ${movieCountries.length ? `<div style="margin-bottom:16px;"><div class="stat-label" style="margin-bottom:6px;">Movie Countries</div>${movieCountries.map(([g, n]) => row(g, n)).join('')}</div>` : ''}
    ${tvCountries.length ? `<div style="margin-bottom:16px;"><div class="stat-label" style="margin-bottom:6px;">TV Countries</div>${tvCountries.map(([g, n]) => row(g, n)).join('')}</div>` : ''}
    ${recent.length ? `<div style="margin-bottom:16px;"><div class="stat-label" style="margin-bottom:6px;">Recently Watched</div>${recent.map(m => row(m.title, m.rating != null ? m.rating + '%' : '—')).join('')}</div>` : ''}
    <div id="favPeople"><div class="empty">Looking up favorite director, actor, and studio...</div></div>
  `;
  loadFavoritePeople(rated);
}

function favOverrides() {
  return JSON.parse(localStorage.getItem('favOverrides') || '{}');
}

function setFavOverride(key) {
  const cur = favOverrides()[key] || '';
  const next = prompt('Set your favorite ' + key + ':', cur);
  if (next == null) return;
  const all = favOverrides();
  all[key] = next.trim();
  localStorage.setItem('favOverrides', JSON.stringify(all));
  window._favPeople = null;
  renderStats();
}

function favLine(label, key, item) {
  const override = favOverrides()[key];
  const name = override || (item && item.name) || '';
  const extra = !override && item ? ` <span style="color:#d4af37;">${item.avg}%</span> <span class="meta">· ${item.n}</span>` : '';
  return `<div style="margin-bottom:10px;">
    <div class="stat-label" style="margin-bottom:4px;">${label}</div>
    <div style="display:flex; align-items:center; gap:8px;">
      <div style="font-weight:600; flex:1;">${name ? escapeHtml(name) + extra : '<span class="meta">None yet</span>'}</div>
      <button type="button" onclick="setFavOverride('${key}')">${name ? 'Edit' : 'Set'}</button>
    </div>
  </div>`;
}
function loadFavoritePeople(rated) {
  const el = document.getElementById('favPeople');
  const apiKey = tmdbKey();
  if (!el) return;
  const pool = rated
    .filter(m => m.tmdbId && (m.favorite || m.rating >= 70))
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, 12);
  const dirs = {}, actors = {}, studios = {}, genres = {}, decades = {};
  const bump = (bag, name, rating) => {
    if (!name) return;
    if (!bag[name]) bag[name] = { sum: 0, n: 0 };
    bag[name].sum += rating;
    bag[name].n += 1;
  };
  pool.forEach(m => {
    const rating = m.rating || 0;
    bump(dirs, m.director, rating);
    (m.cast || '').split(',').slice(0, 2).forEach(c => bump(actors, c.trim(), rating));
    (m.genre || '').split(',').forEach(g => bump(genres, g.trim(), rating));
    if (m.year) bump(decades, Math.floor(m.year / 10) * 10 + 's', rating);
  });
  const best = bag => Object.entries(bag).map(([name, v]) => ({ name, avg: Math.round(v.sum / v.n), n: v.n })).sort((a, b) => b.avg - a.avg || b.n - a.n)[0];
  const paint = () => {
    const html = `<div style="margin-top:8px;">
      ${favLine('Favorite Director', 'director', best(dirs))}
      ${favLine('Favorite Actor', 'actor', best(actors))}
      ${favLine('Favorite Studio', 'studio', best(studios))}
      ${favLine('Favorite Genre', 'genre', best(genres))}
      ${favLine('Favorite Decade', 'decade', best(decades))}
    </div>`;
    if (document.getElementById('favPeople')) document.getElementById('favPeople').innerHTML = html;
  };
  paint();
  if (!apiKey || !pool.length) return;
  Promise.all(pool.map(m => {
    const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
    return tmdbFetch(`${endpoint}/${m.tmdbId}&append_to_response=credits`)
      .then(r => r.json())
      .then(d => ({ m, d }))
      .catch(() => null);
  })).then(rows => {
    rows.filter(Boolean).forEach(({ m, d }) => {
      const rating = m.rating || 0;
      const director = (d.credits?.crew || []).find(c => c.job === 'Director');
      bump(dirs, director?.name || m.director, rating);
      (d.credits?.cast || []).slice(0, 3).forEach(c => bump(actors, c.name, rating));
      (d.production_companies || []).slice(0, 2).forEach(c => bump(studios, c.name, rating));
    });
    paint();
  });
}

const ALL_TABS = [
  ['watchlist', 'Watchlist'],
  ['watching', 'Watching'],
  ['alltime', 'Watched'],
  ['search', 'Search'],
  ['you', 'You'],
  ['settings', 'Settings']
];

const THEME_COLORS = {
  gold: '#d4af37', silver: '#c0c0c0', copper: '#b87333',
  ruby: '#9b111e', emerald: '#50c878', cobalt: '#0047AB',
  tyrian: '#66023c', teal: '#008080'
};

function themeColor() {
  return localStorage.getItem('appColor') || '#d4af37';
}

function themeMode() {
  return localStorage.getItem('appMode') || 'dark';
}

function applyTheme() {
  document.body.dataset.mode = themeMode();
  const color = themeColor();
  document.documentElement.style.setProperty('--accent', color);
  document.documentElement.style.setProperty('--gold', color);
  const custom = localStorage.getItem('appBg');
  const bg = themeMode() === 'light' ? '#f4efe6' : (themeMode() === 'custom' && custom ? custom : '#0c0b0a');
  document.documentElement.style.setProperty('--bg', bg);
  document.body.style.background = bg;
  document.documentElement.style.setProperty('--surface', 'color-mix(in srgb, ' + bg + ' 72%, #000)');
  document.documentElement.style.setProperty('--card', 'color-mix(in srgb, ' + bg + ' 82%, #000)');
  document.documentElement.style.setProperty('--border', 'color-mix(in srgb, ' + bg + ' 55%, #000)');
}

function openColorPick(kind) {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const current = kind === 'bg' ? (localStorage.getItem('appBg') || '#1a1714') : themeColor();
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:280px; width:100%; padding:14px;">
      <div class="stat-label" style="margin-bottom:8px;">${kind === 'bg' ? 'Background' : 'Color'}</div>
      <input id="pickColor" type="color" value="${current}" style="width:100%; height:60px; border:none; background:none; margin-bottom:10px;">
      <div class="backup-actions">
        <button type="button" onclick="applyColorPick('${kind}')">Save</button>
        <button type="button" onclick="this.closest('.sheet').remove()">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

function applyColorPick(kind) {
  const hex = document.getElementById('pickColor')?.value;
  if (!hex) return;
  if (kind === 'bg') setCustomBg(hex);
  else setThemeColor(hex);
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  renderSettings();
}

function setCustomBg(hex, rerender) {
  localStorage.setItem('appBg', hex);
  localStorage.setItem('appMode', 'custom');
  applyTheme();
  if (rerender) renderSettings();
}

function setThemeColor(hex, live) {
  localStorage.setItem('appColor', hex);
  applyTheme();
  if (!live) renderSettings();
}

function setThemeMode(mode) {
  localStorage.setItem('appMode', mode);
  applyTheme();
  renderSettings();
}

function fontPreset() {
  return localStorage.getItem('fontPreset') || 'small';
}

function applyFontPreset() {
  document.body.classList.remove('font-small', 'font-medium', 'font-large');
  document.body.classList.add('font-' + fontPreset());
}

async function shareProfile() {
  const name = displayName();
  if (!name || name === 'You') { showToast('Set a username first'); return; }
  const text = 'Add me on Film Ledger: ' + name;
  if (navigator.share) {
    try { await navigator.share({ title: 'Film Ledger', text }); return; } catch {}
  }
  try {
    await navigator.clipboard.writeText(name);
    showToast('Username copied');
  } catch {
    showToast(text);
  }
}

function leanOn() {
  return localStorage.getItem('lean') === '1';
}

function setLean(on) {
  localStorage.setItem('lean', on ? '1' : '0');
  document.body.classList.toggle('lean', !!on);
  if (accountReady) saveLibrary();
  render();
  renderSearchTab();
  renderSettings();
}

const APP_FONTS = [
  ['Cinzel', "'Cinzel', serif"],
  ['Cormorant', "'Cormorant Garamond', serif"],
  ['Cardo', "'Cardo', serif"],
  ['Oswald', "'Oswald', sans-serif"],
  ['Georgia', 'Georgia, serif'],
  ['Palatino', 'Palatino, serif'],
  ['Times', "'Times New Roman', serif"],
  ['Courier', "'Courier New', monospace"]
];

function appFont() {
  return localStorage.getItem('appFont') || 'Oswald';
}

function setAppFont(name) {
  const top = window.scrollY || 0;
  localStorage.setItem('appFont', name);
  applyFont();
  document.querySelectorAll('[data-font-pick]').forEach(b => b.classList.toggle('on', b.dataset.fontPick === name));
  window.scrollTo(0, top);
}

function setFontPreset(size) {
  const top = window.scrollY || 0;
  localStorage.setItem('fontPreset', size);
  applyFontPreset();
  document.querySelectorAll('[data-size-pick]').forEach(b => b.classList.toggle('on', b.dataset.sizePick === size));
  window.scrollTo(0, top);
}

async function importFont(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const buf = await file.arrayBuffer();
  const face = new FontFace('ImportedFont', buf);
  await face.load();
  document.fonts.add(face);
  localStorage.setItem('appFont', 'ImportedFont');
  applyFont();
  showToast('Font imported');
  renderSettings();
}

function applyFont() {
  const name = appFont();
  const pick = APP_FONTS.find(([n]) => n === name);
  const family = pick ? pick[1] : name;
  document.documentElement.style.fontFamily = family;
  document.body.style.fontFamily = family;
  document.body.dataset.font = name;
}

function getReminders() {
  return JSON.parse(localStorage.getItem('reminders') || '[]');
}

function saveReminders(list) {
  localStorage.setItem('reminders', JSON.stringify(list));
}

function reminderTime() {
  return localStorage.getItem('remindTime') || '20:00';
}

function setReminderTime(value) {
  if (/^\d{2}:\d{2}$/.test(value)) localStorage.setItem('remindTime', value);
}

function randomRemindOn() {
  return localStorage.getItem('remindRandom') === '1';
}

function toggleRandomRemind() {
  const on = !randomRemindOn();
  localStorage.setItem('remindRandom', on ? '1' : '0');
  if (on) askNotify();
  renderSettings();
}

function askNotify() {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
}

function remindMovie(id) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:320px; width:100%; padding:14px;">
      <div class="stat-label" style="margin-bottom:8px;">Remind me</div>
      <p class="backup-note" style="margin-bottom:8px;">${escapeHtml(m.title)}</p>
      <input id="remindAt" type="time" value="${reminderTime()}" style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin-bottom:10px;">
      <div class="backup-actions">
        <button type="button" onclick="saveRemindSheet('${m.id}')">Save</button>
        <button type="button" onclick="this.closest('.sheet').remove()">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

function saveRemindSheet(id) {
  const m = movies.find(x => x.id === id);
  if (!m) return;
  const time = document.getElementById('remindAt')?.value || reminderTime();
  const at = nextRemindTime(time);
  const list = getReminders().filter(r => r.movieId !== id);
  list.push({ id: Date.now().toString(), movieId: id, title: m.title, at });
  saveReminders(list);
  askNotify();
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  showToast('Reminder set for ' + m.title);
}

function nextRemindTime(hhmm) {
  const now = new Date();
  const [h, min] = (hhmm && /^\d{1,2}:\d{2}$/.test(hhmm) ? hhmm : reminderTime()).split(':').map(Number);
  const when = new Date(now);
  when.setHours(h, min || 0, 0, 0);
  if (when <= now) when.setDate(when.getDate() + 1);
  return when.getTime();
}

function removeReminder(id) {
  saveReminders(getReminders().filter(r => r.id !== id));
  renderSettings();
}

function checkReminders() {
  const now = Date.now();
  const list = getReminders();
  const due = list.filter(r => r.at <= now);
  if (randomRemindOn()) {
    const last = Number(localStorage.getItem('lastRandomRemind') || 0);
    const today = new Date();
    const [h, min] = reminderTime().split(':').map(Number);
    today.setHours(h, min || 0, 0, 0);
    if (now >= today.getTime() && last < today.getTime()) {
      const pool = movies.filter(m => m.status === 'watchlist');
      if (pool.length) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        due.push({ id: 'random', title: pick.title, movieId: pick.id });
      }
      localStorage.setItem('lastRandomRemind', String(now));
    }
  }
  due.forEach(r => fireReminder(r));
  if (due.some(r => r.id !== 'random')) saveReminders(list.filter(r => r.at > now));
}

function fireReminder(r) {
  const text = 'Time to watch ' + r.title;
  showToast(text);
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('Film Ledger', { body: text });
  }
}

setInterval(checkReminders, 60000);
checkReminders();

const SUPABASE_URL = 'https://dmwxmyoowfdljjbupgni.supabase.co';
const SUPABASE_KEY = 'sb_publishable_hXjrysPU7Me8JbCWwasTYw_b7QfOQ8Z';

function savedLogin() {
  try { return JSON.parse(localStorage.getItem('ledgerLogin') || 'null') || {}; } catch { return {}; }
}

async function saveToKeychain(email, password) {
  if (!email || !password || !window.PasswordCredential) return;
  try {
    const cred = new PasswordCredential({ id: email, password, name: email });
    await navigator.credentials.store(cred);
    showToast('Saved for Face ID');
  } catch {}
}

async function fillFromKeychain() {
  if (!navigator.credentials?.get) { showToast('This phone cannot fill a saved login'); return; }
  try {
    const cred = await navigator.credentials.get({ password: true, mediation: 'required' });
    if (!cred) return;
    const email = document.getElementById('acctEmail');
    const password = document.getElementById('acctPassword');
    if (email) email.value = cred.id || '';
    if (password) password.value = cred.password || '';
    logInAccount();
  } catch {
    showToast('No saved login');
  }
}

function rememberLogin(email, password, username) {
  const prev = savedLogin();
  localStorage.setItem('ledgerLogin', JSON.stringify({
    email: email || prev.email || '',
    password: password || prev.password || '',
    username: username || prev.username || ''
  }));
}

function usernameOk(name) {
  if (name === 'Anakin Skywalker') return true;
  return /^[A-Za-z0-9_]{2,24}$/.test(name);
}

function tidyUsername(name) {
  if (name === 'Anakin Skywalker') return name;
  return String(name || '').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_]/g, '');
}

function randomUsername() {
  const chars = 'abcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function displayName() {
  if (localStorage.getItem('ledgerHidden') === '1') return 'You';
  return localStorage.getItem('ledgerName') || 'You';
}

function requireAccount() {
  const on = !!sbSession()?.user || exploring();
  document.querySelectorAll('#subnav button').forEach(btn => {
    if (btn.dataset.tab === 'settings') return;
    btn.hidden = !on && btn.dataset.tab !== 'settings';
  });
  const friends = document.querySelector('#subnav button[data-tab="friends"]');
  if (friends) friends.hidden = !sbSession()?.user;
  if (!on) showTab('settings');
}

function applyDisplayName() {
  const btn = document.querySelector('#subnav button[data-tab="you"]');
  if (btn) btn.textContent = displayName();
  requireAccount();
}

function sbSession() {
  try { return JSON.parse(localStorage.getItem('sbSession') || 'null'); } catch { return null; }
}

function sbHeaders(auth) {
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (auth && sbSession()?.access_token) headers.Authorization = 'Bearer ' + sbSession().access_token;
  return headers;
}

async function sbAuth(path, body) {
  const res = await fetch(SUPABASE_URL + path, { method: 'POST', headers: sbHeaders(false), body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.msg || data.error_description || data.message || 'Request failed');
  return data;
}

function bindAuth() {}

function authNote(message) {
  const el = document.getElementById('authNote');
  if (el) el.textContent = message;
  showToast(message);
}

async function signUpAccount() {
  const email = document.getElementById('acctEmail')?.value.trim();
  const password = document.getElementById('acctPassword')?.value || '';
  if (!email || password.length < 6) { authNote('Email and a 6+ character password'); return; }
  if (!localStorage.getItem('ledgerAgreed')) {
    askConfirm('By creating an account you agree your username is visible to people you add, and you can change it any time. Parody names are fine. Just don\'t impersonate someone to scam them, threaten anyone, or post anything illegal.', () => {
      localStorage.setItem('ledgerAgreed', '1');
      signUpAccount();
    });
    return;
  }
  authNote('Creating account...');
  try {
    const data = await sbAuth('/auth/v1/signup?redirect_to=' + encodeURIComponent('https://mainiak72.github.io/film-ledger/confirm.html'), { email, password });
    rememberLogin(email, password);
    if (data.access_token) {
      saveSession(data);
      await ensureHiddenName();
      authNote('Account created. You are in. No email needed.');
      renderProfile();
    } else if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      authNote('That email already has an account. Press Log in. No new email was sent.');
    } else if (data.user) {
      authNote('Account created. A confirmation email was sent to ' + email + '. Open it, then press Log in. Do not press Create account again.');
    } else {
      authNote('Could not create the account. Try again.');
    }
  } catch (err) {
    const msg = /rate/i.test(err.message)
      ? 'Too many emails were sent. Wait about an hour. If you already created the account, just press Log in.'
      : /already|registered/i.test(err.message)
      ? 'That email already has an account. Press Log in.'
      : err.message;
    authNote(msg);
  }
}

async function recoverAccount() {
  const email = document.getElementById('acctEmail')?.value.trim();
  const phone = document.getElementById('acctPhone')?.value.trim();
  if (!email && !phone) { authNote('Type your email or phone first'); return; }
  authNote('Sending recovery...');
  try {
    if (email) {
      await sbAuth('/auth/v1/recover?redirect_to=' + encodeURIComponent('https://mainiak72.github.io/film-ledger/confirm.html'), { email });
      authNote('Password reset email sent to ' + email + '. Open it to set a new password. This is the only email Log in will not send.');
    } else {
      await sbAuth('/auth/v1/otp', { phone });
      authNote('Recovery code sent to that phone. Phone login has to be on in Supabase.');
    }
  } catch (err) {
    authNote(err.message || 'Could not send recovery');
  }
}

async function logInAccount() {
  const email = document.getElementById('acctEmail')?.value.trim();
  const password = document.getElementById('acctPassword')?.value || '';
  if (!email || !password) { authNote('Email and password'); return; }
  authNote('Logging in...');
  const btn = document.querySelector('[data-auth="login"]');
  if (btn) btn.textContent = '...';
  try {
    const data = await sbAuth('/auth/v1/token?grant_type=password', { email, password });
    rememberLogin(email, password);
    saveSession(data);
    localStorage.removeItem('exploring');
    localStorage.setItem('tourDone', '1');
    saveToKeychain(email, password);
    localStorage.removeItem('ledgerHidden');
    const fresh = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: sbHeaders(true) }).then(r => r.json()).catch(() => ({}));
    if (fresh?.id) {
      const session = sbSession();
      session.user = fresh;
      localStorage.setItem('sbSession', JSON.stringify(session));
    }
    await loadProfile();
    await loadPaid();
    await pullMovies();
    accountReady = true;
    authNote('Logged in');
    renderProfile();
    const nameEl = document.getElementById('profileName');
    const phoneEl = document.getElementById('profilePhone');
    if (nameEl && localStorage.getItem('ledgerName')) nameEl.value = localStorage.getItem('ledgerName');
    if (phoneEl && localStorage.getItem('ledgerPhone')) phoneEl.value = localStorage.getItem('ledgerPhone');
  } catch (err) {
    const msg = /not confirmed/i.test(err.message)
      ? 'This email is not confirmed yet. Use the email already sent, then log in. Log in does not send another email.'
      : /invalid/i.test(err.message)
      ? 'Wrong email or password. Log in does not send an email.'
      : (err.message || 'Login failed');
    authNote(msg);
    const btn = document.querySelector('[data-auth="login"]');
    if (btn) btn.textContent = 'Log in';
  }
}

function logOutAccount() {
  localStorage.removeItem('sbSession');
  localStorage.removeItem('ledgerName');
  localStorage.removeItem('ledgerBio');
  localStorage.removeItem('ledgerPhone');
  localStorage.removeItem('ledgerAvatar');
  localStorage.removeItem('reminders');
  localStorage.removeItem('remindTime');
  localStorage.removeItem('remindRandom');
  localStorage.removeItem('exploring');
  clearLook();
  applyDisplayName();
  showToast('Logged out');
  renderProfile();
  renderSettings();
  if (document.getElementById('friends')?.classList.contains('active')) showTab('settings');
}

function saveSession(data, previous) {
  const expiresIn = Number(data.expires_in || 3600);
  const next = {
    ...(previous || {}),
    ...data,
    user: data.user || previous?.user,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + expiresIn
  };
  localStorage.setItem('sbSession', JSON.stringify(next));
  return next;
}

async function ensureSession() {
  const session = sbSession();
  if (!session?.refresh_token) return session;
  const exp = session.expires_at ? session.expires_at * 1000 : 0;
  if (exp && Date.now() < exp - 120000) return session;
  try {
    const data = await sbAuth('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token });
    return saveSession(data, session);
  } catch {
    return session;
  }
}

setInterval(() => { ensureSession(); }, 10 * 60 * 1000);
ensureSession();

async function ensureHiddenName() {
  const session = await ensureSession();
  if (!session?.user?.id) return;
  if (localStorage.getItem('ledgerName') && localStorage.getItem('ledgerHidden') !== '1') return;
  const name = randomUsername();
  localStorage.setItem('ledgerName', name);
  localStorage.setItem('ledgerHidden', '1');
  await fetch(SUPABASE_URL + '/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    headers: { ...sbHeaders(true), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: session.user.id, username: name, email: session.user.email || '' })
  });
}

async function loadProfile() {
  const session = await ensureSession();
  if (!session?.user?.id) return;
  const metaName = session.user.user_metadata?.username || '';
  const metaPhone = session.user.user_metadata?.phone || '';
  const res = await fetch(SUPABASE_URL + '/rest/v1/profiles?id=eq.' + session.user.id + '&select=username,phone', { headers: sbHeaders(true) });
  const rows = res.ok ? await res.json() : [];
  const row = rows[0] || {};
  const found = row.username || metaName;
  const foundPhone = row.phone || metaPhone;
  if (found) {
    localStorage.setItem('ledgerName', found);
    localStorage.removeItem('ledgerHidden');
    rememberLogin(savedLogin().email || session.user.email || '', savedLogin().password || '', found);
  }
  if (foundPhone) localStorage.setItem('ledgerPhone', foundPhone);
  const name = document.getElementById('profileName');
  const phone = document.getElementById('profilePhone');
  if (name && document.activeElement !== name) name.value = localStorage.getItem('ledgerHidden') === '1' ? '' : (localStorage.getItem('ledgerName') || '');
  if (phone && document.activeElement !== phone) phone.value = row.phone || localStorage.getItem('ledgerPhone') || '';
  applyDisplayName();
}

async function saveNameToAccount(username, phone) {
  const session = await ensureSession();
  if (!session?.user?.id || !username) return;
  await fetch(SUPABASE_URL + '/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    headers: { ...sbHeaders(true), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: session.user.id, username, email: session.user.email || '', phone: phone || null })
  });
}

async function saveProfile() {
  const username = tidyUsername(document.getElementById('profileName')?.value || '');
  const phone = document.getElementById('profilePhone')?.value.trim();
  const bio = document.getElementById('profileBio')?.value.trim() || '';
  if (username && !usernameOk(username)) {
    showToast('No spaces. Letters, numbers, and underscores only.');
    return;
  }
  if (username) {
    localStorage.setItem('ledgerName', username);
    localStorage.removeItem('ledgerHidden');
    rememberLogin(savedLogin().email || '', savedLogin().password || '', username);
    applyDisplayName();
  }
  if (phone) localStorage.setItem('ledgerPhone', phone);
  localStorage.setItem('ledgerBio', bio);
  const nameToSave = username || localStorage.getItem('ledgerName') || randomUsername();
  const session = await ensureSession();
  if (!session?.user?.id) { showToast('Saved on this device'); return; }
  await fetch(SUPABASE_URL + '/auth/v1/user', {
    method: 'PUT',
    headers: sbHeaders(true),
    body: JSON.stringify({ data: { username: nameToSave, phone: phone || '' } })
  }).then(r => r.json()).then(user => {
    if (user?.id) {
      const session = sbSession();
      if (session) { session.user = user; localStorage.setItem('sbSession', JSON.stringify(session)); }
    }
  }).catch(() => {});
  const res = await fetch(SUPABASE_URL + '/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    headers: { ...sbHeaders(true), Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ id: session.user.id, username: nameToSave, email: session.user.email || '', phone: phone || null })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = (err.message || err.hint || err.details || '').toLowerCase();
    showToast(msg.includes('duplicate') ? 'That username is taken' : (err.message || 'Could not save profile'));
    return;
  }
  showToast(username ? 'Username saved' : 'Profile saved');
  applyDisplayName();
}

function avatarSrc() {
  return localStorage.getItem('ledgerAvatar') || '';
}

function builtAvatars() {
  const draw = (paint) => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#141210';
    ctx.beginPath(); ctx.arc(128, 128, 128, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#d4af37';
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    paint(ctx);
    return c.toDataURL('image/png');
  };
  return [
    draw(ctx => { ctx.font = '700 84px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('FL', 128, 136); }),
    draw(ctx => {
      ctx.beginPath(); ctx.arc(128, 128, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(128, 128, 16, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * 58, 128 + Math.sin(a) * 58);
        ctx.lineTo(128 + Math.cos(a) * 78, 128 + Math.sin(a) * 78);
        ctx.stroke();
      }
    }),
    draw(ctx => {
      ctx.beginPath();
      ctx.moveTo(128, 48); ctx.lineTo(150, 100); ctx.lineTo(206, 108); ctx.lineTo(164, 146);
      ctx.lineTo(176, 202); ctx.lineTo(128, 174); ctx.lineTo(80, 202); ctx.lineTo(92, 146);
      ctx.lineTo(50, 108); ctx.lineTo(106, 100); ctx.closePath(); ctx.fill();
    }),
    draw(ctx => {
      ctx.fillRect(78, 70, 16, 116);
      ctx.fillRect(120, 50, 16, 156);
      ctx.fillRect(162, 70, 16, 116);
      ctx.fillRect(70, 168, 116, 12);
    }),
    draw(ctx => {
      ctx.beginPath(); ctx.arc(96, 118, 28, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(160, 118, 28, 0, Math.PI * 2); ctx.stroke();
      ctx.fillRect(118, 110, 20, 16);
      ctx.beginPath(); ctx.moveTo(70, 150); ctx.quadraticCurveTo(128, 190, 186, 150); ctx.stroke();
    }),
    draw(ctx => {
      ctx.beginPath(); ctx.moveTo(70, 190); ctx.lineTo(128, 50); ctx.lineTo(186, 190); ctx.closePath(); ctx.stroke();
      ctx.fillRect(116, 100, 24, 60);
    })
  ];
}

function pickPhoto() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.style.cssText = 'position:fixed; left:-9999px; top:0;';
  document.body.appendChild(input);
  input.onchange = async () => {
    const file = input.files && input.files[0];
    input.remove();
    if (!file) return;
    try {
      const src = await photoToData(file);
      localStorage.setItem('ledgerAvatarRaw', src);
      openAvatarFit(src);
    } catch (e) {
      showToast('Could not open that photo');
    }
  };
  input.click();
}

async function photoToData(file) {
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (e) {
    bitmap = null;
  }
  const img = bitmap || await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const nw = img.width || img.naturalWidth;
  const nh = img.height || img.naturalHeight;
  const max = 800;
  const scale = Math.min(1, max / Math.max(nw, nh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(nw * scale));
  c.height = Math.max(1, Math.round(nh * scale));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  if (bitmap && bitmap.close) bitmap.close();
  return c.toDataURL('image/jpeg', 0.82);
}

function setAvatar(event) {
  pickPhoto();
}

function editCurrentAvatar() {
  const raw = localStorage.getItem('ledgerAvatarRaw') || localStorage.getItem('ledgerAvatar');
  if (!raw) { openAvatarPicker(); return; }
  openAvatarFit(raw);
}

function openAvatarPicker() {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const avatars = builtAvatars();
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:320px; width:100%; padding:14px;">
      <div class="stat-label" style="margin-bottom:8px;">Picture</div>
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:10px;">
        ${avatars.map((src, i) => `<button type="button" onclick="pickBuiltAvatar(${i})" style="background:none; border:none; padding:0;"><img src="${src}" alt="" style="width:72px; height:72px; border-radius:50%;"></button>`).join('')}
      </div>
      <div class="backup-actions">
        <button type="button" onclick="editCurrentAvatar()">Edit current</button>
        <button type="button" onclick="pickPhoto()">From photos</button>
        <button type="button" onclick="this.closest('.sheet').remove()">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  window._builtAvatars = avatars;
}

function pickBuiltAvatar(i) {
  const src = (window._builtAvatars || [])[i];
  if (!src) return;
  localStorage.setItem('ledgerAvatar', src);
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  renderSettings();
  saveProfile();
  showToast('Picture saved');
}

function openAvatarFit(src) {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:340px; width:100%; padding:14px;">
      <div class="stat-label" style="margin-bottom:8px;">Fit picture</div>
      <div id="fitBox" style="width:240px; height:240px; margin:0 auto 10px; border-radius:50%; overflow:hidden; border:1px solid var(--border); position:relative; touch-action:none; background:#111;">
        <img id="fitImg" src="${src}" alt="" style="position:absolute; left:0; top:0; transform-origin:0 0; cursor:grab; max-width:none;">
      </div>
      <input id="fitScale" type="range" min="100" max="400" value="100" style="width:100%; margin-bottom:10px;">
      <div class="backup-actions">
        <button type="button" onclick="saveAvatarFit()">Use this</button>
        <button type="button" onclick="this.closest('.sheet').remove()">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  const img = document.getElementById('fitImg');
  const box = document.getElementById('fitBox');
  const scale = document.getElementById('fitScale');
  const BOX = 240;
  let x = 0, y = 0, s = 1, drag = null, base = { w: BOX, h: BOX };
  const place = () => { img.style.transform = `translate(${x}px, ${y}px) scale(${s})`; };
  const fitCover = () => {
    const nw = img.naturalWidth || BOX;
    const nh = img.naturalHeight || BOX;
    const cover = Math.max(BOX / nw, BOX / nh);
    base = { w: nw * cover, h: nh * cover };
    img.style.width = base.w + 'px';
    img.style.height = base.h + 'px';
    x = (BOX - base.w) / 2;
    y = (BOX - base.h) / 2;
    s = 1;
    scale.value = 100;
    place();
  };
  const setScale = () => {
    const next = Number(scale.value) / 100;
    const cx = BOX / 2, cy = BOX / 2;
    x = cx - (cx - x) * (next / s);
    y = cy - (cy - y) * (next / s);
    s = next;
    place();
  };
  scale.oninput = setScale;
  const start = (cx, cy) => { drag = { cx, cy, x, y }; };
  const move = (cx, cy) => { if (!drag) return; x = drag.x + (cx - drag.cx); y = drag.y + (cy - drag.cy); place(); };
  box.onpointerdown = e => { e.preventDefault(); start(e.clientX, e.clientY); box.setPointerCapture(e.pointerId); };
  box.onpointermove = e => move(e.clientX, e.clientY);
  box.onpointerup = () => { drag = null; };
  img.onload = fitCover;
  if (img.complete && img.naturalWidth) fitCover();
  window._avatarFit = { img, box, get: () => ({ x, y, s, src, base, box: BOX }) };
}

function saveAvatarFit() {
  const fit = window._avatarFit;
  if (!fit) { showToast('Nothing to save'); return; }
  const { img, get } = fit;
  const { x, y, s, src, base, box } = get();
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  const draw = () => {
    const dw = base.w * s * (size / box);
    const dh = base.h * s * (size / box);
    ctx.drawImage(img, x * (size / box), y * (size / box), dw, dh);
    const data = c.toDataURL('image/jpeg', 0.85);
    if (window._legionFitIndex != null) {
      const list = houses();
      const idx = window._legionFitIndex;
      if (list[idx]) {
        list[idx].avatar = data;
        saveHouses(list);
        if (list[idx].id) legionFetch('/rest/v1/legions?id=eq.' + list[idx].id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ avatar: data }) });
      }
      window._legionFitIndex = null;
      document.querySelectorAll('.sheet').forEach(el => el.remove());
      openLegion(idx);
      showToast('Picture saved');
      return;
    }
    try {
      localStorage.setItem('ledgerAvatar', data);
      if (src) localStorage.setItem('ledgerAvatarRaw', src);
    } catch (e) {
      showToast('Photo is too big to save');
      return;
    }
    document.querySelectorAll('.sheet').forEach(el => el.remove());
    renderSettings();
    saveProfile();
    showToast('Picture saved');
  };
  if (img.complete && img.naturalWidth) draw();
  else {
    img.onload = draw;
    img.onerror = () => showToast('Could not save that picture');
  }
}

function profileBox() {
  const session = sbSession();
  const login = savedLogin();
  if (!session?.user) {
    return `
      <div class="backup-box">
        <div class="stat-label" style="margin-bottom:6px;">Account</div>
        <p class="backup-note">Create account makes a new one and sends one confirmation email. Log in is for an account you already have. It does not send an email.</p>
        <input id="acctEmail" type="email" placeholder="Email" value="${escapeHtml(login.email || '')}" autocomplete="username" style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin-bottom:8px;">
        <div style="display:flex; gap:6px; margin-bottom:10px;">
          <input id="acctPassword" type="${passwordShown ? 'text' : 'password'}" placeholder="Password" value="${escapeHtml(login.password || '')}" autocomplete="current-password" data-shown="${passwordShown ? '1' : '0'}" style="flex:1; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px;">
          <button type="button" onclick="event.stopPropagation(); toggleSecret('acctPassword', this)">${passwordShown ? 'Hide' : 'Show'}</button>
        </div>
        <div class="backup-actions">
          <button type="button" data-auth="signup" onclick="signUpAccount()">Create account</button>
          <button type="button" data-auth="login" onclick="logInAccount()">Log in</button>
          <button type="button" onclick="recoverAccount()">Forgot password</button>
          <button type="button" onclick="startExplore()">Explore</button>
        </div>
        <p id="authNote" class="backup-note" style="margin-top:10px;"></p>
      </div>`;
  }
  return `
    <div class="backup-box">
      <div class="stat-label" style="margin-bottom:8px;">Profile</div>
      <div style="display:flex; flex-direction:column; align-items:center; margin-bottom:12px;">
        <button type="button" onclick="openAvatarPicker()" style="background:none; border:none; padding:0;">
          ${avatarSrc() ? `<img src="${avatarSrc()}" alt="" style="width:72px; height:72px; border-radius:50%; object-fit:cover; border:1px solid var(--border);">` : `<div style="width:72px; height:72px; border-radius:50%; background:var(--surface); border:1px solid var(--border);"></div>`}
        </button>
        <button type="button" onclick="openAvatarPicker()" style="margin-top:8px;">Edit</button>
      </div>
      <input id="profileName" type="text" placeholder="Username" value="${localStorage.getItem('ledgerHidden') === '1' ? '' : escapeHtml(localStorage.getItem('ledgerName') || '')}" style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin-bottom:8px;">
      <input id="profileBio" type="text" placeholder="Bio" value="${escapeHtml(localStorage.getItem('ledgerBio') || '')}" style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin-bottom:8px;">
      <input id="profilePhone" type="tel" placeholder="Phone" value="${escapeHtml(localStorage.getItem('ledgerPhone') || '')}" style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin-bottom:8px;">
      <button type="button" onclick="saveProfile()">Save profile</button>
      <input id="savedEmail" type="email" value="${escapeHtml(login.email || session.user.email || '')}" readonly style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin-bottom:8px;">
      <div style="display:flex; gap:6px; margin-bottom:10px;">
        <input id="savedPassword" type="${passwordShown ? 'text' : 'password'}" value="${escapeHtml(login.password || '')}" readonly data-shown="${passwordShown ? '1' : '0'}" style="flex:1; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px;">
        <button type="button" onclick="event.stopPropagation(); toggleSecret('savedPassword', this)">${passwordShown ? 'Hide' : 'Show'}</button>
      </div>
      <div class="backup-actions">
        <button type="button" onclick="saveProfile()">Save</button>
        <button type="button" onclick="saveLibrary()">Save list</button>
        <button type="button" onclick="pullMovies()">Load list</button>
        <button type="button" onclick="logOutAccount()">Log out</button>
      </div>
      <div class="stat-label" style="margin:14px 0 6px;">Account list</div>
      <p class="backup-note">This is your list. It lives on the account.</p>
      <div class="backup-actions">
        <button type="button" onclick="exportData()">Export</button>
        <label class="import-label">Import<input type="file" accept="application/json,.json,text/json" onchange="importData(event)"></label>
      </div>
    </div>`;
}

let passwordShown = false;

function toggleSecret(id, btn) {
  passwordShown = !passwordShown;
  const input = document.getElementById(id);
  if (input) {
    input.type = passwordShown ? 'text' : 'password';
    input.setAttribute('data-shown', passwordShown ? '1' : '0');
  }
  if (btn) btn.textContent = passwordShown ? 'Hide' : 'Show';
}

function openSettingsSheet(title, body) {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:flex-end; justify-content:center; padding:12px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:14px 14px 10px 10px; max-width:480px; width:100%; max-height:80vh; overflow:auto; padding:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <div class="stat-label">${title}</div>
        <button type="button" onclick="this.closest('.sheet').remove()" style="background:none; border:none; color:#a89880; font-size:1.3rem;">×</button>
      </div>
      ${body}
    </div>`;
  document.body.appendChild(modal);
  bindAuth();
  if (sbSession()?.user) loadProfile();
}

function openAccountSheet() {
  openSettingsSheet('Account', profileBox());
}

function openRemindersSheet() {
  const rows = getReminders().length
    ? getReminders().map(r => `<div style="display:flex; justify-content:space-between; gap:8px; padding:6px 0; border-bottom:1px solid #2a2a2a;"><span>${escapeHtml(r.title)} · ${new Date(r.at).toLocaleString()}</span><button type="button" onclick="removeReminder('${r.id}'); openRemindersSheet()">Remove</button></div>`).join('')
    : '<p class="backup-note">No movie reminders yet. Open a movie and tap Remind me.</p>';
  openSettingsSheet('Reminders', `
    <p class="backup-note">Fires while the app is open. Closed-app reminders wait for the real app.</p>
    <button type="button" class="tab-toggle${randomRemindOn() ? ' on' : ''}" onclick="toggleRandomRemind(); openRemindersSheet()">${randomRemindOn() ? 'Daily reminder on' : 'Daily reminder off'}</button>
    <label class="meta" style="display:block; margin:10px 0;">Default time
      <input type="time" value="${reminderTime()}" onchange="setReminderTime(this.value)" style="margin-left:8px; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:6px; border-radius:8px;">
    </label>
    ${rows}`);
}

function openLookSheet() {
  openSettingsSheet('Look', `
    <div class="stat-label" style="margin-bottom:6px;">Background</div>
    <div class="set-grid">
      <button type="button" class="${themeMode() === 'dark' ? 'on' : ''}" onclick="setThemeMode('dark'); openLookSheet()">Dark</button>
      <button type="button" class="${themeMode() === 'light' ? 'on' : ''}" onclick="setThemeMode('light'); openLookSheet()">Light</button>
      <button type="button" onclick="openColorPick('bg')">Custom</button>
    </div>
    <div class="stat-label" style="margin:12px 0 6px;">Color</div>
    <div class="set-grid">
      ${Object.entries(THEME_COLORS).map(([name, hex]) => `<button type="button" class="${themeColor() === hex ? 'on' : ''}" onclick="setThemeColor('${hex}'); openLookSheet()" style="color:${hex}">${name[0].toUpperCase() + name.slice(1)}</button>`).join('')}
      <button type="button" onclick="openColorPick('color')">Custom</button>
    </div>
    <div class="stat-label" style="margin:12px 0 6px;">Font</div>
    <div class="set-grid">
      ${APP_FONTS.map(([name]) => `<button type="button" class="${appFont() === name ? 'on' : ''}" onclick="setAppFont('${name}'); openLookSheet()" style="font-family:${APP_FONTS.find(f => f[0] === name)[1]}">${name}</button>`).join('')}
      <button type="button" onclick="document.getElementById('fontFile').click()">Import</button>
    </div>
    <input id="fontFile" type="file" accept=".ttf,.otf,.woff,.woff2" hidden onchange="importFont(event)">`);
}

function openSizeSheet() {
  openSettingsSheet('Font size', `
    <div class="set-grid">
      <button type="button" class="${fontPreset() === 'small' ? 'on' : ''}" onclick="setFontPreset('small'); openSizeSheet()">Small</button>
      <button type="button" class="${fontPreset() === 'medium' ? 'on' : ''}" onclick="setFontPreset('medium'); openSizeSheet()">Medium</button>
      <button type="button" class="${fontPreset() === 'large' ? 'on' : ''}" onclick="setFontPreset('large'); openSizeSheet()">Large</button>
    </div>`);
}

function openLeanSheet() {
  openSettingsSheet('Lean', `
    <p class="backup-note">Lean hides extra chips, folders, and look settings. Full shows everything.</p>
    <div class="backup-actions">
      <button type="button" class="${leanOn() ? 'on' : ''}" onclick="setLean(true); openLeanSheet()">Lean</button>
      <button type="button" class="${leanOn() ? '' : 'on'}" onclick="setLean(false); openLeanSheet()">Full</button>
    </div>`);
}

function openHistorySheet() {
  const recent = JSON.parse(localStorage.getItem('recentSearches') || '[]');
  openSettingsSheet('Search history', `
    <p class="backup-note">${recent.length ? recent.length + ' recent searches saved on this device.' : 'No recent searches.'}</p>
    <button type="button" onclick="clearSearchHistory(); openHistorySheet()">Clear history</button>`);
}

function openResetSheet() {
  openSettingsSheet('Reset', `
    <div class="backup-actions">
      <button type="button" onclick="restoreDefaults()">Restore my settings</button>
      ${sbSession()?.user ? '<button type="button" onclick="restoreAppDefaults()">Restore app default</button>' : ''}
      ${sbSession()?.user ? '' : '<button type="button" onclick="resetMovies()">Reset movies</button>'}
    </div>
    <p class="backup-note" style="margin-top:8px;">Restore my settings brings back the look you last saved. Restore app default puts the original look back.</p>`);
}

function renderSettings() {
  const el = document.getElementById('settings');
  if (!el) return;
  const logged = !!sbSession()?.user;
  el.innerHTML = `
    <div class="backup-box">
      <div class="stat-label" style="margin-bottom:6px;">This device</div>
      <p class="backup-note">You do not need an account to use the app on this device. Explore keeps the list here only.</p>
      ${logged ? '' : '<button type="button" onclick="startExplore()">Explore</button>'}
    </div>
    <div class="set-list">
      <button type="button" onclick="openAccountSheet()">Account</button>
      <button type="button" onclick="openRemindersSheet()">Reminders</button>
      <button type="button" onclick="openLookSheet()">Look</button>
      <button type="button" onclick="openSizeSheet()">Font size</button>
      <button type="button" onclick="openLeanSheet()">Lean</button>
      <button type="button" onclick="openHistorySheet()">Search history</button>
      <button type="button" onclick="openResetSheet()">Reset</button>
    </div>
    <p class="backup-note app-foot">Film Ledger v8.83</p>`;
}

function lookSnapshot() {
  const keys = ['appColor', 'appMode', 'appBg', 'appFont', 'fontPreset', 'lean', 'recDecade', 'seasonalDecade'];
  const snap = { views: JSON.parse(localStorage.getItem('viewModes') || '{}') };
  keys.forEach(k => { const v = localStorage.getItem(k); if (v != null) snap[k] = v; });
  return snap;
}

function applyLook(snap) {
  if (!snap) return;
  const keys = ['appColor', 'appMode', 'appBg', 'appFont', 'fontPreset', 'lean', 'recDecade', 'seasonalDecade'];
  keys.forEach(k => { if (snap[k] != null) localStorage.setItem(k, snap[k]); else localStorage.removeItem(k); });
  if (snap.views) localStorage.setItem('viewModes', JSON.stringify(snap.views));
  applyTheme();
  applyFontPreset();
  applyFont();
  document.body.classList.toggle('lean', localStorage.getItem('lean') === '1');
}

function clearLook() {
  ['appColor', 'appMode', 'appBg', 'appFont', 'fontPreset', 'lean', 'viewModes', 'recDecade', 'seasonalDecade'].forEach(k => localStorage.removeItem(k));
  applyTheme();
  applyFontPreset();
  applyFont();
  document.body.classList.toggle('lean', false);
}

function restoreDefaults() {
  if (!sbSession()?.user) {
    localStorage.removeItem('ledgerName');
    localStorage.removeItem('ledgerBio');
    localStorage.removeItem('reminders');
    clearLook();
    showToast('Settings restored');
  } else {
    const personal = localStorage.getItem('personalDefaults');
    if (personal) { try { applyLook(JSON.parse(personal)); } catch { clearLook(); } }
    else clearLook();
    showToast('Your settings restored');
  }
  renderSettings();
  render();
}

function restoreAppDefaults() {
  clearLook();
  showToast('App default restored');
  renderSettings();
  render();
}

function resetMovies() {
  if (sbSession()?.user) return;
  askConfirm('This clears every movie and show on this device. It cannot be undone.', () => {
    movies = [];
    customFolders = [];
    localStorage.setItem('movies', '[]');
    localStorage.setItem('customFolders', '[]');
    showToast('Movies cleared');
    render();
  });
}
function renderFriends() {
  const el = document.getElementById('friends');
  if (!el) return;
  if (!sbSession()?.user) {
    el.innerHTML = `<div class="backup-box"><p class="backup-note">Log in to use Forum.</p></div>`;
    return;
  }
  const sub = localStorage.getItem('communitySub') || 'friends';
  el.innerHTML = `
    <div class="sub-row">
      <button type="button" class="sub-tab${sub === 'requests' ? ' on' : ''}" onclick="setCommunity('requests')">Petitions</button>
      <button type="button" class="sub-tab${sub === 'friends' ? ' on' : ''}" onclick="setCommunity('friends')">Allies</button>
      <button type="button" class="sub-tab${sub === 'find' ? ' on' : ''}" onclick="setCommunity('find')">Recruit</button>
      <button type="button" class="sub-tab${sub === 'clan' || sub === 'invites' || sub === 'public' ? ' on' : ''}" onclick="setCommunity('clan')">Legion</button>
    </div>
    ${(sub === 'clan' || sub === 'invites' || sub === 'public') ? `
    <div class="sub-row">
      <button type="button" class="sub-tab${sub === 'clan' ? ' on' : ''}" onclick="setCommunity('clan')">Mine</button>
      <button type="button" class="sub-tab${sub === 'invites' ? ' on' : ''}" onclick="setCommunity('invites')">Invites</button>
      <button type="button" class="sub-tab${sub === 'public' ? ' on' : ''}" onclick="setCommunity('public')">Public</button>
    </div>` : ''}
    <div id="communityBody"></div>`;
  paintCommunity(sub);
}

function houses() {
  try {
    const raw = JSON.parse(localStorage.getItem('houses') || 'null');
    if (Array.isArray(raw)) return raw;
    const one = JSON.parse(localStorage.getItem('house') || 'null');
    return one ? [one] : [];
  } catch { return []; }
}

function saveHouses(list) {
  localStorage.setItem('houses', JSON.stringify(list.slice(0, 3)));
  if (list[0]) localStorage.setItem('house', JSON.stringify(list[0]));
  else localStorage.removeItem('house');
  if (accountReady) saveLibrary();
}

function legionMarks() {
  const draw = (paint) => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#141210';
    ctx.beginPath(); ctx.arc(128, 128, 128, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#d4af37';
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    paint(ctx);
    return c.toDataURL('image/png');
  };
  return [
    draw(ctx => { ctx.font = '700 72px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SPQR', 128, 136); }),
    draw(ctx => { ctx.beginPath(); ctx.moveTo(128, 40); ctx.lineTo(150, 110); ctx.lineTo(128, 96); ctx.lineTo(106, 110); ctx.closePath(); ctx.fill(); ctx.fillRect(120, 110, 16, 80); }),
    draw(ctx => { ctx.beginPath(); ctx.arc(128, 120, 36, 0, Math.PI * 2); ctx.stroke(); ctx.fillRect(124, 150, 8, 40); ctx.fillRect(96, 188, 64, 8); }),
    draw(ctx => { ctx.font = '700 90px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('X', 128, 136); }),
    draw(ctx => { ctx.beginPath(); ctx.moveTo(70, 170); ctx.lineTo(128, 50); ctx.lineTo(186, 170); ctx.closePath(); ctx.stroke(); }),
    draw(ctx => { ctx.fillRect(60, 70, 136, 16); ctx.fillRect(116, 70, 24, 120); }),
    draw(ctx => {
      ctx.beginPath(); ctx.moveTo(128, 48); ctx.lineTo(196, 176); ctx.lineTo(60, 176); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(128, 128, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(128, 128, 6, 0, Math.PI * 2); ctx.fill();
    })
  ];
}

async function paintHouse() {
  const box = document.getElementById('communityBody');
  if (!box) return;
  const session = await ensureSession();
  const local = houses();
  let joined = [];
  if (session?.user?.id) {
    const mine = await legionFetch('/rest/v1/legion_members?user_id=eq.' + session.user.id + '&select=legion_id,role');
    const ids = (mine || []).map(r => r.legion_id).filter(Boolean);
    if (ids.length) {
      const rows = await legionFetch('/rest/v1/legions?id=in.(' + ids.join(',') + ')&select=id,name,is_public,bio,avatar,banner,member_limit,owner_id');
      joined = rows || [];
    }
  }
  const byId = {};
  local.forEach((h, i) => { if (h.id) byId[h.id] = i; });
  joined.forEach(r => {
    if (!byId[r.id] && byId[r.id] !== 0) {
      local.push({ name: r.name, public: r.is_public, id: r.id, bio: r.bio || '', avatar: r.avatar || '', banner: r.banner || '', limit: r.member_limit || '', owner: r.owner_id });
    }
  });
  saveHouses(local);
  const cards = local.map((h, i) => `
    <div class="backup-box" style="margin-bottom:8px; cursor:pointer;" onclick="openLegion(${i})">
      <div style="display:flex; gap:10px; align-items:center;">
        ${h.avatar ? `<img src="${h.avatar}" alt="" style="width:48px; height:48px; border-radius:50%;">` : '<div style="width:48px; height:48px; border-radius:50%; background:#222;"></div>'}
        <div>
          <div class="stat-label">${escapeHtml(h.name)}</div>
          <p class="backup-note">${h.public ? 'Public' : 'Private'} · tap to open</p>
        </div>
      </div>
    </div>`).join('');
  const make = local.length >= 3 ? '' : `
    <div class="backup-box">
      <div class="stat-label" style="margin-bottom:6px;">New legion</div>
      <p class="backup-note">${local.length} of 3 you can lead.</p>
      <input id="houseNameNew" type="text" placeholder="Legion name" style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin:8px 0;">
      <label class="backup-note"><input id="housePublic" type="checkbox"> Public</label>
      <button type="button" onclick="createHouse()">Create legion</button>
    </div>`;
  box.innerHTML = cards + make;
}

function createHouse() {
  const name = document.getElementById('houseNameNew')?.value.trim();
  if (!name) { showToast('Name the legion'); return; }
  const list = houses();
  if (list.length >= 3) { showToast('Three legions is the limit'); return; }
  const isPublic = !!document.getElementById('housePublic')?.checked;
  createLegionServer(name, isPublic);
}

function renameHouse(i) {
  const list = houses();
  const name = document.getElementById('houseName' + i)?.value.trim();
  if (!list[i] || !name) { showToast('Name the legion'); return; }
  list[i].name = name;
  saveHouses(list);
  paintHouse();
}

function leaveHouse(i) {
  const list = houses();
  list.splice(i, 1);
  saveHouses(list);
  paintHouse();
}

async function legionFetch(path, opts) {
  const session = await ensureSession();
  if (!session?.user?.id) return null;
  const res = await fetch(SUPABASE_URL + path, { ...opts, headers: { ...sbHeaders(true), ...(opts?.headers || {}) } });
  return res.ok ? res.json().catch(() => []) : [];
}

async function createLegionServer(name, isPublic) {
  const session = await ensureSession();
  if (!session?.user?.id) { showToast('Log in first'); return; }
  const mine = await legionFetch('/rest/v1/legions?owner_id=eq.' + session.user.id + '&select=id');
  if ((mine || []).length >= 3) { showToast('Three legions is the limit'); return; }
  const rows = await legionFetch('/rest/v1/legions', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ owner_id: session.user.id, name, is_public: !!isPublic })
  });
  const legion = Array.isArray(rows) ? rows[0] : null;
  if (legion?.id) {
    await legionFetch('/rest/v1/legion_members', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ legion_id: legion.id, user_id: session.user.id, role: 'owner' })
    });
  }
  const list = houses();
  list.push({ name, public: !!isPublic, id: legion?.id || '', made: new Date().toISOString() });
  saveHouses(list);
  showToast('Legion made');
  paintHouse();
}

async function inviteToLegion(i) {
  const username = document.getElementById('inviteName' + i)?.value.trim();
  const session = await ensureSession();
  if (!session?.user?.id || !username) { showToast('Name someone'); return; }
  const list = houses();
  const house = list[i];
  if (!house) return;
  if (!house.id) {
    const rows = await legionFetch('/rest/v1/legions', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ owner_id: session.user.id, name: house.name, is_public: !!house.public })
    });
    const made = Array.isArray(rows) ? rows[0] : null;
    if (!made?.id) { showToast('Could not save the legion'); return; }
    house.id = made.id;
    list[i] = house;
    saveHouses(list);
    await legionFetch('/rest/v1/legion_members', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ legion_id: made.id, user_id: session.user.id, role: 'owner' })
    });
  }
  const people = await legionFetch('/rest/v1/profiles?username=eq.' + encodeURIComponent(username) + '&select=id,username');
  const person = (people || [])[0];
  if (!person?.id) { showToast('No one by that name'); return; }
  await legionFetch('/rest/v1/legion_invites', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ legion_id: house.id, from_id: session.user.id, to_id: person.id, status: 'pending' })
  });
  showToast('Invite sent to ' + username);
  paintHouse();
}

async function paintInvites() {
  const box = document.getElementById('communityBody');
  if (!box) return;
  const session = await ensureSession();
  if (!session?.user?.id) { box.innerHTML = `<div class="backup-box"><p class="backup-note">Log in first.</p></div>`; return; }
  const rows = await legionFetch('/rest/v1/legion_invites?to_id=eq.' + session.user.id + '&status=eq.pending&select=id,legion_id,from_id');
  if (!rows?.length) { box.innerHTML = `<div class="backup-box"><p class="backup-note">No legion invites.</p></div>`; return; }
  const ids = [...new Set(rows.map(r => r.legion_id))];
  const names = await legionFetch('/rest/v1/legions?id=in.(' + ids.join(',') + ')&select=id,name');
  const nameOf = Object.fromEntries((names || []).map(n => [n.id, n.name]));
  box.innerHTML = rows.map(r => `
    <div class="backup-box" style="margin-bottom:8px;">
      <div class="stat-label">${escapeHtml(nameOf[r.legion_id] || 'Legion')}</div>
      <div class="backup-actions">
        <button type="button" onclick="answerInvite('${r.id}','${r.legion_id}','accepted')">Join</button>
        <button type="button" onclick="answerInvite('${r.id}','${r.legion_id}','declined')">Decline</button>
      </div>
    </div>`).join('');
}

async function answerInvite(id, legionId, status) {
  const session = await ensureSession();
  if (!session?.user?.id) return;
  await legionFetch('/rest/v1/legion_invites?id=eq.' + id, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status })
  });
  if (status === 'accepted') {
    await legionFetch('/rest/v1/legion_members', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ legion_id: legionId, user_id: session.user.id, role: 'member' })
    });
  }
  showToast(status === 'accepted' ? 'Joined' : 'Declined');
  paintInvites();
}

async function paintPublic() {
  const box = document.getElementById('communityBody');
  if (!box) return;
  const rows = await legionFetch('/rest/v1/legions?is_public=eq.true&select=id,name,owner_id,bio,avatar,banner,member_limit&limit=50');
  if (!rows?.length) { box.innerHTML = `<div class="backup-box"><p class="backup-note">No public legions yet. A public legion shows on every account once the SQL has been run.</p></div>`; return; }
  const counts = {};
  for (const r of rows) {
    const members = await legionFetch('/rest/v1/legion_members?legion_id=eq.' + r.id + '&select=user_id');
    counts[r.id] = (members || []).length;
  }
  rows.sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0));
  const session = await ensureSession();
  const mine = houses().map(h => h.id);
  box.innerHTML = rows.map(r => {
    const full = r.member_limit && counts[r.id] >= r.member_limit;
    const joined = mine.includes(r.id);
    return `
    <div class="backup-box" style="margin-bottom:8px;">
      <div style="display:flex; gap:10px; align-items:center;">
        ${r.avatar ? `<img src="${r.avatar}" alt="" style="width:48px; height:48px; border-radius:50%;">` : '<div style="width:48px; height:48px; border-radius:50%; background:#222;"></div>'}
        <div style="flex:1;">
          <div class="stat-label">${escapeHtml(r.name)}</div>
          <p class="backup-note">${counts[r.id] || 0} members${r.member_limit ? ' · limit ' + r.member_limit : ''}</p>
          ${r.bio ? `<p class="backup-note">${escapeHtml(r.bio)}</p>` : ''}
        </div>
        ${joined ? '<span style="color:#16a34a;">Joined</span>' : (full ? '<span>Full</span>' : `<button type="button" onclick="joinPublic('${r.id}')">Join</button>`)}
      </div>
    </div>`;
  }).join('');
}

async function joinPublic(id) {
  const session = await ensureSession();
  if (!session?.user?.id) { showToast('Log in first'); return; }
  await legionFetch('/rest/v1/legion_members', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ legion_id: id, user_id: session.user.id, role: 'member' })
  });
  const info = await legionFetch('/rest/v1/legions?id=eq.' + id + '&select=id,name,is_public,bio,avatar,banner,member_limit');
  const row = (info || [])[0];
  const list = houses();
  if (row && !list.some(h => h.id === row.id)) {
    list.push({ name: row.name, public: row.is_public, id: row.id, bio: row.bio || '', avatar: row.avatar || '', banner: row.banner || '', limit: row.member_limit || '' });
    saveHouses(list);
  }
  showToast('Joined');
  paintPublic();
}

function openLegion(i) {
  const list = houses();
  const h = list[i];
  const box = document.getElementById('communityBody');
  if (!h || !box) return;
  const pos = h.bannerPos || { x: 50, y: 50, scale: 100 };
  const bannerStyle = h.banner
    ? `background-image:url('${h.banner.replace(/'/g, '')}'); background-position:${pos.x}% ${pos.y}%; background-size:${pos.scale}%;`
    : '';
  box.innerHTML = `
    <div class="backup-box legion-page">
      <div class="legion-banner" style="${bannerStyle}">
        ${h.banner ? '' : '<span class="legion-banner-empty">Banner</span>'}
        <div class="legion-banner-tools">
          <button type="button" class="legion-banner-edit" onclick="openLegionBanner(${i})">Edit banner</button>
          ${h.banner ? `<button type="button" class="legion-banner-edit" onclick="openBannerFit(${i})">Position</button>` : ''}
        </div>
      </div>
      <div class="legion-head">
        <button type="button" class="legion-pfp" onclick="openLegionPicture(${i})">
          ${h.avatar ? `<img src="${h.avatar}" alt="">` : '<div></div>'}
        </button>
        <div class="legion-meta">
          <div class="stat-label">${escapeHtml(h.name)}</div>
          <p class="backup-note">${h.public ? 'Public' : 'Private'}${h.limit ? ' · limit ' + h.limit : ' · no limit'}</p>
        </div>
      </div>
      <div class="legion-nav">
        <button type="button" onclick="paintHouse()">Back</button>
        <button type="button" class="master-save" onclick="saveLegionPage(${i})">Save legion</button>
      </div>
      <div id="legionSettings${i}">
        <input id="houseName${i}" type="text" value="${escapeHtml(h.name)}" style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin:8px 0;">
        <div class="stat-label" style="margin:8px 0 4px;">Bio</div>
        <textarea id="houseBio${i}" placeholder="Bio" style="width:100%; min-height:60px; background:var(--surface); color:#a89880; border:1px solid #2e2820; border-radius:10px; padding:8px;">${escapeHtml(h.bio || '')}</textarea>
        <input id="houseLimit${i}" type="number" min="0" placeholder="Member limit, blank for none" value="${h.limit || ''}" style="width:100%; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px; margin:8px 0;">
        <label class="meta" style="display:block; margin:8px 0;">Clear chat
          <select id="houseClear${i}" style="margin-left:8px; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:6px; border-radius:8px;">
            <option value="never"${h.chatClear==='never'||!h.chatClear?' selected':''}>Never</option>
            <option value="day"${h.chatClear==='day'?' selected':''}>Every day</option>
            <option value="week"${h.chatClear==='week'?' selected':''}>Every week</option>
            <option value="month"${h.chatClear==='month'?' selected':''}>Every month</option>
          </select>
        </label>
        <div class="backup-actions">
          <button type="button" onclick="clearLegionChat(${i})">Clear chat</button>
          <button type="button" onclick="leaveHouse(${i})">Leave</button>
        </div>
      </div>
      <div class="backup-actions" style="margin-top:10px;">
        <button type="button" id="inviteBtn${i}" onclick="openInviteList(${i})">Invite allies</button>
      </div>
      <div class="stat-label" style="margin:12px 0 6px;">Members</div>
      <div id="memberBox"><p class="backup-note">Loading...</p></div>
      <div class="stat-label" style="margin:12px 0 6px;">Chat</div>
      <div id="legionChat" class="legion-thread"><p class="backup-note">No messages yet.</p></div>
      <div style="display:flex; gap:6px; margin-top:8px;">
        <input id="chatText" type="text" placeholder="Message the legion" style="flex:1; background:var(--surface); color:#a89880; border:1px solid #2e2820; padding:11px; border-radius:10px;" onkeydown="if(event.key==='Enter'){event.preventDefault(); sendLegionChat(${i});}">
        <button type="button" onclick="openChatMovies(${i})">+</button>
        <button type="button" onclick="sendLegionChat(${i})">Send</button>
      </div>
    </div>`;
  if (h.id) { showMembers(h.id, i); loadLegionChat(i); }
  else document.getElementById('memberBox').innerHTML = rankRow('Consul', displayName());
}

function openBannerFit(i) {
  const list = houses();
  const h = list[i];
  if (!h?.banner) return;
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const pos = h.bannerPos || { x: 50, y: 50, scale: 100 };
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:420px; width:100%; padding:14px;">
      <div class="stat-label" style="margin-bottom:8px;">Position banner</div>
      <div id="bannerFit" style="width:100%; height:140px; border-radius:10px; overflow:hidden; background:#111 center/cover no-repeat; touch-action:none; background-image:url('${h.banner.replace(/'/g, '')}'); background-position:${pos.x}% ${pos.y}%; background-size:${pos.scale}%;"></div>
      <input id="bannerScale" type="range" min="100" max="250" value="${pos.scale}" style="width:100%; margin:10px 0;">
      <div class="backup-actions">
        <button type="button" onclick="saveBannerFit(${i})">Use this</button>
        <button type="button" onclick="this.closest('.sheet').remove()">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  const box = document.getElementById('bannerFit');
  const scale = document.getElementById('bannerScale');
  let x = pos.x, y = pos.y, drag = null;
  const paint = () => { box.style.backgroundPosition = x + '% ' + y + '%'; box.style.backgroundSize = scale.value + '%'; };
  scale.oninput = paint;
  box.onpointerdown = e => { drag = { cx: e.clientX, cy: e.clientY, x, y }; box.setPointerCapture(e.pointerId); };
  box.onpointermove = e => {
    if (!drag) return;
    x = Math.max(0, Math.min(100, drag.x - (e.clientX - drag.cx) / 3));
    y = Math.max(0, Math.min(100, drag.y - (e.clientY - drag.cy) / 2));
    paint();
  };
  box.onpointerup = () => { drag = null; };
  window._bannerFit = { get: () => ({ x, y, scale: Number(scale.value) }) };
}

function saveBannerFit(i) {
  const fit = window._bannerFit;
  if (!fit) return;
  const list = houses();
  if (!list[i]) return;
  list[i].bannerPos = fit.get();
  saveHouses(list);
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  showToast('Position set. Press Save legion to keep it.');
  openLegion(i);
}

function openLegionBanner(i) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.style.cssText = 'position:fixed; left:-9999px; top:0;';
  document.body.appendChild(input);
  input.onchange = async () => {
    const file = input.files && input.files[0];
    input.remove();
    if (!file) return;
    try {
      const src = await photoToData(file);
      const list = houses();
      if (!list[i]) return;
      list[i].banner = src;
      saveHouses(list);
      showToast('Banner set. Press Save legion to keep it.');
      openLegion(i);
    } catch (e) { showToast('Could not open that photo'); }
  };
  input.click();
}

function openLegionPicture(i) {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const marks = legionMarks();
  window._legionMarks = marks;
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:320px; width:100%; padding:14px;">
      <div class="stat-label" style="margin-bottom:8px;">Legion picture</div>
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:10px;">
        ${marks.map((src, n) => `<button type="button" onclick="setLegionMark(${i}, ${n})" style="background:none; border:none; padding:0;"><img src="${src}" alt="" style="width:72px; height:72px; border-radius:50%;"></button>`).join('')}
      </div>
      <div class="backup-actions">
        <button type="button" onclick="pickLegionPhoto(${i})">From photos</button>
        <button type="button" onclick="this.closest('.sheet').remove()">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

function pickLegionPhoto(i) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.style.cssText = 'position:fixed; left:-9999px; top:0;';
  document.body.appendChild(input);
  input.onchange = async () => {
    const file = input.files && input.files[0];
    input.remove();
    if (!file) return;
    try {
      const src = await photoToData(file);
      window._legionFitIndex = i;
      openAvatarFit(src);
    } catch (e) { showToast('Could not open that photo'); }
  };
  input.click();
}

async function openInviteList(i) {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const session = await ensureSession();
  if (!session?.user?.id) return;
  const res = await fetch(SUPABASE_URL + '/rest/v1/friendships?or=(requester.eq.' + session.user.id + ',addressee.eq.' + session.user.id + ')&status=eq.accepted&select=requester,addressee', { headers: sbHeaders(true) });
  const rows = res.ok ? await res.json() : [];
  const ids = [...new Set(rows.flatMap(r => [r.requester, r.addressee]).filter(id => id !== session.user.id))];
  const people = ids.length ? await fetch(SUPABASE_URL + '/rest/v1/profiles?id=in.(' + ids.join(',') + ')&select=id,username', { headers: sbHeaders(true) }).then(r => r.ok ? r.json() : []) : [];
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:340px; width:100%; padding:14px; max-height:70vh; overflow:auto;">
      <div class="stat-label" style="margin-bottom:8px;">Invite allies</div>
      ${people.length ? people.map(p => `<div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0;"><span>${escapeHtml(p.username || 'Ally')}</span><button type="button" onclick="inviteFriendToLegion(${i}, '${p.id}')">Invite</button></div>`).join('') : '<p class="backup-note">No allies to invite.</p>'}
      <div class="backup-actions" style="margin-top:10px;"><button type="button" onclick="this.closest('.sheet').remove()">Close</button></div>
    </div>`;
  document.body.appendChild(modal);
}

function openChatMovies(i) {
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const groups = [
    ['Watchlist', movies.filter(m => m.status === 'watchlist')],
    ['Watching', movies.filter(m => m.status === 'watching' || m.status === 'next')],
    ['Watched', movies.filter(m => m.status === 'watched')]
  ];
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:360px; width:100%; padding:14px; max-height:70vh; overflow:auto;">
      <div class="stat-label" style="margin-bottom:8px;">Drop a movie</div>
      ${groups.map(([label, list]) => `<div class="stat-label" style="margin:8px 0 4px;">${label}</div>${list.length ? list.slice(0, 30).map(m => `<button type="button" style="display:block; width:100%; text-align:left; margin:2px 0;" onclick="dropMovieChat(${i}, ${escapeHtml(JSON.stringify(m.title))}); this.closest('.sheet').remove();">${escapeHtml(m.title)}</button>`).join('') : '<p class="backup-note">None.</p>'}`).join('')}
      <div class="backup-actions" style="margin-top:10px;"><button type="button" onclick="this.closest('.sheet').remove()">Close</button></div>
    </div>`;
  document.body.appendChild(modal);
}

const RANK_ORDER = ['Consul', 'Praetor', 'Tribune', 'Centurion', 'Legionary', 'Freeman'];

function canKick(myRank, theirRank) {
  const me = RANK_ORDER.indexOf(myRank);
  const them = RANK_ORDER.indexOf(theirRank);
  if (me < 0 || them < 0 || them <= me) return false;
  if (myRank === 'Consul') return true;
  if (myRank === 'Praetor') return them - me > 1;
  return false;
}

function canInvite(rank) {
  return rank === 'Consul' || rank === 'Praetor' || rank === 'Tribune';
}

async function clearLegionChat(i) {
  const house = houses()[i];
  if (!house?.id) return;
  await legionFetch('/rest/v1/legion_chat?legion_id=eq.' + house.id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  house.chatCleared = Date.now();
  saveHouses(houses());
  loadLegionChat(i);
  showToast('Chat cleared');
}

async function maybeClearChat(i) {
  const house = houses()[i];
  if (!house?.id || !house.chatClear || house.chatClear === 'never') return;
  const span = house.chatClear === 'day' ? 86400000 : house.chatClear === 'week' ? 604800000 : 2592000000;
  if (Date.now() - (house.chatCleared || 0) < span) return;
  await legionFetch('/rest/v1/legion_chat?legion_id=eq.' + house.id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  house.chatCleared = Date.now();
  saveHouses(houses());
}

async function loadInviteList(i) {
  const box = document.getElementById('inviteList' + i);
  const session = await ensureSession();
  if (!box || !session?.user?.id) return;
  const res = await fetch(SUPABASE_URL + '/rest/v1/friendships?or=(requester.eq.' + session.user.id + ',addressee.eq.' + session.user.id + ')&status=eq.accepted&select=requester,addressee', { headers: sbHeaders(true) });
  const rows = res.ok ? await res.json() : [];
  const ids = [...new Set(rows.flatMap(r => [r.requester, r.addressee]).filter(id => id !== session.user.id))];
  if (!ids.length) { box.innerHTML = '<p class="backup-note">No allies to invite.</p>'; return; }
  const people = await fetch(SUPABASE_URL + '/rest/v1/profiles?id=in.(' + ids.join(',') + ')&select=id,username', { headers: sbHeaders(true) });
  const list = people.ok ? await people.json() : [];
  box.innerHTML = list.map(p => `<div style="display:flex; justify-content:space-between; align-items:center; padding:4px 0;"><span>${escapeHtml(p.username || 'Ally')}</span><button type="button" onclick="inviteFriendToLegion(${i}, '${p.id}')">Invite</button></div>`).join('');
}

async function inviteFriendToLegion(i, userId) {
  const session = await ensureSession();
  const house = houses()[i];
  if (!session?.user?.id || !house?.id) { showToast('Save the legion first'); return; }
  await legionFetch('/rest/v1/legion_invites', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ legion_id: house.id, from_id: session.user.id, to_id: userId, status: 'pending' })
  });
  showToast('Invited');
}

async function loadLegionChat(i) {
  const house = houses()[i];
  const box = document.getElementById('legionChat');
  if (!box || !house?.id) return;
  await maybeClearChat(i);
  const rows = await legionFetch('/rest/v1/legion_chat?legion_id=eq.' + house.id + '&select=id,user_id,body,movie,created_at&order=created_at.asc&limit=40');
  const ids = [...new Set((rows || []).map(r => r.user_id))];
  const names = {};
  if (ids.length) {
    const people = await legionFetch('/rest/v1/profiles?id=in.(' + ids.join(',') + ')&select=id,username');
    (people || []).forEach(p => { names[p.id] = p.username || 'Ally'; });
  }
  box.innerHTML = (rows || []).length ? rows.map(r => `<div class="legion-msg"><b>${escapeHtml(names[r.user_id] || 'Ally')}</b> ${escapeHtml(r.body || '')}${r.movie ? ` <span class="meta">· ${escapeHtml(r.movie)}</span>` : ''}</div>`).join('') : '<p class="backup-note">No messages yet.</p>';
}

async function sendLegionChat(i, movie) {
  const house = houses()[i];
  const session = await ensureSession();
  const text = document.getElementById('chatText')?.value.trim() || '';
  if (!session?.user?.id) { showToast('Log in first'); return; }
  if (!house?.id) { showToast('Save the legion first'); return; }
  if (!text && !movie) return;
  await fetch(SUPABASE_URL + '/rest/v1/legion_members', {
    method: 'POST',
    headers: { ...sbHeaders(true), Prefer: 'return=minimal' },
    body: JSON.stringify({ legion_id: house.id, user_id: session.user.id, role: 'member' })
  });
  const res = await fetch(SUPABASE_URL + '/rest/v1/legion_chat', {
    method: 'POST',
    headers: { ...sbHeaders(true), Prefer: 'return=minimal' },
    body: JSON.stringify({ legion_id: house.id, user_id: session.user.id, body: text, movie: movie || '' })
  });
  if (!res.ok) { showToast('Chat could not send'); return; }
  const input = document.getElementById('chatText');
  if (input) input.value = '';
  loadLegionChat(i);
}

function dropMovieChat(i, title) {
  sendLegionChat(i, title);
}

function setLegionMark(i, n) {
  const list = houses();
  if (!list[i]) return;
  list[i].avatar = (window._legionMarks || [])[n] || '';
  saveHouses(list);
  openLegion(i);
}

async function saveLegionPage(i) {
  const list = houses();
  const h = list[i];
  if (!h) return;
  h.name = document.getElementById('houseName' + i)?.value.trim() || h.name;
  h.bio = document.getElementById('houseBio' + i)?.value.trim() || '';
  h.limit = document.getElementById('houseLimit' + i)?.value.trim() || '';
  h.chatClear = document.getElementById('houseClear' + i)?.value || 'never';
  saveHouses(list);
  if (h.id) {
    await legionFetch('/rest/v1/legions?id=eq.' + h.id, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ name: h.name, bio: h.bio, avatar: h.avatar || null, banner: h.banner || null, is_public: !!h.public, member_limit: h.limit ? Number(h.limit) : null })
    });
  }
  showToast('Legion saved');
  openLegion(i);
}

function rankRow(rank, name, kick) {
  const key = (rank || 'freeman').toLowerCase();
  return `<div class="rank-row rank-${key}">
    <span class="rank-badge">${escapeHtml(rank)}</span>
    <span class="rank-name">${escapeHtml(name)}</span>
    ${kick || ''}
  </div>`;
}

function legionRank(role, index) {
  if (role === 'owner') return 'Consul';
  return ['Praetor', 'Tribune', 'Centurion', 'Legionary', 'Freeman'][Math.min(index, 4)];
}

async function showMembers(legionId, i) {
  const rows = await legionFetch('/rest/v1/legion_members?legion_id=eq.' + legionId + '&select=user_id,role');
  const box = document.getElementById('memberBox');
  if (!box) return;
  const session = await ensureSession();
  if (!rows?.length) { box.innerHTML = rankRow('Consul', displayName()); return; }
  const ids = rows.map(r => r.user_id);
  const people = await legionFetch('/rest/v1/profiles?id=in.(' + ids.join(',') + ')&select=id,username');
  const names = {};
  (people || []).forEach(p => { names[p.id] = p.username || 'No name'; });
  const ordered = [...rows].sort((a, b) => (a.role === 'owner' ? -1 : 1) - (b.role === 'owner' ? -1 : 1));
  let memberIndex = 0;
  const ranked = ordered.map(r => {
    const rank = r.role === 'owner' ? 'Consul' : legionRank('member', memberIndex++);
    return { ...r, rank };
  });
  const me = ranked.find(r => r.user_id === session?.user?.id);
  const myRank = me?.rank || 'Freeman';
  window._myLegionRank = myRank;
  const settings = document.getElementById('legionSettings' + i);
  if (settings) settings.style.display = myRank === 'Consul' ? '' : 'none';
  const invite = document.getElementById('inviteBtn' + i);
  if (invite) invite.style.display = canInvite(myRank) ? '' : 'none';
  box.innerHTML = ranked.map(r => rankRow(
    r.rank,
    names[r.user_id] || r.user_id.slice(0, 8),
    canKick(myRank, r.rank) ? `<button type="button" onclick="kickMember('${legionId}','${r.user_id}')">Kick</button>` : ''
  )).join('');
}

async function kickMember(legionId, userId) {
  await legionFetch('/rest/v1/legion_members?legion_id=eq.' + legionId + '&user_id=eq.' + userId, { method: 'DELETE' });
  showToast('Kicked');
  const idx = houses().findIndex(h => h.id === legionId);
  showMembers(legionId, idx);
}

function setCommunity(which) {
  localStorage.setItem('communitySub', which);
  renderFriends();
}

function paintCommunity(sub) {
  const box = document.getElementById('communityBody');
  if (!box) return;
  if (sub === 'find') {
    box.innerHTML = `
      <div class="backup-box">
        <div class="stat-label" style="margin-bottom:6px;">Recruit</div>
        <div style="display:flex; gap:6px;">
          <input id="friendName" type="text" placeholder="Username" style="flex:1;">
          <button type="button" onclick="addFriend()">Request</button>
        </div>
        <p id="friendNote" class="backup-note" style="margin-top:8px;"></p>
      </div>`;
    return;
  }
  if (sub === 'clan') { paintHouse(); return; }
  if (sub === 'invites') { paintInvites(); return; }
  if (sub === 'public') { paintPublic(); return; }
  if (sub === 'requests') { loadRequests(); return; }
  loadFriends();
}

async function addFriend() {
  const note = document.getElementById('friendNote');
  const name = document.getElementById('friendName')?.value.trim();
  const session = await ensureSession();
  if (!session?.user?.id) { if (note) note.textContent = 'Log in first'; return; }
  if (!name) { if (note) note.textContent = 'Type a username'; return; }
  const found = await fetch(SUPABASE_URL + '/rest/v1/profiles?username=eq.' + encodeURIComponent(name) + '&select=id,username', { headers: sbHeaders(true) });
  const rows = found.ok ? await found.json() : [];
  if (!rows[0]) { if (note) note.textContent = 'No one with that username'; return; }
  if (rows[0].id === session.user.id) { if (note) note.textContent = 'That is you'; return; }
  const res = await fetch(SUPABASE_URL + '/rest/v1/friendships', {
    method: 'POST',
    headers: { ...sbHeaders(true), Prefer: 'return=minimal' },
    body: JSON.stringify({ requester: session.user.id, addressee: rows[0].id, status: 'pending' })
  });
  if (!res.ok) { if (note) note.textContent = 'Could not send. They may already be added.'; return; }
  if (note) note.textContent = 'Petition sent to ' + name;
}

async function loadRequests() {
  const box = document.getElementById('communityBody');
  const session = await ensureSession();
  if (!box || !session?.user?.id) return;
  const res = await fetch(SUPABASE_URL + '/rest/v1/friendships?or=(requester.eq.' + session.user.id + ',addressee.eq.' + session.user.id + ')&status=eq.pending&select=id,requester,addressee,status', { headers: sbHeaders(true) });
  const rows = res.ok ? await res.json() : [];
  const incoming = rows.filter(r => r.addressee === session.user.id);
  const outgoing = rows.filter(r => r.requester === session.user.id);
  const ids = [...new Set(rows.flatMap(r => [r.requester, r.addressee]).filter(id => id !== session.user.id))];
  const names = {};
  if (ids.length) {
    const people = await fetch(SUPABASE_URL + '/rest/v1/profiles?id=in.(' + ids.join(',') + ')&select=id,username', { headers: sbHeaders(true) });
    (people.ok ? await people.json() : []).forEach(p => { names[p.id] = p.username || 'No name'; });
  }
  const inHtml = incoming.length ? incoming.map(r => `
    <div class="card" style="display:flex; align-items:center; justify-content:space-between; padding:10px;">
      <span>${escapeHtml(names[r.requester] || 'Someone')}</span>
      <span>
        <button type="button" onclick="answerRequest('${r.id}', 'accepted')">Accept</button>
        <button type="button" onclick="answerRequest('${r.id}', 'declined')">Decline</button>
      </span>
    </div>`).join('') : '<p class="backup-note">No petitions waiting.</p>';
  const outHtml = outgoing.length ? outgoing.map(r => `
    <div class="card" style="display:flex; align-items:center; justify-content:space-between; padding:10px;">
      <span>${escapeHtml(names[r.addressee] || 'Someone')}</span>
      <button type="button" onclick="answerRequest('${r.id}', 'cancelled')">Cancel</button>
    </div>`).join('') : '';
  box.innerHTML = `
    <div class="backup-box"><div class="stat-label" style="margin-bottom:6px;">Waiting on you</div>${inHtml}</div>
    ${outHtml ? `<div class="backup-box"><div class="stat-label" style="margin-bottom:6px;">Sent</div>${outHtml}</div>` : ''}`;
}

async function answerRequest(id, status) {
  const session = await ensureSession();
  if (!session?.user?.id) return;
  if (status === 'declined' || status === 'cancelled') {
    await fetch(SUPABASE_URL + '/rest/v1/friendships?id=eq.' + id, { method: 'DELETE', headers: sbHeaders(true) });
  } else {
    await fetch(SUPABASE_URL + '/rest/v1/friendships?id=eq.' + id, {
      method: 'PATCH',
      headers: { ...sbHeaders(true), Prefer: 'return=minimal' },
      body: JSON.stringify({ status })
    });
  }
  loadRequests();
}
async function loadFriends() {
  const box = document.getElementById('communityBody');
  const session = await ensureSession();
  if (!box || !session?.user?.id) return;
  const res = await fetch(SUPABASE_URL + '/rest/v1/friendships?or=(requester.eq.' + session.user.id + ',addressee.eq.' + session.user.id + ')&status=eq.accepted&select=requester,addressee,status', { headers: sbHeaders(true) });
  const rows = res.ok ? await res.json() : [];
  const ids = [...new Set(rows.flatMap(r => [r.requester, r.addressee]).filter(id => id !== session.user.id))];
  if (!ids.length) { box.innerHTML = `<div class="backup-box"><p class="backup-note">No allies yet. Use Recruit to send a petition.</p></div>`; return; }
  const people = await fetch(SUPABASE_URL + '/rest/v1/profiles?id=in.(' + ids.join(',') + ')&select=id,username', { headers: sbHeaders(true) });
  const list = people.ok ? await people.json() : [];
  box.innerHTML = list.map(p => `
    <div class="backup-box" style="cursor:pointer;" onclick="openAlly('${p.id}')">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span style="font-weight:600;">${escapeHtml(p.username || 'Ally')}</span>
        <button type="button" onclick="event.stopPropagation(); removeFriend('${p.id}')">Remove</button>
      </div>
    </div>`).join('');
}

function allyView() {
  const key = 'ally-' + (window._allyTab || 'watchlist');
  const views = JSON.parse(localStorage.getItem('viewModes') || '{}');
  return views[key] || 'large';
}
function setAllyView(mode) {
  const key = 'ally-' + (window._allyTab || 'watchlist');
  const views = JSON.parse(localStorage.getItem('viewModes') || '{}');
  views[key] = mode;
  localStorage.setItem('viewModes', JSON.stringify(views));
  if (accountReady) saveLibrary();
  allyList(window._allyTab || 'watchlist');
}
function allyViewToggle() {
  const mode = allyView();
  return `<div class="view-toggle">
    <button class="${mode==='bullet'?'active':''}" onclick="setAllyView('bullet')" title="Bullet"><span class="vt vt-dot"></span></button>
    <button class="${mode==='medium'?'active':''}" onclick="setAllyView('medium')" title="List"><span class="vt vt-list"></span></button>
    <button class="${mode==='large'?'active':''}" onclick="setAllyView('large')" title="Posters"><span class="vt vt-sq"></span></button>
  </div>`;
}

async function openAlly(id) {
  const box = document.getElementById('communityBody');
  if (!box) return;
  box.innerHTML = '<p class="backup-note">Loading...</p>';
  const person = await fetch(SUPABASE_URL + '/rest/v1/profiles?id=eq.' + id + '&select=id,username,created_at,library', { headers: sbHeaders(true) });
  const rows = person.ok ? await person.json() : [];
  const name = rows[0]?.username || 'Ally';
  const since = rows[0]?.created_at ? new Date(rows[0].created_at).toLocaleDateString() : '';
  let library = [];
  try {
    const parsed = rows[0]?.library ? JSON.parse(rows[0].library) : null;
    library = Array.isArray(parsed) ? parsed : (parsed?.movies || []);
  } catch { library = []; }
  window._ally = { id, name, library };
  const friends = await fetch(SUPABASE_URL + '/rest/v1/friendships?or=(requester.eq.' + id + ',addressee.eq.' + id + ')&status=eq.accepted&select=id', { headers: sbHeaders(true) });
  const count = friends.ok ? (await friends.json()).length : null;
  box.innerHTML = `
    <div class="backup-box">
      <button type="button" onclick="loadFriends()">Back</button>
      <div class="stat-label" style="margin:8px 0 4px;">${escapeHtml(name)}</div>
      <p class="backup-note">${count == null ? '' : count + ' allies'}${since ? ' · Joined ' + since : ''}</p>
      <div class="sub-row" style="margin-top:8px; flex-wrap:wrap;">
        <button type="button" class="sub-tab on" onclick="allyList('watchlist', this)">Watchlist</button>
        <button type="button" class="sub-tab" onclick="allyList('now', this)">Now</button>
        <button type="button" class="sub-tab" onclick="allyList('next', this)">Next</button>
        <button type="button" class="sub-tab" onclick="allyList('watched', this)">Watched</button>
        <button type="button" class="sub-tab" onclick="allyList('rankings', this)">Rankings</button>
        <button type="button" class="sub-tab" onclick="allyList('stats', this)">Stats</button>
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:6px;">${allyViewToggle()}</div>
      <div id="allyList" style="margin-top:8px;"></div>
    </div>`;
  allyList('watchlist');
}

function allyRating(m) {
  const mine = movies.find(x => allySame(m, x));
  const them = m.rating != null ? `<span class="ally-them">${m.rating}%</span>` : '';
  const me = mine?.rating != null ? `<span class="ally-me">${mine.rating}%</span>` : '';
  if (window._allyCompare) return [them, me].filter(Boolean).join(' · ');
  return them;
}

function allyCard(m, view) {
  const title = escapeHtml(m.title || '');
  const year = m.year || '';
  const rating = allyRating(m);
  const mine = movies.find(x => allySame(m, x));
  const key = encodeURIComponent(JSON.stringify({ tmdbId: m.tmdbId || '', title: m.title || '', year: m.year || '', poster: m.poster || '', overview: m.overview || '', genre: m.genre || '', mediaType: m.mediaType || 'movie' }));
  const actions = mine
    ? `<button type="button" onclick="showDetails('${mine.id}')">Details</button>`
    : `<button type="button" onclick="showAllyDetails('${key}')">Details</button><button type="button" onclick="addAllyMovie('${key}')">Add</button>`;
  const poster = m.poster ? `<img src="https://image.tmdb.org/t/p/w342${m.poster}" alt="" class="poster">` : '<div class="poster poster-placeholder"></div>';
  if (view === 'bullet') {
    return `<div class="bullet-item"><span class="bullet-title">${title}</span><span class="meta">${year}${rating ? ' · ' + rating : ''}</span><span class="bullet-actions">${actions}</span></div>`;
  }
  if (view === 'large') {
    return `<div class="poster-card"><div onclick="${mine ? `showDetails('${mine.id}')` : `showAllyDetails('${key}')`}">${poster}<div class="poster-title">${title}</div><div class="poster-meta">${year} ${rating}</div></div><div class="poster-actions">${actions}</div></div>`;
  }
  const small = m.poster ? `<img src="https://image.tmdb.org/t/p/w185${m.poster}" alt="" class="med-poster">` : '<div class="med-poster med-ph"></div>';
  const desc = (m.overview || '').slice(0, 120);
  return `<div class="card med-card"><div class="med-top">${small}<div class="med-body"><div class="title">${title}</div><div class="meta">${year}${m.genre ? ' · ' + escapeHtml(m.genre) : ''} ${rating}</div>${desc ? `<div class="med-desc">${escapeHtml(desc)}</div>` : ''}</div></div><div class="item-actions">${actions}</div></div>`;
}

function allyPayload(key) {
  try { return JSON.parse(decodeURIComponent(key)); } catch { return null; }
}

function showAllyDetails(key) {
  const m = allyPayload(key);
  if (!m) return;
  const mine = movies.find(x => allySame(m, x));
  if (mine) { showDetails(mine.id); return; }
  document.querySelectorAll('.sheet').forEach(el => el.remove());
  const modal = document.createElement('div');
  modal.className = 'sheet';
  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; display:flex; align-items:center; justify-content:center; padding:20px;';
  const poster = m.poster ? `<img src="https://image.tmdb.org/t/p/w342${m.poster}" alt="" style="width:120px; border-radius:8px;">` : '';
  modal.innerHTML = `
    <div style="background:var(--card); border:1px solid #2e2820; border-radius:12px; max-width:360px; width:100%; padding:14px;">
      <div style="display:flex; gap:12px;">
        ${poster}
        <div>
          <div class="stat-label">${escapeHtml(m.title || '')}</div>
          <p class="backup-note">${escapeHtml([m.year, m.genre].filter(Boolean).join(' · '))}</p>
        </div>
      </div>
      ${m.overview ? `<p class="backup-note" style="margin-top:10px;">${escapeHtml(m.overview)}</p>` : ''}
      <div class="backup-actions" style="margin-top:12px;">
        <button type="button" onclick="addAllyMovie('${key}'); this.closest('.sheet').remove();">Add</button>
        <button type="button" onclick="this.closest('.sheet').remove()">Close</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

function addAllyMovie(key) {
  const m = allyPayload(key);
  if (!m || !m.title) return;
  if (movies.some(x => allySame(m, x))) { showToast('Already in your list'); return; }
  movies.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title: m.title,
    year: m.year || '',
    genre: m.genre || '',
    overview: m.overview || '',
    poster: m.poster || '',
    tmdbId: m.tmdbId || '',
    mediaType: m.mediaType || 'movie',
    status: 'watchlist',
    addedAt: Date.now(),
    rating: null
  });
  save();
  showToast('Added to watchlist');
  paintAlly();
}

function allySame(a, b) {
  if (a.tmdbId && b.tmdbId && String(a.tmdbId) === String(b.tmdbId)) return true;
  return a.title && b.title && a.title.toLowerCase() === b.title.toLowerCase();
}

function allyList(status, btn) {
  if (btn) btn.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
  window._allyTab = status;
  window._allyFolder = '';
  window._allySort = 'recent';
  window._allyCompare = false;
  paintAlly();
}

function allyChip(kind, value) {
  if (kind === 'folder') window._allyFolder = window._allyFolder === value ? '' : value;
  if (kind === 'sort') window._allySort = window._allySort === value ? '' : value;
  if (kind === 'compare') window._allyCompare = !window._allyCompare;
  paintAlly();
}

function paintAlly() {
  const el = document.getElementById('allyList');
  const lib = window._ally?.library || [];
  const status = window._allyTab || 'watchlist';
  if (!el) return;
  if (status === 'rankings') {
    const top = lib.filter(m => m.rating != null && m.status === 'watched')
      .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (a.title || '').localeCompare(b.title || ''))
      .slice(0, 10);
    if (!top.length) { el.innerHTML = '<p class="backup-note">No rankings yet.</p>'; return; }
    const view = allyView();
    const wrap = view === 'large' ? 'list-container large' : view === 'medium' ? 'list-container medium' : '';
    const html = top.map(m => allyCard(m, view)).join('');
    el.innerHTML = wrap ? `<div class="${wrap}">${html}</div>` : html;
    return;
  }
  if (status === 'stats') {
    const mine = movies;
    const both = lib.filter(m => mine.some(x => allySame(m, x)));
    const ratedBoth = both.filter(m => m.rating != null && mine.some(x => allySame(m, x) && x.rating != null));
    const theirRated = lib.filter(m => m.rating != null);
    const myRated = mine.filter(m => m.rating != null);
    const avg = arr => arr.length ? Math.round(arr.reduce((s, m) => s + (m.rating || 0), 0) / arr.length) : 0;
    const closer = ratedBoth.map(m => {
      const me = mine.find(x => allySame(m, x));
      return { title: m.title, them: m.rating, me: me?.rating, gap: Math.abs((m.rating || 0) - (me?.rating || 0)) };
    }).sort((a, b) => a.gap - b.gap);
    el.innerHTML = `
      <div class="backup-box" style="margin-bottom:8px;">
        <div class="stat-label">Side by side</div>
        <p class="backup-note">They have ${lib.length}. You have ${mine.length}.</p>
        <p class="backup-note">Their average ${avg(theirRated)}%. Yours ${avg(myRated)}%.</p>
        <p class="backup-note">${both.length} in common. ${ratedBoth.length} you both rated.</p>
        <p class="backup-note">Closest taste: ${closer[0] ? escapeHtml(closer[0].title) + ' · ' + closer[0].gap + ' apart' : '—'}</p>
      </div>` + (ratedBoth.length ? ratedBoth.map(m => {
        const me = mine.find(x => allySame(m, x));
        return `<div class="bullet-item"><span class="bullet-title">${escapeHtml(m.title || '')}</span><span class="meta">Them ${m.rating}% · You <span class="ally-me">${me?.rating}%</span></span></div>`;
      }).join('') : '<p class="backup-note">No rated movies in common yet.</p>');
    return;
  }
  let rows = lib.filter(m => {
    if (status === 'now') return m.status === 'watching';
    if (status === 'next') return m.status === 'next';
    return (m.status || 'watchlist') === status;
  });
  const folders = [...new Set(rows.flatMap(m => Array.isArray(m.folders) ? m.folders : (m.folder ? [m.folder] : [])))].filter(f => f && !/^\d{4}s$/.test(f));
  if (window._allyFolder) rows = rows.filter(m => (m.folders || []).includes(window._allyFolder) || m.folder === window._allyFolder);
  if (window._allyCompare) rows = rows.filter(m => m.rating != null && movies.some(x => allySame(m, x) && x.rating != null));
  const sort = window._allySort || '';
  if (sort === 'best') rows.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else if (sort === 'worst') rows.sort((a, b) => (a.rating || 0) - (b.rating || 0));
  else if (sort === 'title') rows.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  else if (sort === 'recent') rows.sort((a, b) => (b.ratedAt || b.addedAt || 0) - (a.ratedAt || a.addedAt || 0));
  const ratedTab = status === 'watched';
  const showFolders = status === 'watchlist';
  const on = (kind, value) => {
    if (kind === 'sort') return sort === value;
    if (kind === 'compare') return !!window._allyCompare;
    if (kind === 'folder') return window._allyFolder === value;
    return false;
  };
  const chips = `
    <div class="sub-row" style="flex-wrap:wrap; margin-bottom:6px; align-items:center;">
      <button type="button" class="decade-chip${on('sort','recent')?' on':''}" onclick="allyChip('sort','recent')">Recent</button>
      ${ratedTab ? `<button type="button" class="decade-chip${on('sort','best')?' on':''}" onclick="allyChip('sort','best')">Highest</button>
      <button type="button" class="decade-chip${on('sort','worst')?' on':''}" onclick="allyChip('sort','worst')">Worst</button>` : ''}
      <button type="button" class="decade-chip${on('sort','title')?' on':''}" onclick="allyChip('sort','title')">Title</button>
      <button type="button" class="decade-chip${on('compare')?' on':''}" onclick="allyChip('compare')">Compare</button>
      ${showFolders && folders.length ? `<span class="chip-bar">|</span>${folders.map(f => `<button type="button" class="decade-chip${on('folder', f)?' on':''}" onclick="allyChip('folder', ${escapeHtml(JSON.stringify(f))})">${escapeHtml(f)}</button>`).join('')}` : ''}
    </div>`;
  if (!rows.length) { el.innerHTML = chips + '<p class="backup-note">Nothing here.</p>'; return; }
  const view = allyView();
  const wrap = view === 'large' ? 'list-container large' : view === 'medium' ? 'list-container medium' : '';
  const html = rows.map(m => allyCard(m, view)).join('');
  el.innerHTML = chips + (wrap ? `<div class="${wrap}">${html}</div>` : html);
}

async function showFriendProfile(id) {
  openAlly(id);
}

async function removeFriend(id) {
  const session = await ensureSession();
  if (!session?.user?.id) return;
  await fetch(SUPABASE_URL + '/rest/v1/friendships?or=(and(requester.eq.' + session.user.id + ',addressee.eq.' + id + '),and(requester.eq.' + id + ',addressee.eq.' + session.user.id + '))', {
    method: 'DELETE',
    headers: sbHeaders(true)
  });
  loadFriends();
}

async function showFriendMovies(id, name) {
  const el = document.getElementById('friend-' + id);
  if (!el) return;
  el.innerHTML = `<p class="backup-note">Loading...</p>`;
  const res = await fetch(SUPABASE_URL + '/rest/v1/movies?user_id=eq.' + id + '&select=title,year,status,rating&order=created_at.desc', { headers: sbHeaders(true) });
  const rows = res.ok ? await res.json() : [];
  if (!rows.length) { el.innerHTML = `<p class="backup-note">Nothing shared yet. They need to open the app while logged in so their list uploads.</p>`; return; }
  el.innerHTML = rows.map(m => `<div class="bullet-item"><span class="bullet-title">${escapeHtml(m.title)}</span><span class="meta">${m.year || ''} · ${escapeHtml(m.status || '')}${m.rating != null ? ' · ' + m.rating : ''}</span></div>`).join('');
}

function sameMovie(local, row) {
  if (row.tmdb_id && local.tmdbId && String(local.tmdbId) === String(row.tmdb_id)) return true;
  return local.title && row.title && local.title.toLowerCase() === row.title.toLowerCase();
}

async function pullMovies() {
  const session = await ensureSession();
  if (!session?.user?.id) return;
  const libRes = await fetch(SUPABASE_URL + '/rest/v1/profiles?id=eq.' + session.user.id + '&select=library', { headers: sbHeaders(true) });
  if (!libRes.ok) {
    const err = await libRes.json().catch(() => ({}));
    showToast(err.message || 'Could not read the account. Run the SQL rules.');
    return;
  }
  const lib = await libRes.json();
  if (lib[0]?.library) {
    try {
      const data = JSON.parse(lib[0].library);
      if (Array.isArray(data.movies) && data.movies.length) {
        movies = data.movies;
        localStorage.setItem('movies', JSON.stringify(movies));
        if (Array.isArray(data.folders)) { customFolders = data.folders; localStorage.setItem('customFolders', JSON.stringify(customFolders)); }
        if (data.views) localStorage.setItem('viewModes', JSON.stringify(data.views));
        if (data.look) {
          applyLook(data.look);
          localStorage.setItem('personalDefaults', JSON.stringify(data.look));
        }
        if (Array.isArray(data.reminders)) localStorage.setItem('reminders', JSON.stringify(data.reminders));
        if (data.remindTime) localStorage.setItem('remindTime', data.remindTime);
        if (Array.isArray(data.houses)) localStorage.setItem('houses', JSON.stringify(data.houses.slice(0, 3)));
        else if (data.house) localStorage.setItem('houses', JSON.stringify([data.house]));
        if (data.profile?.username) { localStorage.setItem('ledgerName', data.profile.username); localStorage.removeItem('ledgerHidden'); }
        if (data.profile?.phone) localStorage.setItem('ledgerPhone', data.profile.phone);
        if (data.profile?.bio) localStorage.setItem('ledgerBio', data.profile.bio);
        if (data.profile?.avatar) localStorage.setItem('ledgerAvatar', data.profile.avatar);
        if (data.profile?.avatarRaw) localStorage.setItem('ledgerAvatarRaw', data.profile.avatarRaw);
        accountReady = true;
        render();
        showToast('Loaded ' + movies.length + ' from the account');
        return;
      }
    } catch {
      showToast('Library on the account was unreadable');
    }
  }
  accountReady = true;
  if (movies.length) {
    const ok = await saveLibrary();
    showToast(ok ? 'Saved this device to the account' : 'Could not save. Run the SQL rules.');
  } else {
    showToast('No library on the account yet');
  }
}

async function syncMovies() {
  const session = await ensureSession();
  if (!session?.user?.id || !movies.length) return;
  await fetch(SUPABASE_URL + '/rest/v1/movies?user_id=eq.' + session.user.id, { method: 'DELETE', headers: sbHeaders(true) });
  const rows = movies.slice(0, 300).map(m => ({
    user_id: session.user.id,
    tmdb_id: m.tmdbId || null,
    title: m.title,
    year: m.year || null,
    status: m.status || '',
    rating: m.rating == null ? null : Math.round(Number(m.rating)),
    notes: m.notes || '',
    media_type: m.mediaType || 'movie'
  }));
  await fetch(SUPABASE_URL + '/rest/v1/movies', {
    method: 'POST',
    headers: { ...sbHeaders(true), Prefer: 'return=minimal' },
    body: JSON.stringify(rows)
  });
}

function renderProfile() {
  const el = document.getElementById('profile');
  if (!el) return;
  el.innerHTML = profileBox();
  bindAuth();
  loadProfile();
}

function showTab(tab) {
  if (!tab) return;
  if (tab === 'profile') tab = 'settings';
  if (!sbSession()?.user && !exploring() && tab !== 'settings') {
    showTab('settings');
    return;
  }
  document.querySelectorAll('.tabs').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('#subnav button').forEach(b => b.classList.remove('active'));
  const panel = document.getElementById(tab);
  const btn = document.querySelector(`#subnav button[data-tab="${tab}"]`);
  if (panel) panel.classList.add('active');
  if (btn) btn.classList.add('active');
  if (tab === 'search') { renderSearchTab(); }
  else if (tab === 'you') setYouSub(localStorage.getItem('youSub') || 'top10');
  else if (tab === 'friends') renderFriends();
  else if (tab === 'settings') renderSettings();
  else if (tab === 'watchlist') renderList('watchlist', m => m.status === 'watchlist');
}


function deviceKind() {
  const ua = navigator.userAgent || '';
  const touch = navigator.maxTouchPoints > 1;
  const iPad = /iPad/.test(ua) || (touch && /Macintosh/.test(ua));
  if (iPad) return 'ipad';
  if (/iPhone|iPod|Android/.test(ua) || window.innerWidth < 768) return 'iphone';
  return window.innerWidth >= 1024 ? 'ipad' : 'iphone';
}

function sizeTop() {
  const top = document.querySelector('.sticky-top');
  if (top) document.documentElement.style.setProperty('--top-h', top.offsetHeight + 'px');
  const kind = deviceKind();
  const landscape = window.innerWidth > window.innerHeight;
  document.body.classList.toggle('device-ipad', kind === 'ipad');
  document.body.classList.toggle('device-iphone', kind === 'iphone');
  document.body.classList.toggle('wide', window.innerWidth >= 1024);
  document.body.classList.toggle('landscape', landscape);
  document.body.classList.toggle('portrait', !landscape);
  if (top) {
    top.style.display = 'block';
    document.documentElement.style.setProperty('--top-h', top.offsetHeight + 'px');
  }
}

async function backfillPosters() {
  const apiKey = tmdbKey();
  if (!apiKey) return;
  const missing = movies.filter(m => m.tmdbId && !m.poster).slice(0, 12);
  for (const m of missing) {
    try {
      const endpoint = m.mediaType === 'tv' ? 'tv' : 'movie';
      const det = await tmdbFetch(`${endpoint}/${m.tmdbId}`).then(r => r.json());
      if (det.poster_path) m.poster = det.poster_path;
    } catch {}
  }
  if (missing.length) { save(); render(); }
}

let addArm = { key: '', at: 0 };
let justAdded = null;

function keepField(id) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.focus();
    const end = el.value.length;
    try { el.setSelectionRange(end, end); } catch {}
  });
}

function setWatchingQuery(value) {
  window._watchingQuery = value;
  const box = document.querySelector('#watching .list-container');
  if (!box) { renderWatching(); return; }
  const sub = watchingSub();
  const status = sub === 'next' ? 'next' : 'watching';
  let list = filtered().filter(m => m.status === status);
  const q = value.toLowerCase();
  if (q) list = list.filter(m => (m.title || '').toLowerCase().includes(q));
  list = sortWatchlist(list);
  const view = getViewMode('watching');
  const empty = sub === 'next'
    ? 'Nothing next. Move a title here when it is the one you will start.'
    : 'Nothing in progress. Move a title here when you start it.';
  box.innerHTML = list.length ? list.map(m => renderItem(m, view)).join('') : `<div class="empty">${empty}</div>`;
}

function setWatchQuery(value) {
  window._watchQuery = value;
  const box = document.getElementById('watchlistList');
  if (!box) { renderList('watchlist', m => m.status === 'watchlist'); return; }
  let list = filtered().filter(m => m.status === 'watchlist');
  list = sortWatchlist(list);
  if (watchlistFilters.genres.length) list = list.filter(m => watchlistFilters.genres.every(g => (m.genre || '').split(',').map(x => x.trim()).includes(g)));
  if (watchlistFilters.folder) list = list.filter(m => inFolder(m, watchlistFilters.folder));
  const q = value.toLowerCase();
  if (q) list = list.filter(m => (m.title || '').toLowerCase().includes(q));
  const view = getViewMode('watchlist');
  box.innerHTML = list.length ? list.map(m => renderItem(m, view)).join('') : '<div class="empty">Nothing here yet.</div>';
}

function setWatchedQuery(value) {
  window._watchedQuery = value;
  const box = document.getElementById('alltimeList');
  if (box) paintWatchedList();
  else renderAllTime();
}

function setNarrowQuery(value) {
  watchlistFilters.narrow = value;
  const box = document.getElementById('watchlistList');
  if (!box) { renderList('watchlist', m => m.status === 'watchlist'); return; }
  let list = filtered().filter(m => m.status === 'watchlist');
  list = sortWatchlist(list);
  if (watchlistFilters.genres.length) list = list.filter(m => watchlistFilters.genres.every(g => (m.genre || '').split(',').map(x => x.trim()).includes(g)));
  if (watchlistFilters.folder) list = list.filter(m => inFolder(m, watchlistFilters.folder));
  const n = value.toLowerCase();
  if (n) list = list.filter(m => [m.title, m.genre, m.director, m.cast, m.series].filter(Boolean).join(' ').toLowerCase().includes(n));
  const view = getViewMode('watchlist');
  box.innerHTML = list.length ? list.map(m => renderItem(m, view)).join('') : '<div class="empty">Nothing here yet.</div>';
}

function rememberResult(m, type) {
  window.resultByKey = window.resultByKey || {};
  window.resultByKey[m.id + ':' + type] = { ...m, media_type: type };
}

function addResult(el) {
  if (!el) return;
  const id = el.dataset.id;
  const type = el.dataset.type || 'movie';
  const m = (window.resultByKey || {})[id + ':' + type];
  if (!m) { showToast('Could not add'); return; }
  confirmAdd('btn:' + id + ':' + type, () => {
    const isTV = type === 'tv';
    const title = (isTV ? m.name : m.title) || m.name || m.title || 'Untitled';
    const year = isTV ? (m.first_air_date || '').slice(0, 4) : (m.release_date || m.first_air_date || '').slice(0, 4);
    addFromSearch(m.id, title, year, (m.genre_ids || []).join(','), m.overview || '', type, m.poster_path || '', 'streaming');
  });
}

function confirmAdd(key, fn) {
  const now = Date.now();
  if (justAdded && justAdded.key === key && now - justAdded.at < 10000) {
    const item = movies.find(m => String(m.tmdbId) === String(justAdded.tmdbId) && (m.mediaType || 'movie') === (justAdded.mediaType || 'movie'));
    if (item) {
      movies = movies.filter(m => m.id !== item.id);
      save();
      render();
      showToast('Removed');
    }
    justAdded = null;
    return;
  }
  const before = movies.length;
  fn();
  if (movies.length > before) {
    const added = movies[movies.length - 1];
    justAdded = { key, tmdbId: added.tmdbId, mediaType: added.mediaType, at: Date.now() };
    paintAdded(added.tmdbId, added.mediaType);
    paintAllAdded();
  }
}

function paintAdded(tmdbId, mediaType) {
  const id = String(tmdbId);
  document.querySelectorAll('.poster-card, .card, .bullet-item').forEach(card => {
    const hit = card.querySelector(`[data-id="${id}"]`);
    if (!hit) return;
    card.classList.add('added-halo');
    const b = card.querySelector('.add-btn, .added-btn');
    if (b) {
      b.textContent = 'Added';
      b.disabled = true;
      b.className = 'added-btn';
    }
  });
}

function paintAllAdded() {
  document.querySelectorAll('.add-btn[data-id]').forEach(btn => {
    const id = btn.dataset.id;
    const type = btn.dataset.type || 'movie';
    const existing = movies.find(x => String(x.tmdbId) === String(id) && (x.mediaType || 'movie') === type);
    if (!existing) return;
    const card = btn.closest('.poster-card, .card, .bullet-item');
    if (card) card.classList.add('added-halo');
    btn.textContent = 'Added';
    btn.disabled = true;
    btn.className = 'added-btn';
  });
}

function toggleSearchResult(idx, media) {
  const m = window.lastSearchResults?.[idx];
  if (!m) return;
  const isTV = media === 'tv' || m.media_type === 'tv';
  const type = isTV ? 'tv' : 'movie';
  const existing = movies.find(x => String(x.tmdbId) === String(m.id) && (x.mediaType || 'movie') === type);
  if (existing) {
    movies = movies.filter(x => x.id !== existing.id);
    save();
    renderList('watchlist', m => m.status === 'watchlist');
    markSearchResultAdded(m.id, type, '');
    const btn = document.querySelector(`[data-result="${idx}"] .added-btn, [data-result="${idx}"] .add-btn`);
    if (btn) { btn.textContent = 'Add'; btn.disabled = false; btn.className = 'add-btn'; btn.onclick = () => addFromSearchIndex(idx, type); }
    showToast('Removed');
    return;
  }
  addFromSearchIndex(idx, type);
}

let resultTap = { key: '', at: 0 };

const TOUR = [
  ['Exploring', 'You are exploring. Your list stays on this device until you make an account. You can do that later in Settings.', 'search', '#subnav button[data-tab="settings"]'],
  ['Movies and TV', 'Two libraries. Movies and TV Shows at the top choose which one you are in.', '', '.mode-switch'],
  ['Three views', 'Bullet, list, and posters. The choice is saved on that tab alone. Watchlist can be posters while Watched stays on the list.', 'watchlist', '#watchlist .view-toggle, #subnav button[data-tab="watchlist"]'],
  ['Search', 'Type a title, actor, director, or studio. Tap Add to put it on your list.', 'search', '#search .search-bar, #subnav button[data-tab="search"]'],
  ['Undo', 'Within 10 seconds, double-tap the Add button to take it back.', 'search', '#searchResults, #search .search-bar'],
  ['Your lists', 'Watchlist, Watching, and Watched are where a title lives. Move it as you go.', 'watchlist', '#subnav button[data-tab="watchlist"], #subnav button[data-tab="watching"], #subnav button[data-tab="alltime"]'],
  ['Rate', 'Tap Rate on a title and give it a score. That builds your rankings.', 'alltime', '#subnav button[data-tab="alltime"], #alltime'],
  ['Rankings', 'Your scores make three lists. Top 10, the best of each decade, and the Worst 10.', 'you', '#you .search-sub, #subnav button[data-tab="you"]'],
  ['Ideas', 'Recommended and Seasonal sit under Search. Tap Add to put one on your list.', 'search', '#search .search-sub'],
  ['This device', 'You are exploring. The list stays on this device. Make an account in Settings to keep it and add friends.', 'settings', '#subnav button[data-tab="settings"]']
];

function clearTourMarks() {
  document.querySelectorAll('.tour-mark').forEach(el => el.classList.remove('tour-mark'));
}

function markTour(sel) {
  clearTourMarks();
  if (!sel) return;
  document.querySelectorAll(sel).forEach(el => el.classList.add('tour-mark'));
}

function startTour(force) {
  if (!force && localStorage.getItem('tourDone')) return;
  let step = 0;
  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = `<div class="tour-card">
    <div class="tour-step"></div>
    <h3></h3>
    <p></p>
    <div class="tour-actions">
      <button type="button" data-tour="skip">Skip</button>
      <button type="button" class="tour-next" data-tour="next">Next</button>
    </div>
  </div>`;
  document.body.appendChild(root);
  const paint = () => {
    const [title, body] = TOUR[step];
    root.querySelector('.tour-step').textContent = (step + 1) + ' of ' + TOUR.length;
    root.querySelector('h3').textContent = title;
    root.querySelector('p').textContent = body;
    root.querySelector('[data-tour="next"]').textContent = step === TOUR.length - 1 ? 'Done' : 'Next';
  };
  const close = () => {
    localStorage.setItem('tourDone', '1');
    root.remove();
  };
  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-tour]')?.dataset.tour;
    if (act === 'skip') close();
    if (act === 'next') {
      if (step === TOUR.length - 1) close();
      else { step += 1; paint(); }
    }
  });
  paint();
}

function startLedger() {
  applyTheme();
  applyFontPreset();
  applyFont();
  loadPaid();
  document.body.classList.toggle('lean', leanOn());
  document.getElementById('btnMovies')?.classList.toggle('active', currentMode === 'movie');
  document.getElementById('btnTV')?.classList.toggle('active', currentMode === 'tv');
  applyDisplayName();
  sizeTop();
  window.addEventListener('resize', sizeTop);
  window.addEventListener('orientationchange', sizeTop);
  const input = document.getElementById("searchQuery");
  if (input && !input.dataset.bound) {
    input.dataset.bound = "1";
    input.addEventListener("focus", showRecentSearches);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); searchMovies(); }
    });
  }
  const searchBtn = document.getElementById("searchBtn");
  if (searchBtn && !searchBtn.dataset.bound) {
    searchBtn.dataset.bound = "1";
    searchBtn.addEventListener("click", () => searchMovies());
  }
  document.addEventListener("click", (e) => {
    const add = e.target.closest(".add-btn[data-add]");
    if (!add) return;
    e.preventDefault();
    e.stopPropagation();
    const idx = add.dataset.add;
    const type = add.dataset.type;
    confirmAdd("btn:" + idx + ":" + type, () => addFromSearchIndex(idx, type));
  }, true);
  if (!window.__filmLedgerTabs) {
    window.__filmLedgerTabs = true;
    document.querySelectorAll("#subnav button").forEach((btn) => {
      btn.addEventListener("click", () => showTab(btn.dataset.tab));
    });
  }
  if (!window.__filmLedgerBooted) {
    window.__filmLedgerBooted = true;
    setTimeout(backfillPosters, 500);
    setTimeout(backfillLanguages, 700);
    setTimeout(() => renderRecommendations(1), 800);
  }
  render();
  renderSearchTab();
  if (sbSession()?.user) {
    loadProfile();
    pullMovies();
    localStorage.setItem('tourDone', '1');
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startLedger);
} else {
  startLedger();
}

if ("serviceWorker" in navigator && document.querySelector('link[rel="manifest"][href="manifest.json"]')) {
  navigator.serviceWorker.register("service-worker.js");
}