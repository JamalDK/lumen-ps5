// SPDX-License-Identifier: GPL-3.0-or-later
#include "lumen/policy.h"

#include <algorithm>
#include <cctype>

namespace lumen {
namespace {

std::string lower(std::string s) {
  std::transform(s.begin(), s.end(), s.begin(), [](unsigned char c) { return std::tolower(c); });
  return s;
}

bool is_http(const std::string& url) {
  const std::string u = lower(url.substr(0, 8));
  return u.starts_with("http://") || u.starts_with("https://");
}

std::string host_of(const std::string& url) {
  const auto scheme = url.find("://");
  if (scheme == std::string::npos) return {};
  std::string authority = url.substr(scheme + 3);
  authority = authority.substr(0, authority.find_first_of("/?#"));
  if (const auto at = authority.rfind('@'); at != std::string::npos) authority.erase(0, at + 1);
  if (const auto colon = authority.rfind(':'); colon != std::string::npos) authority.resize(colon);
  return lower(authority);
}

std::string extension_of(const std::string& url) {
  const auto scheme = url.find("://");
  std::string path = scheme == std::string::npos ? url : url.substr(scheme + 3);
  path = path.substr(0, path.find_first_of("?#"));
  const auto slash = path.rfind('/');
  if (slash == std::string::npos) return {};
  const auto dot = path.rfind('.');
  return dot == std::string::npos || dot < slash ? std::string() : lower(path.substr(dot + 1));
}

bool any_match(const std::vector<std::string>& domains, const std::string& host) {
  return std::any_of(domains.begin(), domains.end(),
                     [&](const std::string& d) { return host_matches(host, d); });
}

}  // namespace

bool host_matches(const std::string& host, const std::string& domain) {
  const std::string h = lower(host);
  const std::string d = lower(domain);
  if (h.empty() || d.empty()) return false;
  return h == d || (h.size() > d.size() && h.ends_with(d) && h[h.size() - d.size() - 1] == '.');
}

bool allow_new_window(const Config& config, const std::string& opener_url,
                      const std::string& target_url, bool link_click) {
  if (!is_http(target_url)) return false;  // about:blank shells, javascript:, data:
  if (!config.block_popups) return true;
  const std::string target = host_of(target_url);
  if (any_match(config.block_domains, target)) return false;
  return link_click || any_match(config.popup_allow, target) ||
         any_match(config.allow_sites, host_of(opener_url));
}

bool should_download(const Config& config, const ResponseInfo& r) {
  if (!is_http(r.url) || r.status >= 400) return false;
  if (r.attachment) return true;
  if (!r.can_show) return true;
  // "file.zip/download" style landing pages are HTML: show them.
  const std::string mime = lower(r.mime);
  if (!r.main_frame || mime.starts_with("text/html") || mime.starts_with("application/xhtml")) {
    return false;
  }
  const std::string ext = extension_of(r.url);
  return !ext.empty() && std::find(config.download_extensions.begin(),
                                   config.download_extensions.end(),
                                   ext) != config.download_extensions.end();
}

}  // namespace lumen
