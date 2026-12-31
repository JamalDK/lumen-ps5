// SPDX-License-Identifier: GPL-3.0-or-later
// A light YouTube. The site's own home page runs megabytes of script and
// repaints all the time, which a browser that paints in software cannot do
// smoothly. This page asks YouTube for the same lists of videos and shows them
// as a plain grid. A video opens in YouTube's small embedded player, or on its
// normal page when it may not be embedded.
//
// It lives at /robots.txt: a tiny document of the same origin, so nothing else
// has to load. If YouTube stops answering, the normal site opens instead.
(function () {
  'use strict';
  var cfg = window.__LUMEN || {};
  if (window.top !== window || location.hostname !== 'www.youtube.com' || cfg.youtubeLight === false) return;

  var PAGE = '/robots.txt';
  var params = new URLSearchParams(location.search);
  var full = params.get('lumen') === 'full';

  // ---- The embedded player: leave it when the video refuses to play there --
  var embedded = /^\/embed\/([\w-]{11})/.exec(location.pathname);
  if (embedded) {
    var tries = 0;
    var timer = setInterval(function () {
      var video = document.querySelector('video');
      if (video && video.currentTime > 0) { clearInterval(timer); return; }
      var error = document.querySelector('.ytp-error');
      if ((error && error.offsetParent !== null) || ++tries > 24) {  // 12 s
        clearInterval(timer);
        location.replace('/watch?v=' + embedded[1]);
      }
    }, 500);
    return;
  }

  if (!full && (location.pathname === '/' || location.pathname === '/results')) {
    var q = params.get('search_query');
    location.replace(PAGE + (q ? '?q=' + encodeURIComponent(q) : ''));
    return;
  }
  if (location.pathname !== PAGE) return;

  // ---- Texts: nl, en, ar, fr, es, tr --------------------------------------
  var LANGUAGES = ['nl', 'en', 'ar', 'fr', 'es', 'tr'];
  var hl = params.get('hl') || store('lumen-hl') || navigator.language.slice(0, 2);
  if (LANGUAGES.indexOf(hl) < 0) hl = 'en';
  store('lumen-hl', hl);
  var column = LANGUAGES.indexOf(hl);
  function t(list) { return list[column]; }
  var SEARCH = ['Zoek op YouTube', 'Search YouTube', 'ابحث في يوتيوب', 'Rechercher sur YouTube', 'Buscar en YouTube', 'YouTube’da ara'];
  var FULL = ['Volledige site', 'Full site', 'الموقع الكامل', 'Site complet', 'Sitio completo', 'Tam site'];
  var NONE = ['Niets gevonden', 'Nothing found', 'لا توجد نتائج', 'Aucun résultat', 'Sin resultados', 'Sonuç yok'];
  var LOADING = ['Laden…', 'Loading…', 'جار التحميل…', 'Chargement…', 'Cargando…', 'Yükleniyor…'];
  var FOR_YOU = ['Voor jou', 'For you', 'لك', 'Pour vous', 'Para ti', 'Senin için'];
  var TOPICS = [
    ['Nieuws', 'News', 'أخبار', 'Actualités', 'Noticias', 'Haberler'],
    ['Muziek', 'Music', 'موسيقى', 'Musique', 'Música', 'Müzik'],
    ['Voetbal', 'Football', 'كرة القدم', 'Football', 'Fútbol', 'Futbol'],
    ['Games', 'Gaming', 'ألعاب', 'Jeux vidéo', 'Videojuegos', 'Oyun'],
    ['Technologie', 'Technology', 'تقنية', 'Technologie', 'Tecnología', 'Teknoloji'],
    ['Documentaire', 'Documentary', 'وثائقي', 'Documentaire', 'Documental', 'Belgesel'],
    ['Koken', 'Cooking', 'طبخ', 'Cuisine', 'Cocina', 'Yemek'],
    ['Komedie', 'Comedy', 'كوميديا', 'Humour', 'Comedia', 'Komedi']
  ];

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (e) {}
    return null;
  }

  // ---- YouTube's answers --------------------------------------------------
  function textOf(x) {
    if (!x) return '';
    if (typeof x === 'string') return x;
    return x.simpleText || x.content || (x.runs || []).map(function (r) { return r.text; }).join('');
  }

  function fromRenderer(r) {
    return { id: r.videoId, title: textOf(r.title), by: textOf(r.ownerText || r.shortBylineText || r.longBylineText),
             note: [textOf(r.shortViewCountText || r.viewCountText), textOf(r.publishedTimeText)].filter(Boolean).join(' · '),
             length: textOf(r.lengthText) };
  }

  function fromLockup(m) {
    var meta = (m.metadata || {}).lockupMetadataViewModel || {};
    var rows = (((meta.metadata || {}).contentMetadataViewModel || {}).metadataRows || []).map(function (row) {
      return (row.metadataParts || []).map(function (p) { return textOf(p.text); }).filter(Boolean).join(' · ');
    }).filter(Boolean);
    var length = '';
    (((m.contentImage || {}).thumbnailViewModel || {}).overlays || []).forEach(function (o) {
      var badges = (o.thumbnailBottomOverlayViewModel || {}).badges || (o.thumbnailOverlayBadgeViewModel || {}).thumbnailBadges || [];
      badges.forEach(function (b) { length = length || textOf((b.thumbnailBadgeViewModel || {}).text); });
    });
    return { id: m.contentId, title: textOf(meta.title), by: rows[0] || '', note: rows.slice(1).join(' · '), length: length };
  }

  // Videos and the token of the next part, wherever they sit in the answer: the
  // nesting changes more often than the pieces. Ads and Shorts are left out.
  function read(data) {
    var out = { videos: [], next: null };
    (function walk(node) {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(walk); return; }
      for (var key in node) {
        var v = node[key];
        if (key === 'adSlotRenderer' || key === 'reelShelfRenderer') continue;
        if (key === 'videoRenderer' || key === 'compactVideoRenderer' || key === 'gridVideoRenderer') {
          if (v && v.videoId) out.videos.push(fromRenderer(v));
        } else if (key === 'lockupViewModel') {
          if (v && v.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') out.videos.push(fromLockup(v));
        } else if (key === 'continuationItemRenderer') {
          var command = ((v || {}).continuationEndpoint || {}).continuationCommand;
          if (command && command.token) out.next = command.token;
        } else walk(v);
      }
    })(data);
    out.videos = out.videos.filter(function (x) { return /^[\w-]{11}$/.test(x.id) && x.title; });
    return out;
  }

  function api(body) {
    body.context = { client: { clientName: 'WEB', clientVersion: '2.20260708.00.00', hl: hl } };
    return fetch('/youtubei/v1/search?prettyPrint=false', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(read);
  }

  // The recommendations of someone who is signed in, out of the home page.
  function forYou() {
    return fetch('/?lumen=full').then(function (r) { return r.text(); }).then(function (html) {
      var at = html.indexOf('ytInitialData = ');
      var end = html.indexOf(';</script>', at);
      var found = at < 0 || end < 0 ? { videos: [] } : read(JSON.parse(html.slice(at + 16, end)));
      found.next = null;  // the next part needs the site's own sign-in headers
      return found;
    });
  }

  function signedIn() { return /(^|; )SAPISID=/.test(document.cookie); }

  // ---- Page ---------------------------------------------------------------
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  var CSS = 'html,body{margin:0;background:#2A1065;color:#fff;font:16px "Noto Sans","Almarai","Noto Sans Arabic",sans-serif}' +
    '*{box-sizing:border-box}button,input{font:inherit;color:inherit;border:0;outline:0}' +
    '#lt{padding:20px 32px 40px}' +
    '.top{display:flex;gap:12px;margin-bottom:14px}.top form{flex:1;display:flex}' +
    '.top input{flex:1;height:48px;padding:0 22px;border-radius:24px;background:#fff;color:#2A1065;font-size:18px}' +
    '.top input::placeholder{color:#6B4FB3}' +
    '.b{height:48px;padding:0 20px;border-radius:24px;background:#4A2C8F;white-space:nowrap}' +
    '.topics{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:18px}.topics .b{height:40px;border-radius:20px}' +
    '.b.on,.b:hover{background:#fff;color:#2A1065}' +
    '.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}' +
    '.v{display:block;padding:8px;border-radius:16px;background:#3B2079;color:#fff;text-decoration:none;contain:content;cursor:pointer}' +
    '.v:hover{background:#fff;color:#2A1065}' +
    '.p{position:relative;display:block;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#1E0B47}' +
    '.p img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.p i{position:absolute;inset-inline-end:6px;bottom:6px;padding:1px 7px;border-radius:6px;background:#1E0B47;color:#fff;font-style:normal;font-size:13px}' +
    '.t{display:block;height:44px;margin:8px 4px 4px;line-height:22px;font-weight:700;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
    '.n{display:block;margin:0 4px;height:20px;line-height:20px;font-size:13px;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.m{padding:30px;text-align:center;font-size:18px;color:#DDD3FA}';

  var grid, message, input, topics;
  var seen = {};
  var items = [];
  var next = null;
  var busy = false;
  var run = 0;

  function card(v) {
    var a = el('a', 'v');
    a.href = '/embed/' + v.id + '?autoplay=1&rel=0&hl=' + hl;
    var picture = el('span', 'p');
    var img = el('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    img.src = 'https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg';  // 320x180: small to fetch, decode and paint
    picture.appendChild(img);
    if (v.length) picture.appendChild(el('i', '', v.length));
    a.appendChild(picture);
    var title = el('span', 't', v.title); title.dir = 'auto';
    a.appendChild(title);
    a.appendChild(el('span', 'n', v.by));
    a.appendChild(el('span', 'n', v.note));
    return a;
  }

  function add(found) {
    var part = document.createDocumentFragment();
    found.videos.forEach(function (v) {
      if (seen[v.id]) return;
      seen[v.id] = true;
      items.push(v);
      part.appendChild(card(v));
    });
    var count = part.childNodes.length;
    grid.appendChild(part);
    next = count ? found.next : null;
    message.textContent = grid.firstChild ? '' : t(NONE);
    return count;
  }

  // Back from a video: the same list at the same place, without asking again.
  function keep() {
    try { sessionStorage.setItem('lumen-list', JSON.stringify({ at: location.search, items: items, next: next, y: scrollY })); } catch (e) {}
  }
  function restore() {
    try {
      var kept = JSON.parse(sessionStorage.getItem('lumen-list') || 'null');
      sessionStorage.removeItem('lumen-list');
      if (!kept || kept.at !== location.search || !kept.items.length) return false;
      mark();
      add({ videos: kept.items, next: kept.next });
      scrollTo(0, kept.y);
      return true;
    } catch (e) { return false; }
  }

  function fullSite(query) {
    location.href = query ? '/results?lumen=full&search_query=' + encodeURIComponent(query) : '/?lumen=full&hl=' + hl;
  }

  // The search box and the chosen topic for the current address.
  function mark() {
    var query = new URLSearchParams(location.search).get('q') || '';
    var chosen = query || (signedIn() ? '' : t(TOPICS[0]));
    input.value = TOPICS.some(function (x) { return t(x) === query; }) ? '' : query;
    Array.prototype.forEach.call(topics.children, function (b) { b.classList.toggle('on', b.value === chosen); });
    return query;
  }

  function show() {
    var query = mark();
    var mine = ++run;
    var personal = !query && signedIn();
    var topic = query || t(TOPICS[0]);
    seen = {}; items = []; next = null; busy = true;
    grid.textContent = '';
    message.textContent = t(LOADING);
    scrollTo(0, 0);
    (personal ? forYou().catch(function () { return { videos: [] }; }) : Promise.resolve({ videos: [] }))
      .then(function (found) { return found.videos.length ? found : api({ query: topic }); })
      .then(function (found) {
        if (mine !== run) return;
        busy = false;
        add(found);
        more();
      })
      .catch(function () { if (mine === run) fullSite(query); });
  }

  function more() {
    if (busy || !next || document.documentElement.scrollHeight - scrollY - innerHeight > innerHeight) return;
    busy = true;
    var mine = run;
    api({ continuation: next }).then(function (found) {
      if (mine !== run) return;
      busy = false;
      add(found);
    }).catch(function () { if (mine === run) { busy = false; next = null; } });
  }

  function go(query) {
    history.pushState(null, '', PAGE + (query ? '?q=' + encodeURIComponent(query) : ''));
    show();
  }

  function build() {
    document.title = 'YouTube';
    document.documentElement.lang = hl;
    document.documentElement.dir = hl === 'ar' ? 'rtl' : 'ltr';
    document.head.appendChild(el('style', '', CSS));
    var root = el('div');
    root.id = 'lt';
    var top = el('div', 'top');
    var form = el('form');
    input = el('input');
    input.type = 'search';
    input.placeholder = t(SEARCH);
    form.appendChild(input);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      input.blur();
      if (input.value.trim()) go(input.value.trim());
    });
    top.appendChild(form);
    var site = el('button', 'b', t(FULL));
    site.addEventListener('click', function () { fullSite(''); });
    top.appendChild(site);
    topics = el('div', 'topics');
    (signedIn() ? [['', t(FOR_YOU)]] : []).concat(TOPICS.map(function (x) { return [t(x), t(x)]; })).forEach(function (x) {
      var b = el('button', 'b', x[1]);
      b.value = x[0];
      b.addEventListener('click', function () { go(x[0]); });
      topics.appendChild(b);
    });
    grid = el('div', 'grid');
    message = el('div', 'm');
    [top, topics, grid, message].forEach(function (n) { root.appendChild(n); });
    document.body.textContent = '';
    document.body.appendChild(root);
    addEventListener('popstate', show);
    addEventListener('scroll', more, { passive: true });
    addEventListener('pagehide', keep);
    if (!restore()) show();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
