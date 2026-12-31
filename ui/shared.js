// SPDX-License-Identifier: GPL-3.0-or-later
// Theme, texts and icons shared by the start page and the browser chrome.
(function () {
  'use strict';

  // Interface texts: nl, en, ar, fr, es, tr. The C++ side has its own table in
  // src/strings.cpp.
  var LANGUAGES = ['nl', 'en', 'ar', 'fr', 'es', 'tr'];
  var TEXT = {
    search: ['Zoek of typ een adres', 'Search or type an address', 'ابحث أو اكتب العنوان', 'Rechercher ou saisir une adresse', 'Busca o escribe una dirección', 'Ara veya adres yaz'],
    home: ['Startpagina', 'Home', 'الرئيسية', 'Accueil', 'Inicio', 'Ana sayfa'],
    history: ['Geschiedenis', 'History', 'السجل', 'Historique', 'Historial', 'Geçmiş'],
    language: ['Taal', 'Language', 'اللغة', 'Langue', 'Idioma', 'Dil'],
    ok: ['Doorgaan', 'OK', 'متابعة', 'Continuer', 'Continuar', 'Devam'],
    cancel: ['Annuleren', 'Cancel', 'إلغاء', 'Annuler', 'Cancelar', 'İptal'],
    'card.youtube': ['YouTube', 'YouTube', 'يوتيوب', 'YouTube', 'YouTube', 'YouTube'],
    'card.youtube.note': ['Zonder advertenties', 'Without ads', 'بدون إعلانات', 'Sans publicité', 'Sin anuncios', 'Reklamsız'],
    'card.search': ['Zoekmachine', 'Search engine', 'محرك البحث', 'Recherche', 'Buscador', 'Arama motoru'],
    'card.search.note': ['Zoek op het web', 'Search the web', 'ابحث في الويب', 'Chercher sur le web', 'Busca en la web', 'Web’de ara'],
    'card.favorites': ['Favorieten', 'Favorites', 'المفضلة', 'Favoris', 'Favoritos', 'Favoriler'],
    'card.favorites.note': ['Bewaarde sites', 'Saved sites', 'المواقع المحفوظة', 'Sites enregistrés', 'Sitios guardados', 'Kayıtlı siteler'],
    'card.downloads': ['Downloads', 'Downloads', 'التحميلات', 'Téléchargements', 'Descargas', 'İndirilenler'],
    'card.downloads.note': ['Bewaarde bestanden', 'Saved files', 'الملفات المحفوظة', 'Fichiers enregistrés', 'Archivos guardados', 'Kayıtlı dosyalar'],
    open: ['Openen', 'Open', 'فتح', 'Ouvrir', 'Abrir', 'Aç'],
    menu: ['Menu en taal', 'Menu and language', 'القائمة واللغة', 'Menu et langue', 'Menú e idioma', 'Menü ve dil'],
    clear: ['Voltooide wissen', 'Clear finished', 'مسح المنتهية', 'Effacer les terminés', 'Borrar terminadas', 'Bitenleri temizle'],
    noDownloads: ['Nog geen downloads. Klik op een bestandslink om die te bewaren in ', 'No downloads yet. Click any file link to save it to ', 'لا توجد تحميلات بعد. انقر أي رابط ملف ليحفظ في ', 'Aucun téléchargement. Cliquez sur un lien de fichier pour l’enregistrer dans ', 'Aún no hay descargas. Haz clic en un enlace de archivo para guardarlo en ', 'Henüz indirme yok. Kaydetmek için bir dosya bağlantısına tıklayın: '],
    noFavorites: ['Nog geen favorieten. Open een site, druk op △ en kies de ster', 'No favorites yet. Open a site, press △ and choose the star', 'لا توجد مواقع بعد. افتح أي موقع واضغط △ ثم اختر النجمة', 'Aucun favori. Ouvrez un site, appuyez sur △ et choisissez l’étoile', 'Aún no hay favoritos. Abre un sitio, pulsa △ y elige la estrella', 'Henüz favori yok. Bir site açın, △ tuşuna basıp yıldızı seçin'],
    queued: ['In de wachtrij', 'Waiting', 'في الانتظار', 'En attente', 'En espera', 'Bekliyor'],
    running: ['Bezig', 'Downloading', 'جار التحميل', 'En cours', 'Descargando', 'İndiriliyor'],
    done: ['Klaar', 'Done', 'اكتمل', 'Terminé', 'Completado', 'Tamamlandı'],
    failed: ['Mislukt', 'Failed', 'تعذر التحميل', 'Échec', 'Error', 'Başarısız'],
    cancelled: ['Geannuleerd', 'Cancelled', 'ألغي', 'Annulé', 'Cancelada', 'İptal edildi'],
    stop: ['✕ om te stoppen', '✕ to cancel', '✕ للإلغاء', '✕ pour annuler', '✕ para cancelar', 'İptal için ✕']
  };

  // The text in that language, English for an unknown one, '' for an unknown key.
  function text(language, key) {
    var row = TEXT.hasOwnProperty(key) ? TEXT[key] : null;
    var column = LANGUAGES.indexOf(language);
    return row ? row[column < 0 ? 1 : column] : '';
  }

  var PATHS = {
    play: '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path class="m" d="M10 9.2v5.6l5-2.8z" fill="currentColor"/>',
    download: '<path class="m" d="M12 4v10.5M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
    star: '<path class="m" d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    'star-on': '<path fill="currentColor" d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    globe: '<circle cx="12" cy="12" r="8.8"/><path d="M3.2 12h17.6M12 3.2c2.4 2.4 3.6 5.3 3.6 8.8s-1.2 6.4-3.6 8.8c-2.4-2.4-3.6-5.3-3.6-8.8S9.6 5.6 12 3.2z"/>',
    search: '<g class="m"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></g>',
    language: '<path d="M3.5 6.5h10M8.5 4v2.5M11.5 6.5c-.9 4-3.6 7-7.5 8.5M5.8 9.5c1.4 2.4 3.4 4.2 6 5.2"/><path d="m11.5 20 4.25-9.5L20 20M13 17h5.6"/>',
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
    box.className = 'icon icon-' + (PATHS.hasOwnProperty(name) ? name : 'globe');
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
      g.fillStyle = 'rgb(' + rgb(t.background, '#2A1065') + ')';
      g.fillRect(0, 0, 480, 270);
      light(400, -10, 330, rgb(t.accent, '#8B5CF6'), 0.85);
      light(40, 290, 300, rgb(t.accent, '#8B5CF6'), 0.6);
      light(250, 330, 190, rgb(t.accent2, '#C4B5FD'), 0.35);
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
    set('--bg', rgb(t.background, '#2A1065'));
    set('--accent', rgb(t.accent, '#8B5CF6'));
    set('--accent2', rgb(t.accent2, '#C4B5FD'));
    set('--text', rgb(t.text, '#FFFFFF'));
    set('--dim', rgb(t.text_dim, '#DDD3FA'));
    var glass = Number(t.glass_opacity);
    set('--glass', String(glass >= 0 && glass <= 1 ? glass : 0.13));
    root.lang = LANGUAGES.indexOf(language) < 0 ? 'en' : language;
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
    if (document.getElementById('view-home')) backdrop(t);
    root.classList.toggle('no-glow', t.glow === false);
    root.classList.toggle('no-motion', t.animations === false);
  }

  window.lumenShared = { icon: icon, theme: theme, text: text };
})();
