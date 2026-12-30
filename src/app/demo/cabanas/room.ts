import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Gear } from "./gear";

export type Room3D = { setGear(ids: Gear[]): void; setNight(on: boolean): void; dispose(): void };
export type RoomStyle = { beds: "doble" | "simples"; wall: number; cloth: number; accent: number };

const W = 7.4, D = 5.6, H = 2.75;

function canvasMap(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const el = document.createElement("canvas"); el.width = w; el.height = h; draw(el.getContext("2d")!);
  const t = new T.CanvasTexture(el); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const boards = (n: number, tone: number, gap: number, repeat: [number, number]) => canvasMap(512, 512, (c) => {
  const s = 512 / n;
  for (let i = 0; i < n; i++) {
    const v = tone + (rnd() - 0.5) * 34; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, i * s, 512, s);
    for (let j = 0; j < 34; j++) { c.fillStyle = `rgba(70,40,15,${rnd() * 0.13})`; c.fillRect(rnd() * 512 - 60, i * s + rnd() * s, 60 + rnd() * 260, 1 + rnd() * 1.5); }
    c.fillStyle = `rgba(35,18,6,${gap})`; c.fillRect(0, i * s, 512, 2);
    if (n < 9) c.fillRect((rnd() * 512) | 0, i * s, 2, s);
  }
}, repeat);
const landscape = (night: boolean) => canvasMap(1024, 420, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 420);
  if (night) { g.addColorStop(0, "#050d1c"); g.addColorStop(0.7, "#1d3a55"); g.addColorStop(1, "#4a5a68"); } else { g.addColorStop(0, "#6fb2e0"); g.addColorStop(0.6, "#cfe6f2"); g.addColorStop(1, "#f7ead6"); }
  c.fillStyle = g; c.fillRect(0, 0, 1024, 420);
  if (night) { for (let i = 0; i < 170; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`; c.fillRect(rnd() * 1024, rnd() * 230, 2, 2); } c.fillStyle = "#f6f1df"; c.beginPath(); c.arc(760, 90, 24, 0, 7); c.fill(); }
  (night ? ["#1b3346", "#122636", "#0a1a1c"] : ["#8fb0bf", "#6b9385", "#40684c"]).forEach((color, k) => {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, 420);
    for (let x = 0; x <= 1024; x += 8) c.lineTo(x, 215 + k * 62 - Math.sin(x * 0.008 + k * 2.1) * 42 - Math.sin(x * 0.021 + k) * 16 - (k === 2 ? Math.abs(Math.sin(x * 0.19)) * 26 : 0));
    c.lineTo(1024, 420); c.fill();
  });
});

export function createRoom(canvas: HTMLCanvasElement, style: RoomStyle, still: boolean): Room3D {
  seed = 7;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 80);
  const pm = new T.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04); scene.environment = env.texture; pm.dispose();

  const mat = (color: number, roughness = 0.8, extra: Partial<T.MeshStandardMaterialParameters> = {}) => new T.MeshStandardMaterial({ color, roughness, ...extra });
  const oak = boards(5, 226, 0.25, [1, 1]);
  const M = {
    floor: mat(0xb98a5c, 0.55, { map: boards(9, 222, 0.5, [1.6, 1.4]) }), wall: mat(style.wall, 0.85, { map: boards(12, 236, 0.32, [2, 1]) }), slab: mat(0x5b4634, 0.9),
    wood: mat(0xb07a48, 0.6, { map: oak }), dark: mat(0x6b4429, 0.6, { map: oak }), white: mat(0xf3efe7, 0.95), cloth: mat(style.cloth, 0.97), accent: mat(style.accent, 0.97), iron: mat(0x1c2023, 0.45, { metalness: 0.6 }),
    leaf: mat(0x3f7048, 0.7, { side: T.DoubleSide }), clay: mat(0xb8674a, 0.85), steel: mat(0xc7ccd0, 0.25, { metalness: 0.85 }), stone: mat(0x8d8b86, 0.95),
  };
  const lit: { m: T.MeshStandardMaterial; day: number; night: number }[] = [], lamps: { l: T.PointLight; day: number; night: number }[] = [];
  const glowing = (color: number, day: number, night: number) => { const m = new T.MeshStandardMaterial({ color: 0xfff1d8, emissive: color, emissiveIntensity: day, roughness: 0.8 }); lit.push({ m, day, night }); return m; };

  type Parent = T.Object3D;
  const put = (g: Parent, geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, ry = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const box = (g: Parent, w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number, r = 0.02, ry = 0) => put(g, r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d), m, x, y, z, ry);
  const tube = (g: Parent, a: number, b: number, h: number, m: T.Material, x: number, y: number, z: number, n = 28) => put(g, new T.CylinderGeometry(a, b, h, n), m, x, y, z);

  // Piso y dos paredes: las otras quedan abiertas para mirar adentro.
  const shell = new T.Group(); scene.add(shell);
  box(shell, W + 0.24, 0.22, D + 0.24, M.slab, -0.0, -0.13, 0, 0); box(shell, W, 0.04, D, M.floor, 0, 0, 0, 0);
  box(shell, 0.14, H, D + 0.14, M.wall, -W / 2 - 0.07, H / 2, -0.07, 0);
  const wx = 1.75, y0 = 1.28, y1 = 2.38, zb = -D / 2 - 0.07;
  box(shell, W, y0, 0.14, M.wall, 0, y0 / 2, zb, 0); box(shell, W, H - y1, 0.14, M.wall, 0, (H + y1) / 2, zb, 0);
  for (const s of [-1, 1]) box(shell, W / 2 - wx, y1 - y0, 0.14, M.wall, s * (W / 2 + wx) / 2, (y0 + y1) / 2, zb, 0);
  for (const y of [y0, y1]) box(shell, wx * 2 + 0.16, 0.08, 0.24, M.dark, 0, y, zb + 0.03, 0);
  for (const x of [-wx, 0, wx]) box(shell, 0.07, y1 - y0, 0.2, M.dark, x, (y0 + y1) / 2, zb + 0.02, 0);
  box(shell, W, 0.1, 0.03, M.dark, 0, 0.06, -D / 2 + 0.015, 0); box(shell, 0.03, 0.1, D, M.dark, -W / 2 + 0.015, 0.06, 0, 0);
  const views = { day: landscape(false), night: landscape(true) };
  const outside = new T.Mesh(new T.PlaneGeometry(wx * 2, y1 - y0), new T.MeshBasicMaterial({ map: views.day, toneMapped: false })); outside.position.set(0, (y0 + y1) / 2, zb - 0.05); shell.add(outside);

  const pillow = (g: Parent, x: number, z: number, m: T.Material, w = 0.68) => { const o = box(g, w, 0.17, 0.42, m, x, 0.72, z, 0.085); o.rotation.x = -0.42; return o; };
  const bed = (x: number, w: number) => {
    const g = new T.Group(); g.position.set(x, 0, -1.66); scene.add(g);
    box(g, w + 0.12, 0.2, 2.12, M.wood, 0, 0.2, 0); box(g, w + 0.24, 1.12, 0.09, M.wood, 0, 0.56, -1.07, 0.03);
    for (const s of [-1, 1]) box(g, 0.09, 0.14, 0.09, M.dark, s * w / 2, 0.07, 0.95, 0);
    box(g, w, 0.27, 2.0, M.white, 0, 0.43, 0.0, 0.1); box(g, w + 0.09, 0.15, 1.36, M.cloth, 0, 0.545, 0.35, 0.07); box(g, w + 0.07, 0.17, 0.26, M.white, 0, 0.55, -0.4, 0.075);
    box(g, w + 0.14, 0.17, 0.48, M.accent, 0, 0.556, 0.66, 0.07);
    if (w > 1.2) { pillow(g, -0.41, -0.76, M.white); pillow(g, 0.41, -0.76, M.white); pillow(g, 0, -0.55, M.accent, 0.5); } else pillow(g, 0, -0.74, M.white);
  };
  if (style.beds === "doble") bed(0, 1.66); else { bed(-0.72, 0.95); bed(0.72, 0.95); }
  for (const x of [-1.52, 1.52]) {
    box(scene, 0.48, 0.4, 0.4, M.wood, x, 0.32, -2.5, 0.02); box(scene, 0.4, 0.015, 0.02, M.dark, x, 0.34, -2.295, 0);
    tube(scene, 0.07, 0.1, 0.2, M.clay, x, 0.62, -2.5); tube(scene, 0.11, 0.17, 0.22, glowing(0xffb765, 0.12, 1.5), x, 0.83, -2.5);
    const l = new T.PointLight(0xffb163, 0, 5, 1.8); l.position.set(x, 0.95, -2.3); scene.add(l); lamps.push({ l, day: 0, night: 3.4 });
  }
  // Farol colgante, para que de noche se lea toda la habitación.
  const hang = new T.PointLight(0xffc98c, 0, 9, 1.5); hang.position.set(0.3, 2.45, 0.6); scene.add(hang); lamps.push({ l: hang, day: 0, night: 9 });

  const fires: T.MeshStandardMaterial[] = [];
  const build: Record<Gear, (g: T.Group) => void> = {
    alfombra(g) {
      g.position.set(0.1, 0.02, 0.35); const m = mat(0xffffff, 1, { map: canvasMap(512, 340, (c) => {
        c.fillStyle = "#e9dcc6"; c.fillRect(0, 0, 512, 340); const a = `#${style.accent.toString(16).padStart(6, "0")}`; c.strokeStyle = a; c.lineWidth = 9; c.strokeRect(20, 20, 472, 300);
        c.fillStyle = a; for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) { const u = 64 + x * 48, v = 62 + y * 54, s = (x + y) % 2 ? 15 : 7; c.beginPath(); c.moveTo(u, v - s); c.lineTo(u + s, v); c.lineTo(u, v + s); c.lineTo(u - s, v); c.fill(); }
        for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(60,40,20,${rnd() * 0.09})`; c.fillRect(rnd() * 512, rnd() * 340, 2, 2); }
      }) });
      const r = put(g, new T.BoxGeometry(3.3, 0.03, 2.1), m, 0, 0.01, 0); r.castShadow = false;
    },
    hogar(g) {
      g.position.set(-3.12, 0, 0.55); box(g, 1.05, 0.06, 1.15, M.stone, 0, 0.05, 0, 0.01); box(g, 0.62, 0.72, 0.72, M.iron, -0.02, 0.62, 0, 0.03); box(g, 0.7, 0.05, 0.8, M.iron, -0.02, 1.0, 0, 0.01);
      for (const [x, z] of [[-0.24, -0.27], [0.2, -0.27], [-0.24, 0.27], [0.2, 0.27]]) tube(g, 0.03, 0.03, 0.2, M.iron, x, 0.18, z, 8);
      tube(g, 0.09, 0.09, 1.75, M.iron, -0.08, 1.88, 0, 18);
      const f = new T.MeshStandardMaterial({ color: 0x1a0c05, emissive: 0xffffff, emissiveMap: canvasMap(256, 200, (c) => {
        const k = c.createRadialGradient(128, 190, 8, 128, 150, 150); k.addColorStop(0, "#fff0b0"); k.addColorStop(0.35, "#ff9a30"); k.addColorStop(0.75, "#a02c08"); k.addColorStop(1, "#200602"); c.fillStyle = k; c.fillRect(0, 0, 256, 200);
        c.fillStyle = "#ffd76a"; for (const [x, h] of [[70, 80], [110, 130], [150, 105], [190, 70]]) { c.beginPath(); c.moveTo(x - 24, 190); c.quadraticCurveTo(x - 14, 190 - h * 0.6, x, 190 - h); c.quadraticCurveTo(x + 18, 190 - h * 0.5, x + 24, 190); c.fill(); }
        c.fillStyle = "#2a1206"; c.fillRect(38, 172, 180, 16);
      }) }); fires.push(f); box(g, 0.02, 0.44, 0.52, f, 0.3, 0.64, 0, 0);
      const l = new T.PointLight(0xff7c30, 0, 5, 1.7); l.position.set(0.75, 0.6, 0); g.add(l); lamps.push({ l, day: 1.4, night: 6 });
      for (let i = 0; i < 6; i++) { const o = tube(g, 0.075, 0.075, 0.5, M.dark, -0.05, 0.1 + (i > 2 ? 0.14 : 0), 0.78 + (i % 3) * 0.16 - (i > 2 ? 0.0 : 0), 12); o.rotation.z = Math.PI / 2; }
    },
    tele(g) {
      g.position.set(-3.42, 0, 2.02); box(g, 0.46, 0.42, 1.35, M.wood, 0.02, 0.3, 0, 0.02); box(g, 0.05, 0.62, 1.08, M.iron, -0.16, 1.22, 0, 0.02);
      const s = glowing(0x8fc4ff, 0.35, 0.8); s.color.set(0x0d1a26); s.emissiveMap = views.day; box(g, 0.01, 0.55, 1.01, s, -0.13, 1.22, 0, 0);
    },
    escritorio(g) {
      g.position.set(-2.85, 0, -2.42); box(g, 1.25, 0.05, 0.62, M.wood, 0, 0.75, 0); for (const x of [-0.57, 0.57]) for (const z of [-0.25, 0.25]) box(g, 0.045, 0.74, 0.045, M.iron, x, 0.37, z, 0);
      box(g, 0.36, 0.02, 0.25, M.steel, -0.05, 0.785, 0.02, 0.008); const lid = box(g, 0.36, 0.24, 0.015, M.iron, -0.05, 0.9, -0.12, 0.005); lid.rotation.x = -0.25; tube(g, 0.04, 0.035, 0.09, M.clay, 0.38, 0.82, 0.1, 18);
      box(g, 0.46, 0.06, 0.44, M.accent, 0, 0.46, 0.58, 0.03); box(g, 0.44, 0.42, 0.05, M.wood, 0, 0.82, 0.8, 0.03); for (const x of [-0.19, 0.19]) for (const z of [0.4, 0.78]) tube(g, 0.016, 0.016, 0.45, M.iron, x, 0.22, z, 8);
    },
    cocina(g) {
      g.position.set(2.82, 0, -2.45); box(g, 1.6, 0.84, 0.6, M.wood, 0, 0.45, 0, 0.015); box(g, 1.66, 0.05, 0.66, M.white, 0, 0.9, 0.01, 0.015); for (const x of [-0.4, 0.4]) { box(g, 0.76, 0.72, 0.015, M.dark, x, 0.46, 0.305, 0.005); box(g, 0.22, 0.02, 0.03, M.steel, x, 0.74, 0.325, 0); }
      tube(g, 0.09, 0.075, 0.18, M.steel, -0.5, 1.02, 0); tube(g, 0.075, 0.075, 0.07, M.accent, 0.02, 0.96, 0.08); tube(g, 0.075, 0.075, 0.07, M.accent, 0.2, 0.96, -0.02); box(g, 0.44, 0.012, 0.36, M.iron, 0.52, 0.93, 0, 0.005);
      box(g, 1.5, 0.05, 0.26, M.wood, 0, 1.75, -0.14); for (let i = 0; i < 6; i++) tube(g, 0.05, 0.045, 0.12 + (i % 3) * 0.05, i % 2 ? M.clay : M.white, -0.58 + i * 0.23, 1.84 + (i % 3) * 0.025, -0.14, 18);
    },
    hidro(g) {
      g.position.set(2.45, 0, 1.6); tube(g, 0.98, 0.98, 0.72, M.wood, 0, 0.38, 0, 44); for (const y of [0.14, 0.62]) tube(g, 0.995, 0.995, 0.05, M.iron, 0, y, 0, 44); const rim = put(g, new T.TorusGeometry(0.9, 0.075, 12, 48), M.wood, 0, 0.75, 0); rim.rotation.x = Math.PI / 2;
      const water = mat(0x4fb4c4, 0.08, { metalness: 0.1, emissive: 0x1d7f95, emissiveIntensity: 0.35 }); tube(g, 0.86, 0.86, 0.03, water, 0, 0.735, 0, 44).castShadow = false;
      for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * 0.76, s = 0.02 + rnd() * 0.035; const b = put(g, new T.SphereGeometry(s, 10, 8), M.white, Math.cos(a) * q, 0.755, Math.sin(a) * q); b.castShadow = false; }
      box(g, 0.5, 0.14, 0.34, M.wood, -1.18, 0.09, 0.2, 0.02); box(g, 0.32, 0.09, 0.22, M.white, 0.35, 0.86, -0.86, 0.04, 0.3);
    },
    sillon(g) {
      g.position.set(3.02, 0, -0.72); g.rotation.y = -1.25; box(g, 0.82, 0.2, 0.76, M.cloth, 0, 0.32, 0, 0.07); box(g, 0.66, 0.14, 0.62, M.accent, 0, 0.46, 0.05, 0.06); const b = box(g, 0.82, 0.66, 0.18, M.cloth, 0, 0.66, -0.34, 0.08); b.rotation.x = -0.14;
      for (const s of [-1, 1]) { box(g, 0.15, 0.38, 0.72, M.cloth, s * 0.38, 0.47, 0.02, 0.065); for (const z of [-0.28, 0.3]) tube(g, 0.025, 0.018, 0.22, M.dark, s * 0.34, 0.11, z, 10); }
    },
    cuna(g) {
      g.position.set(-2.12, 0, -1.0); for (const y of [0.28, 0.84]) for (const s of [-1, 1]) { box(g, 0.035, 0.035, 1.1, M.wood, s * 0.29, y, 0, 0.01); box(g, 0.6, 0.035, 0.035, M.wood, 0, y, s * 0.55, 0.01); }
      for (const x of [-1, 1]) { for (const z of [-1, 1]) box(g, 0.045, 0.88, 0.045, M.wood, x * 0.29, 0.44, z * 0.55, 0.01); for (let i = 1; i < 10; i++) tube(g, 0.009, 0.009, 0.56, M.wood, x * 0.29, 0.56, -0.55 + i * 0.11, 6); }
      box(g, 0.55, 0.11, 1.05, M.white, 0, 0.36, 0, 0.045); box(g, 0.56, 0.06, 0.55, M.accent, 0, 0.42, 0.22, 0.03); put(g, new T.SphereGeometry(0.09, 18, 14), M.clay, 0.06, 0.5, -0.3);
    },
    planta(g) {
      g.position.set(3.3, 0, 0.3); tube(g, 0.2, 0.15, 0.36, M.clay, 0, 0.2, 0); tube(g, 0.18, 0.18, 0.02, M.slab, 0, 0.375, 0);
      const leaf = new T.SphereGeometry(1, 10, 8).scale(0.1, 0.36, 0.02).translate(0, 0.36, 0);
      for (let i = 0; i < 17; i++) { const l = put(g, leaf, M.leaf, 0, 0.4 + (i % 4) * 0.13, 0, i * 2.4); l.rotation.order = "YXZ"; l.rotation.x = 0.22 + (i % 5) * 0.2; l.scale.setScalar(0.8 + rnd() * 0.45); }
    },
  };
  const things = Object.fromEntries(Object.entries(build).map(([id, f]) => { const g = new T.Group(); f(g); g.visible = false; scene.add(g); return [id, { g, on: false, s: 0 }]; })) as Record<Gear, { g: T.Group; on: boolean; s: number }>;

  const hemi = new T.HemisphereLight(0xffffff, 0xc7a27a, 1), sun = new T.DirectionalLight(0xffffff, 1); sun.position.set(5, 8, 5.5); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 }); scene.add(hemi, sun);

  const orbit = new OrbitControls(camera, canvas); orbit.enableZoom = false; orbit.enablePan = false; orbit.enableDamping = !still; orbit.dampingFactor = 0.07; orbit.rotateSpeed = 0.55; orbit.target.set(-0.05, 0.5, 0);
  orbit.minAzimuthAngle = 0.06; orbit.maxAzimuthAngle = 1.42; orbit.minPolarAngle = 0.62; orbit.maxPolarAngle = 1.36;
  canvas.style.touchAction = "pan-y"; // arrastrar de costado gira; deslizar para abajo sigue moviendo la página

  let night = false, mix = 0, raf = 0, dead = false, seen = true, busy = 6, placed = false, last = 0;
  const day = new T.Color(0xfff4e2), moon = new T.Color(0x7f9fd6);
  const size = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false); camera.aspect = w / h;
    const dist = Math.max(14.8, 18.6 / camera.aspect);
    if (!placed) { camera.position.setFromSphericalCoords(dist, 1.02, 0.72).add(orbit.target); placed = true; } else camera.position.sub(orbit.target).setLength(dist).add(orbit.target);
    orbit.minDistance = orbit.maxDistance = dist; camera.updateProjectionMatrix(); busy = 4; wake();
  };
  function frame(now: number) {
    raf = 0; if (dead || !seen || document.hidden) { last = 0; return; }
    const dt = Math.min(0.2, last ? (now - last) / 1000 : 0.016), k = still ? 1 : 1 - Math.exp(-dt * 7); last = now;
    let moving = orbit.update();
    for (const t of Object.values(things)) { const to = t.on ? 1 : 0; if (Math.abs(to - t.s) < 0.002) t.s = to; else { t.s += (to - t.s) * k; moving = true; } if (t.g.scale.x !== Math.max(0.001, t.s)) renderer.shadowMap.needsUpdate = true; t.g.visible = t.s > 0.01; t.g.scale.setScalar(Math.max(0.001, t.s + Math.sin(t.s * Math.PI) * 0.09)); }
    const to = night ? 1 : 0; if (Math.abs(to - mix) < 0.002) mix = to; else { mix += (to - mix) * k * 0.7; moving = true; }
    renderer.toneMappingExposure = 0.86 + mix * 0.14; scene.environmentIntensity = 0.5 - mix * 0.4; hemi.intensity = 0.75 - mix * 0.52; sun.intensity = 2.5 - mix * 2.1; sun.color.lerpColors(day, moon, mix);
    for (const { l, day: a, night: b } of lamps) l.intensity = a + (b - a) * mix; for (const { m, day: a, night: b } of lit) m.emissiveIntensity = a + (b - a) * mix;
    (outside.material as T.MeshBasicMaterial).map = mix > 0.5 ? views.night : views.day;
    const flame = things.hogar.s > 0.01 && !still; for (const f of fires) f.emissiveIntensity = 1.15 + (still ? 0 : Math.sin(now * 0.011) * 0.14 + Math.sin(now * 0.017) * 0.1);
    renderer.render(scene, camera); if (busy > 0) busy--;
    if (moving || flame || busy > 0) wake(); else last = 0;
  }
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  orbit.addEventListener("change", wake); orbit.addEventListener("start", wake);
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(canvas);
  size();
  return {
    setGear(ids) { const first = Object.values(things).every((t) => !t.on && t.s === 0); for (const [id, t] of Object.entries(things)) { t.on = ids.includes(id as Gear); if (first && t.on) t.s = 1; } busy = 4; wake(); },
    setNight(on) { night = on; wake(); },
    dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); orbit.dispose(); scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat()) if (x) { for (const v of Object.values(x)) if (v instanceof T.Texture) v.dispose(); x.dispose(); } }); views.day.dispose(); views.night.dispose(); env.dispose(); renderer.dispose(); },
  };
}
