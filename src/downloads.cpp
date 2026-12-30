// SPDX-License-Identifier: GPL-3.0-or-later
#include "lumen/downloads.h"

#include <algorithm>
#include <cerrno>
#include <chrono>
#include <cstdio>
#include <cstring>

#include <sys/stat.h>
#include <unistd.h>

#include <curl/curl.h>

namespace lumen {
namespace {

bool exists(const std::string& path) {
  struct stat st {};
  return ::stat(path.c_str(), &st) == 0;
}

void make_dirs(const std::string& path) {
  for (std::size_t i = 1; i <= path.size(); ++i) {
    if (i == path.size() || path[i] == '/') ::mkdir(path.substr(0, i).c_str(), 0777);
  }
}

std::string percent_decode(const std::string& s) {
  auto hex = [](char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
  };
  std::string out;
  for (std::size_t i = 0; i < s.size(); ++i) {
    if (s[i] == '%' && i + 2 < s.size() && hex(s[i + 1]) >= 0 && hex(s[i + 2]) >= 0) {
      out += static_cast<char>(hex(s[i + 1]) * 16 + hex(s[i + 2]));
      i += 2;
    } else {
      out += s[i];
    }
  }
  return out;
}

void split_extension(const std::string& name, std::string& stem, std::string& ext) {
  const auto dot = name.rfind('.');
  if (dot == std::string::npos || dot == 0 || name.size() - dot > 12) {
    stem = name;
    ext.clear();
  } else {
    stem = name.substr(0, dot);
    ext = name.substr(dot);
  }
}

}  // namespace

int DownloadItem::percent() const {
  if (state == DownloadState::Done) return 100;
  if (total <= 0) return -1;
  return static_cast<int>(std::clamp<std::int64_t>(received * 100 / total, 0, 100));
}

std::string safe_file_name(const std::string& suggested, const std::string& url) {
  std::string name = suggested;
  if (name.empty()) {
    name = url.substr(0, url.find_first_of("?#"));
    const auto scheme = name.find("://");
    const auto slash = name.rfind('/');
    name = slash == std::string::npos || (scheme != std::string::npos && slash < scheme + 3)
               ? std::string()
               : percent_decode(name.substr(slash + 1));
  }
  std::string clean;
  for (const char c : name) {
    const auto u = static_cast<unsigned char>(c);
    clean += u < 0x20 || u == 0x7f || std::strchr("/\\:*?\"<>|", c) ? '_' : c;
  }
  clean.erase(0, clean.find_first_not_of(". "));
  while (!clean.empty() && (clean.back() == ' ' || clean.back() == '.')) clean.pop_back();
  if (clean.empty()) return "download";
  constexpr std::size_t kMax = 180;
  if (clean.size() > kMax) {
    std::string stem, ext;
    split_extension(clean, stem, ext);
    std::size_t keep = kMax - ext.size();
    while (keep > 0 && (static_cast<unsigned char>(stem[keep]) & 0xC0) == 0x80) --keep;
    clean = stem.substr(0, keep) + ext;
  }
  return clean;
}

std::string unique_path(const std::string& dir, const std::string& name) {
  std::string path = dir + "/" + name;
  std::string stem, ext;
  split_extension(name, stem, ext);
  for (int n = 2; exists(path) || exists(path + ".part"); ++n) {
    path = dir + "/" + stem + " (" + std::to_string(n) + ")" + ext;
  }
  return path;
}

struct CurlDownloads::Job {
  CurlDownloads* owner = nullptr;
  DownloadRequest request;
  DownloadItem item;  // guarded by owner->mutex_
  std::atomic<bool> cancel{false};
  // Worker thread only:
  std::FILE* file = nullptr;
  std::int64_t offset = 0;  // bytes on disk when this attempt started
};

CurlDownloads::CurlDownloads(std::string directory, std::string ca_bundle)
    : directory_(std::move(directory)), ca_bundle_(std::move(ca_bundle)) {
  curl_global_init(CURL_GLOBAL_DEFAULT);
}

CurlDownloads::~CurlDownloads() {
  stopping_ = true;
  std::vector<std::thread> workers;
  {
    std::lock_guard<std::mutex> lock(mutex_);
    workers.swap(workers_);
  }
  for (auto& t : workers) t.join();
}

std::uint64_t CurlDownloads::start(const DownloadRequest& request) {
  std::lock_guard<std::mutex> lock(mutex_);
  for (const auto& job : jobs_) {  // a double click is one download
    if (job->request.url == request.url && (job->item.state == DownloadState::Queued ||
                                            job->item.state == DownloadState::Running)) {
      return job->item.id;
    }
  }
  auto job = std::make_shared<Job>();
  job->owner = this;
  job->request = request;
  job->item.id = next_id_++;
  job->item.name = safe_file_name(request.suggested_name, request.url);
  jobs_.push_back(job);
  if (running_ < kParallel) {
    ++running_;
    workers_.emplace_back(&CurlDownloads::worker, this);
  }
  return job->item.id;
}

void CurlDownloads::cancel(std::uint64_t id) {
  std::lock_guard<std::mutex> lock(mutex_);
  for (const auto& job : jobs_) {
    if (job->item.id != id) continue;
    job->cancel = true;
    if (job->item.state == DownloadState::Queued) job->item.state = DownloadState::Cancelled;
  }
}

void CurlDownloads::clear_finished() {
  std::lock_guard<std::mutex> lock(mutex_);
  std::erase_if(jobs_, [](const auto& job) {
    return job->item.state != DownloadState::Queued && job->item.state != DownloadState::Running;
  });
}

std::vector<DownloadItem> CurlDownloads::items() const {
  std::lock_guard<std::mutex> lock(mutex_);
  std::vector<DownloadItem> out;
  for (const auto& job : jobs_) out.push_back(job->item);
  return out;
}

void CurlDownloads::worker() {
  for (;;) {
    std::shared_ptr<Job> job;
    {
      std::lock_guard<std::mutex> lock(mutex_);
      if (!stopping_) {
        for (const auto& candidate : jobs_) {
          if (candidate->item.state == DownloadState::Queued) {
            job = candidate;
            job->item.state = DownloadState::Running;
            break;
          }
        }
      }
      if (!job) {
        --running_;
        return;
      }
    }
    run(*job);
  }
}

std::size_t CurlDownloads::on_body(char* data, std::size_t size, std::size_t count, void* p) {
  auto* job = static_cast<Job*>(p);
  return std::fwrite(data, size, count, job->file) * size;
}

int CurlDownloads::on_progress(void* p, long long total, long long now, long long, long long) {
  auto* job = static_cast<Job*>(p);
  std::lock_guard<std::mutex> lock(job->owner->mutex_);
  if (now > 0) {
    job->item.received = job->offset + now;
    job->item.total = total > 0 ? job->offset + total : 0;
  }
  return job->cancel || job->owner->stopping_ ? 1 : 0;
}

void CurlDownloads::run(Job& job) {
  make_dirs(directory_);
  std::string path;
  {
    std::lock_guard<std::mutex> lock(mutex_);
    path = unique_path(directory_, job.item.name);
    job.item.name = path.substr(directory_.size() + 1);
    // Opened under the lock, so two workers cannot pick the same name.
    job.file = std::fopen((path + ".part").c_str(), "wb");
  }
  const std::string part = path + ".part";
  auto finish = [&](DownloadState state, const std::string& error) {
    std::lock_guard<std::mutex> lock(mutex_);
    job.item.state = state;
    job.item.error = error;
  };
  if (!job.file) {
    finish(DownloadState::Failed, std::string("open: ") + std::strerror(errno));
    return;
  }

  CURL* curl = curl_easy_init();
  if (!curl) {
    std::fclose(job.file);
    ::unlink(part.c_str());
    finish(DownloadState::Failed, "curl init");
    return;
  }
  curl_easy_setopt(curl, CURLOPT_URL, job.request.url.c_str());
#if LIBCURL_VERSION_NUM >= 0x075500
  curl_easy_setopt(curl, CURLOPT_PROTOCOLS_STR, "http,https");
  curl_easy_setopt(curl, CURLOPT_REDIR_PROTOCOLS_STR, "http,https");
#else
  curl_easy_setopt(curl, CURLOPT_PROTOCOLS, CURLPROTO_HTTP | CURLPROTO_HTTPS);
  curl_easy_setopt(curl, CURLOPT_REDIR_PROTOCOLS, CURLPROTO_HTTP | CURLPROTO_HTTPS);
#endif
  curl_easy_setopt(curl, CURLOPT_FOLLOWLOCATION, 1L);
  curl_easy_setopt(curl, CURLOPT_MAXREDIRS, 10L);
  curl_easy_setopt(curl, CURLOPT_FAILONERROR, 1L);
  curl_easy_setopt(curl, CURLOPT_NOSIGNAL, 1L);
  curl_easy_setopt(curl, CURLOPT_CONNECTTIMEOUT, 20L);
  curl_easy_setopt(curl, CURLOPT_LOW_SPEED_LIMIT, 1L);
  curl_easy_setopt(curl, CURLOPT_LOW_SPEED_TIME, 30L);
  curl_easy_setopt(curl, CURLOPT_BUFFERSIZE, 256L * 1024L);
  curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, &CurlDownloads::on_body);
  curl_easy_setopt(curl, CURLOPT_WRITEDATA, &job);
  curl_easy_setopt(curl, CURLOPT_NOPROGRESS, 0L);
  curl_easy_setopt(curl, CURLOPT_XFERINFODATA, &job);
  curl_easy_setopt(curl, CURLOPT_XFERINFOFUNCTION,
                   +[](void* p, curl_off_t total, curl_off_t now, curl_off_t, curl_off_t) -> int {
                     return CurlDownloads::on_progress(p, total, now, 0, 0);
                   });
  if (!job.request.user_agent.empty()) {
    curl_easy_setopt(curl, CURLOPT_USERAGENT, job.request.user_agent.c_str());
  }
  if (!job.request.referer.empty()) {
    curl_easy_setopt(curl, CURLOPT_REFERER, job.request.referer.c_str());
  }
  // CURLOPT_COOKIE is not sent to other hosts after a redirect.
  if (!job.request.cookies.empty()) {
    curl_easy_setopt(curl, CURLOPT_COOKIE, job.request.cookies.c_str());
  }
  if (!ca_bundle_.empty()) curl_easy_setopt(curl, CURLOPT_CAINFO, ca_bundle_.c_str());

  CURLcode rc = CURLE_OK;
  for (int attempt = 0; attempt < kAttempts; ++attempt) {
    std::fflush(job.file);
    std::fseek(job.file, 0, SEEK_END);
    job.offset = std::ftell(job.file);
    curl_easy_setopt(curl, CURLOPT_RESUME_FROM_LARGE, static_cast<curl_off_t>(job.offset));
    rc = curl_easy_perform(curl);
    if (rc == CURLE_RANGE_ERROR && !job.cancel && !stopping_) {
      // The server cannot resume: start over.
      std::fflush(job.file);
      if (::ftruncate(::fileno(job.file), 0) != 0) break;
      continue;
    }
    const bool dropped = rc == CURLE_PARTIAL_FILE || rc == CURLE_RECV_ERROR ||
                         rc == CURLE_OPERATION_TIMEDOUT || rc == CURLE_GOT_NOTHING;
    if (!dropped || job.cancel || stopping_) break;
    std::this_thread::sleep_for(std::chrono::milliseconds(500));
  }
  curl_easy_cleanup(curl);
  const bool written = std::fclose(job.file) == 0;
  job.file = nullptr;

  if (rc == CURLE_OK && written && ::rename(part.c_str(), path.c_str()) == 0) {
    finish(DownloadState::Done, {});
    return;
  }
  ::unlink(part.c_str());
  if (job.cancel || stopping_) {
    finish(DownloadState::Cancelled, {});
  } else {
    finish(DownloadState::Failed, rc != CURLE_OK ? curl_easy_strerror(rc) : "write error");
  }
}

}  // namespace lumen
