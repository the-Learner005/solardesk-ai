// The program that runs on the graphics card, once for every pixel: follow a
// line of sight into the scene, find what it hits (panel, grass, hill or sky)
// and work out the light there. Distances are in metres.

export const VERTEX = `#version 300 es
void main() {
  gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0);
}`

export const FRAGMENT = `#version 300 es
precision highp float;
out vec4 result;

uniform vec2 uSize;
uniform vec3 uSun, uTop, uMiddle, uLow, uGlow, uDirect;
uniform float uFocal, uHorizon, uHeight, uLook, uTravel, uTime;
uniform float uStrength, uAmbient, uStars, uClouds, uMoon;

// One row: two panels high, tilted towards the camera, with a path every 12 panels.
const float ROW = 7.4;
const float LENGTH = 4.56;
const float TILT = 0.27;
const float LOW_EDGE = 0.7;
const float PANEL_W = 1.134;
const float PANEL_H = 2.28;
const float TABLE = PANEL_W * 12.0;
const float PATH = 2.6;
const float COS = 0.96377;
const float SIN = 0.26673;
const float TOP = LOW_EDGE + LENGTH * SIN;
const vec3 UP = vec3(0.0, COS, -SIN);

float hash(vec2 p) {
  // Whole-number maths, so every graphics card gives exactly the same answer.
  uvec2 q = uvec2(ivec2(floor(p * 8.0))) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  return float(n ^ (n >> 15)) / 4294967295.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p, int steps) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < steps; i++) {
    sum += size * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    size *= 0.5;
  }
  return sum / (1.0 - size * 2.0);
}

// detail: 5 for the sky itself, 3 for its reflection, which leaves out the sun
// because field() draws that as one smooth shape.
vec3 sky(vec3 d, int detail) {
  float y = max(d.y, 0.0);
  vec3 col = mix(uLow, uMiddle, smoothstep(0.0, 0.26, y));
  col = mix(col, uTop, smoothstep(0.1, 0.7, y));

  float near = max(dot(d, uSun), 0.0);
  float low = 1.0 - smoothstep(0.1, 0.8, uSun.y);
  float direct = detail > 3 ? 1.0 : 0.0;
  col += uGlow * (pow(near, 8.0) * 0.17 * low + direct * (pow(near, 80.0) * 0.4 + pow(near, 500.0) * 1.1 + pow(near, 2500.0) * 4.0 * (1.0 - uMoon))) * mix(1.0, 0.45, uMoon);

  if (uStars > 0.01 && detail > 3) {
    vec2 p = d.xy / (d.z + 0.6) * 260.0;
    float star = hash(floor(p));
    float spot = 1.0 - smoothstep(0.0, 0.26, length(fract(p) - 0.5));
    float twinkle = 0.65 + 0.35 * sin(uTime * 1.7 + star * 900.0);
    col += step(0.988, star) * spot * twinkle * uStars * smoothstep(0.03, 0.3, y) * 0.6 * hash(floor(p) + 3.0);
  }

  // The sun, or the moon with its darker patches.
  float disc = smoothstep(mix(0.9998, 0.99988, uMoon), mix(0.99998, 0.99991, uMoon), near);
  float face = mix(14.0, 0.75 + 0.35 * noise(d.xy * 130.0), uMoon);
  float lit = mix(smoothstep(0.02, 0.5, uStrength), min(uStrength * 4.0, 1.2), uMoon);

  // Clouds on a high flat layer, so they shrink towards the horizon.
  if (y > 0.015) {
    vec2 p = d.xz / (d.y + 0.11) * 0.75 + vec2(uTime * 0.016, uTravel * 0.004);
    vec2 warp = vec2(fbm(p * 0.8 + 3.1, 3), fbm(p * 0.8 - 8.2, 3));
    p += warp * 0.9;
    float body = fbm(p, detail);
    float cover = smoothstep(0.75 - uClouds * 0.38, 0.95 - uClouds * 0.2, body);
    float shade = clamp((body - fbm(p + normalize(uSun.xz + 0.001) * 0.16, 3)) * 2.4 + 0.5, 0.0, 1.0);
    vec3 dark = mix(uMiddle, uLow, 0.45) * 0.82 + uAmbient * 0.04;
    vec3 bright = mix(uLow, uDirect, 0.6) * (0.35 + 0.5 * min(uStrength, 1.4)) + uGlow * pow(near, 5.0) * 0.8 * low * (1.0 - uMoon);
    col = mix(col, mix(dark, bright, shade), cover * 0.8 * smoothstep(0.015, 0.16, y) * (1.0 - 0.75 * pow(near, 400.0)));
  }
  return col + direct * disc * face * lit * uDirect;
}

// How much of a pixel a thin line covers; far lines fade instead of flickering.
float line(float x, float period, float width, float pixel) {
  float d = abs(mod(x + period * 0.5, period) - period * 0.5);
  float w = max(width, pixel);
  return (width / w) * (1.0 - smoothstep(w - pixel * 0.5, w + pixel * 0.5, d));
}

// The first row a ray meets. Gives the distance, the place on the table and the row number.
bool hitRow(vec3 from, vec3 dir, float start, int tries, out float dist, out vec2 place, out vec2 id) {
  float row = floor((from.z + dir.z * start) / ROW);
  float turn = dir.z < 0.0 ? -1.0 : 1.0;
  float facing = dot(dir, UP);
  if (abs(facing) < 1e-4) return false;
  for (int i = 0; i < tries; i++) {
    dist = dot(vec3(0.0, LOW_EDGE, row * ROW) - from, UP) / facing;
    vec3 p = from + dir * dist;
    float up = (p.z - row * ROW) / COS;
    float x = p.x + PATH * 0.5;
    float table = floor(x / (TABLE + PATH));
    float along = x - table * (TABLE + PATH) - PATH;
    if (dist > 0.0 && up > 0.0 && up < LENGTH && along > 0.0) {
      place = vec2(along, up);
      id = vec2(table, row);
      return true;
    }
    row += turn;
  }
  return false;
}

vec3 haze(vec3 col, vec3 dir, float dist) {
  float near = max(dot(normalize(vec3(dir.x, 0.02, dir.z)), uSun), 0.0);
  vec3 air = mix(uLow, uMiddle, 0.25) * 0.92 + uGlow * pow(near, 9.0) * 0.22 * (1.0 - uMoon);
  return mix(col, air, 1.0 - exp(-pow(dist / 270.0, 1.25)));
}

vec3 field(vec3 eye, vec3 dir) {
  float pixel = 1.0 / (uSize.y * uFocal);
  float dist; vec2 place, id;
  vec3 sunlight = uDirect * uStrength;
  vec3 shadeLight = mix(uMiddle, uLow, 0.35) * uAmbient;

  if (hitRow(eye, dir, (TOP - eye.y) / dir.y, 9, dist, place, id) && dist < -eye.y / dir.y) {
    vec2 panel = floor(place / vec2(PANEL_W, PANEL_H));
    vec2 inside = place - panel * vec2(PANEL_W, PANEL_H);
    float px = dist * pixel, py = px / max(-dot(dir, UP), 0.04);
    float own = hash(panel + id * 17.0);

    float frame = max(line(inside.x, PANEL_W, 0.02, px), line(inside.y, PANEL_H, 0.022, py));
    float cells = max(line(inside.x - 0.02, (PANEL_W - 0.04) / 6.0, 0.0035, px), line(inside.y - 0.022, (PANEL_H - 0.044) / 24.0, 0.002, py));
    cells = max(cells, line(inside.y - PANEL_H * 0.5, PANEL_H, 0.008, py));
    float wires = line(inside.x - 0.02, (PANEL_W - 0.04) / 60.0, 0.0006, px);

    // No two panels are mounted perfectly alike, so each catches the sky a little differently.
    vec3 n = normalize(UP + vec3(own - 0.5, 0.0, hash(panel - id * 9.0) - 0.5) * 0.022);
    vec3 bounce = reflect(dir, n);
    bounce.y = abs(bounce.y);
    float edge = 0.045 + 0.955 * pow(1.0 - max(-dot(dir, n), 0.0), 5.0);
    float direct = max(dot(n, uSun), 0.0);

    vec3 glass = mix(vec3(0.006, 0.011, 0.026), vec3(0.009, 0.017, 0.04), own);
    glass += (cells * 0.13 + wires * 0.1) * vec3(0.8, 0.9, 1.0);
    vec3 col = glass * (sunlight * direct + shadeLight * 1.6);
    // The sun's reflection uses the shared angle of the table, not each panel's
    // own, so it stays one shape that glides over the panels.
    vec3 mirror = reflect(dir, UP);
    float spark = max(dot(normalize(vec3(mirror.x, abs(mirror.y), mirror.z)), uSun), 0.0);
    col += sky(bounce, 3) * (edge * 1.25 + 0.05) * 0.85;
    col += sunlight * (pow(spark, 900.0) * 0.16 + pow(spark, 160.0) * 0.07 + pow(spark, 30.0) * 0.035) * smoothstep(-0.01, 0.03, uSun.y);
    vec3 metal = vec3(0.5, 0.52, 0.55) * (sunlight * (direct * 0.8 + 0.06) + shadeLight * 1.3);
    return haze(mix(col, metal, frame), dir, dist);
  }

  // Grass and bare earth between the rows.
  dist = -eye.y / dir.y;
  vec3 p = eye + dir * dist;
  float patches = fbm(p.xz * 0.17, 4);
  float blades = mix(noise(p.xz * vec2(21.0, 9.0)) * 0.6 + noise(p.xz * 5.0) * 0.4, 0.5, smoothstep(12.0, 70.0, dist));
  vec3 col = mix(vec3(0.05, 0.085, 0.024), vec3(0.19, 0.165, 0.085), smoothstep(0.32, 0.72, patches));
  col *= 0.5 + blades;
  float lit = 1.0, d2; vec2 a, b;
  if (uSun.y > 0.02 && hitRow(p + vec3(0.0, 0.01, 0.0), uSun, 0.0, 4, d2, a, b)) lit = 0.0;
  // Close under a table very little sky is visible.
  float under = mod(p.z, ROW) / (LENGTH * COS);
  float open = under < 1.0 ? 0.35 + 0.25 * under : 1.0;
  col *= sunlight * max(uSun.y, 0.0) * lit + shadeLight * 1.5 * open;
  return haze(col, dir, dist);
}

vec3 scene(vec2 pixelAt) {
  vec2 uv = (pixelAt - vec2(uSize.x * 0.5, uSize.y * uHorizon)) / uSize.y;
  vec3 dir = normalize(vec3(uv, uFocal));
  float turn = uLook * 0.09 + sin(uTime * 0.07) * 0.018;
  dir.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * dir.xz;
  vec3 eye = vec3(6.5 + uLook * 1.5, uHeight + sin(uTime * 0.23) * 0.12, uTravel);

  if (dir.y < -0.0015) return field(eye, dir);

  // Two lines of distant hills, with trees on the nearer one.
  float round = dir.x / dir.z;
  float far = 0.022 + 0.06 * fbm(vec2(round * 2.3 + 4.0, 1.5), 5);
  float close = 0.004 + 0.026 * fbm(vec2(round * 4.0 + 9.0, 7.5), 3) + 0.006 * fbm(vec2(round * 130.0, 2.0), 3);
  float soft = 1.2 / (uSize.y * uFocal);
  vec3 col = sky(dir, 5);
  vec3 ridge = mix(uMiddle, uLow, 0.3) * 0.5 + vec3(0.01, 0.015, 0.02) * uAmbient;
  col = mix(haze(ridge, dir, 190.0), col, smoothstep(far - soft, far + soft, dir.y));
  vec3 trees = vec3(0.03, 0.045, 0.025) * (uAmbient + uStrength * 0.4);
  trees = haze(trees, dir, 170.0);
  // Ground mist hides where the farm ends and the trees begin.
  trees = mix(haze(trees, dir, 2000.0), trees, smoothstep(0.0, 0.016, dir.y));
  return mix(trees, col, smoothstep(close - soft, close + soft, dir.y));
}

void main() {
  vec2 at = gl_FragCoord.xy;
  // Two looks per pixel smooth the panel edges.
  vec3 col = (scene(at + vec2(-0.25, 0.25)) + scene(at + vec2(0.25, -0.25))) * 0.5;

  // Camera response: bright parts roll off softly instead of clipping.
  col *= 1.12;
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  vec2 edge = at / uSize - 0.5;
  col *= 1.0 - dot(edge, edge) * 0.35;
  // A trace of grain keeps the sky from showing colour bands.
  result = vec4(col + (hash(at + fract(uTime)) - 0.5) / 160.0, 1.0);
}`
