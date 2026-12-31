// SPDX-License-Identifier: GPL-3.0-or-later
// Texts the C++ side shows, in every language of the interface. The pages
// have their own table in ui/shared.js.
#pragma once

#include <array>
#include <string>
#include <string_view>

namespace lumen {

struct Language {
  const char* code;
  const char* name;  // in the language itself
};

inline constexpr std::array<Language, 6> kLanguages{{{"nl", "Nederlands"},
                                                     {"en", "English"},
                                                     {"ar", "العربية"},
                                                     {"fr", "Français"},
                                                     {"es", "Español"},
                                                     {"tr", "Türkçe"}}};

// One of kLanguages for a config value or tag such as "fr-BE"; "" if none.
std::string known_language(std::string_view tag);
// The interface language for the console's SCE_SYSTEM_PARAM_LANG value.
std::string language_from_system(int sce_language);

enum class Text {
  Search,
  Home,
  NewTab,
  Reload,
  AddFavorite,
  RemoveFavorite,
  FavoriteAdded,
  FavoriteRemoved,
  History,
  HistoryEmpty,
  FavoritesEmpty,
  AdBlocker,
  On,
  Off,
  LanguageMenu,
  Automatic,
  EnterText,
  Zoom,
  Downloading,
  DownloadFailed,
  TabLimit,
  LoadFailed,
  DrmShort,
  DrmLong,
  kCount
};

const char* text(std::string_view language, Text id);

}  // namespace lumen
