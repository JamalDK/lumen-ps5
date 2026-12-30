// SPDX-License-Identifier: GPL-3.0-or-later
// Start page. The shell calls lumenHome.render(data) with the contents of
// config.json, favorites and downloads, and move()/activate()/back() for the
// D-pad, Cross and Circle.
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var icon = window.lumenShared.icon;
  var TEXT = {
    ar: { search: 'ابحث أو اكتب عنواناً', downloads: 'التحميلات', favorites: 'المفضلة', clear: 'مسح المنتهية',
          noDownloads: 'لا توجد تحميلات بعد. انقر أي رابط ملف ليُحفظ في ', noFavorites: 'لا توجد مواقع بعد. افتح موقعاً ثم △ ← إضافة للمفضلة',
          queued: 'في الانتظار', running: 'جارٍ التحميل', done: 'اكتمل', failed: 'تعذّر التحميل', cancelled: 'أُلغي', cancel: '✕ للإلغاء' },
    en: { search: 'Search or type an address', downloads: 'Downloads', favorites: 'Favorites', clear: 'Clear finished',
          noDownloads: 'No downloads yet. Click any file link to save it to ', noFavorites: 'No sites yet. Open a site, then △ → Add favorite',
          queued: 'Waiting', running: 'Downloading', done: 'Done', failed: 'Failed', cancelled: 'Cancelled', cancel: '✕ to cancel' }
  };
  var data = { shortcuts: [], favorites: [], downloads: [] };
  var view = 'home';
  var focused = null;
  var keys = {};

  function t(key) { return (TEXT[data.language] || TEXT.ar)[key]; }

  function send(message) {
    message.type = 'lumen';
    try { window.webkit.messageHandlers.prosperoweb.postMessage(message); } catch (e) {}
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ---- Focus --------------------------------------------------------------

  function setFocus(node, reveal) {
    if (node === focused) return;
    if (focused) focused.classList.remove('focused');
    focused = node;
    if (!node) return;
    node.classList.add('focused');
    if (reveal && node.scrollIntoView) node.scrollIntoView({ block: 'nearest' });
  }

  function focusables() {
    return Array.prototype.filter.call(
      $('view-' + (view === 'home' ? 'home' : 'list')).querySelectorAll('.focusable'),
      function (n) { return n.offsetParent !== null; });
  }

  // The nearest element in that direction, by geometry: right for RTL too.
  function move(direction) {
    var all = focusables();
    if (!all.length) return;
    if (all.indexOf(focused) < 0) { setFocus(all[0], true); return; }
    var horizontal = direction === 'left' || direction === 'right';
    var sign = direction === 'left' || direction === 'up' ? -1 : 1;
    var from = focused.getBoundingClientRect();
    var best = null, bestScore = Infinity;
    all.forEach(function (n) {
      if (n === focused) return;
      var r = n.getBoundingClientRect();
      var dx = (r.left + r.right - from.left - from.right) / 2;
      var dy = (r.top + r.bottom - from.top - from.bottom) / 2;
      var along = (horizontal ? dx : dy) * sign;
      var across = Math.abs(horizontal ? dy : dx);
      if (along < 8 || (horizontal && across > from.height)) return;
      var score = along + across * 0.4;
      if (score < bestScore) { bestScore = score; best = n; }
    });
    if (best) setFocus(best, true);
  }

  function bind(node, run) {
    node.classList.add('focusable');
    node.addEventListener('mousemove', function () { setFocus(node); });
    node.addEventListener('click', run);
    return node;
  }

  // ---- Views --------------------------------------------------------------

  function show(next) {
    view = next;
    keys.list = null;
    var home = next === 'home';
    $('view-home').hidden = !home;
    $('view-list').hidden = home;
    var node = $(home ? 'view-home' : 'view-list');
    node.classList.remove('enter');
    void node.offsetWidth;
    node.classList.add('enter');
    setFocus(null);
    update();
    setFocus(home ? $('search') : $('list').querySelector('.focusable') || focusables()[0] || null);
  }

  function open(item) {
    if (item.url === 'lumen:downloads') show('downloads');
    else if (item.url === 'lumen:favorites') show('favorites');
    else send({ action: 'open', url: item.url, zoom: item.zoom || 0 });
  }

  function changed(name, value) {
    var key = JSON.stringify(value);
    if (keys[name] === key) return false;
    keys[name] = key;
    return true;
  }

  function size(bytes) {
    var units = ['B', 'KB', 'MB', 'GB'], i = 0;
    while (bytes >= 1024 && i < 3) { bytes /= 1024; i++; }
    return '\u2066' + (i ? bytes.toFixed(1) : bytes) + ' ' + units[i] + '\u2069';  // isolated: LTR inside Arabic
  }

  function renderHome() {
    if (!changed('home', [data.shortcuts, data.language])) return;
    var search = $('search');
    search.textContent = '';
    search.appendChild(icon('search'));
    search.appendChild(el('span', '', t('search')));
    var cards = $('cards');
    cards.textContent = '';
    data.shortcuts.forEach(function (s) {
      var card = el('button', 'card');
      card.appendChild(icon(s.icon));
      card.appendChild(el('span', 'title', s.title));
      card.appendChild(el('span', 'subtitle', s.subtitle));
      cards.appendChild(bind(card, function () { open(s); }));
    });
  }

  function renderFavorites() {
    if (!changed('list', ['favorites', data.favorites])) return;
    var list = $('list');
    list.textContent = '';
    data.favorites.forEach(function (f) {
      var entry = el('div', 'entry');
      var row = el('button', 'row');
      row.appendChild(icon('globe'));
      var grow = el('span', 'grow');
      grow.appendChild(el('div', 'name', f.title));
      grow.appendChild(el('div', 'note', f.host));
      row.appendChild(grow);
      entry.appendChild(bind(row, function () { send({ action: 'open', url: f.url }); }));
      var remove = el('button', 'row small');
      remove.appendChild(icon('trash'));
      entry.appendChild(bind(remove, function () { send({ action: 'remove_favorite', url: f.url }); }));
      list.appendChild(entry);
    });
    $('list-clear').hidden = true;
    $('list-empty').hidden = data.favorites.length > 0;
    $('list-empty').textContent = t('noFavorites');
  }

  function note(d) {
    var text = t(d.state);
    if (d.state === 'running') {
      text += (d.percent >= 0 ? ' ' + d.percent + '%' : '') + ' · ' + size(d.received) +
        (d.total > 0 ? ' / ' + size(d.total) : '') + ' · ' + t('cancel');
    } else if (d.state === 'done') {
      text += ' · ' + size(d.received);
    }
    return text;
  }

  function renderDownloads() {
    var items = data.downloads.slice().reverse();
    var list = $('list');
    // Rows are rebuilt only when the set changes; progress just updates them.
    if (changed('list', ['downloads', items.map(function (d) { return [d.id, d.name, d.state]; })])) {
      list.textContent = '';
      items.forEach(function (d) {
        var row = el('button', 'row ' + d.state);
        row.appendChild(icon(d.state === 'done' ? 'check' : d.state === 'failed' || d.state === 'cancelled' ? 'close' : 'download'));
        var grow = el('span', 'grow');
        grow.appendChild(el('div', 'name', d.name));
        grow.appendChild(el('div', 'note'));
        row.appendChild(grow);
        if (d.state === 'running') row.appendChild(el('span', 'bar'));
        list.appendChild(bind(row, function () { send({ action: 'cancel_download', id: d.id }); }));
      });
      var finished = items.some(function (d) { return d.state !== 'running' && d.state !== 'queued'; });
      $('list-clear').hidden = !finished;
      $('list-clear').textContent = t('clear');
      $('list-empty').hidden = items.length > 0;
      $('list-empty').textContent = t('noDownloads');
      $('list-empty').appendChild(el('span', 'ltr', data.directory || ''));
    }
    items.forEach(function (d, i) {
      var row = list.children[i];
      row.querySelector('.note').textContent = note(d);
      var bar = row.querySelector('.bar');
      if (bar) bar.style.transform = 'scaleX(' + Math.max(0, d.percent) / 100 + ')';
    });
  }

  function update() {
    renderHome();
    if (view === 'home') return;
    $('list-title').textContent = t(view);
    var index = Array.prototype.indexOf.call(focusables(), focused);
    if (view === 'favorites') renderFavorites();
    else renderDownloads();
    if (!document.body.contains(focused)) {
      var all = focusables();
      setFocus(all[Math.min(Math.max(index, 0), all.length - 1)] || null, true);
    }
  }

  function render(next) {
    data = next;
    window.lumenShared.theme(data.theme, data.language);
    update();
    if (!focused && view === 'home') setFocus($('search'));
  }

  bind($('search'), function () { send({ action: 'search' }); });
  bind($('list-clear'), function () { send({ action: 'clear_downloads' }); });

  window.lumenHome = {
    render: render,
    move: move,
    activate: function () { if (focused) focused.click(); },
    back: function () { if (view !== 'home') show('home'); }
  };
  send({ action: 'ready' });
})();
