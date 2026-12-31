// SPDX-License-Identifier: GPL-3.0-or-later
// Browser behaviour with a fake engine.
#include <doctest/doctest.h>

#include "fakes.h"
#include "prosperoweb/core/adblock.h"
#include "prosperoweb/core/in_memory_storage.h"
#include "prosperoweb/shell/shell_controller.h"

using namespace prosperoweb;
using shell::ShellController;
using core::Button;

namespace {

constexpr const char* kHome = "file:///ui/home.html";

struct FakeDownloads final : lumen::Downloads {
  std::vector<lumen::DownloadItem> list;
  std::vector<std::string> urls;
  std::uint64_t start(const lumen::DownloadRequest& r) override {
    urls.push_back(r.url);
    list.push_back({list.size() + 1, "f", lumen::DownloadState::Running, 0, 100, {}});
    return list.size();
  }
  void cancel(std::uint64_t) override {}
  void clear_finished() override { list.clear(); }
  std::vector<lumen::DownloadItem> items() const override { return list; }
};

struct Browser {
  shell::test::FakeEngineFactory factory;
  shell::test::FakeChromeUi chrome;
  core::InMemoryStorage storage;
  FakeDownloads downloads;
  std::string saved_language;
  std::unique_ptr<ShellController> shell;

  Browser() { boot(); }
  void boot() {
    ShellController::Config c;
    c.home_url = kHome;
    c.language = "en";
    c.system_language = "tr";
    c.on_language_changed = [this](const std::string& choice) { saved_language = choice; };
    c.lumen.page_zoom = 1.25f;
    c.lumen.search_url = "https://s.example/?q={}";
    c.downloads = &downloads;
    c.native_pointer = true;
    shell = std::make_unique<ShellController>(factory, chrome, storage, c);
    shell->start();
  }
  shell::test::FakeEngineView& view() { return *static_cast<shell::test::FakeEngineView*>(shell->active_view()); }
  void press(Button b) { shell->on_button(b, true); shell->on_button(b, false); }
  void ticks(float seconds) { for (float t = 0; t < seconds; t += 0.02f) shell->tick(0.02f); }
  void visit(const std::string& url) {
    shell->navigate(url);
    view().client().url_changed(url);
    view().client().load_finished();
  }
  std::string url() { return shell->tabs().active()->url; }
};

}  // namespace

TEST_CASE("starts at home; D-pad and Cross drive the cards, the pointer hides") {
  Browser b;
  CHECK(b.url() == kHome);
  CHECK(b.shell->content_top() == 0);
  b.press(Button::Down);
  CHECK(b.view().called("js window.lumenHome&&lumenHome.move('down')"));
  CHECK_FALSE(b.shell->pointer_visible());
  b.press(Button::Cross);
  CHECK(b.view().called("js window.lumenHome&&lumenHome.activate()"));
  b.shell->on_sticks(1, 0, 0, 0);
  b.ticks(0.1f);
  CHECK(b.shell->pointer_visible());
  b.press(Button::Cross);
  CHECK(b.view().called_prefix("pointer_button"));
}

TEST_CASE("start page commands are refused from web pages") {
  Browser b;
  b.visit("https://evil.example/");
  b.view().client().script_message(R"({"type":"lumen","action":"open","url":"https://x.example/"})");
  CHECK(b.url() == "https://evil.example/");
  b.press(Button::Circle);  // no history: Circle leads home
  CHECK(b.url() == kHome);
  b.view().client().script_message(R"({"type":"lumen","action":"open","url":"https://x.example/","zoom":1.5})");
  CHECK(b.url() == "https://x.example/");
  CHECK(b.shell->zoom() == 1.5f);
}

TEST_CASE("Triangle opens and closes the panel; the page is not resized") {
  Browser b;
  b.visit("https://a.example/");
  const int height = b.view().height;
  b.press(Button::Triangle);
  CHECK(b.shell->focus() == ShellController::Focus::Menu);
  CHECK(b.shell->chrome_state()["menu"]["items"].size() >= 5);
  CHECK(b.view().height == height);
  b.press(Button::Triangle);
  CHECK(b.shell->focus() == ShellController::Focus::Page);
  CHECK(b.shell->chrome_rects().size() == 1);  // still sliding out
  b.ticks(0.4f);
  CHECK(b.shell->chrome_rects().empty());
}

TEST_CASE("panel: Cross activates the D-pad choice, or clicks after the stick moved") {
  Browser b;
  b.visit("https://a.example/");
  b.press(Button::Triangle);
  b.press(Button::Down);
  b.press(Button::Cross);  // "Home"
  CHECK(b.url() == kHome);
  b.press(Button::Triangle);
  b.shell->on_sticks(-1, 0, 0, 0);
  b.ticks(0.1f);
  b.press(Button::Cross);
  CHECK(b.chrome.clicks.size() == 1);
  CHECK_FALSE(b.view().called_prefix("pointer_button"));
}

TEST_CASE("L1/R1 switch tabs and show the strip for a moment") {
  Browser b;
  b.shell->open_url_in_new_tab("https://a.example/");
  b.press(Button::L1);
  CHECK(b.url() == kHome);
  CHECK(b.shell->chrome_state()["lumen"]["peek"] == true);
  b.ticks(2.0f);
  CHECK(b.shell->chrome_state()["lumen"]["peek"] == false);
}

TEST_CASE("pop-ups are dropped, links open a tab") {
  Browser b;
  b.visit("https://a.example/");
  b.view().client().new_window_requested("https://ad.example/", false);
  CHECK(b.shell->tabs().size() == 1);
  b.view().client().new_window_requested("https://b.example/", true);
  CHECK(b.shell->tabs().size() == 2);
}

TEST_CASE("a download shows the ring, then the tick, and closes its empty tab") {
  Browser b;
  b.visit("https://a.example/");
  b.view().client().new_window_requested("https://a.example/f.zip", true);
  REQUIRE(b.shell->tabs().size() == 2);
  b.view().client().download_requested({"https://a.example/f.zip", "f.zip", {}, {}, {}});
  CHECK(b.shell->tabs().size() == 2);  // never closed inside the engine's callback
  b.ticks(0.05f);
  CHECK(b.shell->tabs().size() == 1);
  CHECK(b.url() == "https://a.example/");
  b.downloads.list[0].received = 42;
  b.ticks(0.5f);
  auto ring = b.shell->chrome_state()["lumen"]["ring"];
  CHECK(ring["percent"] == 42);
  CHECK(ring["done"] == false);
  b.downloads.list[0].state = lumen::DownloadState::Done;
  b.ticks(0.5f);
  CHECK(b.shell->chrome_state()["lumen"]["ring"]["done"] == true);
  b.ticks(4.0f);
  CHECK(b.shell->chrome_state()["lumen"]["ring"]["visible"] == false);
}

TEST_CASE("zoom: R2/L2 step, R3 resets, home stays at 100%") {
  Browser b;
  CHECK(b.shell->zoom() == 1.0f);
  b.press(Button::R2);
  CHECK(b.shell->zoom() == 1.0f);
  b.visit("https://a.example/");
  CHECK(b.shell->zoom() == 1.25f);
  b.press(Button::R2);
  CHECK(b.shell->zoom() == doctest::Approx(1.35f));
  b.press(Button::R3);
  CHECK(b.shell->zoom() == 1.25f);
}

TEST_CASE("search uses config.json; a restart opens home beside the saved tabs") {
  Browser b;
  b.shell->navigate("hello world");
  CHECK(b.url() == "https://s.example/?q=hello%20world");
  b.shell->shutdown();
  b.boot();
  CHECK(b.url() == kHome);
  CHECK(b.shell->tabs().size() == 2);
  b.shell->shutdown();
  b.boot();
  CHECK(b.shell->tabs().size() == 2);  // home tabs do not pile up
}

TEST_CASE("config.json blocks convert to WebKit rules, exceptions last") {
  lumen::Config c;
  c.block_domains = {"bad.example"};
  c.hide_selectors = {".banner"};
  c.allow_sites = {"good.example"};
  const auto rules = nlohmann::json::parse(
      lumen::join_rule_arrays(core::adblock::convert_one(c.custom_filters()).json, c.allow_rules()));
  REQUIRE(rules.size() == 3);
  CHECK(rules[0]["action"]["type"] == "block");
  CHECK(rules[1]["action"]["type"] == "css-display-none");
  CHECK(rules[2]["action"]["type"] == "ignore-previous-rules");
}

TEST_CASE("the star saves the page and says so; the start page cannot be saved") {
  Browser b;
  CHECK(b.shell->chrome_state()["lumen"]["can_save"] == false);
  b.visit("https://a.example/");
  CHECK(b.shell->chrome_state()["lumen"]["can_save"] == true);
  CHECK(b.shell->chrome_state()["lumen"]["saved"] == false);
  b.shell->on_chrome_event({{"type", "favorite"}});
  CHECK(b.shell->chrome_state()["lumen"]["saved"] == true);
  CHECK(b.shell->chrome_state()["lumen"]["toast"] == "Saved to favorites");
  b.shell->on_chrome_event({{"type", "favorite"}});
  CHECK(b.shell->chrome_state()["lumen"]["saved"] == false);
}

TEST_CASE("the search card opens the search engine's own page") {
  Browser b;
  b.view().client().script_message(R"({"type":"lumen","action":"open_search"})");
  CHECK(b.url() == "https://s.example/");
}

TEST_CASE("menu: another language applies at once, and is saved") {
  Browser b;
  b.press(Button::Triangle);
  const auto select = [&](const std::string& label) {
    const auto items = b.shell->chrome_state()["menu"]["items"];
    for (std::size_t i = 0; i < items.size(); ++i) {
      if (items[i]["label"] == label) {
        b.shell->on_chrome_event({{"type", "menu_select"}, {"index", i}});
        return true;
      }
    }
    return false;
  };
  CHECK(select("Language: English"));
  CHECK(b.shell->chrome_state()["menu"]["items"].size() == 7);
  CHECK(select("Nederlands"));
  CHECK(b.saved_language == "nl");
  CHECK(b.shell->chrome_state()["lumen"]["language"] == "nl");
  CHECK(select("Taal: Nederlands"));
  CHECK(select("Taal van de PS5"));
  CHECK(b.saved_language == "auto");
  CHECK(b.shell->chrome_state()["lumen"]["language"] == "tr");
}
