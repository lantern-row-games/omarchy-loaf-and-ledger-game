#!/usr/bin/env bash
# Makes sounds.html, records every sound in a headless browser and prints what was measured. Fails if one clips or is silent.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
export PLAYWRIGHT_MCP_ALLOW_UNRESTRICTED_FILE_ACCESS=1
node measure/page.mjs
name=$(basename "$PWD"); work=$(mktemp -d); page="file://$PWD/sounds.html"
p() { (cd "$work" && playwright-cli -s="$name-sounds" "$@"); }
trap 'p close >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
p open "$page" >/dev/null
p eval "async () => { for (let i = 0; i < 900 && !window.SOUNDS; i++) await new Promise(r => setTimeout(r, 100)); return JSON.stringify(window.SOUNDS ?? null); }" | sed -n 2p |
  node -e 'let s = ""; process.stdin.on("data", d => (s += d)).on("end", () => {
    const list = JSON.parse(JSON.parse(s));
    if (!list) throw Error("the page gave no answer");
    console.table(list);
    process.exit(list.some(one => one.clipped || one.peak < 0.001) ? 1 : 0);
  });' || { p console error; exit 1; }
