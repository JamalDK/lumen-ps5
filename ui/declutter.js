// SPDX-License-Identifier: GPL-3.0-or-later
// Removes floating ad banners that network rules cannot catch. Runs in every
// page before its own scripts. It only hides boxes that float over the page
// AND look like ads, so menus, players and cookie dialogs stay.
(function () {
  'use strict';
  var cfg = window.__LUMEN || {};
  if (!cfg.removeFloating || !/^https?:$/.test(location.protocol)) return;
  if (window.__PROSPEROWEB_AB && !window.__PROSPEROWEB_AB.enabled) return;  // blocker switched off
  var host = location.hostname;
  var allowed = (cfg.allowSites || []).some(function (d) {
    return host === d || host.slice(-d.length - 1) === '.' + d;
  });
  if (allowed || /(^|\.)youtube\.com$/.test(host)) return;

  var NAME = /(^|[-_\s])(ads?|advert|adverts|advertisement|adsense|adbox|adslot|banner-?ad|ad-?banner|popunder|pop-?up-?ad|interstitial|sponsor(ed)?-?(ad|banner)?)([-_\s\d]|$)/i;
  var FRAME = /doubleclick|googlesyndication|adnxs|taboola|outbrain|exoclick|popads|propeller|adsterra|\/ads?[\/?.]/i;
  var CANDIDATES = 'body > *, body > * > *, ins, iframe, [id*="ad" i], [class*="ad" i], [class*="sponsor" i], [class*="interstitial" i]';

  function looksLikeAd(node) {
    if (NAME.test(node.id || '') || NAME.test(node.getAttribute('class') || '')) return true;
    if (node.tagName === 'IFRAME') return FRAME.test(node.src || '');
    var frames = node.getElementsByTagName('iframe');
    for (var i = 0; i < frames.length; i++) {
      if (FRAME.test(frames[i].src || '')) return true;
    }
    return node.querySelector('ins.adsbygoogle, [data-ad-slot]') !== null;
  }

  function sweep() {
    queued = false;
    if (!document.body) return;
    var nodes = document.querySelectorAll(CANDIDATES);
    var hidden = 0;
    for (var i = 0; i < nodes.length && i < 1500; i++) {
      var node = nodes[i];
      if (node.__lumen || !looksLikeAd(node)) continue;
      var position = getComputedStyle(node).position;
      if (position !== 'fixed' && position !== 'sticky') continue;
      if (node.querySelector('video, form')) continue;
      node.__lumen = true;
      node.style.setProperty('display', 'none', 'important');
      hidden++;
    }
    // An overlay that is gone must not keep the page from scrolling.
    if (hidden && getComputedStyle(document.body).overflowY === 'hidden') {
      document.body.style.setProperty('overflow', 'auto', 'important');
    }
  }

  var queued = false;
  function queue() {
    if (queued) return;
    queued = true;
    setTimeout(sweep, 400);
  }

  document.addEventListener('DOMContentLoaded', function () {
    sweep();
    new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
  });
})();
