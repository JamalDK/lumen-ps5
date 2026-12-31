// SPDX-License-Identifier: GPL-3.0-or-later
// Typed view of config.json. Missing or invalid keys keep their defaults.
#pragma once

#include <string>
#include <vector>

#include <nlohmann/json.hpp>

namespace lumen {

struct Shortcut {
  std::string id;     // "youtube", "search", "favorites", "downloads": translated titles
  std::string title;  // overrides the translated one
  std::string subtitle;
  std::string icon;
  std::string url;    // http(s) URL, "lumen:downloads" "lumen:favorites"
                      // or "lumen:search" (the search engine's own page)
  float zoom = 0.0f;  // page zoom when opened from the start page, 0 = page_zoom
};

struct Config {
  static constexpr std::size_t kMaxShortcuts = 6;

  // One of kLanguages, or "auto": the frontend puts the console's language here.
  std::string language = "auto";
  nlohmann::json theme = nlohmann::json::object();
  std::string search_url = "https://duckduckgo.com/?q={}";
  float page_zoom = 1.0f;           // default zoom of web pages
  std::vector<Shortcut> shortcuts;  // at most kMaxShortcuts

  bool full_lists = false;  // adblock.lists == "full"
  bool block_popups = true;
  bool remove_floating = true;
  std::vector<std::string> popup_allow;     // hosts whose window.open() is allowed
  std::vector<std::string> block_domains;   // whole-host blocks
  std::vector<std::string> hide_selectors;  // CSS selectors hidden everywhere
  std::vector<std::string> allow_sites;     // sites where ads are not blocked

  bool light_pages = true;  // no shadows, blurs or fades on web pages
  bool youtube_light = true;  // ui/youtube-light.js instead of the site's own home and search
  bool youtube_auto_fullscreen = true;
  bool youtube_skip_sponsors = true;  // SponsorBlock: paid segments inside videos

  std::string downloads_dir = "/data/downloads";
  std::vector<std::string> download_extensions;

  static Config from_json(const nlohmann::json& root);

  // block_domains and hide_selectors as Adblock Plus filter text.
  std::string custom_filters() const;
  // WebKit content rules that switch blocking off on allow_sites; they go last.
  std::string allow_rules() const;
  // Prefix for the injected page scripts: window.__LUMEN = {...};
  std::string page_script_config() const;
  // The start page of the search engine: search_url without its query.
  std::string search_home() const;
};

// Current layout of config.json. An older file on the console is replaced by
// the packaged one, keeping what the user set for blocking, downloads and the
// engine; the caller keeps a copy of the old file.
inline constexpr int kConfigVersion = 2;
// The upgraded document, or null when the file is current (or not an object).
nlohmann::ordered_json upgrade_config(const nlohmann::ordered_json& user,
                                      const nlohmann::ordered_json& packaged);

// Appends a JSON array of rules to another ("[a]" + "[b]" -> "[a,b]") without
// parsing either: the bundled list is several megabytes.
std::string join_rule_arrays(const std::string& first, const std::string& second);

}  // namespace lumen
