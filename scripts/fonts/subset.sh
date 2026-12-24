#!/usr/bin/env bash
# The store's fonts, cut to the letters its pages use (2026-12-24, store-speed thread): a first visit on a weak phone line downloaded 10 font files,
# about 360 KB, alongside the app's code. Run from the repository root with fonttools and brotli installed (pip), then prove the result:
#   bash scripts/fonts/subset.sh <full-fonts-dir>     (writes client/public/fonts/*.woff2)
#   python3 -I scripts/fonts/check_subset.py <full-fonts-dir> client/public/fonts
# The ranges here are the unicode-range of each face in client/src/index.css, client/src/components/store/liveShift.css and
# client/src/pages/zeroDataEntryLive.css: a letter outside a file's range is drawn by the next face in the stack, never as an empty box.
# Noto Nastaliq Urdu is left whole: cut, it drew text with the left-to-right mark (U+200E) differently, and it loads only on Urdu pages.
set -euo pipefail
src="$1"; out="client/public/fonts"
ARABIC="U+0600-06FF,U+200C-200F,U+2010-2011,U+25CC"
LATIN="U+0020-007E,U+00A0-00FF,U+2010-2027,U+2030-203A,U+2044,U+20AC,U+2122,U+2190-2194,U+2212,U+2215,U+FEFF,U+FFFD"
cut() { python3 -m fontTools.subset "$src/$1" --unicodes="$2" --layout-features='*' --flavor=woff2 --output-file="$out/$1"; }
for weight in 400 600 700; do
  cut "ibm-plex-sans-arabic-arabic-$weight-normal.woff2" "$ARABIC"
  cut "inter-latin-$weight-normal.woff2" "$LATIN"
done
cut alexandria-arabic-variable.woff2 "$ARABIC"
cut alexandria-latin-variable.woff2 "$LATIN"
