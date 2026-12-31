#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds the console files into dist/. Called by the "eboot" target.
#   scripts/build-ps5.sh [engine-dir]
# LUMEN_STAGE=webkit stops after WebKit (CI saves its cache there).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENGINE="${1:-${ROOT}/build/engine}"
DIST="${ROOT}/dist"
export PS5_PAYLOAD_SDK="${PS5_PAYLOAD_SDK:-/opt/ps5-payload-sdk}"
export JOBS="${JOBS:-$(nproc)}"
# EasyList and friends change daily, so their pinned checksums go stale.
export ADDONS_ALLOW_UNPINNED="${ADDONS_ALLOW_UNPINNED:-1}"

log() { printf '[build-ps5] %s\n' "$*"; }
[[ -x "${PS5_PAYLOAD_SDK}/bin/prospero-clang" ]] || { log "error: no SDK at ${PS5_PAYLOAD_SDK}; run scripts/install-sdk.sh"; exit 1; }
cd "${ENGINE}"

log "1/5 libraries";  [[ -f third_party/ps5-prefix/.done ]] || scripts/ps5/build-deps.sh
log "2/5 WebKit (hours the first time)"
scripts/ps5/fetch-webkit.sh
scripts/ps5/build-webkit.sh all
[[ "${LUMEN_STAGE:-all}" != webkit ]] || exit 0

log "3/5 browser"
cmake -S . -B build-ps5 -DCMAKE_TOOLCHAIN_FILE="${PS5_PAYLOAD_SDK}/toolchain/prospero.cmake" \
    -DPROSPEROWEB_FRONTEND=ps5 -DPROSPEROWEB_BUILD_TESTS=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build-ps5 -j "${JOBS}" --target prosperoweb prosperoweb_native prosperoweb_broker

# A payload whose start-up code does not know the firmware never starts.
llvm-objdump-18 -d build-ps5/src/frontend/ps5/prosperoweb-broker.elf > build-ps5/broker.s
grep -q 0x14420000 build-ps5/broker.s || { log "error: no firmware 14.42 support; run scripts/install-sdk.sh"; exit 1; }

log "4/5 package"
scripts/ps5/package.sh
mkdir -p build-dist/assets
rsvg-convert -w 3840 -h 2160 assets/background.svg \
    | convert png:- -alpha off -strip PNG24:build-dist/assets/background-3840x2160.png
NATIVE_ALLOW_STUB=0 scripts/ps5/native/make-title.sh

log "5/5 dist/"
rm -rf -- "${DIST}"
mkdir -p "${DIST}/homebrew"
cp -a build-dist/native/LUMN00001 "${DIST}/homebrew/LUMN00001"   # home screen title: eboot.bin
chmod 755 "${DIST}/homebrew/LUMN00001/eboot.bin"
cp -a dist/homebrew/Lumen "${DIST}/homebrew/Lumen"               # websrv tile: eboot.elf
cp -a dist/prosperoweb "${DIST}/lumen"                           # its runtime files
mv -- "${DIST}/lumen/prosperoweb.elf" "${DIST}/homebrew/Lumen/eboot.elf"
rm -f -- "${DIST}/lumen/README-install.txt" "${DIST}/lumen/config.json.sample"
# Zips keep the execute bit eboot.bin needs; unpack them in /data/homebrew and /data.
(cd "${DIST}/homebrew" && zip -qr "${DIST}/Lumen-title.zip" LUMN00001)
(cd "${DIST}" && zip -qr "${DIST}/Lumen-websrv.zip" homebrew/Lumen lumen)
ls -l "${DIST}"/*.zip "${DIST}/homebrew/LUMN00001/eboot.bin" "${DIST}/homebrew/Lumen/eboot.elf"
