// SPDX-License-Identifier: GPL-3.0-or-later
// Renders the glass chrome from the shell's state (ShellController::
// chrome_state()) and reports clicks back. It owns no state of its own.
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var icon = window.lumenShared.icon;
  var language = 'en';
  var panelOpen = false;
  var cache = {};

  function t(key) { return window.lumenShared.text(language, key); }

  function send(event) {
    try { window.webkit.messageHandlers.chrome.postMessage(event); } catch (e) {}
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // Untouched parts of the DOM stay untouched: every change repaints.
  function changed(name, value) {
    var key = JSON.stringify(value);
    if (cache[name] === key) return false;
    cache[name] = key;
    return true;
  }

  function internal(url) { return !url || /^(file|about):/.test(url); }

  function renderPanel(state) {
    var lumen = state.lumen || {};
    panelOpen = !!(state.menu && state.menu.open);
    document.body.classList.toggle('panel', panelOpen);
    document.body.classList.toggle('peek', !!lumen.peek && !panelOpen);

    var text = (state.address || {}).text || '';
    if (changed('address', [text, language])) {
      $('address-text').textContent = text || t('search');
      $('address-text').className = text ? 'ltr' : 'empty';
    }
    if (changed('favorite', [!!lumen.can_save, !!lumen.saved])) {
      var star = $('favorite');
      star.hidden = !lumen.can_save;
      star.className = 'favorite' + (lumen.saved ? ' saved' : '');
      star.textContent = '';
      star.appendChild(icon(lumen.saved ? 'star-on' : 'star'));
    }
    // While closing, the old tabs and items stay to slide out.
    if ((panelOpen || lumen.peek) && changed('tabs', [state.tabs, language])) {
      var box = $('tabs');
      box.textContent = '';
      (state.tabs || []).forEach(function (tab) {
        var label = internal(tab.url) ? t('home') : tab.title || tab.url.replace(/^\w+:\/\//, '');
        var node = el('button', 'tab glass' + (tab.active ? ' active' : ''), label);
        node.addEventListener('click', function () { send({ type: 'tab_select', id: tab.id }); });
        box.appendChild(node);
      });
    }
  }

  function renderMenu(state) {
    var menu = state.menu || {};
    if (!menu.open) return;
    var items = menu.items || [];
    var list = $('menu-items');
    if (changed('menu', [menu.section, language, items.map(function (i) { return [i.label, i.url, i.icon]; })])) {
      $('menu-title').hidden = menu.section === 'main';
      $('menu-title').textContent = t(menu.section === 'language' ? 'language' : 'history');
      list.textContent = '';
      items.forEach(function (item, index) {
        var li = el('li');
        if (item.icon) li.appendChild(icon(item.icon));
        var text = el('span', 'text');
        text.appendChild(el('span', '', item.label));
        if (item.url) text.appendChild(el('span', 'url', item.url));
        li.appendChild(text);
        li.addEventListener('click', function () { send({ type: 'menu_select', index: index }); });
        list.appendChild(li);
      });
      cache.selected = undefined;
    }
    if (changed('selected', menu.selected)) {
      Array.prototype.forEach.call(list.children, function (li, i) {
        li.className = i === menu.selected ? 'selected' : '';
      });
      var node = list.children[menu.selected];
      if (node) node.scrollIntoView({ block: 'nearest' });
    }
  }

  function renderOverlays(state) {
    var lumen = state.lumen || {};
    $('loading').hidden = !(state.nav && state.nav.loading) || panelOpen;

    if (lumen.toast) $('toast').textContent = lumen.toast;
    $('toast').classList.toggle('on', !!lumen.toast);

    var ring = lumen.ring || {};
    var node = $('ring');
    node.classList.toggle('on', !!ring.visible);
    if (!ring.visible || !changed('ring', ring)) return;
    var percent = ring.done ? 100 : ring.percent;
    var known = percent >= 0;
    node.classList.toggle('unknown', !known);
    $('ring-arc').style.strokeDasharray = (known ? percent : 25) + ' 100';
    var label = $('ring-text');
    label.textContent = !ring.done && known ? percent + '%' : '';
    if (ring.done) label.appendChild(icon('check'));
  }

  function renderNotice(state) {
    var notice = state.notice || {};
    $('notice-backdrop').hidden = !notice.kind;
    if (!notice.kind || !changed('notice', [notice, language])) return;
    $('notice-title').textContent = notice.title || '';
    $('notice-text').textContent = notice.text || '';
    $('notice-ok').textContent = '✕  ' + t('ok');
    $('notice-cancel').textContent = '○  ' + t('cancel');
    $('notice-cancel').hidden = notice.kind !== 'drm';
  }

  var SPECIAL = { shift: '⇧', layout: '', clear: '', left: '', space: '', right: '', backspace: '⌫', enter: '⏎' };

  function renderOsk(state) {
    var osk = state.osk || {};
    $('osk').hidden = !osk.open;
    if (!osk.open) return;
    if (changed('osk-text', [osk.text, osk.caret_index])) {
      var box = $('osk-text');
      var chars = Array.from(osk.text || '');
      var at = Math.min(chars.length, osk.caret_index === undefined ? chars.length : osk.caret_index);
      box.textContent = '';
      box.appendChild(el('span', '', chars.slice(0, at).join('')));
      var caret = box.appendChild(el('span', 'osk-caret'));
      box.appendChild(el('span', '', chars.slice(at).join('')));
      box.scrollLeft = Math.max(0, caret.offsetLeft - box.clientWidth * 0.8);
    }
    var keys = $('osk-keys');
    if (changed('osk-rows', osk.rows)) {
      keys.textContent = '';
      (osk.rows || []).forEach(function (row, r) {
        var line = el('div', 'osk-row');
        row.forEach(function (key, c) {
          var b = el('button', '', SPECIAL[key.code] || key.label);
          b.style.flexGrow = String(key.width || 1);
          b.addEventListener('click', function () { send({ type: 'osk_key', row: r, col: c }); });
          line.appendChild(b);
        });
        keys.appendChild(line);
      });
    }
    var cursor = osk.cursor || {};
    (osk.rows || []).forEach(function (row, r) {
      row.forEach(function (key, c) {
        keys.children[r].children[c].className = 'osk-key' + (SPECIAL.hasOwnProperty(key.code) ? ' special' : '') +
          (key.code === 'shift' && osk.shift ? ' shift-on' : '') + (r === cursor.row && c === cursor.col ? ' focused' : '');
      });
    });
  }

  function pointer(x, y, visible) {
    var node = $('pointer');
    node.hidden = !visible;
    if (visible) node.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  }

  function render(state) {
    var lumen = state.lumen || {};
    language = lumen.language || 'en';
    window.lumenShared.theme(lumen.theme, language);
    renderPanel(state);
    renderMenu(state);
    renderOverlays(state);
    renderNotice(state);
    renderOsk(state);
    var p = state.pointer || {};
    pointer(p.x || 0, p.y || 0, p.visible && !p.native);
  }

  // Cross with the pointer over the open panel. A click beside it closes it.
  function click(x, y) {
    var target = document.elementFromPoint(x, y);
    if (target && target !== document.body && target !== document.documentElement) target.click();
    else if (panelOpen) send({ type: 'menu_close' });
  }

  $('address-icon').appendChild(icon('search'));
  $('address').addEventListener('click', function () { send({ type: 'address_edit' }); });
  $('favorite').addEventListener('click', function (e) {
    e.stopPropagation();  // not the address behind it
    send({ type: 'favorite' });
  });
  $('notice-ok').addEventListener('click', function () { send({ type: 'notice_dismiss', proceed: true }); });
  $('notice-cancel').addEventListener('click', function () { send({ type: 'notice_dismiss', proceed: false }); });

  window.ps5chrome = { render: render, pointer: pointer, click: click, send: send };
  send({ type: 'ready' });
})();
