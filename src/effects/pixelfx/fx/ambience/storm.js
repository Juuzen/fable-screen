// Adapted from pixelfx for Fable Screen: no veil over the picture, no clouds, no ground; the bolt comes from above it. `rain: false` leaves the lightning alone.
// The bolt (a branching path, a stepped leader, strokes that flicker frame by frame, light along the channel) and
// the rain (streaks with lit heads, splashes that throw droplets) are adapted from Sprite Fusion's open-source
// lightning (https://www.spritefusion.com/pixel-art-vfx/lightning), MIT License, Copyright (c) 2026 Hugo Duprez.
import { Rng, fit, rand, wrap, WHITE, mix } from "../../core/index.js";
import { clip, pass, trips, tree } from "./_lib.js";

export const meta = {
  name: "Storm",
  desc: "Driving rain at two depths under a churning cloud deck; a forked bolt strikes in a double flash that lights the sky and the rain, then sheet lightning glows in the clouds.",
  tags: ["weather", "storm", "rain", "lightning", "thunder", "ambient", "loop"],
  size: [320, 180],
  origin: [160, 170],
  duration: 10,
  loop: true,
  fps: 30,
  bg: "sky",
  options: {
    palette: ["#09080f", "#121120", "#1b1a30", "#262541", "#363a5c", "#4f5d8c", "#7790c6", "#c2d6ff"],
    bolt: ["#2a1a6e", "#4835c2", "#6a6cff", "#78b8ff", "#c6ebff", "#ffffff"],
    seed: 5,
    rain: true,
  },
};

const D = 10, SLANT = 0.42;
// the strike: a stepped leader feels its way down, the first stroke, a restrike down the same channel
const T_LEAD = 2.62, T1 = 3.0, T2 = 3.3, T_SHEET = 6.4;
const BX0 = 62, BY0 = -176, BX1 = 52, BY1 = 14;
const F1 = [1, 0.62, 0.95, 0.4, 0.7, 0.22], F2 = [0.92, 0.5, 0.8, 0.3, 0.12];
const env = (t, t0, E) => {
  const i = Math.floor((t - t0) * 30 + 1e-3);
  return i >= 0 && i < E.length ? E[i] : 0;
};
const flashAt = (t) => Math.max(env(t, T1, F1), env(t, T2, F2));

// sheet lightning: light that swells inside the clouds with no bolt to see, twice
function sheetAt(t) {
  const a = t - T_SHEET;
  if (a < 0 || a > 0.9) return 0;
  const p1 = Math.exp(-(((a - 0.08) / 0.05) ** 2)), p2 = Math.exp(-(((a - 0.3) / 0.09) ** 2)), tail = a > 0.3 ? Math.exp(-(a - 0.3) * 6) * 0.5 : 0;
  return Math.min(1, 0.7 * p1 + p2 + tail) * (Math.floor(a * 30) % 3 === 1 ? 0.75 : 1);
}
// times are snapped so a runtime's accumulated float time (2.9999999) lands on the frame it means
const snap = (t) => Math.round(t * 3e4) / 3e4;

export function drawBack(p, t, o) {
  t = snap(t);
  const q = clip(p, meta), S = o.seed, C = fit(o.palette, 8), V = fit(o.bolt, 6);
  const f = flashAt(t), sh = sheetAt(t);
  sky(p, t, f, V);
  if (sh > 0.05) pass(p, meta, -170, 0, (x, y, out) => {
    const d = Math.hypot(x + 96, (y + 150) * 1.3) / 170;
    if (d < 1) (out.l = V[2]), (out.k = sh * 0.3 * (1 - d) * (1 - d));
  });
  // far rain behind the bolt
  if (o.rain) rain(q, t, S, C, V, f, 0);
  if (t > T_LEAD && t < T2 + 0.7) bolt(q, t, S, V);
  if (f > 0) q.glow(BX1, BY1, 60, V[3], 0.5 * f);
}

export function draw(p, t, o) {
  t = snap(t);
  const q = clip(p, meta), S = o.seed, C = fit(o.palette, 8), V = fit(o.bolt, 6), f = flashAt(t);
  if (o.rain) rain(q, t, S, C, V, f, 1);
}

// the whole sky lights up with each stroke, most near the bolt
function sky(p, t, f, V) {
  const k = f * 0.36;
  if (k <= 0.01) return;
  const c = mix(V[2], V[3], 0.6);
  pass(p, meta, -170, 9, (x, y, out) => {
    const d = Math.abs(x - (BX0 + BX1) / 2) / 230;
    out.l = c;
    out.k = k * (0.2 + 0.8 * Math.max(0, 1 - d) ** 2.2);
  });
}

// the rain: far drops thin and dim, near drops long with bright heads; the flash lights every drop
function rain(q, t, S, C, V, f, near) {
  const litAt = (x) => {
    const L = f * (0.3 + 0.7 * Math.max(0, 1 - Math.abs(x - BX1) / 170));
    return L > 0.45 ? 2 : L > 0.15 ? 1 : 0;
  };
  if (!near) {
    const BODY = [C[4], C[4], C[5]], HEAD = [C[5], C[6], C[6]];
    trips(t, D, 300, S * 7 + 1, 22, 28, (u, k, m, i) => {
      const j = wrap(k, m), stop = 4 - rand(S, i, j, 1) * 90, y = -176 + (stop + 176) * u, x = -170 + rand(S, i, j, 2) * 360 - (stop - y) * SLANT;
      const L = 3 + rand(S, i, j, 3) * 2, ux = SLANT / Math.hypot(SLANT, 1), uy = 1 / Math.hypot(SLANT, 1), lit = litAt(x), body = BODY[lit], head = HEAD[lit];
      q.line(x - ux * L, y - uy * L, x - ux * L * 0.4, y - uy * L * 0.4, body);
      q.line(x - ux * L * 0.4, y - uy * L * 0.4, x, y, head);
    });
    return;
  }
  const BODY = [C[6], C[6], V[4]], HEAD = [C[7], WHITE, WHITE], TAIL = [C[4], C[5], V[3]];
  trips(t, D, 84, S * 7 + 2, 30, 38, (u, k, m, i) => {
    const j = wrap(k, m), z = 22 + rand(S, i, j, 1) * 4, y = -180 + (z + 180) * u, x = -175 + rand(S, i, j, 2) * 370 - (z - y) * SLANT;
    const L = 9 + rand(S, i, j, 3) * 5, ux = SLANT / Math.hypot(SLANT, 1), uy = 1 / Math.hypot(SLANT, 1), lit = litAt(x), body = BODY[lit], head = HEAD[lit], tail = TAIL[lit];
    q.line(x - ux * L, y - uy * L, x - ux * L * 0.55, y - uy * L * 0.55, tail);
    q.line(x - ux * L * 0.55, y - uy * L * 0.55, x - ux, y - uy, body);
    q.px(x, y, head);
  });
}

// the channel: a jagged trunk, three long forks peeling off it (alternating sides), each with twigs of its own
function channel(S) {
  const R = new Rng(S * 31 + 1), P = tree(R, BX0, BY0, BX1, BY1, 0.26, 0.18), pts = P[0].pts, side = R.sign();
  [0.2, 0.38, 0.55].forEach((u, i) => {
    const k = Math.floor(u * (pts.length - 1)), [ax, ay] = pts[k], [bx, by] = pts[Math.min(pts.length - 1, k + 3)];
    const a = Math.atan2(by - ay, bx - ax) + (i % 2 ? -side : side) * R.range(0.6, 1.0), l = R.range(36, 56) * (1 - u * 0.45);
    P.push(...tree(R, ax, ay, ax + Math.cos(a) * l, ay + Math.sin(a) * l, 0.3, 0.5, 0.6, 1));
  });
  return P;
}

function bolt(q, t, S, V) {
  const P1 = channel(S);
  if (t < T1) {
    const reach = BY0 + (BY1 - BY0) * Math.pow(Math.floor(((t - T_LEAD) / (T1 - T_LEAD)) * 9) / 9, 1.25);
    for (const p of P1)
      for (let i = 0; i < p.pts.length - 1; i++) {
        const [ax, ay] = p.pts[i], [bx, by] = p.pts[i + 1];
        if (by > reach) break;
        q.line(ax, ay, bx, by, p.w >= 1 ? V[2] : V[1]);
        if (i % 4 === 0) q.glow(ax, ay, 6, V[3], 0.22 * p.w);
      }
    return;
  }
  // the restrike runs down the same channel, with fewer, shorter forks
  const P2 = [P1[0], ...tree(new Rng(S * 31 + 2), BX0, BY0, BX1, BY1, 0.3, 0.3).slice(1).filter((_, i) => i < 2)];
  const s = t >= T2 ? 2 : 1, a = t - (s === 2 ? T2 : T1), k = env(t, s === 2 ? T2 : T1, s === 2 ? F2 : F1), paths = s === 2 ? P2 : P1;
  if (k > 0) stroke(q, paths, k, V);
  else if (a < 0.5) {
    const g = 1 - a / 0.5;
    for (const p of paths) if (p.w >= 1) for (const [x, y] of p.pts) q.dot(x, y, V[1], g * 0.9);
  }
}

// a stroke: a violet sheath, a pale blue body, a white-hot core (two pixels wide at the peak), light all along
function stroke(q, paths, k, V) {
  for (const pass of [0, 1, 2])
    for (const p of paths) {
      const trunk = p.w >= 1;
      if (!trunk && (k < 0.4 || (pass === 0 && p.w < 0.5))) continue;
      for (let i = 0; i < p.pts.length - 1; i++) {
        const [ax, ay] = p.pts[i], [bx, by] = p.pts[i + 1], l = Math.max(1, Math.hypot(bx - ax, by - ay));
        for (let d = 0; d <= l; d += 0.5) {
          const x = ax + ((bx - ax) * d) / l, y = ay + ((by - ay) * d) / l;
          if (pass === 0) q.circle(x, y, trunk ? (k > 0.6 ? 2.3 : 1.7) : 1.2, k > 0.6 ? V[2] : V[1]);
          else if (pass === 1) q.circle(x, y, trunk ? (k > 0.6 ? 1.4 : 0.9) : 0.6, trunk ? V[4] : V[3]);
          else if (trunk) {
            q.px(x, y, k > 0.3 ? WHITE : V[4]);
            if (k > 0.85) q.px(x + 1, y, WHITE);
          } else if (p.w > 0.4 && k > 0.6) q.px(x, y, V[4]);
        }
        if (pass === 0 && i % 3 === 0) q.glow(ax, ay, trunk ? 18 : 8, V[3], (trunk ? 0.5 : 0.3) * k * p.w);
      }
    }
}

