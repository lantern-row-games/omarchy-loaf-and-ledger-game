// ---- Glow, music and slow motion -----------------------------------------------------------------
let composer = null;
let slow = 0;
function buildGlow(strength = 0.42, threshold = 0.72) {
  // dark themes only: in a light one bloom washes everything out
  if (!DARK) return;
  composer = new THREE.EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }),
  );
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), strength, 0.5, threshold);
  const size = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => size(w / 2, h / 2); // soft anyway, so half the size
  composer.addPass(new THREE.RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new THREE.OutputPass());
}

function fitPixels() {
  // a big window on a dense screen draws at a little less than full density
  const ratio = sharpness * Math.min(devicePixelRatio, 2, Math.max(0.75, Math.sqrt(4.2e6 / (innerWidth * innerHeight))));
  renderer.setPixelRatio(ratio);
  composer?.setPixelRatio(ratio);
  composer?.setSize(innerWidth, innerHeight);
}

const shadows = moving => {
  renderer.shadowMap.autoUpdate = false;
  if (moving) renderer.shadowMap.needsUpdate = true;
};

// A quiet score made as it plays: a drone, a plucked harp wandering a mode, a drum when things are tense.
const score_ = { bus: null, next: 0, beat: 0, at: 4 };
function pluck(t, freq, length, volume, type = 'triangle') {
  const o = _audio.createOscillator();
  const v = _audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(volume, t + 0.012);
  if (type === 'sine') v.gain.linearRampToValueAtTime(0, t + length);
  else v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(v).connect(score_.bus);
  o.start(t);
  o.stop(t + length);
}

function music(root, mode, tense, on) {
  if (!_audio || _audio.state !== 'running') return;
  if (!score_.bus) {
    const bus = (score_.bus = _audio.createGain());
    const echo = _audio.createDelay(1);
    const back = _audio.createGain();
    echo.delayTime.value = 0.42;
    back.gain.value = 0.34;
    bus.gain.value = 0;
    bus.connect(speakers());
    bus.connect(echo);
    echo.connect(back).connect(echo);
    back.connect(speakers());
  }
  const loud = _muted || !on ? 0 : 1;
  if (loud !== score_.loud) {
    score_.loud = loud;
    score_.bus.gain.cancelScheduledValues(0);
    score_.bus.gain.setTargetAtTime(loud, _audio.currentTime, 0.25);
  } // only on a change: a fade restarted every frame never rises
  if (!loud) {
    score_.next = 0;
    return;
  }
  const now = _audio.currentTime;
  const pulse = tense ? 0.29 : 0.4;
  if (score_.next < now) score_.next = now + 0.05;
  while (score_.next < now + 0.15) {
    const t = score_.next;
    const b = score_.beat++;
    const note = k => root * 2 ** (Math.floor(k / mode.length) + mode[((k % mode.length) + mode.length) % mode.length] / 12);
    const low = [0, 0, 3, 4][(b >> 4) % 4];
    if (b % 16 === 0) {
      pluck(t, note(low) / 2, pulse * 17, 0.1, 'sine');
      pluck(t, note(low + 4) / 2, pulse * 17, 0.045, 'sine');
    }
    if (Math.random() < (b % 4 === 0 ? 0.85 : b % 2 ? 0.22 : 0.5)) {
      score_.at = clamp(score_.at + Math.round((Math.random() - 0.5) * 5), 0, 11);
      pluck(t, note(score_.at + (b % 16 === 0 ? 0 : low % 2)), 1.3, 0.055);
    }
    if (tense && (b % 8) % 3 === 0) {
      const o = _audio.createOscillator();
      const v = _audio.createGain();
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.16);
      v.gain.setValueAtTime(0.16, t);
      v.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(v).connect(score_.bus);
      o.start(t);
      o.stop(t + 0.2);
    }
    score_.next += pulse;
  }
}

// Draw many still parts as few: everything under a group that shares a material becomes one mesh.
function fuse(group, keep = new Set()) {
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert();
  const sorts = new Map();
  const gone = [];
  (function walk(o) {
    for (const c of o.children) {
      if (keep.has(c)) continue;
      if (c.isMesh && !c.isInstancedMesh && c.visible) {
        const key = `${c.material.uuid}${c.castShadow}`;
        if (!sorts.has(key)) sorts.set(key, []);
        sorts.get(key).push(c);
        gone.push(c);
      }
      walk(c);
    }
  })(group);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const nm = new THREE.Matrix3();
  const made = [];
  for (const meshes of sorts.values()) {
    const total = meshes.reduce((sum, c) => sum + (c.geometry.index ?? c.geometry.attributes.position).count, 0);
    const at_ = new Float32Array(total * 3);
    const up = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    let k = 0;
    for (const c of meshes) {
      const { position, normal, uv: tex } = c.geometry.attributes;
      const index = c.geometry.index;
      const count = (index ?? position).count;
      m.multiplyMatrices(home, c.matrixWorld);
      nm.getNormalMatrix(m);
      const flip = m.determinant() < 0;
      for (let i = 0; i < count; i++) {
        const j = flip ? i - (i % 3) + 2 - (i % 3) : i;
        const a = index ? index.getX(j) : j;
        v.fromBufferAttribute(position, a)
          .applyMatrix4(m)
          .toArray(at_, k * 3);
        n.fromBufferAttribute(normal, a)
          .applyMatrix3(nm)
          .normalize()
          .toArray(up, k * 3);
        if (tex) {
          uv[k * 2] = tex.getX(a);
          uv[k * 2 + 1] = tex.getY(a);
        }
        k++;
      }
    }
    const e = new THREE.BufferGeometry();
    e.setAttribute('position', new THREE.BufferAttribute(at_, 3));
    e.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    e.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const mesh = new THREE.Mesh(e, meshes[0].material);
    mesh.castShadow = meshes[0].castShadow;
    mesh.receiveShadow = true;
    mesh.userData.fused = true;
    made.push(mesh);
  }
  for (const c of gone) c.removeFromParent();
  group.add(...made);
  return group;
}

const scrap = group => {
  scene.remove(group);
  group.traverse(o => {
    if (o.userData.fused) o.geometry.dispose();
  });
};
