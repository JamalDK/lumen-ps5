// SPDX-License-Identifier: GPL-3.0-or-later
#include "lumen/config.h"

#include <algorithm>

#include "lumen/strings.h"

namespace lumen {
namespace {

using nlohmann::json;

const json& child(const json& object, const char* key) {
  static const json empty = json::object();
  const auto it = object.find(key);
  return it != object.end() && it->is_object() ? *it : empty;
}

void read(const json& object, const char* key, std::string& out) {
  if (const auto it = object.find(key); it != object.end() && it->is_string()) {
    out = it->get<std::string>();
  }
}

void read(const json& object, const char* key, bool& out) {
  if (const auto it = object.find(key); it != object.end() && it->is_boolean()) {
    out = it->get<bool>();
  }
}

void read(const json& object, const char* key, std::vector<std::string>& out) {
  const auto it = object.find(key);
  if (it == object.end() || !it->is_array()) return;
  out.clear();
  for (const auto& value : *it) {
    if (value.is_string()) out.push_back(value.get<std::string>());
  }
}

// One filter per entry: a stray newline must not smuggle in a second rule.
bool single_line(const std::string& s) {
  return !s.empty() && s.find_first_of("\r\n") == std::string::npos;
}

}  // namespace

Config Config::from_json(const json& root) {
  Config c;
  c.download_extensions = {"zip", "7z", "rar", "iso", "pkg", "elf", "bin", "pdf", "mp3", "mp4", "mkv"};
  if (!root.is_object()) return c;

  read(root, "language", c.language);
  c.language = known_language(c.language);
  if (c.language.empty()) c.language = "auto";
  c.theme = child(root, "theme");
  read(root, "search_url", c.search_url);
  if (const auto it = root.find("page_zoom"); it != root.end() && it->is_number()) {
    c.page_zoom = std::clamp(it->get<float>(), 0.5f, 3.0f);
  }

  if (const auto it = root.find("shortcuts"); it != root.end() && it->is_array()) {
    for (const auto& entry : *it) {
      if (!entry.is_object() || c.shortcuts.size() == kMaxShortcuts) continue;
      Shortcut s;
      read(entry, "id", s.id);
      read(entry, "title", s.title);
      read(entry, "subtitle", s.subtitle);
      read(entry, "icon", s.icon);
      read(entry, "url", s.url);
      if (const auto z = entry.find("zoom"); z != entry.end() && z->is_number()) {
        s.zoom = std::clamp(z->get<float>(), 0.5f, 3.0f);
      }
      if (!s.url.empty()) c.shortcuts.push_back(std::move(s));
    }
  }

  const json& ads = child(root, "adblock");
  std::string lists = "mini";
  read(ads, "lists", lists);
  c.full_lists = lists == "full";
  read(ads, "block_popups", c.block_popups);
  read(ads, "remove_floating", c.remove_floating);
  read(ads, "popup_allow", c.popup_allow);
  read(ads, "block_domains", c.block_domains);
  read(ads, "hide_selectors", c.hide_selectors);
  read(ads, "allow_sites", c.allow_sites);

  read(child(root, "performance"), "light_pages", c.light_pages);
  read(child(root, "youtube"), "light", c.youtube_light);
  for (auto& s : c.shortcuts) {
    if (s.url == "lumen:youtube") {
      s.url = c.youtube_light ? "https://www.youtube.com/robots.txt" : "https://www.youtube.com/";
    }
  }
  read(child(root, "youtube"), "auto_fullscreen", c.youtube_auto_fullscreen);
  read(child(root, "youtube"), "skip_sponsors", c.youtube_skip_sponsors);

  const json& downloads = child(root, "downloads");
  read(downloads, "directory", c.downloads_dir);
  while (c.downloads_dir.size() > 1 && c.downloads_dir.back() == '/') c.downloads_dir.pop_back();
  read(downloads, "extensions", c.download_extensions);
  for (auto& ext : c.download_extensions) {
    std::transform(ext.begin(), ext.end(), ext.begin(),
                   [](unsigned char ch) { return ch < 128 ? std::tolower(ch) : ch; });
  }
  return c;
}

std::string Config::custom_filters() const {
  std::string text;
  for (const auto& domain : block_domains) {
    if (single_line(domain)) text += "||" + domain + "^\n";
  }
  for (const auto& selector : hide_selectors) {
    if (single_line(selector)) text += "##" + selector + "\n";
  }
  return text;
}

std::string Config::allow_rules() const {
  json rules = json::array();
  if (!allow_sites.empty()) {
    json domains = json::array();
    for (const auto& site : allow_sites) {
      if (single_line(site)) domains.push_back("*" + site);
    }
    rules.push_back({{"trigger", {{"url-filter", ".*"}, {"if-domain", std::move(domains)}}},
                     {"action", {{"type", "ignore-previous-rules"}}}});
  }
  return rules.dump(-1, ' ', true, json::error_handler_t::replace);
}

std::string Config::page_script_config() const {
  const json data = {{"removeFloating", remove_floating},
                     {"lightPages", light_pages},
                     {"allowSites", allow_sites},
                     {"youtubeLight", youtube_light},
                     {"youtubeAutoFullscreen", youtube_auto_fullscreen}};
  return "window.__LUMEN=" + data.dump(-1, ' ', true, json::error_handler_t::replace) + ";\n";
}

std::string Config::search_home() const {
  const auto scheme = search_url.find("://");
  if (scheme == std::string::npos) return search_url;
  return search_url.substr(0, search_url.find_first_of("/?#", scheme + 3)) + "/";
}

nlohmann::ordered_json upgrade_config(const nlohmann::ordered_json& user,
                                      const nlohmann::ordered_json& packaged) {
  if (!user.is_object() || !packaged.is_object()) return nullptr;
  const auto version = user.find("version");
  if (version != user.end() && version->is_number_integer() &&
      version->get<int>() >= kConfigVersion) {
    return nullptr;
  }
  nlohmann::ordered_json out = packaged;
  for (const char* key : {"addons", "natural_scroll", "env", "width", "height", "downloads",
                          "home_url", "user_agent", "search_url"}) {
    if (const auto it = user.find(key); it != user.end()) out[key] = *it;
  }
  // The lists the user may have extended; the switches come from the package.
  if (const auto it = user.find("adblock"); it != user.end() && it->is_object()) {
    for (const char* key : {"enabled", "lists", "popup_allow", "block_domains", "hide_selectors",
                            "allow_sites"}) {
      if (const auto value = it->find(key); value != it->end()) out["adblock"][key] = *value;
    }
  }
  return out;
}

std::string join_rule_arrays(const std::string& first, const std::string& second) {
  const auto open = second.find('[');
  const auto close = first.rfind(']');
  if (close == std::string::npos) return second;
  if (open == std::string::npos) return first;
  const std::string head = first.substr(0, close);
  const std::string tail = second.substr(open + 1);
  const bool head_empty = head.find('{') == std::string::npos;
  const bool tail_empty = tail.find('{') == std::string::npos;
  return head + (head_empty || tail_empty ? "" : ",") + tail;
}

}  // namespace lumen
