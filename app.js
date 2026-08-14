(function () {
  'use strict';

  const ENTRY_KEY = 'five-year-diary.entries.v1';
  const SETTINGS_KEY = 'five-year-diary.settings.v1';
  const MEDIA_DB = 'multi-year-diary-media-v1';
  const MEDIA_STORE = 'attachments';
  const now = new Date();
  const defaults = { startYear: now.getFullYear() - 4, yearCount: 5 };
  let entries = readJSON(ENTRY_KEY, {});
  let settings = normalizeSettings(readJSON(SETTINGS_KEY, defaults));
  let selectedDate = localDate(now);
  let view = 'today';
  let searchTag = '', searchText = '', exportTag = '';
  let exportRange = 'same-day';
  let customStart = now.getFullYear() + '-01-01';
  let customEnd = localDate(now);
  let installPrompt = null, toastTimer = null;
  let mediaByDate = {};
  let mediaDb = null;
  const objectUrls = new Map();

  function openMediaDB() {
    if (mediaDb) return Promise.resolve(mediaDb);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(MEDIA_DB, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        const store = db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
        store.createIndex('date', 'date', { unique: false });
      };
      request.onsuccess = () => { mediaDb = request.result; resolve(mediaDb); };
      request.onerror = () => reject(request.error);
    });
  }
  async function loadMedia() {
    const db = await openMediaDB();
    const items = await new Promise((resolve, reject) => {
      const request = db.transaction(MEDIA_STORE, 'readonly').objectStore(MEDIA_STORE).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    mediaByDate = items.reduce((grouped, item) => {
      (grouped[item.date] ||= []).push(item);
      return grouped;
    }, {});
  }
  function mediaUrl(item) {
    if (!objectUrls.has(item.id)) objectUrls.set(item.id, URL.createObjectURL(item.blob));
    return objectUrls.get(item.id);
  }
  async function storeMedia(date, files) {
    const allowed = [...files].filter(file => /^(image|video|audio)\//.test(file.type));
    if (!allowed.length) return showToast('请选择照片、视频或音频文件');
    const db = await openMediaDB();
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    const store = tx.objectStore(MEDIA_STORE);
    allowed.forEach(file => store.put({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, date, name: file.name, type: file.type, size: file.size, blob: file, createdAt: new Date().toISOString() }));
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    await loadMedia();
    if (!entries[date]) updateEntry(date, { text: '', tags: [] });
    render();
    showToast(`已添加 ${allowed.length} 个附件`);
  }
  async function deleteMedia(id, date) {
    const db = await openMediaDB();
    await new Promise((resolve, reject) => {
      const request = db.transaction(MEDIA_STORE, 'readwrite').objectStore(MEDIA_STORE).delete(id);
      request.onsuccess = resolve; request.onerror = () => reject(request.error);
    });
    if (objectUrls.has(id)) { URL.revokeObjectURL(objectUrls.get(id)); objectUrls.delete(id); }
    await loadMedia();
    const entry = entries[date];
    if (entry && !entry.text.trim() && !(entry.tags || []).length && !(mediaByDate[date] || []).length) { delete entries[date]; saveEntries(); }
    render(); showToast('附件已删除');
  }

  function readJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || '') || fallback; }
    catch (_) { return fallback; }
  }
  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  function normalizeSettings(value) {
    return {
      startYear: clamp(parseInt(value && value.startYear, 10) || defaults.startYear, 1900, 2200),
      yearCount: clamp(parseInt(value && value.yearCount, 10) || 5, 1, 20)
    };
  }
  function localDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
  function parseDate(value) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  function addDays(value, amount) {
    const date = parseDate(value);
    date.setDate(date.getDate() + amount);
    return localDate(date);
  }
  function dateForYear(year, value) {
    const [, month, day] = value.split('-');
    const candidate = `${year}-${month}-${day}`;
    const parsed = parseDate(candidate);
    return parsed.getFullYear() === year && parsed.getMonth() + 1 === Number(month) ? candidate : `${year}-02-28`;
  }
  function years() {
    return Array.from({ length: settings.yearCount }, (_, i) => settings.startYear + settings.yearCount - 1 - i);
  }
  function yearLabel(year) {
    const current = now.getFullYear();
    if (year === current) return '今年';
    return year < current ? `${current - year} 年前` : `${year - current} 年后`;
  }
  function journalTitle() { return `${settings.yearCount}年日记`; }
  function formatDate(value) {
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }).format(parseDate(value));
  }
  function escapeHTML(value) {
    return String(value || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[ch]));
  }
  function allTags() {
    return [...new Set(Object.values(entries).flatMap(entry => entry.tags || []))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }
  function saveEntries() { localStorage.setItem(ENTRY_KEY, JSON.stringify(entries)); }
  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    document.title = journalTitle();
  }
  function updateEntry(date, patch) {
    const next = Object.assign({ date, text: '', tags: [], updatedAt: '' }, entries[date] || {}, patch, { updatedAt: new Date().toISOString() });
    if (!next.text.trim() && !next.tags.length && !(mediaByDate[date] || []).length) delete entries[date];
    else entries[date] = next;
    saveEntries();
  }
  function showToast(message) {
    let toast = document.querySelector('.toast');
    if (!toast) { toast = document.createElement('div'); toast.className = 'toast'; document.body.appendChild(toast); }
    toast.textContent = '✓ ' + message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.remove(), 2600);
  }
  function brand() {
    return `<button class="brand" data-action="view" data-view="today" aria-label="返回日记"><span class="brand-mark" aria-hidden="true"><span>${settings.yearCount}</span></span><span><strong>${journalTitle()}</strong><small>${settings.yearCount} YEAR JOURNAL</small></span></button>`;
  }
  function nav() {
    return `<nav class="bottom-nav"><button class="${view === 'today' ? 'active' : ''}" data-action="view" data-view="today"><span>✎</span>写日记</button><button class="${view === 'search' ? 'active' : ''}" data-action="view" data-view="search"><span>⌕</span>搜索</button><button class="${view === 'settings' ? 'active' : ''}" data-action="view" data-view="settings"><span>⇩</span>设置与导出</button></nav>`;
  }
  function shell(content) {
    return `<main class="app-shell"><header class="topbar">${brand()}<button class="round-button" data-action="view" data-view="search" aria-label="搜索日记">⌕</button></header>${content}${nav()}</main>`;
  }

  function renderToday() {
    const rangeYears = years();
    const filled = rangeYears.filter(year => (entries[dateForYear(year, selectedDate)] || {}).text?.trim()).length;
    const cards = rangeYears.map(year => {
      const date = dateForYear(year, selectedDate);
      const entry = entries[date] || { date, text: '', tags: [], updatedAt: '' };
      const tags = (entry.tags || []).map(tag => `<button data-action="remove-tag" data-date="${date}" data-tag="${escapeHTML(tag)}">#${escapeHTML(tag)} <span>×</span></button>`).join('');
      const media = (mediaByDate[date] || []).map(item => `<div class="media-item ${item.type.split('/')[0]}">${item.type.startsWith('image/') ? `<img src="${mediaUrl(item)}" alt="${escapeHTML(item.name)}" loading="lazy">` : item.type.startsWith('video/') ? `<video src="${mediaUrl(item)}" controls playsinline preload="metadata"></video>` : `<div class="audio-label">♫ ${escapeHTML(item.name)}</div><audio src="${mediaUrl(item)}" controls preload="metadata"></audio>`}<button class="media-delete" data-action="delete-media" data-id="${item.id}" data-date="${date}" aria-label="删除附件">×</button></div>`).join('');
      return `<article class="entry-card ${year === now.getFullYear() ? 'current' : ''}"><div class="year-rail"><strong>${year}</strong><span>${yearLabel(year)}</span><i></i></div><div class="entry-body"><textarea data-entry-date="${date}" placeholder="${year === now.getFullYear() ? '今天发生了什么？此刻心里有什么？' : '这一年还没有留下文字…'}">${escapeHTML(entry.text)}</textarea>${media ? `<div class="media-grid">${media}</div>` : ''}<div class="attachment-row"><label class="attachment-button">＋ 照片 / 视频 / 音频<input data-media-input="${date}" type="file" accept="image/*,video/*,audio/*" multiple></label><small>附件只保存在本机</small></div><div class="tag-list">${tags}</div><div class="tag-input-row"><span>#</span><input data-tag-input="${date}" placeholder="添加标签，用逗号分隔"><button data-action="add-tag" data-date="${date}">添加</button></div>${entry.updatedAt || media ? '<div class="saved-state"><span>✓</span> 已自动保存</div>' : ''}</div></article>`;
    }).join('');
    const displayDate = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(parseDate(selectedDate));
    return shell(`<section class="date-hero"><button class="arrow" data-action="day" data-offset="-1">‹</button><div><div class="eyebrow">今天，写下一点点</div><button class="date-picker-button" data-action="pick-date"><span>${displayDate}</span><i>⌄</i></button><input id="date-picker" class="hidden-date" type="date" value="${selectedDate}"><p>${selectedDate === localDate(now) ? '此刻会成为明年的回忆。' : '翻开这一天，看看时光留下了什么。'}</p></div><button class="arrow" data-action="day" data-offset="1">›</button></section><section class="progress-card"><div><span>这一天的${settings.yearCount}年</span><strong>${filled}<small>/${settings.yearCount}</small></strong></div><div class="progress-track"><span style="width:${filled / settings.yearCount * 100}%"></span></div></section><section class="year-stack">${cards}</section>`);
  }

  function filteredSearchEntries() {
    const query = searchText.trim().toLowerCase();
    return Object.values(entries).filter(entry => (!searchTag || (entry.tags || []).includes(searchTag)) && (!query || (entry.text || '').toLowerCase().includes(query))).sort((a, b) => b.date.localeCompare(a.date));
  }
  function renderSearch() {
    const tags = allTags(), results = filteredSearchEntries();
    const chips = `<button class="${searchTag ? '' : 'active'}" data-action="search-tag" data-tag="">全部</button>` + tags.map(tag => `<button class="${searchTag === tag ? 'active' : ''}" data-action="search-tag" data-tag="${escapeHTML(tag)}">#${escapeHTML(tag)}</button>`).join('');
    const cards = results.map(entry => `<button class="result-card" data-action="open-entry" data-date="${entry.date}"><time>${formatDate(entry.date)}</time><p>${escapeHTML(entry.text || ((mediaByDate[entry.date] || []).length ? '（媒体日记）' : '（只有标签，没有正文）'))}</p>${(mediaByDate[entry.date] || []).length ? `<div class="result-media">▣ ${mediaByDate[entry.date].length} 个附件</div>` : ''}<div>${(entry.tags || []).map(tag => `<span>#${escapeHTML(tag)}</span>`).join('')}</div></button>`).join('') || `<div class="empty-state"><span class="brand-mark small"><span>${settings.yearCount}</span></span><h2>还没有找到记录</h2><p>换个标签或关键词试试吧。</p></div>`;
    return shell(`<section class="panel-page"><div class="page-heading"><span>翻阅时光</span><h1>搜索日记</h1><p>按标签或文字，找回某个瞬间。</p></div><div class="search-box"><span>⌕</span><input id="search-text" value="${escapeHTML(searchText)}" placeholder="搜索日记内容…"></div><div class="filter-chips">${chips}</div><div class="result-meta"><span>${results.length} 篇日记</span>${searchTag ? `<button data-action="export-tag" data-tag="${escapeHTML(searchTag)}">导出 #${escapeHTML(searchTag)} ↗</button>` : ''}</div><div class="result-list">${cards}</div></section>`);
  }

  function exportEntries() {
    const rangeYears = years();
    return Object.values(entries).filter(entry => {
      if (exportTag && !(entry.tags || []).includes(exportTag)) return false;
      if (exportRange === 'same-day') {
        const [, month, day] = selectedDate.split('-');
        return entry.date.slice(5) === `${month}-${day}` && rangeYears.includes(Number(entry.date.slice(0, 4)));
      }
      if (exportRange === 'custom') return entry.date >= customStart && entry.date <= customEnd;
      return true;
    }).sort((a, b) => a.date.localeCompare(b.date));
  }
  function exportName() {
    const tagPart = exportTag ? `-${exportTag}` : '-全部标签';
    const datePart = exportRange === 'same-day' ? `-${selectedDate.slice(5)}-${settings.yearCount}年同日` : exportRange === 'custom' ? `-${customStart}至${customEnd}` : '-全部日期';
    return `${journalTitle()}${tagPart}${datePart}`;
  }
  function renderSettings() {
    const tags = allTags(), selected = exportEntries();
    const options = tags.map(tag => `<option value="${escapeHTML(tag)}" ${exportTag === tag ? 'selected' : ''}>#${escapeHTML(tag)}</option>`).join('');
    const first = settings.startYear, last = settings.startYear + settings.yearCount - 1;
    return shell(`<section class="panel-page settings-page"><div class="page-heading"><span>妥善收藏</span><h1>设置与导出</h1><p>自定义日记年份，并导出你想保留的部分。</p></div><div class="settings-card"><h2>日记年份设置</h2><div class="configuration-grid"><label>从哪一年开始<input id="start-year" type="number" min="1900" max="2200" inputmode="numeric" value="${settings.startYear}"></label><label>一共记录多少年<input id="year-count" type="number" min="1" max="20" inputmode="numeric" value="${settings.yearCount}"></label></div><p class="configuration-note">当前范围：${first}—${last}，共 ${settings.yearCount} 年。可设为 3 年、4 年、5 年或其他年数（最多 20 年）。</p><div class="settings-saved">修改后自动保存；已有日记不会被删除。</div></div><div class="settings-card"><h2>选择导出范围</h2><label>标签<select id="export-tag"><option value="">全部标签</option>${options}</select></label><div class="segmented"><button class="${exportRange === 'same-day' ? 'active' : ''}" data-action="export-range" data-range="same-day">${settings.yearCount}年同日</button><button class="${exportRange === 'custom' ? 'active' : ''}" data-action="export-range" data-range="custom">自定义日期</button><button class="${exportRange === 'all' ? 'active' : ''}" data-action="export-range" data-range="all">全部日期</button></div>${exportRange === 'same-day' ? `<div class="range-summary">${selectedDate.slice(5).replace('-', ' 月 ')} 日 · ${first}—${last}</div>` : ''}${exportRange === 'custom' ? `<div class="date-range"><label>开始<input id="custom-start" type="date" value="${customStart}"></label><span>—</span><label>结束<input id="custom-end" type="date" value="${customEnd}"></label></div>` : ''}<div class="selection-count">将导出 <strong>${selected.length}</strong> 篇日记</div><div class="export-buttons"><button class="primary" data-action="export" data-format="pdf">导出 PDF</button><button data-action="export" data-format="md">Markdown</button><button data-action="export" data-format="json">JSON</button></div><p class="pdf-note">PDF 会包含照片缩略图；视频和音频以附件名称列出。</p></div><div class="settings-card"><h2>完整备份与恢复</h2><p>完整 JSON 备份包含正文、标签、年份设置及所有媒体附件。附件较多时，生成和恢复会需要一些时间。</p><div class="button-pair"><button data-action="backup">下载完整备份</button><label class="file-button">从备份恢复<input id="restore-file" type="file" accept="application/json,.json"></label></div></div><div class="privacy-note"><span>◉</span><div><strong>私密保存在本机</strong><p>照片、视频和音频不会自动上传云端。删除浏览器数据可能同时删除日记与附件。</p></div></div>${installPrompt ? '<button class="install-button" data-action="install">＋ 安装到桌面</button>' : '<div class="ios-tip"><strong>安装到手机桌面</strong><p>iPhone/iPad：用 Safari 打开后，点“分享” → “添加到主屏幕”。</p></div>'}</section>`);
  }

  function render(focusId) {
    document.getElementById('app').innerHTML = view === 'today' ? renderToday() : view === 'search' ? renderSearch() : renderSettings();
    document.title = journalTitle();
    if (focusId) {
      const element = document.getElementById(focusId);
      if (element) { element.focus(); element.setSelectionRange?.(element.value.length, element.value.length); }
    }
  }
  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function doExport(format) {
    const selected = exportEntries();
    if (!selected.length) return showToast('当前条件下没有日记');
    const name = exportName();
    if (format === 'json') download(name + '.json', JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), settings, entries: selected }, null, 2), 'application/json');
    if (format === 'md') {
      const content = `# ${name}\n\n` + selected.map(entry => `## ${formatDate(entry.date)}\n\n${(entry.tags || []).map(tag => '#' + tag).join(' ')}\n\n${entry.text || ''}`).join('\n\n---\n\n');
      download(name + '.md', content, 'text/markdown;charset=utf-8');
    }
    if (format === 'pdf') printPDF(name, selected);
    else showToast(`已导出 ${selected.length} 篇日记`);
  }
  function printPDF(name, selected) {
    const popup = window.open('', '_blank');
    if (!popup) return showToast('请允许弹出窗口后重试');
    const articles = selected.map(entry => {
      const media = (mediaByDate[entry.date] || []).map(item => item.type.startsWith('image/') ? `<img src="${mediaUrl(item)}" alt="${escapeHTML(item.name)}">` : `<div class="media-name">${item.type.startsWith('video/') ? '视频' : '音频'}：${escapeHTML(item.name)}</div>`).join('');
      return `<article><time>${escapeHTML(formatDate(entry.date))}</time><div class="tags">${(entry.tags || []).map(tag => `<span>#${escapeHTML(tag)}</span>`).join('')}</div><p>${escapeHTML(entry.text).replace(/\n/g, '<br>')}</p>${media ? `<div class="print-media">${media}</div>` : ''}</article>`;
    }).join('');
    popup.document.write(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${escapeHTML(name)}</title><style>@page{size:A4;margin:18mm}*{box-sizing:border-box}body{font-family:'Noto Serif SC','Songti SC',serif;color:#26342d;margin:0}header{border-bottom:2px solid #708a76;padding-bottom:14px;margin-bottom:22px}h1{font-size:25px;margin:0 0 7px}header p{margin:0;color:#7e857e;font-size:12px}article{break-inside:avoid;border-bottom:1px solid #ddd8cd;padding:0 0 20px;margin:0 0 22px}time{font-weight:700;color:#49604f}.tags{margin:8px 0}.tags span{display:inline-block;background:#edf1eb;color:#5f7764;border-radius:10px;padding:3px 7px;margin-right:5px;font-size:11px}article p{font-size:14px;line-height:1.9;margin:8px 0 0}.print-media{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.print-media img{width:150px;height:110px;object-fit:cover;border-radius:8px}.media-name{font:11px sans-serif;color:#667;padding:6px 8px;background:#f2f1ed;border-radius:6px}.hint{position:fixed;bottom:6px;right:10px;font:10px sans-serif;color:#999}@media print{.hint{display:none}}</style></head><body><header><h1>${escapeHTML(name)}</h1><p>共 ${selected.length} 篇 · 导出于 ${escapeHTML(formatDate(localDate(now)))}</p></header>${articles}<div class="hint">在打印窗口中选择“另存为 PDF”</div><script>window.onload=()=>setTimeout(()=>window.print(),600)<\/script></body></html>`);
    popup.document.close();
  }
  function addTags(date, value) {
    const additions = [...new Set(value.split(/[,，#\n]/).map(tag => tag.trim()).filter(Boolean))];
    if (!additions.length) return;
    const previous = (entries[date] && entries[date].tags) || [];
    updateEntry(date, { tags: [...new Set(previous.concat(additions))] });
    render();
  }
  function blobToDataURL(blob) {
    return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); });
  }
  function dataURLToBlob(dataURL) {
    const [header, data] = dataURL.split(',');
    const type = (header.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
    const bytes = atob(data), array = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) array[i] = bytes.charCodeAt(i);
    return new Blob([array], { type });
  }
  async function backupAll() {
    showToast('正在整理完整备份…');
    try {
      const attachments = [];
      for (const items of Object.values(mediaByDate)) for (const item of items) attachments.push({ id: item.id, date: item.date, name: item.name, type: item.type, size: item.size, createdAt: item.createdAt, data: await blobToDataURL(item.blob) });
      const list = Object.values(entries);
      download(`${journalTitle()}-完整备份.json`, JSON.stringify({ version: 3, exportedAt: new Date().toISOString(), settings, entries: list, attachments }), 'application/json');
      showToast(`已备份 ${list.length} 篇日记和 ${attachments.length} 个附件`);
    } catch (_) { showToast('备份生成失败，请减少附件后重试'); }
  }
  function restoreBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(String(reader.result));
        const list = Array.isArray(data) ? data : data.entries;
        if (!Array.isArray(list)) throw new Error('invalid');
        entries = Object.assign({}, entries, Object.fromEntries(list.map(entry => [entry.date, entry])));
        if (data.settings) settings = normalizeSettings(data.settings);
        if (Array.isArray(data.attachments) && data.attachments.length) {
          const db = await openMediaDB();
          const tx = db.transaction(MEDIA_STORE, 'readwrite');
          const store = tx.objectStore(MEDIA_STORE);
          data.attachments.forEach(item => store.put({ id: item.id, date: item.date, name: item.name, type: item.type, size: item.size, createdAt: item.createdAt, blob: dataURLToBlob(item.data) }));
          await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
          await loadMedia();
        }
        saveEntries(); saveSettings(); render(); showToast(`已导入 ${list.length} 篇日记`);
      } catch (_) { showToast('无法读取这个备份文件'); }
    };
    reader.readAsText(file);
  }

  document.addEventListener('input', event => {
    const target = event.target;
    if (target.matches('[data-entry-date]')) updateEntry(target.dataset.entryDate, { text: target.value });
    if (target.id === 'search-text') { searchText = target.value; render('search-text'); }
  });
  document.addEventListener('change', event => {
    const target = event.target;
    if (target.id === 'date-picker') { selectedDate = target.value; render(); }
    if (target.id === 'start-year') { settings.startYear = clamp(parseInt(target.value, 10) || defaults.startYear, 1900, 2200); saveSettings(); render(); showToast('年份设置已保存'); }
    if (target.id === 'year-count') { settings.yearCount = clamp(parseInt(target.value, 10) || 5, 1, 20); saveSettings(); render(); showToast('年数设置已保存'); }
    if (target.id === 'export-tag') { exportTag = target.value; render(); }
    if (target.id === 'custom-start') { customStart = target.value; render(); }
    if (target.id === 'custom-end') { customEnd = target.value; render(); }
    if (target.id === 'restore-file') restoreBackup(target.files && target.files[0]);
    if (target.matches('[data-media-input]')) { storeMedia(target.dataset.mediaInput, target.files || []).catch(() => showToast('附件保存失败，设备空间可能不足')); }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('[data-tag-input]')) { event.preventDefault(); addTags(event.target.dataset.tagInput, event.target.value); }
  });
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'view') { view = button.dataset.view; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (action === 'day') { selectedDate = addDays(selectedDate, Number(button.dataset.offset)); render(); }
    if (action === 'pick-date') {
      const picker = document.getElementById('date-picker');
      if (picker?.showPicker) picker.showPicker();
      else picker?.click();
    }
    if (action === 'add-tag') { const input = document.querySelector(`[data-tag-input="${button.dataset.date}"]`); addTags(button.dataset.date, input?.value || ''); }
    if (action === 'remove-tag') { const entry = entries[button.dataset.date]; updateEntry(button.dataset.date, { tags: (entry.tags || []).filter(tag => tag !== button.dataset.tag) }); render(); }
    if (action === 'delete-media') await deleteMedia(button.dataset.id, button.dataset.date);
    if (action === 'search-tag') { searchTag = button.dataset.tag; render(); }
    if (action === 'open-entry') { selectedDate = button.dataset.date; view = 'today'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (action === 'export-tag') { exportTag = button.dataset.tag; view = 'settings'; render(); }
    if (action === 'export-range') { exportRange = button.dataset.range; render(); }
    if (action === 'export') doExport(button.dataset.format);
    if (action === 'backup') await backupAll();
    if (action === 'install' && installPrompt) { await installPrompt.prompt(); installPrompt = null; render(); }
  });

  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; if (view === 'settings') render(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
  saveSettings();
  loadMedia().then(render).catch(() => { render(); showToast('媒体存储暂时无法使用'); });
})();
