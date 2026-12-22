// Made for Fable Screen, in the manner of pixelfx's weather: embers carried up by the heat of a fire out of sight.
import { fit, rand, wrap, TAU } from "../../core/index.js";
import { clip, trips } from "./_lib.js";

export const meta = {
  name: "Embers",
  desc: "Embers rise from below, swaying on the hot air: they flare, cool from white to deep red and go out.",
  tags: ["weather", "embers", "fire", "sparks", "ambient", "loop"],
  size: [320, 180],
  origin: [160, 170],
  duration: 8,
  loop: true,
  fps: 30,
  bg: "sky",
  options: { palette: ["#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#ffe27a", "#fff8d6"], seed: 3 },
};

const D = 8;
// far to near: how many, rises a loop, how high they get, sway
const LAYERS = [
  { n: 46, m: [1, 2], top: [60, 165], sway: 5 },
  { n: 26, m: [1, 2], top: [90, 190], sway: 10, near: true },
];

function rise(q, t, o, L) {
  const Ly = LAYERS[L], S = o.seed * 17 + L, C = fit(o.palette, 7);
  trips(t, D, Ly.n, S, Ly.m[0], Ly.m[1], (u, k, m, i) => {
    const j = wrap(k, m), R = (n) => rand(S, i, j, n), top = Ly.top[0] + R(1) * (Ly.top[1] - Ly.top[0]);
    const at = (v) => [
      -165 + R(2) * 330 + 18 * v + Ly.sway * Math.sin(v * TAU * (0.8 + R(3)) + R(4) * TAU) * v,
      12 - top * (1 - (1 - v) ** 1.7),
    ];
    const [x, y] = at(u);
    // it cools as it climbs, with a flicker of its own, and dies in its last fifth
    const flick = 0.75 + 0.25 * Math.sin(u * TAU * (9 + R(5) * 8)), heat = (1 - u) * flick, life = Math.min(1, (1 - u) * 5);
    const step = Math.min(6, Math.max(1, Math.round(heat * 6 + 0.6)));
    if (Ly.near && u < 0.7) {
      const [px, py] = at(Math.max(0, u - 0.012));
      q.dot(px, py, C[Math.max(0, step - 2)], life * 0.8);
      if (R(6) < 0.35) q.dot(x + 1, y, C[Math.max(0, step - 1)], life);
    }
    q.dot(x, y, C[step], life);
    q.glow(x, y, Ly.near ? 9 : 5, C[3], (Ly.near ? 0.42 : 0.28) * heat * life);
  });
}

export const drawBack = (p, t, o) => rise(clip(p, meta), t, o, 0);
export const draw = (p, t, o) => rise(clip(p, meta), t, o, 1);
