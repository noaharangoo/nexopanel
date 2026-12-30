import * as T from "three";

/** Escena nocturna hecha por código: no descarga modelos ni texturas. */
export type Scene3D = { setProgress(p: number): void; setLit(lit: boolean[]): void; setPaused(on: boolean): void; onLabels(cb: (at: { x: number; y: number; show: boolean }[]) => void): void; dispose(): void };

const WARM = 0xffb573;
const CABINS = [
  { x: -8.5, z: 7, turn: 0.62, size: 0.86 },
  { x: 9, z: -3, turn: -0.62, size: 1 },
  { x: -10, z: -15, turn: 0.5, size: 1 },
  { x: 10, z: -27, turn: -0.42, size: 1.24 },
];
const FIRE = { x: 4.6, z: 8.6 };
const river = (z: number) => Math.sin(z * 0.085) * 2.4 + Math.sin(z * 0.19 + 1) * 0.7;

function rng(seed: number) {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const bumps = (x: number, z: number) => Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17) * 0.5 + Math.sin(x * 0.53 + z * 0.41) * 0.18 + Math.sin(x * 1.3 - z * 0.9) * 0.06;

function rawHeight(x: number, z: number) {
  const d = Math.abs(x - river(z));
  const side = smooth(13, 46, d);
  return bumps(x, z) * smooth(3, 9, d) + side * (9 + Math.sin(z * 0.09 + x * 0.05) * 4) - (1 - smooth(1.6, 3.8, d)) * 1.15;
}
function height(x: number, z: number) {
  let h = rawHeight(x, z);
  for (const s of [...CABINS.map((c) => ({ ...c, r: 5.2 })), { ...FIRE, r: 2.4 }]) {
    const k = 1 - smooth(s.r, s.r + 3, Math.hypot(x - s.x, z - s.z));
    if (k > 0) h += (0.25 - h) * k;
  }
  return h;
}

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, color = true) {
  const el = document.createElement("canvas"); el.width = w; el.height = h;
  draw(el.getContext("2d")!);
  const t = new T.CanvasTexture(el);
  if (color) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const softDot = () => paint(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.45)"); g.addColorStop(0.6, "rgba(255,255,255,.09)"); g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
});

const planks = (r: () => number, base: [number, number, number], n: number) => {
  const t = paint(256, 256, (c) => {
    const s = 256 / n;
    for (let i = 0; i < n; i++) {
      const k = 0.78 + r() * 0.4;
      c.fillStyle = `rgb(${base.map((v) => Math.round(v * k)).join(",")})`; c.fillRect(0, i * s, 256, s);
      for (let j = 0; j < 26; j++) { c.fillStyle = `rgba(20,8,2,${r() * 0.16})`; c.fillRect(r() * 256, i * s + r() * s, 30 + r() * 120, 1); }
      c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(0, i * s, 256, 1.6);
    }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
};

/** Lo que se ve por el ventanal: entrepiso, lámpara, sillones y hogar. */
const interior = () => paint(512, 512, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#8a4312"); g.addColorStop(0.45, "#e88b35"); g.addColorStop(0.8, "#ffc271"); g.addColorStop(1, "#a75a20");
  c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  c.strokeStyle = "rgba(70,28,6,.35)"; c.lineWidth = 2;
  for (let x = 0; x < 512; x += 22) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke(); }
  c.fillStyle = "#4d2208"; c.fillRect(0, 226, 512, 15);
  c.strokeStyle = "#4d2208"; c.lineWidth = 4;
  for (let x = 150; x < 370; x += 18) { c.beginPath(); c.moveTo(x, 188); c.lineTo(x, 228); c.stroke(); }
  c.fillRect(146, 184, 226, 6);
  for (const [x, y, s] of [[256, 306, 110], [120, 384, 80], [404, 396, 70]]) {
    const l = c.createRadialGradient(x, y, 0, x, y, s); l.addColorStop(0, "rgba(255,250,225,1)"); l.addColorStop(0.3, "rgba(255,226,160,.75)"); l.addColorStop(1, "rgba(255,200,110,0)");
    c.fillStyle = l; c.fillRect(x - s, y - s, s * 2, s * 2);
  }
  c.strokeStyle = "#3a1905"; c.lineWidth = 3; c.beginPath(); c.moveTo(256, 240); c.lineTo(256, 292); c.stroke();
  c.fillStyle = "#3a1905"; c.beginPath(); c.moveTo(232, 306); c.lineTo(246, 288); c.lineTo(266, 288); c.lineTo(280, 306); c.fill();
  c.fillStyle = "rgba(66,28,9,.88)";
  c.beginPath(); c.roundRect(60, 430, 150, 62, 14); c.fill(); c.beginPath(); c.roundRect(52, 452, 24, 46, 8); c.fill(); c.beginPath(); c.roundRect(196, 452, 24, 46, 8); c.fill();
  c.beginPath(); c.roundRect(330, 446, 96, 9, 4); c.fill(); c.fillRect(344, 454, 7, 44); c.fillRect(406, 454, 7, 44);
  c.fillRect(116, 392, 7, 42); c.beginPath(); c.moveTo(100, 394); c.lineTo(108, 372); c.lineTo(131, 372); c.lineTo(139, 394); c.fill();
});

const ripples = () => {
  const N = 256, h = new Float32Array(N * N), r = rng(9);
  const waves = Array.from({ length: 22 }, () => [Math.round((r() - 0.5) * 18), Math.round(3 + r() * 16), r() * 6.28, 0.3 + r()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [a, b, p, w] of waves) h[y * N + x] += Math.sin(((a * x + b * y) / N) * 6.2832 + p) * w;
  const t = paint(N, N, (c) => {
    const im = c.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      const l = Math.hypot(dx, dy, 3), i = (y * N + x) * 4;
      im.data[i] = (-dx / l) * 127 + 128; im.data[i + 1] = (-dy / l) * 127 + 128; im.data[i + 2] = (3 / l) * 127 + 128; im.data[i + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  }, false);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
};

function merged(parts: T.BufferGeometry[]) {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new T.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["color", 3]] as const) {
    const data = new Float32Array(flat.reduce((n, g) => n + g.attributes.position.count * size, 0));
    let o = 0;
    for (const g of flat) { data.set(g.attributes[name].array as Float32Array, o); o += g.attributes.position.count * size; }
    out.setAttribute(name, new T.BufferAttribute(data, size));
  }
  return out;
}

function pine(r: () => number) {
  const tint = (g: T.BufferGeometry, f: (y: number, rim: number) => T.Color) => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = f(p.getY(i), Math.hypot(p.getX(i), p.getZ(i))); c.set([k.r, k.g, k.b], i * 3); }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  };
  const parts = [tint(new T.CylinderGeometry(0.07, 0.13, 1.5, 5).translate(0, 0.6, 0), () => new T.Color(0x2a1b12))];
  for (let i = 0; i < 7; i++) {
    const k = i / 7, rad = 1.25 * (1 - k * 0.86), g = new T.ConeGeometry(rad, 1.25 - k * 0.35, 11, 1, true).toNonIndexed();
    const p = g.attributes.position, seen = new Map<string, number>();
    for (let v = 0; v < p.count; v++) {
      if (p.getY(v) > 0) continue;
      const key = p.getX(v).toFixed(2) + p.getZ(v).toFixed(2); if (!seen.has(key)) seen.set(key, r());
      const j = seen.get(key)!; p.setXYZ(v, p.getX(v) * (0.72 + j * 0.5), p.getY(v) - j * 0.28, p.getZ(v) * (0.72 + j * 0.5));
    }
    g.computeVertexNormals(); g.translate(0, 1.25 + i * 0.6, 0);
    parts.push(tint(g, (_, rim) => new T.Color(0x0f2a20).lerp(new T.Color(0x3b6349), Math.min(1, rim / 1.3) * 0.9)));
  }
  return merged(parts);
}

export function createScene(canvas: HTMLCanvasElement, still: boolean): Scene3D {
  const phone = Math.min(window.innerWidth, window.innerHeight) < 620;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  let ratio = Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 1.6);
  const r = rng(41), scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, 0.1, 420);
  const fog = new T.FogExp2(0x182c40, 0.0128); scene.fog = fog;
  const dot = softDot();

  // Cielo, luna, estrellas y sierras.
  const sky = new T.Mesh(new T.SphereGeometry(300, 32, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `varying vec3 d; void main(){ float h = max(d.y, 0.); vec3 top = vec3(.006,.014,.036), mid = vec3(.022,.062,.12), low = vec3(.12,.19,.26), ember = vec3(.52,.23,.11);
      vec3 c = mix(low, mid, smoothstep(0.,.2,h)); c = mix(c, top, smoothstep(.14,.62,h)); c += ember * exp(-h*15.) * smoothstep(.1,1.,-d.z) * .75; gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);
  const pm = new T.PMREMGenerator(renderer), envScene = new T.Scene(); envScene.add(sky.clone());
  const env = pm.fromScene(envScene, 0, 0.1, 500); scene.environment = env.texture; scene.environmentIntensity = 1.1; pm.dispose();

  const nStars = phone ? 1500 : 3000, sp = new Float32Array(nStars * 3), sc = new Float32Array(nStars * 3);
  for (let i = 0; i < nStars; i++) {
    const a = r() * 6.283, y = 0.06 + r() * 0.94, q = Math.sqrt(1 - y * y), b = Math.pow(r(), 2.4) * 2.4 + 0.3, w = r();
    sp.set([Math.cos(a) * q * 280, y * 280, Math.sin(a) * q * 280], i * 3); sc.set([b * (0.8 + w * 0.2), b * 0.9, b * (1.15 - w * 0.3)], i * 3);
  }
  const starGeo = new T.BufferGeometry(); starGeo.setAttribute("position", new T.BufferAttribute(sp, 3)); starGeo.setAttribute("color", new T.BufferAttribute(sc, 3));
  const stars = new T.Points(starGeo, new T.PointsMaterial({ size: 3.4 * ratio, sizeAttenuation: false, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
  scene.add(stars);

  const sprite = (color: number, size: number, opacity: number) => { const s = new T.Sprite(new T.SpriteMaterial({ map: dot, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, fog: false })); s.scale.setScalar(size); return s; };
  const moonAt = new T.Vector3(6, 50, -205);
  const halo = sprite(0x9fc0ee, 88, 0.3); halo.position.copy(moonAt); scene.add(halo);
  const moon = new T.Mesh(new T.CircleGeometry(5.4, 40), new T.MeshBasicMaterial({ color: 0xf4f1e6, fog: false })); moon.position.copy(moonAt).multiplyScalar(0.97); moon.lookAt(0, 5, 20); scene.add(moon);

  [[-95, 30, 0x142636, 5], [-135, 45, 0x203648, 11], [-185, 62, 0x33495a, 17]].forEach(([z, tall, color, seed]) => {
    const s = new T.Shape(); s.moveTo(-320, -20);
    for (let x = -320; x <= 320; x += 4) s.lineTo(x, tall * (0.42 + 0.27 * Math.sin(x * 0.021 + seed) + 0.17 * Math.sin(x * 0.049 + seed * 2) + 0.07 * Math.sin(x * 0.14 + seed) + 0.035 * Math.sin(x * 0.37)));
    s.lineTo(320, -20);
    const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color, fog: false })); m.position.z = z; scene.add(m);
  });

  scene.add(new T.HemisphereLight(0x7fa6d6, 0x16241d, 0.95));
  const sun = new T.DirectionalLight(0xa9c8ff, 2.1); sun.position.set(-26, 40, -34); sun.target.position.set(0, 0, -8);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 42, bottom: -34, near: 4, far: 120 }); scene.add(sun, sun.target);

  // Terreno.
  const seg = phone ? 130 : 190, land = new T.PlaneGeometry(190, 190, seg, seg).rotateX(-Math.PI / 2).translate(0, 0, -28);
  const lp = land.attributes.position, lc = new Float32Array(lp.count * 3), g1 = new T.Color(0x2c4a30), g2 = new T.Color(0x47603a), mud = new T.Color(0x4a4337), tmp = new T.Color();
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), z = lp.getZ(i); lp.setY(i, height(x, z));
    const d = Math.abs(x - river(z)); tmp.copy(g1).lerp(g2, 0.5 + 0.5 * Math.sin(x * 0.7 + Math.sin(z * 0.6) * 2)).lerp(mud, 1 - smooth(2.4, 5, d)).multiplyScalar(0.8 + r() * 0.3); lc.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  land.setAttribute("color", new T.BufferAttribute(lc, 3)); land.computeVertexNormals();
  const ground = new T.Mesh(land, new T.MeshLambertMaterial({ vertexColors: true })); ground.receiveShadow = true; scene.add(ground);

  // Arroyo: el reflejo cálido sale de las luces sobre un mapa de ondas en movimiento.
  const wave = ripples(); wave.repeat.set(1.4, 16);
  const rows = 120, wp: number[] = [], wu: number[] = [], wi: number[] = [];
  for (let i = 0; i <= rows; i++) { const z = 42 - (i / rows) * 135; for (const s of [-1, 1]) { wp.push(river(z) + s * 3.3, -0.42, z); wu.push(s * 0.5 + 0.5, i / rows); } if (i < rows) { const k = i * 2; wi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const wg = new T.BufferGeometry(); wg.setAttribute("position", new T.Float32BufferAttribute(wp, 3)); wg.setAttribute("uv", new T.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
  scene.add(new T.Mesh(wg, new T.MeshStandardMaterial({ color: 0x1b3444, roughness: 0.16, metalness: 0.55, normalMap: wave, normalScale: new T.Vector2(0.22, 0.22), envMapIntensity: 1.3 })));

  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3();
  const free = (x: number, z: number, pad: number) => CABINS.every((c) => Math.hypot(x - c.x, z - c.z) > 5.6 + pad) && Math.hypot(x - FIRE.x, z - FIRE.z) > 3 + pad;
  // Deja despejados el recorrido de la cámara y el frente de cada cabaña.
  const open = (x: number, z: number) => CABINS.some((c) => { const dx = x - c.x, dz = z - c.z, f = dx * Math.sin(c.turn) + dz * Math.cos(c.turn), s = Math.abs(dx * Math.cos(c.turn) - dz * Math.sin(c.turn)); return f > 0 && f < 15 && s < 4.5; });

  const clear = (x: number, z: number) => CABINS.every((c) => { const dx = x - c.x, dz = z - c.z, f = dx * Math.sin(c.turn) + dz * Math.cos(c.turn), s = Math.abs(dx * Math.cos(c.turn) - dz * Math.sin(c.turn)); return s > 3.9 * c.size || f < -3.6 * c.size || f > 8 * c.size; });

  const stones = new T.InstancedMesh(new T.IcosahedronGeometry(0.4, 1), new T.MeshStandardMaterial({ color: 0x59636a, roughness: 0.85, flatShading: true }), 150);
  for (let i = 0; i < 150; i++) { const z = 34 - r() * 80, x = river(z) + (r() < 0.5 ? -1 : 1) * (2.3 + r() * 1.5), s = (0.35 + r() * r() * 1.5) * (Math.hypot(x - FIRE.x, z - FIRE.z) < 4.5 ? 0.35 : 1); m4.compose(v1.set(x, height(x, z) + 0.05, z), q4.setFromEuler(new T.Euler(r() * 3, r() * 3, 0)), v2.set(s, s * 0.62, s)); stones.setMatrixAt(i, m4); }
  stones.receiveShadow = stones.castShadow = true; scene.add(stones);

  const wantTrees = phone ? 330 : 620, pines = [pine(r), pine(r)].map((g) => { const m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), wantTrees / 2); m.castShadow = true; return m; });
  pines.forEach((mesh) => {
    let n = 0;
    for (let tries = 0; n < wantTrees / 2 && tries < 9000; tries++) {
      const near = r() < 0.42, z = near ? 24 - r() * 62 : 14 - r() * 108, d = near ? 10.5 + r() * 14 : 14 + r() * 46, x = river(z) + (r() < 0.5 ? -1 : 1) * d;
      if (!free(x, z, 0.5) || open(x, z)) continue;
      const s = 0.85 + r() * 1.25; m4.compose(v1.set(x, height(x, z) - 0.15, z), q4.setFromAxisAngle(up, r() * 6.28), v2.set(s, s * (0.92 + r() * 0.4), s)); mesh.setMatrixAt(n++, m4);
    }
    mesh.count = n; scene.add(mesh);
  });

  const blades = phone ? 9000 : 22000, bg = new T.BufferGeometry();
  bg.setAttribute("position", new T.Float32BufferAttribute([-0.028, 0, 0, 0.028, 0, 0, 0.05, 0.42, 0.05], 3)); bg.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const grass = new T.InstancedMesh(bg, new T.MeshLambertMaterial({ side: T.DoubleSide }), blades);
  for (let i = 0; i < blades; i++) {
    const z = 30 - r() * 62, x = river(z) + (r() < 0.5 ? -1 : 1) * (3.1 + Math.pow(r(), 1.6) * 15); const ok = clear(x, z) && Math.hypot(x - FIRE.x, z - FIRE.z) > 1.6;
    const s = ok ? 0.45 + r() * 1.05 : 0; m4.compose(v1.set(x, height(x, z) - 0.03, z), q4.setFromAxisAngle(up, r() * 6.28), v2.set(1.2, s, 1.2)); grass.setMatrixAt(i, m4); grass.setColorAt(i, tmp.setHSL(0.24 + r() * 0.07, 0.34, 0.1 + r() * 0.1));
  }
  scene.add(grass);

  // Cabañas alpinas.
  const wood = planks(r, [150, 92, 52], 9), deckMap = planks(r, [128, 88, 58], 12), view = interior();
  const roofMap = paint(256, 64, (c) => { c.fillStyle = "#3a4148"; c.fillRect(0, 0, 256, 64); for (let x = 0; x < 256; x += 32) { c.fillStyle = "#565f67"; c.fillRect(x, 0, 3, 64); c.fillStyle = "#1c2125"; c.fillRect(x + 3, 0, 3, 64); } }); roofMap.wrapS = roofMap.wrapT = T.RepeatWrapping; roofMap.repeat.set(2, 1);
  const M = {
    roof: new T.MeshStandardMaterial({ map: roofMap, roughness: 0.42, metalness: 0.55 }), wood: new T.MeshStandardMaterial({ map: wood, roughness: 0.75 }),
    trim: new T.MeshStandardMaterial({ color: 0x8a5f3c, roughness: 0.75 }), deck: new T.MeshStandardMaterial({ map: deckMap, roughness: 0.8 }), iron: new T.MeshStandardMaterial({ color: 0x14181b, roughness: 0.5, metalness: 0.6 }),
  };
  const W = 3, H = 5.4, D = 6.2, slope = Math.atan2(H, W), L = Math.hypot(W, H) + 0.55;
  const puffs: { s: T.Sprite; o: number; home: T.Vector3 }[] = [];
  const homes = CABINS.map((c, index) => {
    const g = new T.Group(); g.position.set(c.x, 0.25, c.z); g.rotation.y = c.turn; g.scale.setScalar(c.size);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: T.Material) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
    for (const s of [-1, 1]) {
      const side = box(L, 0.17, D + 1.5, (s * W) / 2 + s * 0.05, H / 2 + 0.35, 0.25, M.roof); side.rotation.z = -s * slope;
      const edge = box(L, 0.3, 0.14, (s * W) / 2 + s * 0.05, H / 2 + 0.35, D / 2 + 1.02, M.trim); edge.rotation.z = -s * slope;
    }
    const tri = new T.Shape([new T.Vector2(-W, 0), new T.Vector2(W, 0), new T.Vector2(0, H)]);
    const panel = (m: T.Material, z: number, turn: number) => { const geo = new T.ShapeGeometry(tri), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * W) + 0.5, uv.getY(i) / H); const p = new T.Mesh(geo, m); p.position.set(0, 0.3, z); p.rotation.y = turn; g.add(p); };
    panel(M.wood, -D / 2, Math.PI);
    const glass = new T.MeshStandardMaterial({ color: 0x0b1116, roughness: 0.08, metalness: 0.5, emissive: 0xffffff, emissiveMap: view, emissiveIntensity: 0 }); panel(glass, D / 2, 0);
    const zf = D / 2 + 0.05;
    box(0.13, H - 0.2, 0.12, 0, H / 2 + 0.25, zf, M.iron); box(3.35, 0.16, 0.14, 0, 2.72, zf, M.trim); box(W * 2, 0.16, 0.16, 0, 0.36, zf, M.trim);
    for (const x of [-1.05, 1.05]) box(0.1, 2.4, 0.12, x, 1.5, zf, M.iron);
    box(6.9, 0.24, 3.5, 0, 0.12, D / 2 + 1.75, M.deck); for (const [i, y] of [[0, -0.05], [1, -0.22]]) box(2.2, 0.16, 0.5, 0, y, D / 2 + 3.7 + i * 0.42, M.deck);
    for (const x of [-3.3, 3.3]) { for (const z of [0.4, 1.9, 3.35]) box(0.1, z > 3 ? 2.7 : 1, 0.1, x, z > 3 ? 1.5 : 0.7, D / 2 + z, M.iron); box(0.07, 0.07, 3, x, 1.2, D / 2 + 1.9, M.iron); box(0.04, 0.04, 3, x, 0.75, D / 2 + 1.9, M.iron); }
    for (const x of [-1.9, 1.9]) { const seat = box(0.8, 0.12, 0.75, x, 0.58, D / 2 + 1.9, M.trim); seat.rotation.y = -x * 0.15; const back = box(0.8, 0.85, 0.1, x, 0.95, D / 2 + 1.5, M.trim); back.rotation.x = -0.25; }
    const pipe = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 2, 10), M.iron); pipe.position.set(1.25, 4.6, -1.2); pipe.castShadow = true; g.add(pipe);

    const bulbs: T.Vector3[] = [], top = new T.Vector3(0, H + 0.1, D / 2 + 1);
    for (const x of [-3.3, 3.3]) for (let i = 1; i < 12; i++) { const k = i / 12; bulbs.push(new T.Vector3().lerpVectors(top, v1.set(x, 2.85, D / 2 + 3.35), k).setY(T.MathUtils.lerp(top.y, 2.85, k) - Math.sin(k * Math.PI) * 0.75)); }
    for (let i = 1; i < 14; i++) { const k = i / 14; bulbs.push(new T.Vector3(-3.3 + 6.6 * k, 2.85 - Math.sin(k * Math.PI) * 0.4, D / 2 + 3.35)); }
    const bulbGeo = new T.BufferGeometry().setFromPoints(bulbs), bulbMat = new T.PointsMaterial({ size: 0.34 * c.size, map: dot, color: 0xffd08a, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    g.add(new T.Points(bulbGeo, bulbMat));

    const lamp = new T.PointLight(WARM, 0, 19, 1.7); lamp.position.set(0, 2.5, D / 2 + 2.3); g.add(lamp);
    const glow = sprite(0xff9440, 11, 0); glow.position.set(0, 2, D / 2 + 0.7); g.add(glow);
    scene.add(g); g.updateMatrixWorld();
    const mouth = new T.Vector3(1.25, 5.8, -1.2).applyMatrix4(g.matrixWorld);
    for (let i = 0; i < 6; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: dot, color: 0x9fb4c8, transparent: true, opacity: 0, depthWrite: false })); puffs.push({ s, o: i / 6, home: mouth }); s.userData.cabin = index; scene.add(s); }
    return { glass, lamp, glow, bulbMat, level: 0, label: new T.Vector3(0, -0.4, D / 2 + 4.2).applyMatrix4(g.matrixWorld) };
  });

  // Fogón.
  const barkMap = paint(256, 128, (c) => { c.fillStyle = "#5c4330"; c.fillRect(0, 0, 256, 128); for (let i = 0; i < 420; i++) { c.fillStyle = r() < 0.6 ? `rgba(24,13,6,${r() * 0.5})` : `rgba(170,130,95,${r() * 0.22})`; c.fillRect(r() * 256, r() * 128, 1 + r() * 3, 8 + r() * 42); } });
  const bark = new T.MeshStandardMaterial({ map: barkMap, roughness: 0.95 });
  const pit = new T.Group(); pit.position.set(FIRE.x, 0.25, FIRE.z); scene.add(pit);
  for (let i = 0; i < 11; i++) { const s = new T.Mesh(stones.geometry, stones.material), a = (i / 11) * 6.283; s.position.set(Math.cos(a) * 0.85, 0.06, Math.sin(a) * 0.85); s.scale.set(0.62, 0.5, 0.62); s.rotation.y = i; s.castShadow = true; pit.add(s); }
  for (let i = 0; i < 5; i++) { const l = new T.Mesh(new T.CylinderGeometry(0.075, 0.09, 1.15, 8), bark), a = i * 1.257; l.position.set(Math.cos(a) * 0.22, 0.34, Math.sin(a) * 0.22); l.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75); pit.add(l); }
  for (const [a, far] of [[2.5, 2.3], [3.9, 2.25], [0.35, 2.3]]) { const l = new T.Mesh(new T.CylinderGeometry(0.27, 0.3, 2.1, 14), bark); l.rotation.set(Math.PI / 2, 0, a); l.rotation.order = "YXZ"; l.rotation.set(Math.PI / 2, -a, 0); l.position.set(Math.cos(a) * far, 0.24, Math.sin(a) * far); l.castShadow = true; pit.add(l); }
  const flames = Array.from({ length: 15 }, (_, i) => { const s = sprite(i % 3 ? 0xff6a1c : 0xffc35a, 1, 0); pit.add(s); return { s, o: r(), x: (r() - 0.5) * 0.5, z: (r() - 0.5) * 0.5 }; });
  const fireLight = new T.PointLight(0xff7a2a, 0, 22, 1.6); fireLight.position.y = 1.15; pit.add(fireLight);
  const fireGlow = sprite(0xff6a1c, 8, 0); fireGlow.position.y = 0.8; pit.add(fireGlow);

  const nf = phone ? 45 : 90, fp = new Float32Array(nf * 3), fly = new T.BufferGeometry(), seeds = Array.from({ length: nf }, () => { const z = 24 - r() * 46, x = river(z) + (r() - 0.5) * 19; return [x, height(x, z) + 0.5 + r() * 1.9, z, r() * 6.28]; });
  fly.setAttribute("position", new T.BufferAttribute(fp, 3)); const flies = new T.Points(fly, new T.PointsMaterial({ size: 0.13, map: dot, color: 0xd9ff8a, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); scene.add(flies);

  // Recorrido de la cámara: una toma por capítulo.
  const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  const shots = { wide: { eye: [V(1.2, 1.5, 25), V(0.6, 1.15, 19.5), V(1.4, 1.35, 14.6), V(-2.9, 1.75, 13.2), V(0.6, 1.3, 6.5), V(0, 22, 60)], at: [V(-4.6, 4.2, 5), V(-1, 2.2, 0), V(4.8, 1.1, 8.4), V(-7.6, 2.5, 8.4), V(-3.6, 9.2, -14), V(0, 0, -4.5)], fov: [40, 42, 38, 46, 58, 30] },
    tall: { eye: [V(0.4, 1.5, 25), V(0.6, 1.2, 20.5), V(0.6, 1.7, 17.4), V(-1.6, 1.9, 16.2), V(0.4, 1.3, 7), V(0, 24, 70)], at: [V(-6.6, 4.4, 6), V(-1, 3, 0), V(4.4, 1.6, 8.4), V(-7.9, 2.9, 7.6), V(-3.4, 9.4, -14), V(0, 0, 1.5)], fov: [56, 58, 52, 60, 66, 31] } };
  const curves = Object.fromEntries(Object.entries(shots).map(([k, s]) => [k, { eye: new T.CatmullRomCurve3(s.eye, false, "centripetal"), at: new T.CatmullRomCurve3(s.at, false, "centripetal"), fov: s.fov }])) as Record<"wide" | "tall", { eye: T.CatmullRomCurve3; at: T.CatmullRomCurve3; fov: number[] }>;

  let goal = 0, p = 0, lit = CABINS.map(() => true), labels: ((at: { x: number; y: number; show: boolean }[]) => void) | null = null;
  let mx = 0, my = 0, px = 0, py = 0, raf = 0, seen = true, paused = false, dirty = 4, slow = 0, frames = 0, last = 0, dead = false;
  const born = performance.now();
  const size = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; dirty = 4; };
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(canvas);
  const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; } };
  const vis = () => { if (!document.hidden) wake(); };
  if (!still) window.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("visibilitychange", vis);
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;

  function frame(now: number) {
    raf = 0; if (dead || paused || !seen || document.hidden) { last = 0; return; }
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016), gap = last ? now - last : 16, t = (now - born) / 1000; last = now;
    // En equipos lentos baja la definición; si ni así alcanza, dibuja sólo cuando algo cambia.
    if (++frames > 8 && gap < 1500) { slow += ((gap > 30 ? 1 : -0.6) - slow) * 0.05; if (slow > 0.6 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.8); slow = 0; frames = 0; size(); } }
    const k = still ? 1 : 1 - Math.exp(-dt * 5.5); p += (goal - p) * k; if (Math.abs(goal - p) < 0.0002) p = goal;
    px += (mx - px) * k * 0.5; py += (my - py) * k * 0.5;
    const c = curves[camera.aspect < 0.85 ? "tall" : "wide"], n = c.fov.length - 1, i = Math.min(n - 1, Math.floor(p * n)), f = p * n - i, e = f * f * (3 - 2 * f), u = (i + e) / n;
    c.eye.getPoint(u, camera.position); c.at.getPoint(u, v1); camera.fov = T.MathUtils.lerp(c.fov[i], c.fov[i + 1], e);
    if (!still) { camera.position.x += px * 1.1 + Math.sin(t * 0.35) * 0.05; camera.position.y += -py * 0.5 + Math.sin(t * 0.5) * 0.035; }
    camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + 0.75);
    camera.lookAt(v1); camera.updateProjectionMatrix();

    const final = smooth(0.84, 0.95, p); fog.density = 0.0128 - final * 0.0088;
    homes.forEach((h, j) => {
      const on = still || t > 0.25 + j * 0.32 ? 1 : 0, want = on * (lit[j] ? 1 : 1 - final); h.level += (want - h.level) * (still ? 1 : 1 - Math.exp(-dt * 4)); if (Math.abs(want - h.level) > 0.01) dirty = Math.max(dirty, 2);
      h.glass.emissiveIntensity = h.level * 0.62; h.lamp.intensity = h.level * (21 + final * 52); h.glow.material.opacity = h.level * 0.2; h.bulbMat.opacity = h.level;
    });
    const burn = smooth(0.26, 0.4, p) * (0.86 + Math.sin(t * 11) * 0.06 + Math.sin(t * 17.3) * 0.06);
    fireLight.intensity = burn * 34; fireGlow.material.opacity = burn * 0.5;
    for (const m of flames) { const a = (t * 0.95 + m.o) % 1; m.s.position.set(m.x * (1 - a) + Math.sin(t * 5 + m.o * 9) * 0.07 * a, 0.25 + a * 1.5, m.z * (1 - a)); m.s.scale.set(0.95 * (1 - a * 0.75), 1.35 * (1 - a * 0.6), 1); m.s.material.opacity = burn * Math.sin(Math.min(1, a * 1.3) * Math.PI) * 0.75; }
    for (const m of puffs) { const a = (t * 0.075 + m.o) % 1; m.s.position.copy(m.home).add(v2.set(a * 1.6 + Math.sin(a * 7 + m.o * 5) * 0.2, a * 4.4, a * 0.5)); m.s.scale.setScalar(0.5 + a * 2.7); m.s.material.opacity = Math.sin(a * Math.PI) * 0.17 * homes[m.s.userData.cabin].level; }
    seeds.forEach(([x, y, z, o], j) => { fp[j * 3] = x + Math.sin(t * 0.4 + o) * 0.9; fp[j * 3 + 1] = y + Math.sin(t * 0.7 + o * 2) * 0.35; fp[j * 3 + 2] = z + Math.cos(t * 0.33 + o) * 0.9; }); fly.attributes.position.needsUpdate = true;
    (flies.material as T.PointsMaterial).opacity = 0.65 + Math.sin(t * 1.7) * 0.3; wave.offset.set(Math.sin(t * 0.1) * 0.05, t * 0.045);
    renderer.render(scene, camera);
    if (labels) { const w = canvas.clientWidth, h = canvas.clientHeight; labels(homes.map((o) => { v1.copy(o.label).project(camera); return { x: (v1.x * 0.5 + 0.5) * w, y: (-v1.y * 0.5 + 0.5) * h, show: final > 0.6 && v1.z < 1 }; })); }
    if (dirty > 0) dirty--;
    const lazy = still || (ratio <= 0.7 && slow > 0.75);
    if (!lazy || dirty > 0 || p !== goal) wake();
  }
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  size(); wake();
  return {
    setProgress(v) { goal = Math.min(1, Math.max(0, v)); dirty = Math.max(dirty, 2); wake(); },
    setLit(v) { lit = v; dirty = 40; wake(); },
    setPaused(on) { paused = on; if (!on) { dirty = 4; wake(); } },
    onLabels(cb) { labels = cb; dirty = 2; wake(); },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); window.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", vis);
      scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat()) if (x) { for (const v of Object.values(x)) if (v instanceof T.Texture) v.dispose(); x.dispose(); } }); env.dispose(); renderer.dispose();
    },
  };
}
