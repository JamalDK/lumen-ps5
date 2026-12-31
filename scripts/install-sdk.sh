#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Installs ps5-payload-sdk with its prebuilt libraries into /opt (needs sudo).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK=/opt/ps5-payload-sdk
export PS5_SDK_VERSION=v0.41.1
export PS5_SDK_SHA256=e811bc2e4676c5bb7f80a8fe928d2985dce599996a5ca6b54da3e72699287887
[[ -d "${ROOT}/build/engine/.git" ]] || "${ROOT}/scripts/prepare.sh"
"${ROOT}/build/engine/scripts/ci/install-ps5-sdk.sh"

# The bundle's start-up code stops at firmware 13.60, and a payload refuses to
# start on one it does not know. This SDK commit covers up to 14.42; only its
# start-up object and header are taken, the prebuilt libraries stay.
CRT_COMMIT=ca939c8d983adfce23df9d58d803695452424e3b
WORK="$(mktemp -d)"
trap 'rm -rf -- "${WORK}"' EXIT
git -C "${WORK}" init -q
git -C "${WORK}" fetch -q --depth 1 https://github.com/ps5-payload-dev/sdk.git "${CRT_COMMIT}"
git -C "${WORK}" checkout -q --detach FETCH_HEAD
make -C "${WORK}/crt" crt1.o
# To a file: with pipefail, "grep -q" closing the pipe early would look like a failure.
llvm-objdump-18 -d "${WORK}/crt/crt1.o" > "${WORK}/crt1.s"
grep -q 0x14420000 "${WORK}/crt1.s" \
    || { echo "[install-sdk] error: the start-up code has no 14.42 support"; exit 1; }
as_root() { if [[ $(id -u) == 0 ]]; then "$@"; else sudo "$@"; fi; }
as_root install -m 644 "${WORK}/crt/crt1.o" "${SDK}/target/lib/crt1.o"
as_root install -m 644 "${WORK}/include/ps5/kernel.h" "${SDK}/target/include/ps5/kernel.h"
echo "[install-sdk] firmware support: up to 14.42"
