#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Creates the engine tree: the pinned ProsperoWeb commit, patches/*.patch and
# this project's src/, include/, ui/ and assets/ on top.
#   scripts/prepare.sh [engine-dir]        (default: build/engine)
# Run again after an edit: it re-copies only what changed.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENGINE="${1:-${ROOT}/build/engine}"
URL="${ENGINE_URL:-https://github.com/kvaps/ProsperoWeb.git}"
COMMIT="$(cat "${ROOT}/ENGINE_COMMIT")"
STAMP="${ENGINE}/.lumen-patches"

log() { printf '[prepare] %s\n' "$*"; }

if [[ ! -d "${ENGINE}/.git" ]]; then
    log "fetching the engine at ${COMMIT:0:12}"
    mkdir -p "${ENGINE}"
    git -C "${ENGINE}" init -q
    git -C "${ENGINE}" remote add origin "${URL}"
    git -C "${ENGINE}" fetch -q --depth 1 origin "${COMMIT}"
    git -C "${ENGINE}" checkout -q --detach FETCH_HEAD
fi
[[ "$(git -C "${ENGINE}" rev-parse HEAD)" == "${COMMIT}" ]] \
    || { log "error: ${ENGINE} is not at ${COMMIT}; delete it and run again"; exit 1; }

want="$(cat "${ROOT}"/patches/*.patch "${ROOT}/scripts/prepare.sh" | sha256sum | cut -d' ' -f1)"
if [[ "$(cat "${STAMP}" 2>/dev/null || true)" != "${want}" ]]; then
    # Tracked files only: the WebKit checkout and build output are untracked.
    git -C "${ENGINE}" checkout -q -f -- .
    git -C "${ENGINE}" clean -fdq -- webkit-port/patches  # files a patch added
    for p in "${ROOT}"/patches/*.patch; do
        log "applying $(basename "${p}")"
        git -C "${ENGINE}" apply --whitespace=nowarn "${p}"
    done
    # Lumen's own identity: it installs beside ProsperoWeb and shares nothing.
    (cd "${ENGINE}" && grep -rlE '/data/prosperoweb|PRWB00001' src scripts/ps5 tests \
        | xargs sed -i -e 's#/data/prosperoweb/prosperoweb\.elf#/data/homebrew/Lumen/eboot.elf#g' \
                       -e 's#/data/prosperoweb#/data/lumen#g' -e 's#PRWB00001#LUMN00001#g')
    echo "${want}" > "${STAMP}"
fi

# sync <file> <target>: copy only on a change, so builds stay incremental.
sync() { mkdir -p "$(dirname "$2")"; cmp -s "$1" "$2" || cp -f -- "$1" "$2"; }

for f in "${ROOT}"/src/*; do sync "${f}" "${ENGINE}/src/lumen/$(basename "${f}")"; done
for f in "${ROOT}"/include/lumen/*; do sync "${f}" "${ENGINE}/src/lumen/include/lumen/$(basename "${f}")"; done
for f in "${ROOT}"/tests/*; do sync "${f}" "${ENGINE}/tests/lumen/$(basename "${f}")"; done
for f in "${ROOT}"/ui/*; do sync "${f}" "${ENGINE}/src/chrome-ui/$(basename "${f}")"; done
sync "${ROOT}/config.json" "${ENGINE}/src/chrome-ui/config.default.json"
sync "${ROOT}/assets/filters-mini.txt" "${ENGINE}/src/chrome-ui/filters-mini.txt"
sync "${ROOT}/assets/app.json" "${ENGINE}/assets/app.json"
sync "${ROOT}/assets/icon0.svg" "${ENGINE}/assets/icon0.svg"
sync "${ROOT}/assets/background.svg" "${ENGINE}/assets/background.svg"
for f in icon0 pic0 pic1; do sync "${ROOT}/assets/sce_sys/${f}.png" "${ENGINE}/assets/sce_sys/${f}.png"; done
log "ready: ${ENGINE}"
