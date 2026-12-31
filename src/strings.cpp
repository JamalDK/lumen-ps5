// SPDX-License-Identifier: GPL-3.0-or-later
#include "lumen/strings.h"

namespace lumen {
namespace {

constexpr std::size_t kTexts = static_cast<std::size_t>(Text::kCount);

// Columns: nl, en, ar, fr, es, tr (the order of kLanguages).
constexpr const char* kTable[kTexts][6] = {
    {"Zoek of typ een adres", "Search or type an address", "ابحث أو اكتب العنوان",
     "Rechercher ou saisir une adresse", "Busca o escribe una dirección", "Ara veya adres yaz"},
    {"Startpagina", "Home", "الرئيسية", "Accueil", "Inicio", "Ana sayfa"},
    {"Nieuw tabblad", "New tab", "تبويب جديد", "Nouvel onglet", "Nueva pestaña", "Yeni sekme"},
    {"Vernieuwen", "Reload", "تحديث الصفحة", "Actualiser", "Recargar", "Yenile"},
    {"Bewaren als favoriet", "Save to favorites", "حفظ في المفضلة", "Ajouter aux favoris",
     "Guardar en favoritos", "Favorilere ekle"},
    {"Uit favorieten verwijderen", "Remove from favorites", "إزالة من المفضلة",
     "Retirer des favoris", "Quitar de favoritos", "Favorilerden çıkar"},
    {"Bewaard in favorieten", "Saved to favorites", "حفظ في المفضلة", "Ajouté aux favoris",
     "Guardado en favoritos", "Favorilere eklendi"},
    {"Verwijderd uit favorieten", "Removed from favorites", "أزيل من المفضلة",
     "Retiré des favoris", "Quitado de favoritos", "Favorilerden çıkarıldı"},
    {"Geschiedenis", "History", "السجل", "Historique", "Historial", "Geçmiş"},
    {"Nog geen geschiedenis", "No history yet", "السجل فارغ", "Aucun historique",
     "Aún no hay historial", "Henüz geçmiş yok"},
    {"Nog geen favorieten", "No favorites yet", "لا توجد مواقع محفوظة", "Aucun favori",
     "Aún no hay favoritos", "Henüz favori yok"},
    {"Advertentieblokker", "Ad blocker", "حجب الإعلانات", "Bloqueur de pub",
     "Bloqueador de anuncios", "Reklam engelleyici"},
    {"aan", "on", "مفعل", "activé", "activado", "açık"},
    {"uit", "off", "متوقف", "désactivé", "desactivado", "kapalı"},
    {"Taal", "Language", "اللغة", "Langue", "Idioma", "Dil"},
    {"Taal van de PS5", "PS5 language", "لغة الجهاز", "Langue de la PS5", "Idioma de la PS5",
     "PS5 dili"},
    {"Tekst invoeren", "Enter text", "إدخال نص", "Saisir du texte", "Escribir texto", "Metin gir"},
    {"Zoom", "Zoom", "التكبير", "Zoom", "Zoom", "Yakınlaştırma"},
    {"Downloaden", "Downloading", "بدأ التحميل", "Téléchargement", "Descargando", "İndiriliyor"},
    {"Een download is mislukt", "A download failed", "تعذر إكمال أحد التحميلات",
     "Un téléchargement a échoué", "Falló una descarga", "Bir indirme başarısız oldu"},
    {"Sluit eerst een tabblad (maximaal 8)", "Close a tab first (8 at most)",
     "أغلق أحد التبويبات (الحد الأقصى 8)", "Fermez d'abord un onglet (8 au maximum)",
     "Cierra antes una pestaña (máximo 8)", "Önce bir sekme kapatın (en fazla 8)"},
    {"De pagina kon niet worden geladen", "Could not load the page", "تعذر فتح الصفحة",
     "Impossible de charger la page", "No se pudo cargar la página", "Sayfa yüklenemedi"},
    {"Beveiligde video (DRM) werkt hier niet", "Protected (DRM) video is not supported",
     "الفيديو المحمي (DRM) غير مدعوم", "Vidéo protégée (DRM) non prise en charge",
     "El vídeo protegido (DRM) no es compatible", "Korumalı (DRM) video desteklenmiyor"},
    {"Deze site gebruikt beveiligde video (DRM). Die kan deze browser niet afspelen.",
     "This site uses protected video (DRM), which this browser cannot play.",
     "هذا الموقع فيه فيديو محمي (DRM)، ولا يستطيع هذا المتصفح تشغيله.",
     "Ce site utilise des vidéos protégées (DRM), que ce navigateur ne peut pas lire.",
     "Este sitio usa vídeo protegido (DRM), que este navegador no puede reproducir.",
     "Bu site korumalı video (DRM) kullanıyor; bu tarayıcı onu oynatamaz."},
};

}  // namespace

std::string known_language(std::string_view tag) {
  const std::string_view base = tag.substr(0, tag.find_first_of("-_"));
  for (const auto& language : kLanguages) {
    if (base == language.code) return language.code;
  }
  return {};
}

std::string language_from_system(int sce_language) {
  switch (sce_language) {  // SCE_SYSTEM_PARAM_LANG_*
    case 2:                // French
    case 22: return "fr";  // French (Canada)
    case 3:                // Spanish
    case 20: return "es";  // Spanish (Latin America)
    case 6: return "nl";
    case 19: return "tr";
    case 21: return "ar";
    default: return "en";
  }
}

const char* text(std::string_view language, Text id) {
  std::size_t column = 1;  // English
  for (std::size_t i = 0; i < kLanguages.size(); ++i) {
    if (language == kLanguages[i].code) column = i;
  }
  return kTable[static_cast<std::size_t>(id)][column];
}

}  // namespace lumen
