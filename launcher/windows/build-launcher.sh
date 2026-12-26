#!/bin/bash
# Builds Alchemy-Launcher-Windows.zip (the target computer needs Node.js 22 or later).
#
#   bash launcher/windows/build-launcher.sh [output folder]
#
# The injector files are shared with the macOS launcher (launcher/macos/), the script comes from userscript/.
# installer-windows.ps1 must stay in UTF-8 with BOM and "Lancer Alchemy.vbs" in UTF-16: Windows reads them as ANSI otherwise.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
OUT="$(mkdir -p "${1:-$HERE/dist}" && cd "${1:-$HERE/dist}" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
PKG="$TMP/Alchemy Launcher"
mkdir "$PKG"
cp "$HERE/launcher.mjs" "$HERE/flow.mjs" "$HERE/platform.mjs" "$HERE/installer-windows.ps1" "$HERE/Lancer Alchemy.vbs" "$HERE/a-translator.ico" "$PKG/"
for f in inject cdp cdp-pipe retry update; do cp "$REPO/launcher/macos/$f.mjs" "$PKG/"; done
cp "$REPO/userscript/a-translator.user.js" "$PKG/"
awk '{ sub(/\r$/, ""); printf "%s\r\n", $0 }' "$HERE/README.txt" > "$TMP/body"
{ printf '\xef\xbb\xbf'; cat "$TMP/body"; } > "$PKG/README.txt"
rm -f "$OUT/Alchemy-Launcher-Windows.zip"
( cd "$TMP" && zip -q -r -X "$OUT/Alchemy-Launcher-Windows.zip" "Alchemy Launcher" )
echo "$OUT/Alchemy-Launcher-Windows.zip"
