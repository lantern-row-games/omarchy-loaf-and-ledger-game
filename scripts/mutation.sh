#!/usr/bin/env bash
# Mutation testing of the rules: see scripts/mutation.mjs. Fails if any change goes unnoticed.
#
# StrykerJS is installed from scripts/mutation-deps/package-lock.json into a temporary folder, and only
# copies of the project are changed, so nothing is added to this folder. Needs Node 24 or newer, and npm.
# Set STRYKER_DIR to a folder that already has it installed to skip that step, and JOBS to how many to run at once.
# Give it names such as src/city.js to try only those.
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/game-mutation.XXXXXX")
trap 'rm -rf "$work"' EXIT

if [[ -z ${STRYKER_DIR:-} ]]; then
  cp "$here"/scripts/mutation-deps/package*.json "$work/"
  (cd "$work" && npm ci --no-audit --no-fund --loglevel=error)
fi
TMPDIR=$work node "$here/scripts/mutation.mjs" "${STRYKER_DIR:-$work}" ${JOBS:-$(( $(nproc) / 2 ))} "$@"
