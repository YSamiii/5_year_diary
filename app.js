(function () {
  'use strict';

  const ENTRY_KEY = 'five-year-diary.entries.v1';
  const SETTINGS_KEY = 'five-year-diary.settings.v1';
  const MEDIA_DB = 'multi-year-diary-media-v1';
  const MEDIA_STORE = 'attachments';
  const firebaseConfig = {
    apiKey: 'AIzaSyCIf-R-lOdCJyTIdwRZKSZsVcA4vBwSPvA',
    authDomain: 'multi-year-diary-bba83.firebaseapp.com',
    projectId: 'multi-year-diary-bba83',
    storageBucket: 'multi-year-diary-bba83.firebasestorage.app',
    messagingSenderId: '117135308819',
    appId: '1:117135308819:web:d73e977de9a67b0f9fe7e6',
    measurementId: 'G-QVDP22XMSZ'
  };
  const now = new Date();
  const defaults = { startYear: now.getFullYear() - 4, yearCount: 5, language: 'system', theme: 'system', colorTheme: 'sage' };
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
  let auth = null, cloud = null, currentUser = null;
  let entriesUnsubscribe = null, settingsUnsubscribe = null;
  let authDialog = '', authError = '', syncState = '本机模式';
  let viewerMediaId = '';
  const entrySyncTimers = new Map();
  let settingsSyncTimer = null;

  const EN = {
    '返回日记':'Back to journal','写日记':'Journal','搜索':'Search','设置与导出':'Settings & Export','登录同步':'Sign in','文字已同步':'Text synced','正在同步…':'Syncing…','离线可继续写':'Offline — keep writing','同步暂时中断':'Sync paused','等待联网同步':'Waiting for connection','本机模式':'On-device mode','同步服务未加载':'Sync unavailable',
    '照片、视频和音频仅保存在本机':'Photos, videos and audio stay on this device','当前仅保存在本机':'Currently saved on this device only','登录后，文字、标签和年份设置可跨设备同步':'Sign in to sync text, tags and year settings across devices','今天，写下一点点':'Write a little today','此刻会成为明年的回忆。':'This moment becomes next year’s memory.','翻开这一天，看看时光留下了什么。':'Open this day and see what time has kept.','📅 快速选择日期':'📅 Jump to a date','回到今天':'Back to today','今天发生了什么？此刻心里有什么？':'What happened today? What is on your mind?','这一年还没有留下文字…':'Nothing written for this year yet…','＋ 照片 / 视频 / 音频':'＋ Photo / Video / Audio','仅本机 · Live Photo 需同时选择原图和同名 MOV':'On this device only · Live Photo needs its image and matching MOV','添加标签，用逗号分隔':'Add tags, separated by commas','添加':'Add','文字自动保存并同步':'Text saved and synced','已自动保存到本机':'Saved on this device',
    '翻阅时光':'LOOK BACK','搜索日记':'Search journal','按标签或文字，找回某个瞬间。':'Find a moment by tag or text.','搜索日记内容…':'Search journal text…','全部':'All','篇日记':'entries','还没有找到记录':'No entries found','换个标签或关键词试试吧。':'Try another tag or keyword.','妥善收藏':'KEEP IT SAFE','设置与导出':'Settings & Export','自定义日记年份，并导出你想保留的部分。':'Choose your journal years and export what you want to keep.','多设备文字同步':'Multi-device text sync','当前账号：':'Signed in as:','✓ 文字、Tag 和年份设置会自动同步；媒体附件仅保存在本机。':'✓ Text, tags and year settings sync automatically; media stays on this device.','查看同步账号':'View sync account','登录后，文字、Tag 和年份设置可以在手机、iPad 和电脑之间自动同步。':'Sign in to sync text, tags and year settings across phone, iPad and computer.','登录或创建账号':'Sign in or create account','显示与语言':'Appearance & Language','语言':'Language','跟随系统':'Follow system','中文':'中文','英文':'English','主题':'Theme','白天模式':'Light','黑夜模式':'Dark','默认跟随手机系统；也可以在这里固定选择。':'By default the app follows your device. You can also choose a fixed option.','日记年份设置':'Journal year settings','从哪一年开始':'Starting year','一共记录多少年':'Number of years','修改后自动保存；已有日记不会被删除。':'Changes save automatically; existing entries are not deleted.','选择导出范围':'Choose export range','标签':'Tag','全部标签':'All tags','自定义日期':'Custom dates','全部日期':'All dates','开始':'Start','结束':'End','导出 PDF':'Export PDF','PDF 会包含本机照片缩略图；视频和音频以附件名称列出。':'PDF includes local photo thumbnails; videos and audio are listed by filename.','完整备份与恢复':'Full backup & restore','完整 JSON 备份包含当前账号的正文、标签、年份设置及这台设备上的媒体附件。':'The full JSON backup includes this account’s text, tags, year settings and media stored on this device.','下载完整备份':'Download full backup','从备份恢复':'Restore from backup','文字私人云端同步，附件只存本机':'Private text sync; media stays on device','当前全部保存在本机':'Everything is currently stored on this device','朋友之间的数据互相隔离。照片、视频和音频不会上传云端。':'Each account is private. Photos, videos and audio are not uploaded.','登录后才会同步文字、Tag 和年份设置。':'Sign in to sync text, tags and year settings.','安装到桌面':'Install app','安装到手机桌面':'Add to Home Screen','iPhone/iPad：用 Safari 打开后，点“分享” → “添加到主屏幕”。':'iPhone/iPad: open in Safari, tap Share → Add to Home Screen.',
    '文字日记已同步':'Text journal synced','同一账号登录其他设备，即可看到文字、Tag 和年份设置。':'Sign in with the same account on another device to see text, tags and year settings.','媒体附件仍只保存在添加它们的设备。':'Media remains only on the device where it was added.','退出登录':'Sign out','创建同步账号':'Create sync account','登录并同步':'Sign in and sync','每个人使用自己的邮箱，日记彼此独立。':'Each person uses their own email and has a private journal.','在另一台设备登录同一账号即可同步。':'Use the same account on another device to sync.','登录':'Sign in','注册':'Create account','邮箱':'Email','密码':'Password','至少 6 位':'At least 6 characters','注册并开始同步':'Create account & sync','忘记密码':'Forgot password','文字、Tag 和年份设置会保存到你的私人云端账号；媒体附件不会上传。':'Text, tags and year settings are stored in your private cloud account; media is not uploaded.','颜色主题':'Color theme','经典鼠尾草':'Classic Sage','极简黑白':'Minimal Black & White','多巴胺':'Dopamine','马卡龙':'Macaron','奶油手账':'Cream Journal','莫兰迪低饱和':'Muted Morandi','配色与白天/黑夜模式可以自由组合。':'Color theme and light/dark mode can be combined freely.'
  };

  Object.assign(EN, {
    '语言将跟随系统':'Language will follow your device','语言设置已保存':'Language saved','主题将跟随系统':'Theme will follow your device','主题设置已保存':'Theme saved','年份设置已保存':'Year settings saved','年数设置已保存':'Year count saved','当前条件下没有日记':'No entries match these filters','请允许弹出窗口后重试':'Please allow pop-ups and try again','账号已创建':'Account created','登录成功':'Signed in','已退出登录':'Signed out','密码重设邮件已发送':'Password reset email sent','请输入注册邮箱，我们会发送密码重设邮件：':'Enter your account email to receive a password reset link:','这个邮箱已经注册，请切换到“登录”。':'This email is already registered. Switch to Sign in.','邮箱格式不正确。':'Enter a valid email address.','密码至少需要 6 位。':'Password must be at least 6 characters.','邮箱或密码不正确。':'Incorrect email or password.','尝试次数过多，请稍后再试。':'Too many attempts. Please try again later.','网络连接失败，请联网后重试。':'Network error. Reconnect and try again.','暂时无法完成，请稍后重试。':'Unable to complete this right now. Please try again.','附件保存失败，设备空间可能不足':'Could not save media. Your device may be low on space.','媒体存储暂时无法使用':'Media storage is temporarily unavailable.','附件已删除':'Attachment deleted','Live Photo 已删除':'Live Photo deleted','请选择照片、视频或音频文件':'Choose a photo, video or audio file','正在整理完整备份…':'Preparing full backup…','无法读取这个备份文件':'Could not read this backup file','备份生成失败，请减少附件后重试':'Could not create backup. Try again with fewer media files.','年份设置暂未同步':'Year settings have not synced yet'
  });
  EN['颜色主题已保存'] = 'Color theme saved';

  function effectiveLanguage() { return settings.language === 'system' ? (/^zh/i.test(navigator.language || '') ? 'zh' : 'en') : settings.language; }
  function effectiveTheme() { return settings.theme === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : settings.theme; }
  function tr(value) {
    if (effectiveLanguage() !== 'en') return value;
    if (EN[value]) return EN[value];
    let match;
    if ((match = value.match(/^(\d+)年日记$/))) return `${match[1]}-Year Journal`;
    if ((match = value.match(/^(\d+)年同日$/))) return `Same Day · ${match[1]} Years`;
    if ((match = value.match(/^(\d+) 年前$/))) return `${match[1]} year${match[1] === '1' ? '' : 's'} ago`;
    if ((match = value.match(/^(\d+) 年后$/))) return `In ${match[1]} year${match[1] === '1' ? '' : 's'}`;
    if (value === '今年') return 'This year';
    if ((match = value.match(/^这一天的(\d+)年$/))) return `${match[1]} years on this day`;
    if ((match = value.match(/^(\d+) 篇日记$/))) return `${match[1]} ${match[1] === '1' ? 'entry' : 'entries'}`;
    if ((match = value.match(/^将导出 (\d+) 篇日记$/))) return `${match[1]} ${match[1] === '1' ? 'entry' : 'entries'} selected`;
    if ((match = value.match(/^已导出 (\d+) 篇日记$/))) return `Exported ${match[1]} ${match[1] === '1' ? 'entry' : 'entries'}`;
    if ((match = value.match(/^已添加 (\d+) 个附件$/))) return `Added ${match[1]} attachment${match[1] === '1' ? '' : 's'}`;
    if ((match = value.match(/^已备份 (\d+) 篇日记和 (\d+) 个附件$/))) return `Backed up ${match[1]} entries and ${match[2]} attachments`;
    if ((match = value.match(/^已导入 (\d+) 篇日记$/))) return `Imported ${match[1]} entries`;
    if ((match = value.match(/^当前范围：(\d+)—(\d+)，共 (\d+) 年。可设为 3 年、4 年、5 年或其他年数（最多 20 年）。$/))) return `Current range: ${match[1]}–${match[2]}, ${match[3]} years. Choose 3, 4, 5 or any number up to 20.`;
    if ((match = value.match(/^(\d{2}) 月 (\d{2}) 日 · (\d+)—(\d+)$/))) return `${match[1]}/${match[2]} · ${match[3]}–${match[4]}`;
    return value;
  }
  function applyPreferences() {
    const language = effectiveLanguage(), theme = effectiveTheme();
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.palette = settings.colorTheme;
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    const themeColors = { sage: ['#f8f3e8','#171c19'], minimal: ['#f4f4f2','#111111'], dopamine: ['#fff5fb','#181122'], macaron: ['#fff6f7','#1d1924'], cream: ['#fbf2df','#241b15'], morandi: ['#f3f0ed','#1c2122'] };
    if (meta) meta.content = (themeColors[settings.colorTheme] || themeColors.sage)[theme === 'dark' ? 1 : 0];
  }
  function translateUI(root) {
    if (effectiveLanguage() !== 'en') return;
    const skip = '.tag-list,.result-card p,.result-card div,.auth-email,.viewer-name,textarea,option[data-user-option]';
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const parent = node.parentElement;
      if (!parent || parent.closest(skip) || ['SCRIPT','STYLE'].includes(parent.tagName)) return;
      const raw = node.nodeValue, trimmed = raw.trim();
      if (!trimmed) return;
      const translated = tr(trimmed);
      if (translated !== trimmed) node.nodeValue = raw.replace(trimmed, translated);
    });
    root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(element => ['placeholder','aria-label','title'].forEach(attr => { if (element.hasAttribute(attr)) element.setAttribute(attr, tr(element.getAttribute(attr))); }));
  }

  function activeEntryKey() { return currentUser ? `${ENTRY_KEY}.${currentUser.uid}` : ENTRY_KEY; }
  function activeSettingsKey() { return currentUser ? `${SETTINGS_KEY}.${currentUser.uid}` : SETTINGS_KEY; }
  function cloudUserPath() { return `users/${currentUser.uid}`; }
  function setSyncState(value) {
    syncState = value;
    const label = document.querySelector('.sync-banner strong');
    if (label && currentUser) label.textContent = tr(value);
  }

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
    const owner = currentUser ? currentUser.uid : 'guest';
    mediaByDate = items.filter(item => (item.ownerUid || 'guest') === owner).reduce((grouped, item) => {
      (grouped[item.date] ||= []).push(item);
      return grouped;
    }, {});
  }
  function mediaUrl(item) {
    if (!objectUrls.has(item.id)) objectUrls.set(item.id, URL.createObjectURL(item.blob));
    return objectUrls.get(item.id);
  }
  function allVisibleMedia() { return Object.values(mediaByDate).flat(); }
  function renderMediaItems(date) {
    const items = mediaByDate[date] || [];
    const renderedLiveGroups = new Set();
    return items.map(item => {
      if (item.liveGroup) {
        if (renderedLiveGroups.has(item.liveGroup)) return '';
        const imageItem = items.find(other => other.liveGroup === item.liveGroup && other.type.startsWith('image/'));
        const videoItem = items.find(other => other.liveGroup === item.liveGroup && other.type.startsWith('video/'));
        if (imageItem && videoItem) {
          renderedLiveGroups.add(item.liveGroup);
          return `<div class="media-item image live-item"><button class="media-open" data-action="open-media" data-id="${imageItem.id}" aria-label="打开 Live Photo"><img src="${mediaUrl(imageItem)}" alt="${escapeHTML(imageItem.name)}" loading="lazy"><span class="live-badge">◉ LIVE</span></button><button class="media-delete" data-action="delete-live" data-group="${escapeHTML(item.liveGroup)}" data-date="${date}" aria-label="删除 Live Photo">×</button></div>`;
        }
      }
      return `<div class="media-item ${item.type.split('/')[0]}">${item.type.startsWith('image/') ? `<button class="media-open" data-action="open-media" data-id="${item.id}" aria-label="查看原图"><img src="${mediaUrl(item)}" alt="${escapeHTML(item.name)}" loading="lazy"></button>` : item.type.startsWith('video/') ? `<button class="media-open video-open" data-action="open-media" data-id="${item.id}" aria-label="查看原视频"><video src="${mediaUrl(item)}" playsinline preload="metadata"></video><span class="play-badge">▶</span></button>` : `<div class="audio-label">♫ ${escapeHTML(item.name)}</div><audio src="${mediaUrl(item)}" controls preload="metadata"></audio>`}<button class="media-delete" data-action="delete-media" data-id="${item.id}" data-date="${date}" aria-label="删除附件">×</button></div>`;
    }).join('');
  }
  function renderMediaViewer() {
    const item = allVisibleMedia().find(media => media.id === viewerMediaId);
    if (!item) return '';
    const pair = item.liveGroup ? allVisibleMedia().find(media => media.liveGroup === item.liveGroup && media.type.startsWith('video/')) : null;
    const content = pair ? `<div class="viewer-live-label">◉ LIVE</div><video src="${mediaUrl(pair)}" poster="${mediaUrl(item)}" controls autoplay playsinline loop></video>` : item.type.startsWith('image/') ? `<img src="${mediaUrl(item)}" alt="${escapeHTML(item.name)}">` : `<video src="${mediaUrl(item)}" controls autoplay playsinline></video>`;
    return `<div class="media-viewer" data-action="close-media"><button class="viewer-close" data-action="close-media" aria-label="关闭">×</button><div class="viewer-content" data-action="viewer-content">${content}<div class="viewer-name">${escapeHTML(item.liveGroup ? item.name.replace(/\.[^.]+$/, '') + ' · Live Photo' : item.name)}</div></div></div>`;
  }
  async function deleteLiveGroup(group, date) {
    const targets = (mediaByDate[date] || []).filter(item => item.liveGroup === group);
    const db = await openMediaDB();
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    const store = tx.objectStore(MEDIA_STORE);
    targets.forEach(item => { store.delete(item.id); if (objectUrls.has(item.id)) { URL.revokeObjectURL(objectUrls.get(item.id)); objectUrls.delete(item.id); } });
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    await loadMedia(); render(); showToast('Live Photo 已删除');
  }
  async function storeMedia(date, files) {
    const allowed = [...files].filter(file => /^(image|video|audio)\//.test(file.type));
    if (!allowed.length) return showToast('请选择照片、视频或音频文件');
    const db = await openMediaDB();
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    const store = tx.objectStore(MEDIA_STORE);
    const stem = file => file.name.replace(/\.[^.]+$/, '').toLowerCase();
    allowed.forEach(file => {
      const kind = file.type.split('/')[0];
      const isLivePair = (kind === 'image' || kind === 'video') && allowed.some(other => other !== file && stem(other) === stem(file) && other.type.split('/')[0] !== kind && ['image', 'video'].includes(other.type.split('/')[0]));
      store.put({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, ownerUid: currentUser ? currentUser.uid : 'guest', date, name: file.name, type: file.type, size: file.size, blob: file, liveGroup: isLivePair ? stem(file) : '', createdAt: new Date().toISOString() });
    });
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
    if (entry && !entry.text.trim() && !(entry.tags || []).length && !(mediaByDate[date] || []).length) { delete entries[date]; saveEntries(); scheduleEntrySync(date, null); }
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
      yearCount: clamp(parseInt(value && value.yearCount, 10) || 5, 1, 20),
      language: ['system', 'zh', 'en'].includes(value && value.language) ? value.language : 'system',
      theme: ['system', 'light', 'dark'].includes(value && value.theme) ? value.theme : 'system',
      colorTheme: ['sage', 'minimal', 'dopamine', 'macaron', 'cream', 'morandi'].includes(value && value.colorTheme) ? value.colorTheme : 'sage'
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
    if (year === current) return tr('今年');
    return tr(year < current ? `${current - year} 年前` : `${year - current} 年后`);
  }
  function journalTitle() { return tr(`${settings.yearCount}年日记`); }
  function formatDate(value) {
    return new Intl.DateTimeFormat(effectiveLanguage() === 'zh' ? 'zh-CN' : 'en-CA', { year: 'numeric', month: 'long', day: 'numeric' }).format(parseDate(value));
  }
  function escapeHTML(value) {
    return String(value || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[ch]));
  }
  function allTags() {
    return [...new Set(Object.values(entries).flatMap(entry => entry.tags || []))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }
  function saveEntries() { localStorage.setItem(activeEntryKey(), JSON.stringify(entries)); }
  function saveSettings() {
    localStorage.setItem(activeSettingsKey(), JSON.stringify(settings));
    document.title = journalTitle();
    if (currentUser && cloud) {
      clearTimeout(settingsSyncTimer);
      settingsSyncTimer = setTimeout(() => cloud.doc(`${cloudUserPath()}/settings/profile`).set({ ...settings, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => showToast('年份设置暂未同步')), 450);
    }
  }
  function updateEntry(date, patch) {
    const next = Object.assign({ date, text: '', tags: [], updatedAt: '' }, entries[date] || {}, patch, { updatedAt: new Date().toISOString() });
    if (!next.text.trim() && !next.tags.length && !(mediaByDate[date] || []).length) delete entries[date];
    else entries[date] = next;
    saveEntries();
    scheduleEntrySync(date, entries[date] || null);
  }
  function scheduleEntrySync(date, entry) {
    if (!currentUser || !cloud) return;
    clearTimeout(entrySyncTimers.get(date));
    entrySyncTimers.set(date, setTimeout(async () => {
      try {
        const ref = cloud.doc(`${cloudUserPath()}/entries/${date}`);
        if (entry) await ref.set(entry);
        else await ref.delete();
        setSyncState('文字已同步');
      } catch (_) { setSyncState('等待联网同步'); }
    }, 650));
  }
  function showToast(message) {
    let toast = document.querySelector('.toast');
    if (!toast) { toast = document.createElement('div'); toast.className = 'toast'; document.body.appendChild(toast); }
    toast.textContent = '✓ ' + tr(message);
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
    const account = currentUser ? `<button class="account-button signed-in" data-action="open-auth" title="${escapeHTML(currentUser.email || '')}"><span>✓</span><b>${escapeHTML((currentUser.email || '账号').split('@')[0])}</b></button>` : `<button class="account-button" data-action="open-auth"><span>↻</span><b>登录同步</b></button>`;
    const status = currentUser ? `<div class="sync-banner"><span class="sync-dot"></span><strong>${escapeHTML(syncState)}</strong><small>照片、视频和音频仅保存在本机</small></div>` : `<div class="sync-banner local"><span class="sync-dot"></span><strong>当前仅保存在本机</strong><small>登录后，文字、标签和年份设置可跨设备同步</small></div>`;
    return `<main class="app-shell"><header class="topbar">${brand()}<div class="top-actions"><button class="round-button" data-action="view" data-view="search" aria-label="搜索日记">⌕</button>${account}</div></header>${status}${content}${nav()}</main>${authDialog ? renderAuthDialog() : ''}${viewerMediaId ? renderMediaViewer() : ''}`;
  }

  function renderAuthDialog() {
    const signedIn = !!currentUser;
    if (signedIn) return `<div class="modal-backdrop"><section class="auth-modal" role="dialog" aria-modal="true"><button class="modal-close" data-action="close-auth">×</button><div class="auth-icon">✓</div><h2>文字日记已同步</h2><p class="auth-email">${escapeHTML(currentUser.email || '')}</p><div class="auth-detail"><strong>${escapeHTML(syncState)}</strong><span>同一账号登录其他设备，即可看到文字、Tag 和年份设置。</span><span>媒体附件仍只保存在添加它们的设备。</span></div><button class="auth-secondary" data-action="logout">退出登录</button></section></div>`;
    const registering = authDialog === 'register';
    return `<div class="modal-backdrop"><section class="auth-modal" role="dialog" aria-modal="true"><button class="modal-close" data-action="close-auth">×</button><div class="auth-icon">↻</div><h2>${registering ? '创建同步账号' : '登录并同步'}</h2><p>${registering ? '每个人使用自己的邮箱，日记彼此独立。' : '在另一台设备登录同一账号即可同步。'}</p><div class="auth-tabs"><button class="${!registering ? 'active' : ''}" data-action="auth-tab" data-mode="login">登录</button><button class="${registering ? 'active' : ''}" data-action="auth-tab" data-mode="register">注册</button></div><form id="auth-form"><label>邮箱<input name="email" type="email" autocomplete="email" required placeholder="name@example.com"></label><label>密码<input name="password" type="password" autocomplete="${registering ? 'new-password' : 'current-password'}" minlength="6" required placeholder="至少 6 位"></label>${authError ? `<div class="auth-error">${escapeHTML(authError)}</div>` : ''}<button class="auth-primary" type="submit">${registering ? '注册并开始同步' : '登录'}</button></form>${!registering ? '<button class="forgot-button" data-action="reset-password">忘记密码</button>' : ''}<p class="auth-privacy">文字、Tag 和年份设置会保存到你的私人云端账号；媒体附件不会上传。</p></section></div>`;
  }

  function renderToday() {
    const rangeYears = years();
    const filled = rangeYears.filter(year => (entries[dateForYear(year, selectedDate)] || {}).text?.trim()).length;
    const cards = rangeYears.map(year => {
      const date = dateForYear(year, selectedDate);
      const entry = entries[date] || { date, text: '', tags: [], updatedAt: '' };
      const tags = (entry.tags || []).map(tag => `<button data-action="remove-tag" data-date="${date}" data-tag="${escapeHTML(tag)}">#${escapeHTML(tag)} <span>×</span></button>`).join('');
      const media = renderMediaItems(date);
      return `<article class="entry-card ${year === now.getFullYear() ? 'current' : ''}"><div class="year-rail"><strong>${year}</strong><span>${yearLabel(year)}</span><i></i></div><div class="entry-body"><textarea data-entry-date="${date}" placeholder="${year === now.getFullYear() ? '今天发生了什么？此刻心里有什么？' : '这一年还没有留下文字…'}">${escapeHTML(entry.text)}</textarea>${media ? `<div class="media-grid">${media}</div>` : ''}<div class="attachment-row"><label class="attachment-button">＋ 照片 / 视频 / 音频<input data-media-input="${date}" type="file" accept="image/*,video/*,audio/*" multiple></label><small>仅本机 · Live Photo 需同时选择原图和同名 MOV</small></div><div class="tag-list">${tags}</div><div class="tag-input-row"><span>#</span><input data-tag-input="${date}" placeholder="添加标签，用逗号分隔"><button data-action="add-tag" data-date="${date}">添加</button></div>${entry.updatedAt || media ? `<div class="saved-state"><span>✓</span> ${currentUser ? '文字自动保存并同步' : '已自动保存到本机'}</div>` : ''}</div></article>`;
    }).join('');
    const displayDate = new Intl.DateTimeFormat(effectiveLanguage() === 'zh' ? 'zh-CN' : 'en-CA', { month: 'long', day: 'numeric', weekday: 'long' }).format(parseDate(selectedDate));
    return shell(`<section class="date-hero"><button class="arrow" data-action="day" data-offset="-1">‹</button><div><div class="eyebrow">今天，写下一点点</div><button class="date-picker-button" data-action="pick-date"><span>${displayDate}</span><i>⌄</i></button><div class="quick-date-row"><label>📅 快速选择日期<input id="date-picker" type="date" value="${selectedDate}" aria-label="快速选择日期"></label>${selectedDate !== localDate(now) ? '<button data-action="today">回到今天</button>' : ''}</div><p>${selectedDate === localDate(now) ? '此刻会成为明年的回忆。' : '翻开这一天，看看时光留下了什么。'}</p></div><button class="arrow" data-action="day" data-offset="1">›</button></section><section class="progress-card"><div><span>这一天的${settings.yearCount}年</span><strong>${filled}<small>/${settings.yearCount}</small></strong></div><div class="progress-track"><span style="width:${filled / settings.yearCount * 100}%"></span></div></section><section class="year-stack">${cards}</section>`);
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
    const english = effectiveLanguage() === 'en';
    const tagPart = exportTag ? `-${exportTag}` : english ? '-all-tags' : '-全部标签';
    const datePart = exportRange === 'same-day' ? `-${selectedDate.slice(5)}-${english ? `${settings.yearCount}-year-same-day` : `${settings.yearCount}年同日`}` : exportRange === 'custom' ? `-${customStart}${english ? '-to-' : '至'}${customEnd}` : english ? '-all-dates' : '-全部日期';
    return `${journalTitle()}${tagPart}${datePart}`;
  }
  function renderColorThemes() {
    const themes = [
      ['sage','经典鼠尾草',['#667b6a','#b8c5af','#f8f3e8']],
      ['minimal','极简黑白',['#111111','#8f8f8f','#f4f4f2']],
      ['dopamine','多巴胺',['#ff3d9a','#7548ff','#ffb000']],
      ['macaron','马卡龙',['#f5a9bd','#b7a4e8','#9edbc5']],
      ['cream','奶油手账',['#8c5d3d','#d7ad72','#fbf2df']],
      ['morandi','莫兰迪低饱和',['#7b8790','#a78682','#9da48a']]
    ];
    return `<div class="palette-section"><h3>颜色主题</h3><div class="palette-grid">${themes.map(([id,name,colors]) => `<button type="button" class="palette-option ${settings.colorTheme === id ? 'active' : ''}" data-action="color-theme" data-theme-value="${id}" aria-pressed="${settings.colorTheme === id}"><span class="palette-swatches">${colors.map(color => `<i style="background:${color}"></i>`).join('')}</span><strong>${name}</strong><span class="palette-check">✓</span></button>`).join('')}</div><p class="configuration-note">配色与白天/黑夜模式可以自由组合。</p></div>`;
  }
  function renderSettings() {
    const tags = allTags(), selected = exportEntries();
    const options = tags.map(tag => `<option value="${escapeHTML(tag)}" ${exportTag === tag ? 'selected' : ''}>#${escapeHTML(tag)}</option>`).join('');
    const first = settings.startYear, last = settings.startYear + settings.yearCount - 1;
    return shell(`<section class="panel-page settings-page"><div class="page-heading"><span>妥善收藏</span><h1>设置与导出</h1><p>自定义日记年份，并导出你想保留的部分。</p></div><div class="settings-card preferences-card"><h2>显示与语言</h2><div class="configuration-grid"><label>语言<select id="language-setting"><option value="system" ${settings.language === 'system' ? 'selected' : ''}>跟随系统</option><option value="zh" ${settings.language === 'zh' ? 'selected' : ''}>中文</option><option value="en" ${settings.language === 'en' ? 'selected' : ''}>English</option></select></label><label>主题<select id="theme-setting"><option value="system" ${settings.theme === 'system' ? 'selected' : ''}>跟随系统</option><option value="light" ${settings.theme === 'light' ? 'selected' : ''}>白天模式</option><option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>黑夜模式</option></select></label></div><p class="configuration-note">默认跟随手机系统；也可以在这里固定选择。</p></div><div class="settings-card account-card"><h2>多设备文字同步</h2>${currentUser ? `<p>当前账号：<strong>${escapeHTML(currentUser.email || '')}</strong></p><div class="settings-saved">✓ 文字、Tag 和年份设置会自动同步；媒体附件仅保存在本机。</div><button class="account-manage" data-action="open-auth">查看同步账号</button>` : '<p>登录后，文字、Tag 和年份设置可以在手机、iPad 和电脑之间自动同步。</p><button class="primary account-login" data-action="open-auth">登录或创建账号</button>'}</div><div class="settings-card"><h2>日记年份设置</h2><div class="configuration-grid"><label>从哪一年开始<input id="start-year" type="number" min="1900" max="2200" inputmode="numeric" value="${settings.startYear}"></label><label>一共记录多少年<input id="year-count" type="number" min="1" max="20" inputmode="numeric" value="${settings.yearCount}"></label></div><p class="configuration-note">当前范围：${first}—${last}，共 ${settings.yearCount} 年。可设为 3 年、4 年、5 年或其他年数（最多 20 年）。</p><div class="settings-saved">修改后自动保存；已有日记不会被删除。</div></div><div class="settings-card"><h2>选择导出范围</h2><label>标签<select id="export-tag"><option value="">全部标签</option>${options}</select></label><div class="segmented"><button class="${exportRange === 'same-day' ? 'active' : ''}" data-action="export-range" data-range="same-day">${settings.yearCount}年同日</button><button class="${exportRange === 'custom' ? 'active' : ''}" data-action="export-range" data-range="custom">自定义日期</button><button class="${exportRange === 'all' ? 'active' : ''}" data-action="export-range" data-range="all">全部日期</button></div>${exportRange === 'same-day' ? `<div class="range-summary">${selectedDate.slice(5).replace('-', ' 月 ')} 日 · ${first}—${last}</div>` : ''}${exportRange === 'custom' ? `<div class="date-range"><label>开始<input id="custom-start" type="date" value="${customStart}"></label><span>—</span><label>结束<input id="custom-end" type="date" value="${customEnd}"></label></div>` : ''}<div class="selection-count">将导出 <strong>${selected.length}</strong> 篇日记</div><div class="export-buttons"><button class="primary" data-action="export" data-format="pdf">导出 PDF</button><button data-action="export" data-format="md">Markdown</button><button data-action="export" data-format="json">JSON</button></div><p class="pdf-note">PDF 会包含本机照片缩略图；视频和音频以附件名称列出。</p></div><div class="settings-card"><h2>完整备份与恢复</h2><p>完整 JSON 备份包含当前账号的正文、标签、年份设置及这台设备上的媒体附件。</p><div class="button-pair"><button data-action="backup">下载完整备份</button><label class="file-button">从备份恢复<input id="restore-file" type="file" accept="application/json,.json"></label></div></div><div class="privacy-note"><span>◉</span><div><strong>${currentUser ? '文字私人云端同步，附件只存本机' : '当前全部保存在本机'}</strong><p>${currentUser ? '朋友之间的数据互相隔离。照片、视频和音频不会上传云端。' : '登录后才会同步文字、Tag 和年份设置。'}</p></div></div>${installPrompt ? '<button class="install-button" data-action="install">＋ 安装到桌面</button>' : '<div class="ios-tip"><strong>安装到手机桌面</strong><p>iPhone/iPad：用 Safari 打开后，点“分享” → “添加到主屏幕”。</p></div>'}</section>`);
  }

  function render(focusId) {
    applyPreferences();
    document.getElementById('app').innerHTML = view === 'today' ? renderToday() : view === 'search' ? renderSearch() : renderSettings();
    if (view === 'settings') document.querySelector('.preferences-card')?.insertAdjacentHTML('beforeend', renderColorThemes());
    document.title = journalTitle();
    translateUI(document.getElementById('app'));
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
    const english = effectiveLanguage() === 'en';
    const articles = selected.map(entry => {
      const media = (mediaByDate[entry.date] || []).map(item => item.type.startsWith('image/') ? `<img src="${mediaUrl(item)}" alt="${escapeHTML(item.name)}">` : `<div class="media-name">${item.type.startsWith('video/') ? (english ? 'Video' : '视频') : (english ? 'Audio' : '音频')}：${escapeHTML(item.name)}</div>`).join('');
      return `<article><time>${escapeHTML(formatDate(entry.date))}</time><div class="tags">${(entry.tags || []).map(tag => `<span>#${escapeHTML(tag)}</span>`).join('')}</div><p>${escapeHTML(entry.text).replace(/\n/g, '<br>')}</p>${media ? `<div class="print-media">${media}</div>` : ''}</article>`;
    }).join('');
    popup.document.write(`<!doctype html><html lang="${english ? 'en' : 'zh-CN'}"><head><meta charset="utf-8"><title>${escapeHTML(name)}</title><style>@page{size:A4;margin:18mm}*{box-sizing:border-box}body{font-family:'Noto Serif SC','Songti SC',serif;color:#26342d;margin:0}header{border-bottom:2px solid #708a76;padding-bottom:14px;margin-bottom:22px}h1{font-size:25px;margin:0 0 7px}header p{margin:0;color:#7e857e;font-size:12px}article{break-inside:avoid;border-bottom:1px solid #ddd8cd;padding:0 0 20px;margin:0 0 22px}time{font-weight:700;color:#49604f}.tags{margin:8px 0}.tags span{display:inline-block;background:#edf1eb;color:#5f7764;border-radius:10px;padding:3px 7px;margin-right:5px;font-size:11px}article p{font-size:14px;line-height:1.9;margin:8px 0 0}.print-media{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.print-media img{width:150px;height:110px;object-fit:cover;border-radius:8px}.media-name{font:11px sans-serif;color:#667;padding:6px 8px;background:#f2f1ed;border-radius:6px}.hint{position:fixed;bottom:6px;right:10px;font:10px sans-serif;color:#999}@media print{.hint{display:none}}</style></head><body><header><h1>${escapeHTML(name)}</h1><p>${english ? `${selected.length} entries · Exported ${escapeHTML(formatDate(localDate(now)))}` : `共 ${selected.length} 篇 · 导出于 ${escapeHTML(formatDate(localDate(now)))}`}</p></header>${articles}<div class="hint">${english ? 'Choose “Save as PDF” in the print dialog' : '在打印窗口中选择“另存为 PDF”'}</div><script>window.onload=()=>setTimeout(()=>window.print(),600)<\/script></body></html>`);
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
      for (const items of Object.values(mediaByDate)) for (const item of items) attachments.push({ id: item.id, date: item.date, name: item.name, type: item.type, size: item.size, liveGroup: item.liveGroup || '', createdAt: item.createdAt, data: await blobToDataURL(item.blob) });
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
          data.attachments.forEach(item => store.put({ id: item.id, ownerUid: currentUser ? currentUser.uid : 'guest', date: item.date, name: item.name, type: item.type, size: item.size, liveGroup: item.liveGroup || '', createdAt: item.createdAt, blob: dataURLToBlob(item.data) }));
          await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
          await loadMedia();
        }
        saveEntries(); saveSettings();
        if (currentUser) list.forEach(entry => scheduleEntrySync(entry.date, entry));
        render(); showToast(`已导入 ${list.length} 篇日记`);
      } catch (_) { showToast('无法读取这个备份文件'); }
    };
    reader.readAsText(file);
  }

  function friendlyAuthError(error) {
    const code = error && error.code;
    if (code === 'auth/email-already-in-use') return '这个邮箱已经注册，请切换到“登录”。';
    if (code === 'auth/invalid-email') return '邮箱格式不正确。';
    if (code === 'auth/weak-password') return '密码至少需要 6 位。';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return '邮箱或密码不正确。';
    if (code === 'auth/too-many-requests') return '尝试次数过多，请稍后再试。';
    if (code === 'auth/network-request-failed') return '网络连接失败，请联网后重试。';
    return '暂时无法完成，请稍后重试。';
  }
  async function migrateGuestEntries(user) {
    const marker = `five-year-diary.migrated.${user.uid}`;
    if (localStorage.getItem(marker)) return;
    const claimedBy = localStorage.getItem('five-year-diary.guest-claimed');
    if (claimedBy && claimedBy !== user.uid) { localStorage.setItem(marker, new Date().toISOString()); return; }
    const guestEntries = readJSON(ENTRY_KEY, {});
    const guestSettings = normalizeSettings(readJSON(SETTINGS_KEY, defaults));
    const refs = Object.values(guestEntries).map(async entry => {
      const ref = cloud.doc(`users/${user.uid}/entries/${entry.date}`);
      const remote = await ref.get();
      if (!remote.exists || String(entry.updatedAt || '') > String((remote.data() || {}).updatedAt || '')) await ref.set(entry);
    });
    await Promise.all(refs);
    const settingRef = cloud.doc(`users/${user.uid}/settings/profile`);
    const remoteSetting = await settingRef.get();
    if (!remoteSetting.exists) await settingRef.set({ ...guestSettings, updatedAt: new Date().toISOString() });
    const db = await openMediaDB();
    const allMedia = await new Promise((resolve, reject) => {
      const request = db.transaction(MEDIA_STORE, 'readonly').objectStore(MEDIA_STORE).getAll();
      request.onsuccess = () => resolve(request.result || []); request.onerror = () => reject(request.error);
    });
    const guestMedia = allMedia.filter(item => !item.ownerUid || item.ownerUid === 'guest');
    if (guestMedia.length) {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      const store = tx.objectStore(MEDIA_STORE);
      guestMedia.forEach(item => store.put({ ...item, ownerUid: user.uid }));
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    }
    localStorage.setItem('five-year-diary.guest-claimed', user.uid);
    localStorage.setItem(marker, new Date().toISOString());
  }
  function beginCloudListeners(user) {
    entriesUnsubscribe?.(); settingsUnsubscribe?.();
    entriesUnsubscribe = cloud.collection(`users/${user.uid}/entries`).onSnapshot({ includeMetadataChanges: true }, snapshot => {
      const next = {};
      snapshot.forEach(doc => { next[doc.id] = doc.data(); });
      const dataChanged = JSON.stringify(next) !== JSON.stringify(entries);
      entries = next;
      localStorage.setItem(activeEntryKey(), JSON.stringify(entries));
      syncState = snapshot.metadata.hasPendingWrites ? '正在同步…' : snapshot.metadata.fromCache ? '离线可继续写' : '文字已同步';
      if (dataChanged) render(); else setSyncState(syncState);
    }, () => { setSyncState('同步暂时中断'); });
    settingsUnsubscribe = cloud.doc(`users/${user.uid}/settings/profile`).onSnapshot(snapshot => {
      if (!snapshot.exists) return;
      settings = normalizeSettings(snapshot.data());
      localStorage.setItem(activeSettingsKey(), JSON.stringify(settings));
      render();
    });
  }
  async function initializeCloud() {
    if (!window.firebase) { syncState = '同步服务未加载'; render(); return; }
    firebase.initializeApp(firebaseConfig);
    auth = firebase.auth();
    cloud = firebase.firestore();
    cloud.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    auth.onAuthStateChanged(async user => {
      entriesUnsubscribe?.(); settingsUnsubscribe?.();
      currentUser = user;
      authError = '';
      if (user) {
        syncState = '正在同步…';
        entries = readJSON(activeEntryKey(), {});
        settings = normalizeSettings(readJSON(activeSettingsKey(), defaults));
        render();
        try { await migrateGuestEntries(user); await loadMedia(); beginCloudListeners(user); }
        catch (_) { syncState = '等待联网同步'; render(); }
      } else {
        syncState = '本机模式';
        entries = readJSON(ENTRY_KEY, {});
        settings = normalizeSettings(readJSON(SETTINGS_KEY, defaults));
        await loadMedia().catch(() => {});
        render();
      }
    });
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
    if (target.id === 'language-setting') { settings.language = target.value; saveSettings(); render(); showToast(settings.language === 'system' ? '语言将跟随系统' : '语言设置已保存'); }
    if (target.id === 'theme-setting') { settings.theme = target.value; saveSettings(); render(); showToast(settings.theme === 'system' ? '主题将跟随系统' : '主题设置已保存'); }
    if (target.id === 'export-tag') { exportTag = target.value; render(); }
    if (target.id === 'custom-start') { customStart = target.value; render(); }
    if (target.id === 'custom-end') { customEnd = target.value; render(); }
    if (target.id === 'restore-file') restoreBackup(target.files && target.files[0]);
    if (target.matches('[data-media-input]')) { storeMedia(target.dataset.mediaInput, target.files || []).catch(() => showToast('附件保存失败，设备空间可能不足')); }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('[data-tag-input]')) { event.preventDefault(); addTags(event.target.dataset.tagInput, event.target.value); }
    if (event.key === 'Escape' && viewerMediaId) { viewerMediaId = ''; render(); }
  });
  document.addEventListener('submit', async event => {
    if (event.target.id !== 'auth-form') return;
    event.preventDefault();
    const form = new FormData(event.target);
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    authError = '';
    try {
      if (authDialog === 'register') await auth.createUserWithEmailAndPassword(email, password);
      else await auth.signInWithEmailAndPassword(email, password);
      const wasRegistering = authDialog === 'register';
      authDialog = 'account'; render(); showToast(wasRegistering ? '账号已创建' : '登录成功');
    } catch (error) { authError = friendlyAuthError(error); render(); }
  });
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'view') { view = button.dataset.view; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (action === 'day') { selectedDate = addDays(selectedDate, Number(button.dataset.offset)); render(); }
    if (action === 'today') { selectedDate = localDate(now); render(); }
    if (action === 'pick-date') {
      const picker = document.getElementById('date-picker');
      if (picker?.showPicker) picker.showPicker();
      else picker?.click();
    }
    if (action === 'add-tag') { const input = document.querySelector(`[data-tag-input="${button.dataset.date}"]`); addTags(button.dataset.date, input?.value || ''); }
    if (action === 'remove-tag') { const entry = entries[button.dataset.date]; updateEntry(button.dataset.date, { tags: (entry.tags || []).filter(tag => tag !== button.dataset.tag) }); render(); }
    if (action === 'delete-media') await deleteMedia(button.dataset.id, button.dataset.date);
    if (action === 'delete-live') await deleteLiveGroup(button.dataset.group, button.dataset.date);
    if (action === 'open-media') { viewerMediaId = button.dataset.id; render(); }
    if (action === 'close-media') { viewerMediaId = ''; render(); }
    if (action === 'open-auth') { authDialog = currentUser ? 'account' : 'login'; authError = ''; render(); }
    if (action === 'close-auth') { authDialog = ''; authError = ''; render(); }
    if (action === 'auth-tab') { authDialog = button.dataset.mode; authError = ''; render(); }
    if (action === 'logout' && auth) { authDialog = ''; await auth.signOut(); showToast('已退出登录'); }
    if (action === 'reset-password' && auth) {
      const email = window.prompt(tr('请输入注册邮箱，我们会发送密码重设邮件：'));
      if (email) try { await auth.sendPasswordResetEmail(email.trim()); showToast('密码重设邮件已发送'); } catch (error) { authError = friendlyAuthError(error); render(); }
    }
    if (action === 'search-tag') { searchTag = button.dataset.tag; render(); }
    if (action === 'open-entry') { selectedDate = button.dataset.date; view = 'today'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (action === 'export-tag') { exportTag = button.dataset.tag; view = 'settings'; render(); }
    if (action === 'export-range') { exportRange = button.dataset.range; render(); }
    if (action === 'color-theme') { settings.colorTheme = button.dataset.themeValue; saveSettings(); render(); showToast('颜色主题已保存'); }
    if (action === 'export') doExport(button.dataset.format);
    if (action === 'backup') await backupAll();
    if (action === 'install' && installPrompt) { await installPrompt.prompt(); installPrompt = null; render(); }
  });

  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; if (view === 'settings') render(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (settings.theme === 'system') render(); });
  window.addEventListener('languagechange', () => { if (settings.language === 'system') render(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
  saveSettings();
  loadMedia().then(render).catch(() => { render(); showToast('媒体存储暂时无法使用'); });
  initializeCloud();
})();
