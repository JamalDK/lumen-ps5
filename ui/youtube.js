// SPDX-License-Identifier: GPL-3.0-or-later
// YouTube on a TV: no ads, and a video opens in fullscreen by itself.
// Layers, on top of the engine's adblock.js:
//   1. ad data is cut out of every player response before the player sees it;
//   2. an ad stitched into the stream itself is muted, hidden and skipped the
//      moment the player announces it, then sound and picture come back;
//   3. ad slots, their empty tiles and the "ad blocker" dialog are hidden.
// Everything fails open: an error here never breaks the page.
(function () {
  'use strict';
  var cfg = window.__LUMEN || {};
  if (!/(^|\.)youtube(-nocookie)?\.com$/.test(location.hostname)) return;

  function on() { return !window.__PROSPEROWEB_AB || window.__PROSPEROWEB_AB.enabled !== false; }

  // ---- 1. Player responses ------------------------------------------------
  var FIELDS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];

  function clean(r) {
    if (!r || typeof r !== 'object') return;
    // The real length of the current video, to tell it from an ad's clip.
    if (r.streamingData && r.videoDetails && Number(r.videoDetails.lengthSeconds)) {
      window.__lumenLength = Number(r.videoDetails.lengthSeconds);
    }
    FIELDS.forEach(function (f) { if (f in r) delete r[f]; });
    var notes = r.auxiliaryUi && r.auxiliaryUi.messageRenderers;
    if (notes && notes.enforcementMessageViewModel) delete notes.enforcementMessageViewModel;
  }

  function prune(o) {
    try {
      if (!on() || !o || typeof o !== 'object') return o;
      (Array.isArray(o) ? o : [o]).forEach(function (r) {
        clean(r);
        if (r && typeof r === 'object') clean(r.playerResponse);
      });
      // Shorts: ads are whole entries of the sequence.
      if (Array.isArray(o.entries)) {
        o.entries = o.entries.filter(function (e) {
          var p = e && e.command && e.command.reelWatchEndpoint;
          return !(p && p.adClientParams && p.adClientParams.isAd);
        });
      }
    } catch (e) {}
    return o;
  }

  try {
    var parse = JSON.parse;
    JSON.parse = function (text) {
      var out = parse.apply(this, arguments);
      return typeof text === 'string' && /adPlacements|adSlots|playerAds|enforcementMessage|adClientParams/.test(text)
        ? prune(out) : out;
    };
    var json = Response.prototype.json;
    Response.prototype.json = function () { return json.apply(this, arguments).then(prune); };
  } catch (e) {}

  // ---- 3. Page ------------------------------------------------------------
  var style = document.createElement('style');
  style.textContent = [
    'ytd-ad-slot-renderer', 'ytd-in-feed-ad-layout-renderer', 'ytd-banner-promo-renderer', 'ytd-statement-banner-renderer',
    'ytd-promoted-sparkles-web-renderer', 'ytd-player-legacy-desktop-watch-ads-renderer', 'ytd-companion-slot-renderer',
    'ytd-merch-shelf-renderer', 'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
    'ad-slot-renderer', '#masthead-ad', '#player-ads', '.ytp-ad-overlay-container', '.ytp-ad-message-container',
    '.ytp-featured-product', '.ytp-suggested-action', 'ytd-enforcement-message-view-model'
  ].join(',') + '{display:none!important}' +
    // The bundled fonts: Roboto from the network has no Arabic.
    '*{font-family:"Noto Sans","Almarai","Noto Sans Arabic","Noto Sans CJK SC","Noto Color Emoji",sans-serif!important}';

  function applyStyle() {
    var root = document.head || document.documentElement;
    if (!root) return;
    if (!on()) style.remove();
    else if (style.parentNode !== root) root.appendChild(style);
  }

  // ---- 2. Ads inside the stream -------------------------------------------
  var ad = null;  // what to restore: {video, muted, rate}

  function player() { return document.querySelector('.html5-video-player'); }

  function endAd() {
    if (!ad) return;
    ad.video.muted = ad.muted;
    ad.video.playbackRate = ad.rate;
    ad.video.style.removeProperty('opacity');
    ad = null;
  }

  function check() {
    try {
      var p = player();
      var showing = on() && p && /\bad-(showing|interrupting)\b/.test(p.className);
      var video = p && p.querySelector('video');
      if (!showing || !video) { endAd(); return; }
      if (!ad) {
        ad = { video: video, muted: userMuted(p, video), rate: video.playbackRate };
        video.style.setProperty('opacity', '0', 'important');
      }
      video.muted = true;
      var skip = p.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button');
      if (skip) skip.click();
      // The ad class can outlive the ad while the player swaps the video in, and
      // an ad stitched into the stream has the video's own length: skipping to
      // the end is only for a clip that is surely an ad.
      if (!adClip(video)) return;
      if (video.currentTime < video.duration - 0.2) {
        video.currentTime = video.duration - 0.1;
      }
      if (video.playbackRate < 16) video.playbackRate = 16;
    } catch (e) {}
  }

  function adClip(video) {
    var details = (window.ytInitialPlayerResponse || {}).videoDetails || {};
    var length = window.__lumenLength || Number(details.lengthSeconds) || 0;
    return isFinite(video.duration) && video.duration > 0 && video.duration < 190 &&
        !(length && Math.abs(video.duration - length) < 3);
  }

  // adblock.js may mute first; the player's own state knows what was wanted.
  function userMuted(p, video) {
    try { if (typeof p.isMuted === 'function') return p.isMuted(); } catch (e) {}
    return lastMuted === null ? video.muted : lastMuted;
  }
  var lastMuted = null;

  var watched = null;
  function watch() {
    applyStyle();
    hideTiles();
    var p = player();
    if (p && p !== watched) {
      watched = p;
      new MutationObserver(check).observe(p, { attributes: true, attributeFilter: ['class'] });
    }
    if (p && !ad && !/\bad-(showing|interrupting)\b/.test(p.className)) {
      var v = p.querySelector('video');
      if (v) lastMuted = v.muted;
    }
    check();
    // The "ad blocker" dialog pauses the video behind it.
    var wall = on() && document.querySelector('ytd-enforcement-message-view-model');
    if (wall) {
      (wall.closest('tp-yt-paper-dialog') || wall).remove();
      var dim = document.querySelector('tp-yt-iron-overlay-backdrop');
      if (dim) dim.remove();
      var paused = p && p.querySelector('video');
      if (paused && paused.paused) paused.play();
    }
  }
  document.addEventListener('DOMContentLoaded', watch);
  document.addEventListener('yt-navigate-finish', watch);
  document.addEventListener('loadedmetadata', check, true);
  setInterval(watch, 1000);  // ads themselves are caught by the observer at once

  // Whole tiles, so the grid closes up instead of leaving a hole. Done here, a
  // few elements a second: a :has() rule makes every change of the page slow.
  function hideTiles() {
    if (!on()) return;
    var slots = document.querySelectorAll('ytd-ad-slot-renderer:not([data-lumen])');
    for (var i = 0; i < slots.length; i++) {
      slots[i].setAttribute('data-lumen', '');
      var tile = slots[i].closest('ytd-rich-item-renderer');
      if (tile) tile.style.setProperty('display', 'none', 'important');
    }
  }

  // ---- Fullscreen ---------------------------------------------------------
  if (cfg.youtubeAutoFullscreen === false || window.top !== window) return;
  // Fullscreen needs a recent click. The one that opened the video counts for
  // a few seconds, so this tries once per video and then leaves it alone:
  // Circle out of fullscreen stays out.
  var done = null;
  document.addEventListener('playing', function (ev) {
    if (!ev.target || ev.target.tagName !== 'VIDEO' || location.pathname !== '/watch') return;
    var id = new URLSearchParams(location.search).get('v');
    if (id === done) return;
    done = id;
    if (window.__lumenWatch) return;  // fills the window already; Circle goes straight back
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    var button = document.querySelector('.ytp-fullscreen-button');
    if (button) button.click();
  }, true);
})();
