#!/usr/bin/env bash
# Plays the game in a headless browser: each script in test-browser/ runs in the page, in order, and
# says whether it went well. The page is reloaded in between, so saved games are tested too.
# Give it the names of scripts to run only those. Needs playwright-cli, which comes with Omarchy.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
export PLAYWRIGHT_MCP_ALLOW_UNRESTRICTED_FILE_ACCESS=1
# With a graphics card the pages are drawn many times faster. SOFT=1 draws without it, as on a computer that has none.
[[ -n ${SOFT:-} || -n ${PLAYWRIGHT_MCP_CONFIG:-} || ! -e /dev/dri/renderD128 ]] || export PLAYWRIGHT_MCP_CONFIG=$PWD/scripts/browser-gpu.json
name=$(basename "$PWD"); work=$(mktemp -d); page="file://$PWD/scratch.html#flat"
node scripts/build.mjs --scratch
p() { (cd "$work" && playwright-cli -s="$name-test" "$@"); }
trap 'p close >/dev/null 2>&1 || true; rm -rf "$work" scratch.html' EXIT
p open "$page" >/dev/null; p resize 640 360 >/dev/null
status=0
for script in ${@:-test-browser/*.js}; do for (( turn = $(grep -oP 'repeat \K[0-9]+' "$script" || echo 1); turn > 0; turn-- )); do
  # THRIFT=8 is for a computer without a graphics card. It draws only every eighth picture, and since the game's clock falls
  # behind when pictures come slowly, a script that waits 100 ms also waits for the pictures a game needs in that time.
  code=$(cat "$script"); [[ -z ${THRIFT:-} ]] || code="async () => { let n = 0; const next = () => { n++; requestAnimationFrame(next); }, gl = WebGL2RenderingContext.prototype; next(); for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const draw = gl[name]; gl[name] = function (...all) { if (n % $THRIFT === 0) draw.apply(this, all); }; }
const later = (go, ms = 0) => { const from = n, began = performance.now(), look = () => { const gone = performance.now() - began; if (n - from > ms / 50 || gone > ms + 5000) go(); else setTimeout(look, 5); }; setTimeout(look, ms); };
return (setTimeout => (
$code
)())(later); }"
  result=$(p eval "$code" | sed -n 2p | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const r=JSON.parse(JSON.parse(s));console.log(r.ok?"ok  ":"FAIL",JSON.stringify(r))}catch{console.log("FAIL no answer:",s)}})') || true
  echo "$(basename "$script" .js): $result"
  [[ $result == ok* ]] || { p console error; status=1; }
  p reload >/dev/null
done; done
p console error | grep -q 'Errors: 0' || { p console error; status=1; }
exit $status
