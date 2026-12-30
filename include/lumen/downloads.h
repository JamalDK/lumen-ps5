// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <atomic>
#include <cstdint>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace lumen {

struct DownloadRequest {
  std::string url;
  std::string suggested_name;
  std::string referer;
  std::string user_agent;
  std::string cookies;  // "a=1; b=2", only for the page's own host
};

enum class DownloadState { Queued, Running, Done, Failed, Cancelled };

struct DownloadItem {
  std::uint64_t id = 0;
  std::string name;
  DownloadState state = DownloadState::Queued;
  std::int64_t received = 0;
  std::int64_t total = 0;  // 0 while unknown
  std::string error;
  int percent() const;  // 0..100, -1 while the size is unknown
};

// What the shell needs; tests use a fake.
class Downloads {
 public:
  virtual ~Downloads() = default;
  virtual std::uint64_t start(const DownloadRequest& request) = 0;
  virtual void cancel(std::uint64_t id) = 0;
  virtual void clear_finished() = 0;
  virtual std::vector<DownloadItem> items() const = 0;
};

// A safe file name: no path separators, control characters or leading dots,
// at most 180 bytes (cut on a UTF-8 boundary, extension kept).
std::string safe_file_name(const std::string& suggested, const std::string& url);
// dir/name, or dir/name (2).ext and so on when that already exists.
std::string unique_path(const std::string& dir, const std::string& name);

// Background downloads with libcurl: up to kParallel at a time, written to
// <name>.part and renamed when complete, resumed after a dropped connection.
class CurlDownloads final : public Downloads {
 public:
  static constexpr int kParallel = 2;
  static constexpr int kAttempts = 4;

  explicit CurlDownloads(std::string directory, std::string ca_bundle = {});
  ~CurlDownloads() override;  // stops and joins the workers

  std::uint64_t start(const DownloadRequest& request) override;
  void cancel(std::uint64_t id) override;
  void clear_finished() override;
  std::vector<DownloadItem> items() const override;

 private:
  struct Job;
  void worker();
  void run(Job& job);
  static std::size_t on_body(char* data, std::size_t size, std::size_t count, void* job);
  static int on_progress(void* job, long long total, long long now, long long, long long);

  std::string directory_;
  std::string ca_bundle_;
  mutable std::mutex mutex_;
  std::vector<std::shared_ptr<Job>> jobs_;
  std::vector<std::thread> workers_;
  int running_ = 0;
  std::uint64_t next_id_ = 1;
  std::atomic<bool> stopping_{false};
};

}  // namespace lumen
