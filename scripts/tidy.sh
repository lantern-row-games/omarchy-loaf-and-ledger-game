#!/usr/bin/env bash
# Tidies all scripts of the game, or the files given. CHECK=1 only says which aren't tidy. The first time it installs Prettier and Acorn
# outside the project, in ~/.cache/game-vibes-tidy (or the folder named by TIDY_DIR).
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
deps=${TIDY_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/game-vibes-tidy}
mkdir -p "$deps"
(
  flock 9 # several games may be tidied at once
  cmp -s scripts/tidy-deps/package-lock.json "$deps/installed" && exit
  cp scripts/tidy-deps/package*.json "$deps/"
  (cd "$deps" && npm ci --no-audit --no-fund --loglevel=error >&2)
  cp scripts/tidy-deps/package-lock.json "$deps/installed"
) 9>"$deps/lock"
[[ $# -gt 0 ]] || mapfile -t files < <(find src test testlib measure test-browser scripts -name node_modules -prune -o \( -name '*.js' -o -name '*.mjs' \) -print 2>/dev/null | sort)
node scripts/tidy.mjs "$deps" "${@:-${files[@]}}"
