// SPDX-License-Identifier: GPL-3.0-or-later
// Pure decisions, kept free of engine types so they can be unit tested.
#pragma once

#include <string>
#include <vector>

#include "lumen/config.h"

namespace lumen {

// True when host equals domain or is a subdomain of it.
bool host_matches(const std::string& host, const std::string& domain);

// A page asked for a new window. Plain link clicks (target=_blank) become a
// tab; window.open() is dropped unless the target or the opener is allowed.
bool allow_new_window(const Config& config, const std::string& opener_url,
                      const std::string& target_url, bool link_click);

struct ResponseInfo {
  std::string url;
  std::string mime;
  int status = 200;
  bool attachment = false;     // Content-Disposition: attachment
  bool can_show = true;        // the engine can display this MIME type
  bool main_frame = true;
};

// Whether a navigation response is a file to save instead of a page to show.
bool should_download(const Config& config, const ResponseInfo& response);

}  // namespace lumen
