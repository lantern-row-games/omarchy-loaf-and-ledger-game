// ---- The game: drawing, sound and input. The frame calls build once, reset for each round, update 120 times a
// second while playing, and draw on every picture. Rules belong in rules.js.
const DARK = PALETTE.mode === 'dark', clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick_ = n => Math.floor(random() * n), spot = i => i - (SIZE - 1) / 2;
let g = null, hero, gem;
function build() {
  buildGlow(0.5, 0.6);
  const tint = (color, k) => new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.background).lerp(new THREE.Color(color), k), roughness: 0.7 }), tiles = [tint(PALETTE.foreground, 0.22), tint(PALETTE.foreground, 0.34)], tile = new THREE.BoxGeometry(0.96, 0.2, 0.96);
  for (let i = 0; i < SIZE * SIZE; i++) { const m = new THREE.Mesh(tile, tiles[i % 2]); m.position.set(spot(i % SIZE), -0.1, spot(Math.floor(i / SIZE))); m.receiveShadow = true; scene.add(m); }
  hero = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 20), new THREE.MeshStandardMaterial({ color: PALETTE.accent, roughness: 0.35 }));
  gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshStandardMaterial({ color: PALETTE.yellow, emissive: PALETTE.yellow, emissiveIntensity: DARK ? 0.5 : 0.1, roughness: 0.2 }));
  for (const m of [hero, gem]) { m.castShadow = true; scene.add(m); }
}
function resized() { fitCamera(SIZE + 1, SIZE + 1, { tilt: 1, margin: 0.85 }); fitPixels(); }
function reset() { g = begin(pick_); score = 0; hero.position.set(spot(g.at.x), 0.36, spot(g.at.y)); describe(); tell(standing()); }
function herald(text, seconds = 1.6) { $('herald').textContent = text; $('herald').className = 'show'; clearTimeout(herald.timer); herald.timer = setTimeout(() => { $('herald').className = ''; }, seconds * 1000); }
const place_ = ({ x, y }) => `${x + 1}, ${y + 1}`, standing = () => say('stands', { at: place_(g.at), gem: place_(g.gem), n: Math.ceil(g.left) });
// The board as buttons, for screen readers.
function describe() { mirror(say('board'), Array.from({ length: SIZE * SIZE }, (_, i) => { const s = { x: i % SIZE, y: Math.floor(i / SIZE) }, is = o => o.x === s.x && o.y === s.y; return `${place_(s)}${is(g.at) ? `, ${say('you')}` : is(g.gem) ? `, ${say('gem')}` : ''}`; }), g.at.y * SIZE + g.at.x, () => {}); }
function go(dx, dy) {
  const what = move(g, dx, dy, pick_);
  if (what === 'wall') { sound(140, 0.08, 'triangle', 100, 0.12); urge(say('wall')); return; }
  if (what === 'gem') { sound(660, 0.12, 'triangle', 990, 0.16); shake = 0.15; score = g.score; tell(say('found', { gem: place_(g.gem) })); } else sound(320, 0.04, 'triangle', 340, 0.06);
  describe();
}
function update(dt) {
  if (wasPressed('info')) urge(standing());
  const dx = (wasPressed('right') ? 1 : 0) - (wasPressed('left') ? 1 : 0), dy = (wasPressed('down') ? 1 : 0) - (wasPressed('up') ? 1 : 0);
  if (dx || dy) go(dx, dx ? 0 : dy);
  if (wasClicked(0)) { const p = pickPlane(0); if (p) { const x = Math.round(p.x) - spot(g.at.x), z = Math.round(p.z) - spot(g.at.y); if (x || z) Math.abs(x) >= Math.abs(z) ? go(Math.sign(x), 0) : go(0, Math.sign(z)); } }
  if (pass(g, dt)) endRound(true, { title: say('timeUp'), detail: say('result', { n: g.score }) });
}
function draw(dt) {
  put_('left', say('seconds', { n: Math.ceil(g.left) })); put_('tip', state === 'playing' ? say('tip') : '');
  document.body.classList.toggle('playing', state === 'playing');
  const near = (from, to) => calm() ? to : THREE.MathUtils.damp(from, to, 18, dt);
  hero.position.set(near(hero.position.x, spot(g.at.x)), 0.36, near(hero.position.z, spot(g.at.y)));
  gem.position.set(spot(g.gem.x), 0.45, spot(g.gem.y)); if (!calm()) gem.rotation.y += dt * 2;
}
