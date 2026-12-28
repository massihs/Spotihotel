import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  CanvasTexture,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** A floating label's place on the canvas (CSS pixels) and opacity. */
export type ChipPose = { x: number; y: number; o: number };

export type DeviceSceneOptions = {
  canvas: HTMLCanvasElement;
  /** Laptop screens, shown in turn (the first one when the lid opens). */
  screens: string[];
  /** The phone's screen. */
  phone: string;
  rtl: boolean;
  /** "Reduce motion": no opening, no turning, no slideshow; one still frame. */
  still: boolean;
  onReady: () => void;
  onChips: (chips: ChipPose[]) => void;
};

export type DeviceScene = {
  /** Pointer over the scene, -1..1 on each axis. */
  setPointer: (x: number, y: number) => void;
  /** Where the scene stands on screen: < 0 coming up from below, 0 resting, > 0 leaving at the top. */
  setScroll: (s: number) => void;
  /** Animates only while on screen. */
  setActive: (on: boolean) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
};

// Sizes in tenths of a metre, roughly a 14-inch laptop and a 6-inch phone.
const BW = 3.0; // base width
const BD = 2.06; // base depth
const BH = 0.085; // base thickness
const LH = 2.0; // lid height
const LT = 0.05; // lid thickness
const SW = 2.8; // display, 16:10
const SH = 1.75;
const PW = 0.72; // phone
const PH = 1.48;
const PT = 0.075;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function roundedShape(w: number, h: number, r: number) {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** A flat rounded rectangle whose UVs run 0..1 across it (for screens). */
function roundedPlane(w: number, h: number, r: number) {
  const g = new ShapeGeometry(roundedShape(w, h, r), 12);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  uv.needsUpdate = true;
  return g;
}

/** A rounded slab of metal, w × h in the XY plane, `depth` thick along Z, centred. */
function slab(w: number, h: number, r: number, depth: number, bevel: number) {
  const g = new ExtrudeGeometry(roundedShape(w - bevel * 2, h - bevel * 2, r), {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 14,
  });
  g.center();
  return g;
}

function canvasTexture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** A rounded key (plain rectangle where the browser has no roundRect). */
function key(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  c.fill();
}

function keyboardTexture() {
  return canvasTexture(1024, 440, (c) => {
    c.fillStyle = "#2a2e37";
    c.fillRect(0, 0, 1024, 440);
    const rows = [14, 14, 13, 12, 11];
    const gap = 9;
    const unit = (1024 - gap * 15) / 14.6;
    let y = 14;
    // Function keys: a thin row.
    for (let i = 0; i < 14; i++) {
      c.fillStyle = "#0c0e13";
      key(c, gap + i * (unit + gap) * (14.6 / 14), y, unit, 36, 7);
    }
    y += 36 + gap + 2;
    rows.forEach((n, r) => {
      const wide = (14.6 - n) * unit + (14 - n) * gap; // the long key at the row's end
      let x = gap;
      for (let i = 0; i < n; i++) {
        const w = i === n - 1 ? unit + wide : unit;
        c.fillStyle = "#0c0e13";
        key(c, x, y, w, 62, 9);
        c.fillStyle = "rgba(255,255,255,0.07)";
        c.fillRect(x + 6, y + 3, w - 12, 2);
        x += w + gap;
      }
      y += 62 + gap;
      if (r === 3) {
        // Space bar row.
        x = gap;
        const sizes = [1, 1, 1.25, 1.35, 5.6, 1.35, 1, 1, 1];
        const total = sizes.reduce((a, b) => a + b, 0);
        const u = (1024 - gap * (sizes.length + 1)) / total;
        sizes.forEach((s) => {
          c.fillStyle = "#0c0e13";
          key(c, x, y, u * s, 58, 9);
          x += u * s + gap;
        });
      }
    });
  });
}

/** The Spotihotel mark (an arched door and its keyhole, in brass) for the back of the lid. */
function logoTexture() {
  return canvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.strokeStyle = "#e9c27a";
    c.fillStyle = "#e9c27a";
    c.lineWidth = 17;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(80, 206);
    c.lineTo(80, 116);
    c.arc(128, 116, 48, Math.PI, 0);
    c.lineTo(176, 206);
    c.stroke();
    c.beginPath();
    c.moveTo(62, 206);
    c.lineTo(194, 206);
    c.stroke();
    c.beginPath();
    c.arc(128, 138, 13, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(128, 146);
    c.lineTo(128, 172);
    c.stroke();
  });
}

function radialTexture(stops: [number, string][]) {
  return canvasTexture(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
}

function glareTexture() {
  return canvasTexture(512, 320, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 320);
    g.addColorStop(0, "rgba(255,255,255,0.22)");
    g.addColorStop(0.38, "rgba(255,255,255,0.05)");
    g.addColorStop(0.39, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 320);
  });
}

/**
 * The home page's hero: a laptop that opens on Spotihotel and a phone with the guest's room page,
 * lit like a product shot (three.js, loaded on demand). The camera follows the pointer, the
 * scene turns toward the viewer as the page scrolls, the laptop screen goes through the
 * software's main screens.
 */
export function createDeviceScene(o: DeviceSceneOptions): DeviceScene {
  const renderer = new WebGLRenderer({
    canvas: o.canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTarget = pmrem.fromScene(room, 0.04);
  room.dispose();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.62;

  const camera = new PerspectiveCamera(26, 1, 0.1, 60);
  const dir = o.rtl ? -1 : 1;

  // Everything that is created, for dispose().
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const textures: Texture[] = [];
  const keep = <T extends BufferGeometry | Material | Texture>(x: T): T => {
    if ("isBufferGeometry" in x) geometries.push(x as BufferGeometry);
    else if ("isTexture" in x) textures.push(x as Texture);
    else materials.push(x as Material);
    return x;
  };
  const mesh = (g: BufferGeometry, m: Material, parent: Object3D) => {
    const x = new Mesh(keep(g), keep(m));
    parent.add(x);
    return x;
  };

  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // ── Materials ──
  const alu = new MeshPhysicalMaterial({
    color: 0x9097a4,
    metalness: 1,
    roughness: 0.3,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
  });
  const aluEdge = new MeshPhysicalMaterial({ color: 0x737a88, metalness: 1, roughness: 0.22 });
  const glass = new MeshPhysicalMaterial({
    color: 0x040507,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const titanium = new MeshPhysicalMaterial({
    color: 0x3a3f4c,
    metalness: 1,
    roughness: 0.26,
    clearcoat: 0.5,
  });

  // ── Rig: everything that turns together ──
  const rig = new Group();
  scene.add(rig);

  // ── Laptop ──
  const laptop = new Group();
  laptop.position.set(-0.3 * dir, 0, 0);
  rig.add(laptop);

  const base = mesh(slab(BW, BD, 0.13, BH, 0.02).rotateX(Math.PI / 2), alu, laptop);
  base.position.y = BH / 2;

  const kb = mesh(
    new PlaneGeometry(BW * 0.86, BD * 0.4),
    // Unlit: the keys stay a neutral near-black whatever the warm rim light does.
    new MeshBasicMaterial({ map: keep(keyboardTexture()) }),
    laptop,
  );
  kb.rotation.x = -Math.PI / 2;
  kb.position.set(0, BH + 0.0015, -BD / 2 + 0.2 + (BD * 0.4) / 2);

  const pad = mesh(roundedPlane(BW * 0.37, BD * 0.27, 0.05), aluEdge, laptop);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, BH + 0.0012, BD / 2 - 0.1 - (BD * 0.27) / 2);

  // A soft dark contact shadow and a brass halo on the "floor".
  const shadow = mesh(
    new PlaneGeometry(BW * 1.55, BD * 1.7),
    new MeshBasicMaterial({
      map: keep(
        radialTexture([
          [0, "rgba(0,0,0,0.85)"],
          [0.55, "rgba(0,0,0,0.35)"],
          [1, "rgba(0,0,0,0)"],
        ]),
      ),
      transparent: true,
      depthWrite: false,
    }),
    laptop,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.002;
  const halo = mesh(
    new PlaneGeometry(BW * 2.6, BD * 2.6),
    new MeshBasicMaterial({
      map: keep(
        radialTexture([
          [0, "rgba(233,190,110,0.32)"],
          [0.4, "rgba(120,140,255,0.10)"],
          [1, "rgba(0,0,0,0)"],
        ]),
      ),
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
    laptop,
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.004;

  // The lid turns on its hinge at the back of the base.
  const lid = new Group();
  lid.position.set(0, BH, -BD / 2 + 0.03);
  laptop.add(lid);
  const shell = mesh(slab(BW, LH, 0.13, LT, 0.016), alu, lid);
  shell.position.set(0, LH / 2, -LT / 2);
  const bezel = mesh(roundedPlane(BW - 0.05, LH - 0.05, 0.11), glass, lid);
  bezel.position.set(0, LH / 2, 0.0012);

  const screenY = LH / 2 + 0.05;
  const screenMat = new MeshBasicMaterial({ color: 0x0b1020, toneMapped: false });
  const screen = mesh(new PlaneGeometry(SW, SH), screenMat, lid);
  screen.position.set(0, screenY, 0.0024);
  const nextMat = new MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false });
  const next = mesh(new PlaneGeometry(SW, SH), nextMat, lid);
  next.position.set(0, screenY, 0.003);
  const glare = mesh(
    new PlaneGeometry(SW, SH),
    new MeshBasicMaterial({
      map: keep(glareTexture()),
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      opacity: 0.55,
    }),
    lid,
  );
  glare.position.set(0, screenY, 0.0036);
  const cam = mesh(new PlaneGeometry(0.028, 0.028), new MeshBasicMaterial({ color: 0x1b2130 }), lid);
  cam.position.set(0, LH - 0.045, 0.002);
  const logo = mesh(
    new PlaneGeometry(0.42, 0.42),
    new MeshBasicMaterial({ map: keep(logoTexture()), transparent: true }),
    lid,
  );
  logo.rotation.y = Math.PI;
  logo.position.set(0, LH / 2, -LT - 0.001);

  // The screen lights the keyboard a little.
  const screenLight = new PointLight(0x9db2ff, 1.4, 3.2, 1.6);
  screenLight.position.set(0, 0.9, 0.7);
  laptop.add(screenLight);

  // ── Phone ──
  const phone = new Group();
  rig.add(phone);
  const phoneBody = mesh(slab(PW, PH, 0.11, PT, 0.014), titanium, phone);
  phoneBody.position.z = 0;
  const phoneGlass = mesh(roundedPlane(PW - 0.022, PH - 0.022, 0.1), glass, phone);
  phoneGlass.position.z = PT / 2 + 0.0008;
  const phoneScreenMat = new MeshBasicMaterial({ color: 0x0b1020, toneMapped: false });
  const phoneScreen = mesh(roundedPlane(PW - 0.06, PH - 0.06, 0.085), phoneScreenMat, phone);
  phoneScreen.position.z = PT / 2 + 0.0016;
  const island = mesh(roundedPlane(0.19, 0.052, 0.026), new MeshBasicMaterial({ color: 0x000000 }), phone);
  island.position.set(0, PH / 2 - 0.085, PT / 2 + 0.0024);
  const phoneShadow = mesh(
    new PlaneGeometry(1.3, 0.9),
    new MeshBasicMaterial({
      map: keep(
        radialTexture([
          [0, "rgba(0,0,0,0.6)"],
          [1, "rgba(0,0,0,0)"],
        ]),
      ),
      transparent: true,
      depthWrite: false,
    }),
    rig,
  );
  phoneShadow.rotation.x = -Math.PI / 2;
  phoneShadow.position.set(2.1 * dir, -0.001, 0.95);

  // ── Lights ──
  const keyLight = new DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(-3 * dir, 6, 5);
  scene.add(keyLight);
  const rim = new DirectionalLight(0xffc56e, 1.9);
  rim.position.set(2.5 * dir, 3.2, -6);
  scene.add(rim);
  const fill = new PointLight(0x6f8cff, 7, 14, 1.6);
  fill.position.set(4.5 * dir, 1.6, 3);
  scene.add(fill);

  // ── Textures ──
  const loader = new TextureLoader();
  const shots: (Texture | undefined)[] = [];
  const prep = (t: Texture) => {
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = anisotropy;
    return keep(t);
  };
  const load = (url: string) => loader.loadAsync(url).then(prep);

  // ── State ──
  let width = 1;
  let height = 1;
  let active = true;
  let frame = 0;
  let disposed = false;
  let readyAt = 0;
  let scroll = 0;
  let scrollNow = 0;
  const pointer = { x: 0, y: 0 };
  const pose = { x: 0, y: 0 };
  let slide = 0;
  let slideAt = 0;
  let fadeFrom = -1;

  const chipAnchors = [
    { obj: lid, at: new Vector3(-BW * 0.52 * dir, LH * 0.86, 0.15) },
    { obj: laptop, at: new Vector3(-BW * 0.5 * dir, BH + 0.25, BD * 0.5) },
    { obj: phone, at: new Vector3(-0.3 * dir, PH * 0.6, 0.1) },
  ];
  const tmp = new Vector3();

  const fit = () => {
    camera.aspect = width / height;
    // Keep the laptop and the phone in frame whatever the shape of the box.
    // Narrow boxes (phones) frame a little tighter: the labels may overhang the edges.
    const halfW = camera.aspect < 1.5 ? 2.42 : 2.6;
    const halfH = 1.5;
    const t = Math.tan((camera.fov * Math.PI) / 360);
    return Math.max(halfH / t, halfW / (t * camera.aspect));
  };
  let distance = 9;

  const place = (now: number) => {
    const intro = o.still ? 1 : readyAt ? clamp((now - readyAt) / 2600, 0, 1) : 0;
    const t = now / 1000;
    scrollNow += (scroll - scrollNow) * (o.still ? 1 : 0.08);
    pose.x += (pointer.x - pose.x) * 0.05;
    pose.y += (pointer.y - pose.y) * 0.05;
    const s = clamp(scrollNow, -0.7, 1);
    const up = Math.max(0, s);

    // Lid: closed → 108°, and a little more upright while the page scrolls away.
    const eLid = easeInOut(clamp((intro - 0.12) / 0.62, 0, 1));
    lid.rotation.x = lerp(Math.PI / 2, -0.31 + up * 0.18, eLid);

    const eRig = easeOut(clamp(intro / 0.85, 0, 1));
    rig.rotation.y = dir * (lerp(-0.95, -0.24, eRig) + s * 0.24) + pose.x * 0.14;
    rig.rotation.x = lerp(0.18, 0, eRig) + s * 0.1 + pose.y * 0.05;
    rig.position.y = lerp(-0.35, 0, eRig) + (o.still ? 0 : Math.sin(t * 0.8) * 0.025);

    const ePhone = easeOut(clamp((intro - 0.42) / 0.5, 0, 1));
    // Narrow boxes (phones): the phone stands closer to the laptop so it stays in frame.
    const phoneX = width / height < 1.5 ? 1.88 : 2.1;
    phone.position.set(
      lerp(3.0, phoneX, ePhone) * dir,
      lerp(-0.6, 0.92, ePhone) + (o.still ? 0 : Math.sin(t * 1.1 + 1) * 0.045),
      0.95,
    );
    phone.rotation.set(-0.06, dir * -0.5 + pose.x * 0.1, dir * lerp(-0.25, 0.06, ePhone));
    (phoneShadow.material as MeshBasicMaterial).opacity = ePhone * 0.9;
    phoneShadow.position.x = phoneX * dir;

    camera.position.set(pose.x * 0.25, lerp(2.2, 2.05, up) + pose.y * -0.15, distance * (1 - up * 0.14));
    camera.lookAt(0.22 * dir, 0.82 + up * 0.1, 0);

    // Slideshow: a soft cross-fade to the next screen every few seconds.
    if (!o.still && intro >= 1 && shots.length > 1) {
      if (!slideAt) slideAt = now;
      const n = (slide + 1) % shots.length;
      if (fadeFrom < 0 && now - slideAt > 4200 && shots[n]) {
        nextMat.map = shots[n]!;
        nextMat.needsUpdate = true;
        fadeFrom = now;
      }
      if (fadeFrom >= 0) {
        const f = clamp((now - fadeFrom) / 900, 0, 1);
        nextMat.opacity = easeInOut(f);
        if (f >= 1) {
          screenMat.map = shots[n]!;
          screenMat.needsUpdate = true;
          nextMat.opacity = 0;
          slide = n;
          slideAt = now;
          fadeFrom = -1;
        }
      }
    }

    // Floating labels follow their anchors.
    scene.updateMatrixWorld();
    const show = clamp((intro - 0.7) / 0.3, 0, 1) * clamp(1 - up * 2.4, 0, 1);
    o.onChips(
      chipAnchors.map(({ obj, at }, i) => {
        tmp.copy(at);
        obj.localToWorld(tmp);
        tmp.project(camera);
        const stagger = clamp(show * 1.6 - i * 0.3, 0, 1);
        return { x: ((tmp.x + 1) / 2) * width, y: ((1 - tmp.y) / 2) * height, o: stagger };
      }),
    );
  };

  const render = (now: number) => {
    place(now);
    renderer.render(scene, camera);
  };

  const loop = (now: number) => {
    frame = 0;
    if (disposed || !active) return;
    render(now);
    frame = requestAnimationFrame(loop);
  };
  const kick = () => {
    if (!frame && active && !disposed && !o.still) frame = requestAnimationFrame(loop);
  };

  // First screen and the phone, then the scene appears; the other screens load after.
  Promise.all([load(o.screens[0]), load(o.phone)])
    .then(([first, ph]) => {
      if (disposed) return;
      shots[0] = first;
      screenMat.map = first;
      screenMat.color.set(0xffffff);
      screenMat.needsUpdate = true;
      // Cover the phone's screen (taller than the shot): crop the sides evenly.
      const img = ph.image as { width: number; height: number };
      const aShot = img.width / img.height;
      const aScreen = (PW - 0.06) / (PH - 0.06);
      if (aShot > aScreen) {
        ph.repeat.set(aScreen / aShot, 1);
        ph.offset.set((1 - aScreen / aShot) / 2, 0);
      }
      phoneScreenMat.map = ph;
      phoneScreenMat.color.set(0xffffff);
      phoneScreenMat.needsUpdate = true;
      renderer.compile(scene, camera);
      readyAt = performance.now();
      o.onReady();
      if (o.still) render(readyAt);
      else kick();
      o.screens.slice(1).forEach((url, i) =>
        load(url).then((t) => {
          if (!disposed) shots[i + 1] = t;
        }),
      );
    })
    .catch(() => {
      /* The wrapper keeps its still picture. */
    });

  return {
    setPointer(x, y) {
      if (o.still) return;
      pointer.x = clamp(x, -1, 1);
      pointer.y = clamp(y, -1, 1);
      kick();
    },
    setScroll(s) {
      scroll = s;
      if (o.still) return;
      kick();
    },
    setActive(on) {
      active = on;
      if (on) kick();
    },
    resize(w, h) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setSize(width, height, false);
      distance = fit();
      camera.updateProjectionMatrix();
      if (o.still || !frame) render(performance.now());
    },
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
