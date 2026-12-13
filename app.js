'use strict';
/* 短編タイムライン：静的版（GitHub Pages用）
   しおり・読んだ場所・読了状態は localStorage に保存されます。 */
const KEY = 'timeline-reader-v1';
const store = load();
function load() {
  try {
    return Object.assign(
      { progress: {}, bookmarks: {}, finished: {}, theme: 'light', font: 17 },
      JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch (e) {
    return { progress: {}, bookmarks: {}, finished: {}, theme: 'light', font: 17 };
  }
}
function save() { localStorage.setItem(KEY, JSON.stringify(store)); }
const $ = (s, el) => (el || document).querySelector(s);
const app = $('#app');
const esc = s => s.replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const workById = id => window.WORKS.find(w => w.id === id);
const plainPost = post => post.map(seg => seg[0]).join('');
function postHTML(post) {
  return post.map(seg => seg[1]
    ? '<ruby>' + esc(seg[0]) + '<rt>' + esc(seg[1]) + '</rt></ruby>'
    : esc(seg[0])).join('');
}
function statusOf(w) {
  if (store.finished[w.id]) return { label: '読了', cls: 'done' };
  if ((store.progress[w.id] || 0) > 0) return { label: '読み途中', cls: '' };
  return { label: '未読', cls: '' };
}
function progressPct(w) {
  if (store.finished[w.id]) return 100;
  const i = store.progress[w.id] || 0;
  return Math.round(i / Math.max(1, w.posts.length - 1) * 100);
}
const RIBBON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
  '<path class="ribbon" d="M7 3.5h10V21l-5-3.6L7 21z" stroke-linejoin="round"/>' +
  '<circle cx="12" cy="7.5" r="1.6"/></svg>';
function avatarHTML(w) {
  return '<div class="avatar" style="background:' + w.color + '">' + esc(w.initial) + '</div>';
}

function setChrome(title, nav, showBack, showProgress) {
  $('#topTitle').textContent = title;
  $('#backBtn').classList.toggle('hidden', !showBack);
  $('#progressWrap').classList.toggle('hidden', !showProgress);
  document.querySelectorAll('#bottomNav a').forEach(a =>
    a.classList.toggle('active', a.dataset.nav === nav));
  window.scrollTo(0, 0);
}

function renderHome() {
  setChrome('短編タイムライン', 'home', false, false);
  let html = '<p class="feed-intro">青空文庫の短編を、100文字以内のポストが連なるタイムラインで。気になる作品をタップして読んでみてください。</p>';
  for (const w of window.WORKS) {
    const st = statusOf(w);
    const started = (store.progress[w.id] || 0) > 0 && !store.finished[w.id];
    html += '<article class="post">' + avatarHTML(w) +
      '<div class="post-main">' +
      '<div class="post-head"><span class="post-name">' + esc(w.title) + '</span>' +
      '<span class="post-handle">' + esc(w.handle) + '</span>' +
      '<span class="badge ' + st.cls + '">' + st.label + '</span></div>' +
      '<div class="post-meta">' + esc(w.author) + ' ・ 全' + w.posts.length + 'ポスト</div>' +
      '<div class="post-body">' + esc(w.synopsis) + '</div>' +
      '<a href="#/work/' + w.id + '"><img class="cover" src="' + w.cover +
      '" alt="『' + esc(w.title) + '』の表紙イラスト" loading="lazy"></a>' +
      '<div class="post-actions"><a class="read-btn" href="#/work/' + w.id + '">' +
      (started ? '続きから読む' : '読む') + '</a>' +
      '<div class="mini-progress"><div style="width:' + progressPct(w) + '%"></div></div>' +
      '</div></div></article>';
  }
  app.innerHTML = html;
}

let observer = null;
function renderWork(w) {
  setChrome(w.title, '', true, true);
  const marks = new Set(store.bookmarks[w.id] || []);
  const resume = store.progress[w.id] || 0;
  let html = '<img class="work-cover" src="' + w.cover + '" alt="『' + esc(w.title) + '』の表紙イラスト">' +
    '<section class="profile">' + avatarHTML(w) +
    '<h1>' + esc(w.title) + '</h1><div class="handle">' + esc(w.handle) + '</div>' +
    '<div class="bio">' + esc(w.synopsis) + '</div>' +
    '<div class="meta">作者：' + esc(w.author) + ' ・ 全' + w.posts.length + 'ポスト（各100文字以内）<br>' +
    '出典：<a href="' + w.source + '" target="_blank" rel="noopener">青空文庫</a><br>' +
    esc(w.credit) + '</div>' +
    (resume > 0 && !store.finished[w.id]
      ? '<div class="post-actions"><button class="read-btn" id="resumeBtn">続きから読む（' +
        (resume + 1) + ' / ' + w.posts.length + '）</button></div>' : '') +
    '</section>';
  if (w.chapters.length > 1) {
    html += '<nav class="chapter-nav"><span>章へジャンプ</span>' +
      w.chapters.map(c => '<button data-jump="' + c.start + '">' + esc(c.title) + '</button>').join('') +
      '</nav>';
  }
  const chapterAt = {};
  w.chapters.forEach(c => { chapterAt[c.start] = c.title; });
  w.posts.forEach((post, i) => {
    if (chapterAt[i] !== undefined && w.chapters.length > 1)
      html += '<div class="chapter-head">' + esc(chapterAt[i]) + '</div>';
    const chapterLabel = chapterOf(w, i);
    html += '<article class="post thread-post' + (i === w.posts.length - 1 ? ' last' : '') +
      '" id="post-' + i + '" data-index="' + i + '">' + avatarHTML(w) +
      '<div class="post-main">' +
      '<div class="post-head"><span class="post-name">' + esc(w.title) + '</span>' +
      '<span class="post-meta">' + (chapterLabel ? esc(chapterLabel) + '・' : '') +
      (i + 1) + ' / ' + w.posts.length + '</span></div>' +
      '<div class="post-body">' + postHTML(post) + '</div>' +
      '<div class="post-actions"><button class="bookmark-btn' + (marks.has(i) ? ' on' : '') +
      '" data-bookmark="' + i + '" aria-label="しおりを付ける／外す">' + RIBBON + '</button></div>' +
      '</div></article>';
  });
  html += '<div class="end-card"><div class="fin">― おわり ―</div>' +
    '<p>『' + esc(w.title) + '』' + esc(w.author) + '<br>最後まで読むと「読了」として記録されます。</p>' +
    '<a class="read-btn" href="#/">ホームへ戻る</a></div>';
  app.innerHTML = html;
  updateProgressBar(w);

  const resumeBtn = $('#resumeBtn');
  if (resumeBtn) resumeBtn.onclick = () => scrollToPost(resume);
  app.querySelectorAll('[data-jump]').forEach(b =>
    b.onclick = () => scrollToPost(Number(b.dataset.jump)));
  app.querySelectorAll('[data-bookmark]').forEach(b => {
    b.onclick = () => {
      const i = Number(b.dataset.bookmark);
      const list = new Set(store.bookmarks[w.id] || []);
      if (list.has(i)) { list.delete(i); b.classList.remove('on'); }
      else { list.add(i); b.classList.add('on'); }
      store.bookmarks[w.id] = [...list].sort((a, b2) => a - b2);
      save();
    };
  });
  if (observer) observer.disconnect();
  observer = new IntersectionObserver(entries => {
    let changed = false;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const i = Number(e.target.dataset.index);
      if (i > (store.progress[w.id] || 0)) { store.progress[w.id] = i; changed = true; }
      if (i === w.posts.length - 1 && !store.finished[w.id]) {
        store.finished[w.id] = true; changed = true;
      }
    }
    if (changed) { save(); updateProgressBar(w); }
  }, { rootMargin: '-40% 0px -40% 0px' });
  app.querySelectorAll('.thread-post').forEach(el => observer.observe(el));
}
function chapterOf(w, i) {
  let label = '';
  for (const c of w.chapters) if (i >= c.start) label = c.title;
  return w.chapters.length > 1 ? label : '';
}
function scrollToPost(i) {
  const el = document.getElementById('post-' + i);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function updateProgressBar(w) {
  $('#progressBar').style.width = progressPct(w) + '%';
}

function shelfItem(w) {
  const st = statusOf(w);
  return '<div class="shelf-item"><img src="' + w.cover + '" alt="">' +
    '<div class="shelf-main"><div class="shelf-title">' + esc(w.title) +
    ' <span class="badge ' + st.cls + '">' + st.label + '</span></div>' +
    '<div class="shelf-sub">' + esc(w.author) + ' ・ 全' + w.posts.length + 'ポスト ・ ' +
    progressPct(w) + '%</div>' +
    '<div class="mini-progress"><div style="width:' + progressPct(w) + '%"></div></div></div>' +
    '<a class="read-btn" href="#/work/' + w.id + '">' +
    ((store.progress[w.id] || 0) > 0 && !store.finished[w.id] ? '続きから' : '読む') +
    '</a></div>';
}
function renderMe() {
  setChrome('自分', 'me', false, false);
  const reading = window.WORKS.filter(w => !store.finished[w.id] && (store.progress[w.id] || 0) > 0);
  const done = window.WORKS.filter(w => store.finished[w.id]);
  const unread = window.WORKS.filter(w => !store.finished[w.id] && !(store.progress[w.id] > 0));
  let html = '<div class="page-head"><h1>自分の本棚</h1>' +
    '<p>読了 ' + done.length + ' 作品 ／ 読み途中 ' + reading.length +
    ' 作品（このブラウザに保存されています）</p></div>';
  html += '<div class="section-title">読み途中</div>' +
    (reading.length ? reading.map(shelfItem).join('')
      : '<p class="empty">読み途中の作品はまだありません。</p>');
  html += '<div class="section-title">読んだ作品</div>' +
    (done.length ? done.map(shelfItem).join('')
      : '<p class="empty">読了した作品はまだありません。最後のポストまで読むと、ここに入ります。</p>');
  html += '<div class="section-title">まだ読んでいない作品</div>' +
    (unread.length ? unread.map(shelfItem).join('')
      : '<p class="empty">全作品に目を通しています。</p>');
  app.innerHTML = html;
}
function renderBookmarks() {
  setChrome('しおり', 'bookmarks', false, false);
  let html = '<div class="page-head"><h1>しおり</h1>' +
    '<p>ポストに付けたしおりの一覧です。タップするとその場所へ戻れます。</p></div>';
  let count = 0;
  for (const w of window.WORKS) {
    for (const i of (store.bookmarks[w.id] || [])) {
      count++;
      const text = plainPost(w.posts[i]);
      html += '<article class="post">' + avatarHTML(w) + '<div class="post-main">' +
        '<div class="post-head"><span class="post-name">' + esc(w.title) + '</span>' +
        '<span class="post-meta">' + (i + 1) + ' / ' + w.posts.length + '</span></div>' +
        '<div class="post-body">' + esc(text.slice(0, 60)) + (text.length > 60 ? '…' : '') + '</div>' +
        '<div class="post-actions"><a class="read-btn" href="#/work/' + w.id + '/' + i +
        '">この場所から読む</a></div></div></article>';
    }
  }
  if (!count) html += '<p class="empty">しおりはまだありません。<br>作品ページでポストの下のしおりアイコンを押すと、ここに集まります。</p>';
  app.innerHTML = html;
}

function applyPrefs() {
  document.body.classList.toggle('dark', store.theme === 'dark');
  document.documentElement.style.setProperty('--font-size', store.font + 'px');
}
$('#themeBtn').onclick = () => {
  store.theme = store.theme === 'dark' ? 'light' : 'dark';
  save(); applyPrefs();
};
$('#fontBtn').onclick = () => {
  const sizes = [15, 17, 19, 21];
  store.font = sizes[(sizes.indexOf(store.font) + 1) % sizes.length] || 17;
  save(); applyPrefs();
};
$('#backBtn').onclick = () => { location.hash = '#/'; };

function route() {
  if (observer) { observer.disconnect(); observer = null; }
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'work' && workById(parts[1])) {
    renderWork(workById(parts[1]));
    if (parts[2] !== undefined) {
      const i = Number(parts[2]);
      requestAnimationFrame(() => scrollToPost(i));
    }
  } else if (parts[0] === 'me') renderMe();
  else if (parts[0] === 'bookmarks') renderBookmarks();
  else renderHome();
}
window.addEventListener('hashchange', route);
applyPrefs();
route();
