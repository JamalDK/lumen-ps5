// SPDX-License-Identifier: GPL-3.0-or-later
#define DOCTEST_CONFIG_IMPLEMENT_WITH_MAIN
#include <doctest/doctest.h>

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <thread>

#include "lumen/config.h"
#include "lumen/strings.h"
#include "lumen/downloads.h"
#include "lumen/policy.h"

using namespace lumen;
using nlohmann::json;

TEST_CASE("config: defaults survive broken input") {
  for (const auto& doc : {json(), json("x"), json::array(), json{{"adblock", 1}, {"shortcuts", "x"}}}) {
    const Config c = Config::from_json(doc);
    CHECK(c.block_popups);
    CHECK_FALSE(c.full_lists);
    CHECK(c.downloads_dir == "/data/downloads");
    CHECK(c.shortcuts.empty());
  }
}

TEST_CASE("config: the YouTube card opens the light page unless it is turned off") {
  json doc = {{"shortcuts", {{{"id", "youtube"}, {"url", "lumen:youtube"}}}}};
  CHECK(Config::from_json(doc).shortcuts[0].url == "https://www.youtube.com/robots.txt");
  doc["youtube"] = {{"light", false}};
  CHECK(Config::from_json(doc).shortcuts[0].url == "https://www.youtube.com/");
}

TEST_CASE("languages: tags, console values, every text in every language") {
  CHECK(known_language("fr-BE") == "fr");
  CHECK(known_language("nl_BE.UTF-8") == "nl");
  CHECK(known_language("de").empty());
  CHECK(language_from_system(6) == "nl");
  CHECK(language_from_system(21) == "ar");
  CHECK(language_from_system(999) == "en");
  for (const auto& language : kLanguages) {
    for (int id = 0; id < static_cast<int>(Text::kCount); ++id) {
      const char* value = text(language.code, static_cast<Text>(id));
      CHECK(value != nullptr);
      CHECK(value[0] != 0);
    }
  }
}

TEST_CASE("config: an old file is upgraded once and keeps the user's blocking and downloads") {
  using ojson = nlohmann::ordered_json;
  const ojson packaged = {{"version", kConfigVersion}, {"language", "auto"}, {"theme", {{"accent", "#8B5CF6"}}},
                          {"adblock", {{"lists", "mini"}, {"block_popups", true}}}};
  const ojson old = {{"language", "ar"}, {"theme", {{"accent", "#38BDF8"}}},
                     {"adblock", {{"lists", "full"}}}, {"downloads", {{"directory", "/mnt/usb0"}}}};
  const auto next = upgrade_config(old, packaged);
  CHECK(next["language"] == "auto");
  CHECK(next["theme"]["accent"] == "#8B5CF6");
  CHECK(next["adblock"]["lists"] == "full");
  CHECK(next["adblock"]["block_popups"] == true);
  CHECK(next["downloads"]["directory"] == "/mnt/usb0");
  CHECK(upgrade_config(next, packaged).is_null());
  CHECK(upgrade_config(old, nullptr).is_null());
}

TEST_CASE("config: at most six shortcuts, zoom clamped, trailing slash dropped") {
  json doc = {{"shortcuts", json::array()}, {"downloads", {{"directory", "/data/dl//"}, {"extensions", {"ZIP"}}}}};
  for (int i = 0; i < 9; ++i) doc["shortcuts"].push_back({{"url", "https://a"}, {"zoom", 99}});
  const Config c = Config::from_json(doc);
  CHECK(c.shortcuts.size() == Config::kMaxShortcuts);
  CHECK(c.shortcuts[0].zoom == 3.0f);
  CHECK(c.downloads_dir == "/data/dl");
  CHECK(c.download_extensions == std::vector<std::string>{"zip"});
}

TEST_CASE("config: custom filters, newlines are refused") {
  Config c;
  c.block_domains = {"bad.example", "x\n@@*"};
  c.hide_selectors = {".banner"};
  c.allow_sites = {"good.example"};
  CHECK(c.custom_filters() == "||bad.example^\n##.banner\n");
  const auto allow = json::parse(c.allow_rules());
  REQUIRE(allow.size() == 1);
  CHECK(allow[0]["action"]["type"] == "ignore-previous-rules");
  CHECK(allow[0]["trigger"]["if-domain"][0] == "*good.example");
  CHECK(json::parse(Config().allow_rules()).empty());
}

TEST_CASE("join_rule_arrays keeps valid JSON with empty sides") {
  const std::string a = R"([{"a":1}])";
  CHECK(json::parse(join_rule_arrays(a, "[]")).size() == 1);
  CHECK(json::parse(join_rule_arrays("[]", a)).size() == 1);
  CHECK(json::parse(join_rule_arrays("[]", "[]")).empty());
  CHECK(json::parse(join_rule_arrays(a, a)).size() == 2);
}

TEST_CASE("pop-ups") {
  Config c;
  c.popup_allow = {"accounts.google.com"};
  c.block_domains = {"ads.example"};
  c.allow_sites = {"trusted.example"};
  const std::string site = "https://site.example/";
  CHECK_FALSE(allow_new_window(c, site, "https://other.example/", false));
  CHECK(allow_new_window(c, site, "https://other.example/", true));
  CHECK(allow_new_window(c, site, "https://accounts.google.com/o/oauth2", false));
  CHECK_FALSE(allow_new_window(c, site, "https://accounts.google.com.evil.example/", false));
  CHECK_FALSE(allow_new_window(c, site, "https://accounts.google.com@evil.example/", false));
  CHECK_FALSE(allow_new_window(c, site, "https://x.ads.example/", true));
  CHECK(allow_new_window(c, "https://www.trusted.example/", "https://other.example/", false));
  CHECK_FALSE(allow_new_window(c, site, "", true));
  CHECK_FALSE(allow_new_window(c, site, "about:blank", false));
  c.block_popups = false;
  CHECK(allow_new_window(c, site, "https://other.example/", false));
}

TEST_CASE("what is a download") {
  Config c;
  c.download_extensions = {"zip", "mp4"};
  auto r = [](std::string url, std::string mime) { return ResponseInfo{url, mime, 200, false, true, true}; };
  CHECK_FALSE(should_download(c, r("https://a/", "text/html")));
  CHECK(should_download(c, r("https://a/v.MP4?x=1", "video/mp4")));
  CHECK_FALSE(should_download(c, r("https://a/file.zip", "text/html")));  // a landing page
  CHECK_FALSE(should_download(c, r("https://a.zip/", "text/plain")));     // a host, not a file
  auto x = r("https://a/x", "application/octet-stream");
  x.can_show = false;
  CHECK(should_download(c, x));
  x.status = 404;
  CHECK_FALSE(should_download(c, x));
  auto frame = r("https://a/v.mp4", "video/mp4");
  frame.main_frame = false;
  CHECK_FALSE(should_download(c, frame));
  frame.attachment = true;
  CHECK(should_download(c, frame));
  frame.url = "blob:https://a/1";
  CHECK_FALSE(should_download(c, frame));
}

TEST_CASE("file names stay inside the folder") {
  CHECK(safe_file_name("../../etc/passwd", "") == "_.._etc_passwd");
  CHECK(safe_file_name("", "https://a/b/%D9%85%D9%84%D9%81.zip?x") == "ملف.zip");
  CHECK(safe_file_name("", "https://a/..%2F..%2Fx") == "_.._x");
  CHECK(safe_file_name("", "https://a.example") == "download");
  CHECK(safe_file_name("..", "") == "download");
  CHECK(safe_file_name("a\nb\x01.zip", "") == "a_b_.zip");
  std::string arabic;
  for (int i = 0; i < 200; ++i) arabic += "م";
  const std::string cut = safe_file_name(arabic + ".zip", "");
  CHECK(cut.size() <= 180);
  CHECK(cut.ends_with("م.zip"));
}

// Driven by test_downloads.js: LUMEN_URL, LUMEN_DIR, LUMEN_CANCEL.
TEST_CASE("download from a server" * doctest::skip(std::getenv("LUMEN_URL") == nullptr)) {
  CurlDownloads downloads(std::getenv("LUMEN_DIR"));
  DownloadRequest request;
  request.url = std::getenv("LUMEN_URL");
  request.cookies = "a=1";
  const auto id = downloads.start(request);
  CHECK(downloads.start(request) == id);  // a double click
  const bool cancel = std::getenv("LUMEN_CANCEL") != nullptr;
  for (int i = 0; i < 400; ++i) {
    const auto item = downloads.items().at(0);
    if (item.state != DownloadState::Queued && item.state != DownloadState::Running) break;
    if (cancel && item.received > 0) downloads.cancel(id);
    std::this_thread::sleep_for(std::chrono::milliseconds(25));
  }
  const auto item = downloads.items().at(0);
  MESSAGE("state " << static_cast<int>(item.state) << " name " << item.name << " " << item.error);
  std::printf("RESULT %d %s\n", static_cast<int>(item.state), item.name.c_str());
  downloads.clear_finished();
  CHECK(downloads.items().empty());
}
