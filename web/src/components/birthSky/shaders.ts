// GLSL for the birth sky. Colours are written as they appear on screen (no linear workflow), so the scene matches
// the site's palette without tone mapping.

export const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// One sphere draws the daylight, the Milky Way, the mountains and the lake.
export const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform sampler2D uMilky, uLand;
uniform mat3 uToGalaxy;
uniform vec3 uSun, uMoon;
uniform float uSunAlt, uFold, uGround, uTime, uMoonLit;
const float PI = 3.14159265;

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

vec3 air(vec3 d) {
  float h = max(d.y, 0.0);
  float day = smoothstep(-7.0, 14.0, uSunAlt);
  vec3 night = mix(vec3(0.105, 0.125, 0.255), vec3(0.020, 0.024, 0.075), pow(h, 0.5));
  vec3 noon = mix(vec3(0.38, 0.55, 0.76), vec3(0.06, 0.15, 0.38), pow(h, 0.5));
  vec3 col = mix(night, noon, day);
  float dusk = exp(-pow((uSunAlt + 2.0) / 7.5, 2.0));
  float near = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5));
  col += dusk * exp(-h * 7.0) * mix(vec3(0.16, 0.08, 0.17), vec3(0.95, 0.42, 0.14), pow(near, 2.2)) * 0.85;
  col += dusk * exp(-h * 2.4) * vec3(0.20, 0.08, 0.16) * near;
  float s = max(dot(d, uSun), 0.0);
  if (uSunAlt > -4.0) col += vec3(1.0, 0.72, 0.38) * (pow(s, 40.0) * 0.30 + pow(s, 400.0) * 0.4);
  float m = max(dot(d, uMoon), 0.0);
  if (uMoon.y > -0.03) col += vec3(0.62, 0.70, 0.90) * pow(m, 90.0) * 0.16 * uMoonLit * (1.0 - day);
  return col;
}

vec3 galaxy(vec3 d) {
  vec3 g = uToGalaxy * d;
  vec2 uv = vec2(0.5 - atan(g.y, g.x) / (2.0 * PI), 0.5 + asin(clamp(g.z, -1.0, 1.0)) / PI);
  return texture2D(uMilky, uv).rgb;
}

void main() {
  vec3 d = normalize(vDir);
  float day = smoothstep(-7.0, 14.0, uSunAlt);
  float ground = uGround * (1.0 - smoothstep(0.02, 0.45, uFold));
  vec3 space = vec3(0.016, 0.015, 0.042) + 0.02 * vec3(0.6, 0.4, 1.0) * (0.5 + 0.5 * d.y);
  float airy = uGround * (1.0 - smoothstep(0.0, 0.6, uFold));
  vec3 milky = galaxy(d);
  vec3 col = mix(space, air(d), airy) + milky * 1.25 * (1.0 - day * 0.85 * airy);
  // The ground sinks away as the sky starts to fold.
  float sink = uFold * 1.6;
  float y = d.y + sink;
  if (ground > 0.001) {
    float az = atan(d.x, -d.z) / (2.0 * PI);
    float dusk = exp(-pow((uSunAlt + 2.0) / 7.5, 2.0));
    vec3 light = mix(vec3(0.150, 0.175, 0.30), vec3(0.86, 0.90, 0.95), day);
    light += dusk * vec3(0.20, 0.09, 0.06) + uMoonLit * step(0.0, uMoon.y) * (1.0 - day) * vec3(0.07, 0.085, 0.12);
    float elev = asin(clamp(y, -1.0, 1.0)) * 180.0 / PI;
    if (y < 0.0) {
      // The lake: a mirror near the shore, darker and clearer looking down.
      vec2 p = d.xz / max(-y, 0.004);
      float far = exp(y * 9.0);
      float r1 = noise(p * vec2(1.4, 1.4) + uTime * 0.25) + 0.5 * noise(p * 3.7 - uTime * 0.35) - 0.75;
      float r2 = noise(p * vec2(1.7, 1.2) + 40.0 - uTime * 0.22) + 0.5 * noise(p * 3.1 + 9.0 + uTime * 0.3) - 0.75;
      vec3 rd = normalize(vec3(d.x + r1 * 0.030, -y + abs(r2) * 0.045, d.z + r1 * 0.030));
      vec3 mirror = air(rd) + galaxy(rd) * 0.55 * (1.0 - day);
      float e2 = -elev * 1.05 + r2 * 1.1;
      vec4 land = texture2D(uLand, vec2(0.5 + az + r1 * 0.0011, clamp(e2 / 8.0, 0.0, 1.0)));
      mirror = mix(mirror, land.rgb * light * 0.8, land.a * step(e2, 8.0));
      vec3 deep = mix(vec3(0.012, 0.028, 0.062), vec3(0.03, 0.11, 0.19), day);
      vec3 water = mix(deep, mirror, 0.30 + 0.58 * far);
      vec3 m = vec3(uMoon.x, uMoon.y, uMoon.z);
      float glint = pow(max(dot(normalize(vec3(rd.x, rd.y * 0.35, rd.z)), normalize(vec3(m.x, m.y * 0.35, m.z))), 0.0), 900.0);
      if (uMoon.y > 0.0) water += vec3(0.75, 0.80, 0.92) * glint * 0.6 * uMoonLit * (1.0 - day);
      float sglint = pow(max(dot(normalize(vec3(rd.x, rd.y * 0.35, rd.z)), normalize(vec3(uSun.x, uSun.y * 0.35, uSun.z))), 0.0), 500.0);
      if (uSun.y > 0.0) water += vec3(1.0, 0.80, 0.50) * sglint * 0.8;
      col = mix(col, water, ground);
    } else if (elev < 8.0) {
      vec4 land = texture2D(uLand, vec2(0.5 + az, elev / 8.0));
      col = mix(col, land.rgb * light, land.a * ground);
    }
  }
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

export const STAR_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aPhase;
uniform float uPixel, uTime, uGround, uFold;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  float up = normalize(world.xyz).y;
  float under = uGround * (1.0 - smoothstep(0.0, 0.4, uFold));
  // Hidden by the hills near the horizon, faint through the lake below it.
  vAlpha = mix(1.0, up > 0.0 ? smoothstep(0.03, 0.11, up) : 0.32 * smoothstep(0.0, -0.12, up), under);
  vAlpha *= 0.86 + 0.14 * sin(uTime * 1.7 + aPhase);
  vColor = aColor;
  gl_PointSize = aSize * uPixel;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const STAR_FRAG = /* glsl */ `
precision mediump float;
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  gl_FragColor = vec4(vColor, a * a * vAlpha * uOpacity);
}`;

export const BODY_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vView;
void main() {
  vUv = uv;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const BODY_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform vec3 uLight;
uniform float uShift, uGlow, uUnder;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vView;
void main() {
  vec3 tex = texture2D(uMap, vec2(vUv.x + uShift, vUv.y)).rgb;
  float facing = max(dot(vNormal, vView), 0.0);
  vec3 col;
  if (uGlow > 0.5) {
    col = tex * (0.72 + 0.55 * facing) + vec3(0.30, 0.16, 0.02) * (1.0 - facing);
  } else {
    float l = dot(vNormal, uLight);
    float lit = pow(smoothstep(-0.05, 0.9, l), 0.75);
    col = tex * (0.085 + 1.12 * lit) * (0.62 + 0.38 * pow(facing, 0.5));
  }
  // Under the lake: dimmer and bluer, but always readable.
  vec3 deep = uGlow > 0.5 ? col * vec3(0.80, 0.66, 0.62) : col * vec3(0.42, 0.58, 0.80) + vec3(0.01, 0.035, 0.08);
  col = mix(col, deep, uUnder * 0.85);
  gl_FragColor = vec4(col, 1.0);
}`;

export const RING_FRAG = /* glsl */ `
precision highp float;
uniform float uUnder;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;           // 1.0 at the outer edge
  float k = (r - 0.55) / 0.45;
  if (k < 0.0 || k > 1.0) discard;
  float bands = 0.72 + 0.16 * sin(k * 46.0) + 0.10 * sin(k * 113.0 + 1.0);
  float gap = 1.0 - smoothstep(0.012, 0.0, abs(k - 0.62) - 0.022);
  float a = bands * smoothstep(0.0, 0.10, k) * smoothstep(1.0, 0.94, k) * (0.10 + 0.90 * gap);
  vec3 col = mix(vec3(0.62, 0.52, 0.38), vec3(0.94, 0.86, 0.68), bands);
  col = mix(col, col * vec3(0.42, 0.58, 0.80), uUnder * 0.85);
  gl_FragColor = vec4(col, a * 0.92);
}`;

export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Points that are not bodies are drawn as light, never as a planet. Kinds: 0 glow, 1 node, 2 Lilith, 3 Part of Fortune.
export const POINT_FRAG = /* glsl */ `
precision highp float;
uniform int uKind;
uniform vec3 uColor;
uniform float uTime, uStrength;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p), a = atan(p.y, p.x);
  float v = 0.0;
  vec3 col = uColor;
  if (uKind == 0) {
    float edge = smoothstep(1.0, 0.2, r);
    v = edge * edge * edge;
  } else if (uKind == 1) {
    float ring = exp(-pow((r - 0.52) / 0.045, 2.0));
    float haze = exp(-pow((r - 0.52) / 0.17, 2.0)) * 0.42;
    float sweep = 0.75 + 0.25 * sin(a * 2.0 + uTime * 0.8);
    v = (ring + haze) * sweep + exp(-r * r * 60.0) * 0.8;
  } else if (uKind == 2) {
    float disc = smoothstep(0.50, 0.47, r);
    float rim = exp(-pow((r - 0.52) / 0.055, 2.0)) + exp(-max(r - 0.52, 0.0) * 8.0) * step(0.52, r) * 0.45;
    rim *= 0.70 + 0.30 * cos(a - 2.2);
    gl_FragColor = vec4(mix(vec3(0.02, 0.01, 0.04), col, clamp(rim, 0.0, 1.0)), max(disc * 0.92, clamp(rim, 0.0, 1.0)) * uStrength);
    return;
  } else {
    float ring = exp(-pow((r - 0.56) / 0.04, 2.0));
    vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p;
    float cross = (exp(-pow(q.x / 0.035, 2.0)) + exp(-pow(q.y / 0.035, 2.0))) * step(r, 0.56);
    v = clamp(ring + cross * 0.8, 0.0, 1.0) + exp(-pow((r - 0.56) / 0.2, 2.0)) * 0.22;
  }
  gl_FragColor = vec4(col, v * uStrength);
}`;

// The zodiac belt: a ribbon around the sky that folds down into the flat ring of the chart wheel.
export const BELT_VERT = /* glsl */ `
attribute vec2 aBelt; // ecliptic longitude in radians, and -1 (south edge) to 1 (north edge)
uniform float uFold, uGround;
varying vec2 vBelt;
varying float vUp;
void main() {
  vBelt = aBelt;
  float b = aBelt.y * 0.1396; // 8 degrees, the traditional half-width of the zodiac
  vec3 sky = 100.0 * vec3(cos(b) * cos(aBelt.x), cos(b) * sin(aBelt.x), sin(b));
  float r = 92.0 + 8.0 * aBelt.y;
  vec3 wheel = vec3(r * cos(aBelt.x), r * sin(aBelt.x), 0.0);
  vec4 world = modelMatrix * vec4(mix(sky, wheel, uFold), 1.0);
  vUp = mix(1.0, smoothstep(-0.03, 0.03, normalize(world.xyz).y) * 0.55 + 0.45, uGround * (1.0 - uFold));
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const BELT_FRAG = /* glsl */ `
precision highp float;
uniform float uFold;
varying vec2 vBelt;
varying float vUp;
void main() {
  float s = vBelt.x / 0.5235988;
  float i = mod(floor(s), 12.0), f = fract(s);
  float element = mod(i, 4.0); // fire, earth, air, water
  vec3 tint = element < 0.5 ? vec3(0.92, 0.47, 0.36) : element < 1.5 ? vec3(0.50, 0.74, 0.50)
            : element < 2.5 ? vec3(0.93, 0.80, 0.48) : vec3(0.44, 0.63, 0.96);
  float w = fwidth(s);
  float seam = 1.0 - smoothstep(0.0, w * 1.6, min(f, 1.0 - f));
  float ew = fwidth(vBelt.y);
  float edge = 1.0 - smoothstep(0.0, ew * 1.6, 1.0 - abs(vBelt.y));
  float mid = (1.0 - smoothstep(0.0, ew * 1.3, abs(vBelt.y))) * step(0.5, fract(vBelt.x * 57.29578 / 1.5)) * (1.0 - uFold);
  float degree = fract(vBelt.x * 57.29578 / 5.0);
  float tick = (1.0 - smoothstep(0.0, fwidth(vBelt.x * 57.29578 / 5.0) * 1.3, min(degree, 1.0 - degree))) * step(vBelt.y, -0.84) * uFold;
  float fill = mix(0.075, 0.20, uFold);
  float lines = max(seam * 0.55, max(edge * 0.42, max(tick * 0.45, mid * 0.75)));
  vec3 col = mix(tint, vec3(0.94, 0.90, 1.0), clamp(lines, 0.0, 1.0) * 0.8);
  if (mid > 0.01) col = mix(col, vec3(1.0, 0.84, 0.50), mid);
  gl_FragColor = vec4(col, max(fill, lines) * vUp);
}`;
