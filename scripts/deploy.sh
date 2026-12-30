#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Copies dist/ to the console over FTP.
#   scripts/deploy.sh PS5_IP [title|websrv] [ftp-port]     (default: title, 2121)
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IP="${1:?usage: deploy.sh PS5_IP [title|websrv] [ftp-port]}"
KIND="${2:-title}"
PORT="${3:-2121}"
command -v lftp >/dev/null || { echo "lftp is required (apt-get install lftp)"; exit 1; }
case "${KIND}" in
    title)  jobs="mirror -R ${ROOT}/dist/homebrew/LUMN00001 /data/homebrew/LUMN00001; chmod 755 /data/homebrew/LUMN00001/eboot.bin" ;;
    websrv) jobs="mirror -R ${ROOT}/dist/lumen /data/lumen; mirror -R ${ROOT}/dist/homebrew/Lumen /data/homebrew/Lumen" ;;
    *) echo "unknown kind: ${KIND}"; exit 1 ;;
esac
lftp -p "${PORT}" "${IP}" -e "set cmd:fail-exit yes; set net:max-retries 2; ${jobs}; quit"
