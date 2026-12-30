#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Installs ps5-payload-sdk with its prebuilt libraries into /opt (needs sudo).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export PS5_SDK_VERSION=v0.41.1
export PS5_SDK_SHA256=e811bc2e4676c5bb7f80a8fe928d2985dce599996a5ca6b54da3e72699287887
[[ -d "${ROOT}/build/engine/.git" ]] || "${ROOT}/scripts/prepare.sh"
exec "${ROOT}/build/engine/scripts/ci/install-ps5-sdk.sh"
