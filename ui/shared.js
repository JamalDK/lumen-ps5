// SPDX-License-Identifier: GPL-3.0-or-later
// Theme and icons shared by the start page and the browser chrome.
(function () {
  'use strict';

  var PATHS = {
    play: '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.2v5.6l5-2.8z" fill="currentColor"/>',
    download: '<path d="M12 4v10.5M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
    star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    'star-on': '<path fill="currentColor" d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    globe: '<circle cx="12" cy="12" r="8.8"/><path d="M3.2 12h17.6M12 3.2c2.4 2.4 3.6 5.3 3.6 8.8s-1.2 6.4-3.6 8.8c-2.4-2.4-3.6-5.3-3.6-8.8S9.6 5.6 12 3.2z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    home: '<path d="M4 11 12 4l8 7v8.5a1 1 0 0 1-1 1h-4.5V15h-5v5.5H5a1 1 0 0 1-1-1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    reload: '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.5v4h-4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.3l3.4 2"/>',
    shield: '<path d="M12 3.2 19 6v5.5c0 4.3-2.9 7.6-7 9.3-4.1-1.7-7-5-7-9.3V6z"/><path d="m9 11.8 2.2 2.2 4-4.2"/>',
    file: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20zM14 3.5v4h4"/>',
    close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
    check: '<path d="m5.5 12.5 4.3 4.3 8.7-9.3"/>',
    trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>'
  };

  // Icons come only from the table above; an unknown name is a globe.
  function icon(name) {
    var box = document.createElement('span');
    box.className = 'icon';
    box.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (PATHS.hasOwnProperty(name) ? PATHS[name] : PATHS.globe) + '</svg>';
    return box;
  }

  function rgb(hex, fallback) {
    var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '') ||
      /^#(..)(..)(..)$/.exec(fallback);
    return [m[1], m[2], m[3]].map(function (h) { return parseInt(h, 16); }).join(',');
  }

  // Two soft lights in the theme's colours, drawn once at a quarter of the size.
  function backdrop(t) {
    try {
      var c = document.createElement('canvas');
      c.width = 480; c.height = 270;
      var g = c.getContext('2d');
      var light = function (x, y, r, colour, alpha) {
        var f = g.createRadialGradient(x, y, 0, x, y, r);
        f.addColorStop(0, 'rgba(' + colour + ',' + alpha + ')');
        f.addColorStop(1, 'rgba(' + colour + ',0)');
        g.fillStyle = f;
        g.fillRect(0, 0, 480, 270);
      };
      g.fillStyle = 'rgb(' + rgb(t.background, '#0B0F19') + ')';
      g.fillRect(0, 0, 480, 270);
      light(394, -20, 230, rgb(t.accent, '#38BDF8'), 0.16);
      light(58, 290, 220, rgb(t.accent2, '#10B981'), 0.15);
      document.documentElement.style.setProperty('--backdrop', 'url(' + c.toDataURL('image/png') + ')');
    } catch (e) {}
  }

  var applied = null;

  function theme(t, language) {
    var key = JSON.stringify([t, language]);
    if (key === applied) return;
    applied = key;
    t = t || {};
    var root = document.documentElement;
    var set = function (name, value) { root.style.setProperty(name, value); };
    set('--bg', rgb(t.background, '#0B0F19'));
    set('--accent', rgb(t.accent, '#38BDF8'));
    set('--accent2', rgb(t.accent2, '#10B981'));
    set('--text', rgb(t.text, '#F1F5F9'));
    set('--dim', rgb(t.text_dim, '#94A3B8'));
    var glass = Number(t.glass_opacity);
    set('--glass', String(glass >= 0 && glass <= 1 ? glass : 0.07));
    root.lang = language === 'en' ? 'en' : 'ar';
    root.dir = language === 'en' ? 'ltr' : 'rtl';
    if (document.getElementById('view-home')) backdrop(t);
    root.classList.toggle('no-glow', t.glow === false);
    root.classList.toggle('no-motion', t.animations === false);
  }

  window.lumenShared = { icon: icon, theme: theme };
})();
