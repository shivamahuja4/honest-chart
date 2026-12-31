import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, LineBasicMaterial, LineSegments,
  LinearFilter, LinearSRGBColorSpace, Matrix3, Matrix4, Mesh, NoColorSpace, PerspectiveCamera, PlaneGeometry, Points,
  Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, type Texture,
  CanvasTexture, TextureLoader, Vector3, WebGLRenderer, MeshBasicMaterial,
} from "three";

import { type BirthSkyChart, type Vec3, ecliptic, separate, skyMatrix, starDirection } from "@/lib/birthSky";
import { SIGNS } from "@/lib/chart";
import { GLYPH_PATHS } from "@/lib/pinGlyphs";
import { spread } from "@/lib/wheelSpread";

import * as GLSL from "./shaders";

// The 3D birth sky. Everything that belongs to the sky lives in one group in the ecliptic frame, turned by the
// engine's sidereal time so it hangs over the horizon as it did at the birth.
//
// The chart wheel is this same sky seen from outside, from above the Sun's path. So the fold does not swap one picture
// for another: the camera steps out through the pole of the ecliptic while the zodiac belt flattens into a ring.

const R = 100; // the sky's radius
const WHEEL = { body: 68, houseIn: 76, belt: 84, out: 100, aspect: 44, label: 55 };
const DEG = Math.PI / 180;
const BASE = "/sky/";

type Kind = "globe" | "point";
type Look = { kind: Kind; size: number; map?: string; shift?: number; point?: 1 | 2 | 3; color?: string };
// Sizes are for looking at, not to scale. `shift` turns the map so its best side faces the viewer.
const LOOKS: Record<string, Look> = {
  Sun: { kind: "globe", size: 3.1, map: "sun" },
  Moon: { kind: "globe", size: 2.9, map: "moon" },
  Mercury: { kind: "globe", size: 1.25, map: "mercury" },
  Venus: { kind: "globe", size: 1.75, map: "venus" },
  Mars: { kind: "globe", size: 1.6, map: "mars" },
  Jupiter: { kind: "globe", size: 2.6, map: "jupiter", shift: 0.4 },
  Saturn: { kind: "globe", size: 1.9, map: "saturn" },
  Uranus: { kind: "globe", size: 1.6, map: "uranus" },
  Neptune: { kind: "globe", size: 1.6, map: "neptune", shift: -0.43 },
  Pluto: { kind: "globe", size: 1.1, map: "pluto", shift: 0.5 },
  Chiron: { kind: "globe", size: 0.95, map: "chiron" },
  "North Node": { kind: "point", size: 2.6, point: 1, color: "#9fe8dc" },
  "South Node": { kind: "point", size: 2.6, point: 1, color: "#a9a2d8" },
  Lilith: { kind: "point", size: 2.5, point: 2, color: "#c78bff" },
  "Part of Fortune": { kind: "point", size: 2.4, point: 3, color: "#ffd98a" },
};

type Body = {
  name: string;
  holder: Group;
  dir: Vector3; // drawn direction in the ecliptic frame, after nudging neighbours apart
  truth: Vector3;
  wheel: Vector3;
  size: number;
  light: Vector3;
  mats: ShaderMaterial[];
};

/** `inner` is where a tag goes on the wheel: on the same spoke, nearer the centre. */
export type LabelSpot = { x: number; y: number; visible: boolean; under: boolean; r: number; inner?: { x: number; y: number } };
export type SceneOptions = {
  canvas: HTMLCanvasElement;
  reducedMotion: boolean;
  onPick: (name: string | null) => void;
  onLabels: (spots: Map<string, LabelSpot>, fold: number) => void;
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const vec = (v: Vec3) => new Vector3(...v);

export class BirthSkyScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(65, 1, 0.5, 2000);
  private sky = new Group();
  private uniforms = {
    uFold: { value: 0 }, uTime: { value: 0 }, uGround: { value: 1 }, uSunAlt: { value: -30 }, uPixel: { value: 1 },
    uSun: { value: new Vector3(0, -1, 0) }, uMoon: { value: new Vector3(0, -1, 0) }, uMoonLit: { value: 0 },
    uToGalaxy: { value: new Matrix3() }, uMilky: { value: null as Texture | null }, uLand: { value: null as Texture | null },
    uOpacity: { value: 1 },
  };
  private textures = new Map<string, Texture>();
  private data!: { stars: DataView; lines: DataView };
  private dome!: Mesh;
  private bodies: Body[] = [];
  private marks = new Map<string, { sky: Vector3; wheel: Vector3 }>();
  private signs: { sprite: Sprite; named: Texture; plain: Texture; sky: Vector3; wheel: Vector3 }[] = [];
  private wheelLines: { mat: MeshBasicMaterial; strength: number; pair?: [string, string] }[] = [];
  private houseSprites: SpriteMaterial[] = [];
  private constellations: LineSegments | null = null;
  private paths: Mesh | null = null;
  private wantConstellations = false;
  /** Full screen: there is no page to scroll, so the mouse wheel can zoom. */
  wheelZoom = false;
  private selected: string | null = null;

  // Looking around: degrees. The wheel can be tilted a little to show it is still a sky.
  private yaw = 90;
  private pitch = 12;
  private fov = 65;
  private to = { yaw: 90, pitch: 12, fov: 65 };
  private tilt = { x: 0, y: 0, toX: 0, toY: 0 };
  private zoom = 1;
  private drift = 0;
  private fold = 0;
  private foldTo = 0;
  private ascendant = 0;
  private pole = new Vector3(0, 1, 0);
  private wheelTurn = new Quaternion();

  private view = { w: 1, h: 1 };
  private frame = 0;
  private last = 0;
  private running = false;
  private pointers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private pinch = 0;
  private slow = 0;
  private cleanup: (() => void)[] = [];

  constructor(private o: SceneOptions) {
    this.renderer = new WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.sky.matrixAutoUpdate = false;
    this.scene.add(this.sky);
    this.bindInput();
  }

  // ---------- Loading ----------

  async load(onProgress: (share: number) => void) {
    const names = [...new Set(Object.values(LOOKS).flatMap((l) => (l.map ? [l.map] : [])))];
    const total = names.length + 4;
    let done = 0;
    const tick = <T,>(v: T) => { onProgress(++done / total); return v; };
    const loader = new TextureLoader();
    const tex = async (n: string) => {
      const t = await loader.loadAsync(`${BASE}${n}.webp`);
      t.colorSpace = NoColorSpace;
      t.wrapS = RepeatWrapping;
      this.textures.set(n, t);
      return tick(t);
    };
    const bin = async (n: string) => {
      const r = await fetch(`${BASE}${n}.bin`);
      if (!r.ok) throw new Error(`${n}.bin ${r.status}`);
      return tick(new DataView(await r.arrayBuffer()));
    };
    const [milky, land, stars, lines] = await Promise.all([tex("milkyway"), tex("land"), bin("stars"), bin("lines"), ...names.map(tex)]);
    // Longitude wraps in the shader, where mipmaps would draw a seam.
    for (const t of [milky as Texture, land as Texture]) {
      t.generateMipmaps = false;
      t.minFilter = LinearFilter;
    }
    const max = this.renderer.capabilities.maxTextureSize;
    if ((land as Texture<HTMLImageElement>).image.width > max) (land as Texture).image = shrink((land as Texture<HTMLImageElement>).image, max);
    this.uniforms.uMilky.value = milky as Texture;
    this.uniforms.uLand.value = land as Texture;
    this.data = { stars: stars as DataView, lines: lines as DataView };

    this.dome = new Mesh(new SphereGeometry(900, 48, 32), new ShaderMaterial({
      vertexShader: GLSL.SKY_VERT, fragmentShader: GLSL.SKY_FRAG, side: BackSide, depthWrite: false, depthTest: false, uniforms: this.uniforms,
    }));
    this.dome.renderOrder = -10;
    this.scene.add(this.dome);
    this.sky.add(this.makeBelt());
    this.makeSigns();
  }

  private makeBelt() {
    const N = 360, belt = new Float32Array((N + 1) * 2 * 2), index: number[] = [];
    for (let i = 0; i <= N; i++) {
      belt.set([(i / N) * Math.PI * 2, -1, (i / N) * Math.PI * 2, 1], i * 4);
      if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array((N + 1) * 2 * 3), 3));
    g.setAttribute("aBelt", new BufferAttribute(belt, 2));
    g.setIndex(index);
    const m = new Mesh(g, new ShaderMaterial({
      vertexShader: GLSL.BELT_VERT, fragmentShader: GLSL.BELT_FRAG, transparent: true, side: DoubleSide, depthWrite: false, depthTest: false,
      uniforms: this.uniforms,
    }));
    m.frustumCulled = false;
    m.renderOrder = 1;
    return m;
  }

  private makeSigns() {
    SIGNS.forEach((sign, i) => {
      const t = drawn(384, 256, (c) => {
        c.fillStyle = "#f1ecf7";
        c.save();
        c.translate(192 - 58, 24);
        c.scale(1.16, 1.16);
        c.fill(new Path2D(GLYPH_PATHS[sign]));
        c.restore();
        c.font = "600 46px system-ui, sans-serif";
        c.textAlign = "center";
        c.fillText(sign, 192, 214);
      });
      const plain = drawn(160, 160, (c) => {
        c.fillStyle = "#f1ecf7";
        c.translate(20, 20);
        c.scale(1.2, 1.2);
        c.fill(new Path2D(GLYPH_PATHS[sign]));
      });
      const sprite = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }));
      sprite.scale.set(12, 8, 1);
      sprite.renderOrder = 2;
      this.sky.add(sprite);
      const lon = i * 30 + 15;
      this.signs.push({ sprite, named: t, plain, sky: vec(ecliptic(lon, -11.5)).multiplyScalar(R), wheel: vec(ecliptic(lon)).multiplyScalar(92) });
    });
  }

  // ---------- A chart ----------

  setChart(chart: BirthSkyChart) {
    this.clearChart();
    const timed = chart.sky.sidereal_deg !== null;
    const [r0, r1, r2] = skyMatrix(chart);
    const m = new Matrix4().set(...r0, 0, ...r1, 0, ...r2, 0, 0, 0, 0, 1);
    this.sky.matrix.copy(m);
    this.sky.matrixWorldNeedsUpdate = true;
    const toWorld = (v: Vector3) => v.clone().applyMatrix4(m);
    this.uniforms.uGround.value = timed ? 1 : 0;

    const by = Object.fromEntries(chart.bodies.map((b) => [b.name, b]));
    const shown = chart.bodies.filter((b) => LOOKS[b.name]);
    const truth = shown.map((b) => ecliptic(b.longitude, chart.sky.bodies[b.name].latitude));
    const drawnDirs = separate(truth, shown.map((b) => (LOOKS[b.name].size * (b.name === "Saturn" ? 1.7 : 1.08)) / R));
    const wheelLons = spread(shown.map((b) => b.longitude), 10.5);

    const sun = ecliptic(by.Sun.longitude, chart.sky.bodies.Sun.latitude);
    const sunAt = vec(sun).multiplyScalar(chart.sky.bodies.Sun.distance_au ?? 1);
    const sunWorld = toWorld(vec(sun)), moonWorld = toWorld(vec(ecliptic(by.Moon.longitude, chart.sky.bodies.Moon.latitude)));
    this.uniforms.uSun.value.copy(sunWorld);
    this.uniforms.uMoon.value.copy(moonWorld);
    this.uniforms.uMoonLit.value = (1 - sunWorld.dot(moonWorld)) / 2;
    this.uniforms.uSunAlt.value = timed ? Math.asin(clamp(sunWorld.y, -1, 1)) / DEG : -40;
    this.uniforms.uOpacity.value = timed ? 1 - 0.62 * smooth(-7, 14, this.uniforms.uSunAlt.value) : 1;

    // World to galactic, for the Milky Way: undo the sky's turn and precession, then J2000 equatorial to galactic.
    const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((axis) => {
      const [ra, dec] = [Math.atan2(axis[1], axis[0]) / DEG, Math.asin(axis[2]) / DEG];
      return toWorld(vec(starDirection(ra, dec, chart.sky.precession_deg)));
    }); // where the J2000 equatorial axes point in this world
    const G = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.44482963, 0.7469822445], [-0.867666149, -0.1980763734, 0.4559837762]];
    const row = (g: number[]) => [0, 1, 2].map((k) => g[0] * cols[0].getComponent(k) + g[1] * cols[1].getComponent(k) + g[2] * cols[2].getComponent(k));
    const g = G.map(row);
    this.uniforms.uToGalaxy.value.set(g[0][0], g[0][1], g[0][2], g[1][0], g[1][1], g[1][2], g[2][0], g[2][1], g[2][2]);

    shown.forEach((b, i) => {
      const dist = chart.sky.bodies[b.name].distance_au;
      const light = dist && b.name !== "Sun" ? sunAt.clone().sub(vec(truth[i]).multiplyScalar(dist)).normalize() : vec(sun);
      this.bodies.push(this.makeBody(b.name, vec(truth[i]), vec(drawnDirs[i]), vec(ecliptic(wheelLons[i])).multiplyScalar(WHEEL.body), toWorld(light)));
    });

    this.makeStars(chart.sky.precession_deg);
    this.ascendant = chart.angles?.ascendant.longitude ?? 0;
    this.pole = toWorld(new Vector3(0, 0, 1));
    const up = toWorld(vec(ecliptic(this.ascendant + 270)));
    this.wheelTurn.setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(this.pole), up, this.pole));

    if (chart.angles) {
      const at = (lon: number) => ({ sky: vec(ecliptic(lon)).multiplyScalar(R), wheel: vec(ecliptic(lon)).multiplyScalar(107) });
      this.marks.set("Ascendant", at(chart.angles.ascendant.longitude));
      this.marks.set("Midheaven", at(chart.angles.midheaven.longitude));
      this.marks.set("Descendant", at(chart.angles.descendant.longitude));
      this.marks.set("Imum Coeli", at(chart.angles.imum_coeli.longitude));
    }
    this.makeWheel(chart, by);
    this.makeMoonPath(by["North Node"].longitude);
    this.select(null);
    this.home(true);
  }

  private clearChart() {
    for (const child of [...this.sky.children]) {
      if (child.userData.chart) {
        this.sky.remove(child);
        child.traverse((c) => {
          const m = c as Mesh;
          m.geometry?.dispose();
          for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) x.dispose();
        });
      }
    }
    this.bodies = [];
    this.wheelLines = [];
    this.houseSprites = [];
    this.marks.clear();
    this.constellations = null;
    this.paths = null;
  }

  private own<T extends Group | Mesh | Points | LineSegments | Sprite>(obj: T): T {
    obj.userData.chart = true;
    this.sky.add(obj);
    return obj;
  }

  private makeBody(name: string, truth: Vector3, dir: Vector3, wheel: Vector3, light: Vector3): Body {
    const look = LOOKS[name], holder = this.own(new Group()), mats: ShaderMaterial[] = [];
    holder.userData.name = name;
    const quad = (size: number, kind: number, color: string, strength: number, additive: boolean) => {
      const mat = new ShaderMaterial({
        vertexShader: GLSL.QUAD_VERT, fragmentShader: GLSL.POINT_FRAG, transparent: true, depthWrite: false, depthTest: false,
        ...(additive ? { blending: AdditiveBlending } : {}),
        uniforms: { uKind: { value: kind }, uColor: { value: hex(color) }, uTime: this.uniforms.uTime, uStrength: { value: strength } },
      });
      const q = new Mesh(new PlaneGeometry(size * 2, size * 2), mat);
      q.renderOrder = 4;
      return q;
    };
    if (look.kind === "point") {
      holder.add(quad(look.size * 1.9, look.point!, look.color!, 1, look.point !== 2));
    } else {
      if (name === "Sun") holder.add(quad(look.size * 4.2, 0, "#ff9d3c", 0.95, true));
      else if (name === "Moon") holder.add(quad(look.size * 2.4, 0, "#a9b8e8", 0.30, true));
      const mat = new ShaderMaterial({
        vertexShader: GLSL.BODY_VERT, fragmentShader: GLSL.BODY_FRAG, transparent: true, // sorted with the belt, so the belt stays behind
        uniforms: { uMap: { value: this.textures.get(look.map!) }, uLight: { value: light.clone() }, uShift: { value: look.shift ?? 0 },
          uGlow: { value: name === "Sun" ? 1 : 0 }, uUnder: { value: 0 } },
      });
      mats.push(mat);
      const ball = new Mesh(GLOBE, mat);
      ball.scale.setScalar(look.size);
      ball.renderOrder = 5;
      holder.add(ball);
      if (name === "Saturn") {
        const ringMat = new ShaderMaterial({ vertexShader: GLSL.QUAD_VERT, fragmentShader: GLSL.RING_FRAG, transparent: true, side: DoubleSide,
          depthWrite: false, uniforms: { uUnder: mat.uniforms.uUnder } });
        const ring = new Mesh(new PlaneGeometry(look.size * 4.7, look.size * 4.7), ringMat);
        ring.rotation.set(-1.22, 0.32, 0);
        ring.renderOrder = 6;
        holder.add(ring);
      }
    }
    return { name, holder, dir, truth, wheel, size: look.size, light, mats };
  }

  private makeStars(precession: number) {
    const d = this.data.stars, n = d.byteLength / 6;
    const pos = new Float32Array(n * 3), size = new Float32Array(n), col = new Float32Array(n * 3), phase = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const ra = (d.getUint16(i * 6, true) / 65535) * 360, dec = (d.getUint16(i * 6 + 2, true) / 65535) * 180 - 90;
      const mag = (d.getUint8(i * 6 + 4) / 255) * 8 - 2, bv = (d.getUint8(i * 6 + 5) / 255) * 2.4 - 0.4;
      pos.set(starDirection(ra, dec, precession).map((v) => v * 500), i * 3);
      size[i] = 2.1 + Math.pow(Math.max(0, 6.2 - mag), 1.5) * 0.52;
      const t = clamp((bv + 0.3) / 1.8, 0, 1), b = clamp(1.25 - mag * 0.11, 0.55, 1);
      col.set([(0.66 + 0.34 * Math.min(1, t * 2.2)) * b, (0.78 + 0.18 * Math.min(1, t * 2) - 0.28 * Math.max(0, t - 0.5)) * b, (1 - 0.62 * t) * b], i * 3);
      phase[i] = (i * 2.399) % 6.283;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3));
    g.setAttribute("aSize", new BufferAttribute(size, 1));
    g.setAttribute("aColor", new BufferAttribute(col, 3));
    g.setAttribute("aPhase", new BufferAttribute(phase, 1));
    const stars = this.own(new Points(g, new ShaderMaterial({ vertexShader: GLSL.STAR_VERT, fragmentShader: GLSL.STAR_FRAG, transparent: true,
      depthWrite: false, depthTest: false, blending: AdditiveBlending, uniforms: this.uniforms })));
    stars.frustumCulled = false;
    stars.renderOrder = -5;

    const l = this.data.lines, count = l.byteLength / 10, lp = new Float32Array(count * 6), lc = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      for (const e of [0, 1]) {
        const ra = (l.getUint16(i * 10 + 2 + e * 4, true) / 65535) * 360, dec = (l.getUint16(i * 10 + 4 + e * 4, true) / 65535) * 180 - 90;
        lp.set(starDirection(ra, dec, precession).map((v) => v * 499), i * 6 + e * 3);
        lc.set(l.getUint16(i * 10, true) ? [1, 0.86, 0.6] : [0.36, 0.42, 0.62], i * 6 + e * 3);
      }
    }
    const lg = new BufferGeometry();
    lg.setAttribute("position", new BufferAttribute(lp, 3));
    lg.setAttribute("color", new BufferAttribute(lc, 3));
    this.constellations = this.own(new LineSegments(lg, new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false })));
    this.constellations.frustumCulled = false;
    this.constellations.renderOrder = -4;
    this.constellations.visible = this.wantConstellations;
  }

  // The flat parts of the wheel, all lying in the plane of the ecliptic. They appear as the sky finishes folding.
  private makeWheel(chart: BirthSkyChart, by: Record<string, { longitude: number }>) {
    const strip = (points: Vector3[], width: number, color: string, strength: number, pair?: [string, string]) => {
      const p: number[] = [], idx: number[] = [];
      for (let i = 0; i + 1 < points.length; i += 2) {
        const [a, b] = [points[i], points[i + 1]];
        const n = new Vector3(a.y - b.y, b.x - a.x, 0).normalize().multiplyScalar(width / 2), k = p.length / 3;
        for (const [q, s] of [[a, 1], [a, -1], [b, 1], [b, -1]] as const) p.push(q.x + n.x * s, q.y + n.y * s, 0);
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
      g.setIndex(idx);
      const mat = new MeshBasicMaterial({ color: hex(color), transparent: true, opacity: 0, side: DoubleSide, depthWrite: false, depthTest: false });
      const m = this.own(new Mesh(g, mat));
      m.renderOrder = 2;
      this.wheelLines.push({ mat, strength, pair });
    };
    const on = (lon: number, r: number) => vec(ecliptic(lon)).multiplyScalar(r);
    const circle = (r: number) => Array.from({ length: 180 }, (_, i) => [on(i * 2, r), on(i * 2 + 2, r)]).flat();
    strip([...circle(WHEEL.aspect), ...(chart.houses ? circle(WHEEL.houseIn) : [])], 0.3, "#8f83ad", 0.8);
    if (chart.houses) {
      const minor = chart.houses.cusps.filter((c) => c.house % 3 !== 1), main = chart.houses.cusps.filter((c) => c.house % 3 === 1);
      strip(minor.flatMap((c) => [on(c.longitude, WHEEL.aspect), on(c.longitude, WHEEL.belt)]), 0.25, "#8f83ad", 0.7);
      strip(main.flatMap((c) => [on(c.longitude, WHEEL.aspect), on(c.longitude, WHEEL.out + 2)]), 0.65, "#f1ecf7", 0.95);
      chart.houses.cusps.forEach((c, i, all) => {
        const mid = c.longitude + (((all[(i + 1) % 12].longitude - c.longitude + 360) % 360) / 2);
        const t = drawn(96, 96, (x) => {
          x.fillStyle = "#cfc5e2";
          x.font = "600 60px system-ui, sans-serif";
          x.textAlign = "center";
          x.textBaseline = "middle";
          x.fillText(String(c.house), 48, 52);
        });
        const s = this.own(new Sprite(new SpriteMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, depthWrite: false })));
        s.position.copy(on(mid, (WHEEL.houseIn + WHEEL.belt) / 2));
        s.scale.setScalar(6.4);
        s.renderOrder = 3;
        this.houseSprites.push(s.material);
      });
    }
    for (const a of chart.aspects) {
      if (a.aspect === "conjunction" || !by[a.a] || !by[a.b]) continue;
      strip([on(by[a.a].longitude, WHEEL.aspect), on(by[a.b].longitude, WHEEL.aspect)], a.orb < 2 ? 0.6 : 0.36,
        a.aspect === "square" || a.aspect === "opposition" ? "#f08a74" : "#7fb0f0", 0.85, [a.a, a.b]);
    }
    // A tick from each true degree to the planet's place, which is nudged when the wheel is crowded.
    for (const b of this.bodies) {
      const lon = by[b.name].longitude;
      strip([on(lon, WHEEL.aspect), on(lon, WHEEL.aspect + 2.4)], 0.6, "#f1ecf7", 0.9);
    }
  }

  // The Moon's path, shown with the nodes: a circle tilted 5.1° to the Sun's path, crossing it at the two nodes.
  private makeMoonPath(node: number) {
    const N = 360, p = new Float32Array((N + 1) * 6), idx: number[] = [], i0 = 5.145 * DEG;
    const x = vec(ecliptic(node)), y = vec(ecliptic(node + 90)).multiplyScalar(Math.cos(i0)).add(new Vector3(0, 0, Math.sin(i0)));
    const n = x.clone().cross(y);
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, c = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)).multiplyScalar(R);
      p.set([...c.clone().addScaledVector(n, 0.16).toArray(), ...c.addScaledVector(n, -0.16).toArray()], i * 6);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(p, 3));
    g.setIndex(idx);
    this.paths = this.own(new Mesh(g, new MeshBasicMaterial({ color: hex("#cfe0ff"), transparent: true, opacity: 0.9, side: DoubleSide, depthTest: false, depthWrite: false })));
    this.paths.renderOrder = 3;
    this.paths.visible = false;
  }

  // ---------- Controls ----------

  /** Look at the most telling part of the sky: the Moon if it is up, else the rising sign. */
  home(now = false) {
    const moon = this.uniforms.uMoon.value;
    const timed = this.uniforms.uGround.value > 0;
    const target = !timed || moon.y > 0.05 ? moon : this.world(this.marks.get("Ascendant")!.sky);
    this.aim(target, 65, 0);
    this.to.pitch = timed ? clamp(this.to.pitch, 9, 24) : 0;
    this.tilt.toX = this.tilt.toY = 0;
    this.zoom = 1;
    if (now) {
      this.yaw = this.to.yaw;
      this.pitch = this.to.pitch;
      this.fov = 65;
    }
  }

  private world = (v: Vector3) => v.clone().applyMatrix4(this.sky.matrix);

  private aim(dir: Vector3, fov: number, lower: number) {
    const d = dir.clone().normalize();
    const yaw = Math.atan2(d.x, -d.z) / DEG;
    this.to.yaw = this.yaw + ((((yaw - this.yaw) % 360) + 540) % 360) - 180;
    this.to.pitch = clamp(Math.asin(clamp(d.y, -1, 1)) / DEG - lower, -88, 88);
    this.to.fov = fov;
  }

  select(name: string | null) {
    this.selected = name;
    if (this.paths) this.paths.visible = name === "North Node" || name === "South Node";
    if (!name || this.foldTo === 1) return;
    const mark = this.marks.get(name), body = this.bodies.find((b) => b.name === name);
    // Phones show the details over the lower half, so the planet goes in the upper half.
    const narrow = this.camera.aspect < 0.9;
    if (body) this.aim(this.world(body.dir), narrow ? 40 : 30, narrow ? 8 : 0);
    else if (mark) this.aim(this.world(mark.sky), narrow ? 60 : 50, narrow ? 8 : -4);
  }

  look(yaw: number, pitch: number) {
    if (this.foldTo === 1) {
      this.tilt.toY = clamp(this.tilt.toY - yaw * 0.012, -0.95, 0.95);
      this.tilt.toX = clamp(this.tilt.toX + pitch * 0.012, -0.95, 0.95);
      return;
    }
    this.to.yaw += yaw;
    this.to.pitch = clamp(this.to.pitch + pitch, -88, 88);
  }

  zoomBy(f: number) {
    if (this.foldTo === 1) this.zoom = clamp(this.zoom * f, 0.45, 1.25);
    else this.to.fov = clamp(this.to.fov * f, 16, 85);
  }

  setFold(on: boolean) {
    this.foldTo = on ? 1 : 0;
    this.tilt.toX = this.tilt.toY = 0;
    this.zoom = 1;
    if (this.o.reducedMotion) this.fold = this.foldTo;
  }

  setConstellations(on: boolean) {
    this.wantConstellations = on;
    if (this.constellations) this.constellations.visible = on;
  }

  /** A slow pan while the tour plays: degrees of turn a second. */
  setDrift(v: number) {
    this.drift = this.o.reducedMotion ? 0 : v;
  }

  private bindInput() {
    const c = this.o.canvas;
    const listen = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      c.addEventListener(t, f, opts);
      this.cleanup.push(() => c.removeEventListener(t, f, opts));
    };
    listen("pointerdown", (e) => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) this.moved = 0;
      this.pinch = 0;
    });
    listen("pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()], gap = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch) this.zoomBy(this.pinch / gap);
        this.pinch = gap;
        return;
      }
      const k = this.foldTo === 1 ? 0.35 : this.fov / c.clientHeight;
      this.look(-dx * k, dy * k);
    });
    const end = (e: PointerEvent) => {
      const had = this.pointers.delete(e.pointerId);
      if (had && e.type === "pointerup" && this.moved < 8 && !this.pointers.size) this.o.onPick(this.pick(e));
    };
    listen("pointerup", end);
    listen("pointercancel", end);
    listen("wheel", (e) => {
      // Page scroll stays page scroll. Zoom needs Ctrl (which trackpad pinches send) or the full screen view.
      if (!e.ctrlKey && !this.wheelZoom) return;
      e.preventDefault();
      this.zoomBy(Math.exp(clamp(e.deltaY, -60, 60) * 0.004));
    }, { passive: false });
  }

  private pick(e: PointerEvent): string | null {
    const box = this.o.canvas.getBoundingClientRect();
    const spots = this.spots(box.width, box.height);
    let best: string | null = null, near = 26;
    for (const [name, s] of spots) {
      if (!s.visible) continue;
      const d = Math.hypot(e.clientX - box.left - s.x, e.clientY - box.top - s.y) - s.r;
      if (d < near) [best, near] = [name, d];
    }
    return best;
  }

  // ---------- Drawing ----------

  resize(w: number, h: number) {
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.view = { w, h };
    this.camera.aspect = w / h;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const step = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      // Slow devices: draw fewer pixels rather than fewer frames.
      this.slow = now - this.last > 40 ? this.slow + 1 : Math.max(0, this.slow - 1);
      if (this.slow > 45 && this.renderer.getPixelRatio() > 1) {
        this.renderer.setPixelRatio(Math.max(1, this.renderer.getPixelRatio() - 0.5));
        this.resize(this.o.canvas.clientWidth, this.o.canvas.clientHeight);
        this.slow = 0;
      }
      this.last = now;
      this.tick(dt);
      this.render();
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  private tick(dt: number) {
    if (!this.o.reducedMotion) this.uniforms.uTime.value += dt;
    this.fold = this.foldTo > this.fold ? Math.min(1, this.fold + dt / 3.4) : Math.max(this.foldTo, this.fold - dt / 2.6);
    const k = this.o.reducedMotion ? 1 : 1 - Math.exp(-dt * 5.5);
    this.to.yaw += this.drift * dt;
    this.yaw += (this.to.yaw - this.yaw) * k;
    this.pitch += (this.to.pitch - this.pitch) * k;
    this.fov += (this.to.fov - this.fov) * k;
    this.tilt.x += (this.tilt.toX - this.tilt.x) * k;
    this.tilt.y += (this.tilt.toY - this.tilt.y) * k;
  }

  private render() {
    const f = this.fold;
    const bend = smooth(0.12, 0.92, f); // the belt and planets
    const step = smooth(0, 1, f); // the camera
    const flat = smooth(0.8, 1, f); // the lines of the wheel
    this.uniforms.uFold.value = bend;
    this.uniforms.uPixel.value = this.renderer.getPixelRatio();

    // Inside, the camera turns on the spot. Outside, it hangs over the pole of the ecliptic with the Ascendant at 9 o'clock.
    const inside = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -this.yaw * DEG)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), this.pitch * DEG));
    const tilt = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), this.tilt.y).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), this.tilt.x));
    const outside = this.wheelTurn.clone().multiply(tilt);
    const wheelFov = 38, half = Math.tan((wheelFov / 2) * DEG);
    const room = this.marks.size ? 115 : 104;
    // The wheel fits between the title and the buttons.
    const { w, h } = this.view, clear = Math.min(150, h * 0.22);
    const dist = (room / (half * Math.min((h - clear) / h, this.camera.aspect))) * this.zoom;
    this.camera.setViewOffset(w, h, 0, 18 * step, w, h);
    this.camera.quaternion.slerpQuaternions(inside, outside, smooth(0, 0.78, f));
    this.camera.position.set(0, 0, 1).applyQuaternion(outside).multiplyScalar(dist * Math.pow(step, 1.6));
    const portrait = this.camera.aspect < 1 ? 1.12 : 1;
    this.camera.fov = this.fov * portrait * (1 - step) + wheelFov * step;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.dome.position.copy(this.camera.position);
    if (this.constellations) (this.constellations.material as LineBasicMaterial).opacity = 0.55 * (1 - bend * 0.85);
    this.uniforms.uOpacity.value = this.uniforms.uGround.value ? (1 - 0.62 * smooth(-7, 14, this.uniforms.uSunAlt.value) * (1 - bend)) * (1 - 0.45 * bend) : 1 - 0.45 * bend;

    for (const s of this.signs) {
      s.sprite.position.lerpVectors(s.sky, s.wheel, bend);
      if (bend > 0.5) s.sprite.scale.set(11, 11, 1);
      else s.sprite.scale.set(15, 10, 1);
      s.sprite.material.map = bend > 0.5 ? s.plain : s.named;
      const under = this.world(s.sky).y < 0 && this.uniforms.uGround.value > 0 ? 0.55 : 0.95;
      s.sprite.material.opacity = under + (0.95 - under) * bend;
    }
    // In the wheel, light falls from the upper left, so every globe reads as round.
    const studio = new Vector3(-0.55, 0.5, 0.75).normalize().applyQuaternion(this.camera.quaternion);
    const inverse = new Quaternion().setFromRotationMatrix(this.sky.matrix).invert();
    const face = inverse.multiply(this.camera.quaternion.clone());
    for (const b of this.bodies) {
      b.holder.position.lerpVectors(b.dir.clone().multiplyScalar(R), b.wheel, bend);
      // Turned to the viewer: from inside the sky the Moon keeps the side it always shows us.
      b.holder.quaternion.copy(face);
      const picked = this.selected === b.name;
      const grow = 1 + bend;
      b.holder.scale.setScalar(picked ? grow * 1.25 : grow);
      const under = this.world(b.dir).y < 0 && this.uniforms.uGround.value > 0 ? 1 - bend : 0;
      for (const m of b.mats) {
        m.uniforms.uUnder.value = under;
        (m.uniforms.uLight.value as Vector3).copy(b.light).lerp(studio, bend).normalize();
      }
    }
    const lit = this.selected && this.wheelLines.some((l) => l.pair?.includes(this.selected!));
    for (const l of this.wheelLines) l.mat.opacity = flat * l.strength * (l.pair && lit && !l.pair.includes(this.selected!) ? 0.14 : 1);
    for (const m of this.houseSprites) m.opacity = flat;
    this.renderer.render(this.scene, this.camera);
    this.o.onLabels(this.spots(this.o.canvas.clientWidth, this.o.canvas.clientHeight), bend);
  }

  private spots(w: number, h: number): Map<string, LabelSpot> {
    const out = new Map<string, LabelSpot>(), bend = this.uniforms.uFold.value;
    const scale = h / 2 / Math.tan((this.camera.fov / 2) * DEG);
    const put = (name: string, local: Vector3, size: number, up: boolean, on?: { x: number; y: number }) => {
      const p = local.applyMatrix4(this.sky.matrix), depth = p.clone().applyMatrix4(this.camera.matrixWorldInverse).z;
      const s = p.project(this.camera);
      out.set(name, { x: ((s.x + 1) / 2) * w, y: ((1 - s.y) / 2) * h, r: (size / Math.max(1, -depth)) * scale, under: !up, inner: on,
        visible: depth < -1 && Math.abs(s.x) < 1.02 && Math.abs(s.y) < 1.02 });
    };
    const grounded = this.uniforms.uGround.value > 0;
    const inner = (b: Body) => {
      if (bend < 0.9) return undefined;
      const s = b.wheel.clone().setLength(WHEEL.label).applyMatrix4(this.sky.matrix).project(this.camera);
      return { x: ((s.x + 1) / 2) * w, y: ((1 - s.y) / 2) * h };
    };
    for (const b of this.bodies) put(b.name, b.holder.position.clone(), b.size * b.holder.scale.x, !grounded || bend > 0.5 || this.world(b.dir).y >= 0, inner(b));
    for (const [name, m] of this.marks) put(name, m.sky.clone().lerp(m.wheel, bend), 0, bend > 0.5 || this.world(m.sky).y >= -0.5);
    if (grounded && bend < 0.05) {
      for (const [name, az] of [["N", 0], ["E", 90], ["S", 180], ["W", 270]] as const) {
        const dir = new Vector3(Math.sin(az * DEG), 0, -Math.cos(az * DEG)).multiplyScalar(R);
        put(name, dir.applyMatrix4(this.sky.matrix.clone().invert()), 0, true);
      }
    }
    return out;
  }

  /** The current view as a picture, `draw` adding text on top. */
  async picture(w: number, h: number, draw: (c: CanvasRenderingContext2D, spots: Map<string, LabelSpot>, fold: number) => void): Promise<Blob | null> {
    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.resize(w, h);
    this.render();
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const c = out.getContext("2d")!;
    c.drawImage(this.renderer.domElement, 0, 0, w, h);
    draw(c, this.spots(w, h), this.uniforms.uFold.value);
    this.renderer.setPixelRatio(ratio);
    this.resize(this.o.canvas.clientWidth, this.o.canvas.clientHeight);
    this.render();
    return new Promise((done) => out.toBlob(done, "image/png"));
  }

  dispose() {
    this.stop();
    this.cleanup.forEach((f) => f());
    this.clearChart();
    this.textures.forEach((t) => t.dispose());
    this.renderer.dispose();
  }
}

// The middle of each map faces +Z, which is turned to the viewer.
const GLOBE = new SphereGeometry(1, 64, 40).rotateY(-Math.PI / 2);

const hex = (c: string) => new Color().setStyle(c, LinearSRGBColorSpace);

function drawn(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): Texture {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  paint(el.getContext("2d")!);
  const t = new CanvasTexture(el);
  t.colorSpace = NoColorSpace;
  t.anisotropy = 4;
  return t;
}

function shrink(img: HTMLImageElement, width: number): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = Math.round((img.height * width) / img.width);
  el.getContext("2d")!.drawImage(img, 0, 0, el.width, el.height);
  return el;
}
