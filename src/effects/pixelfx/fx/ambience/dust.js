// Made for Fable Screen, in the manner of pixelfx's weather: dust hanging in the air of a closed place.
import { fit, rand, TAU } from "../../core/index.js";
import { clip } from "./_lib.js";

export const meta = {
  name: "Dust",
  desc: "Motes of dust hang in still air, wandering slowly and catching the light one at a time as they turn.",
  tags: ["weather", "dust", "motes", "indoors", "ambient", "loop"],
  size: [320, 180],
  origin: [160, 170],
  duration: 12,
  loop: true,
  fps: 30,
  bg: "sky",
  options: { palette: ["#4f3f2c", "#927a58", "#b89f78", "#dcc8a2", "#fff4dc"], seed: 4 },
};

const D = 12;
function motes(q, t, o, near) {
  const S = o.seed * 23 + near, C = fit(o.palette, 5);
  for (let i = 0; i < (near ? 26 : 90); i++) {
    const R = (n) => rand(S, i, n), turns = (n) => 1 + Math.floor(R(n) * 2), reach = near ? 26 : 14;
    const x = -165 + R(1) * 330 + reach * Math.sin((TAU * turns(2) * t) / D + R(3) * TAU) + 5 * Math.sin((TAU * 3 * t) / D + i);
    const y = -172 + R(4) * 182 + reach * 0.6 * Math.sin((TAU * turns(5) * t) / D + R(6) * TAU);
    // it turns: dull for most of the time, then a glint
    const face = 0.5 + 0.5 * Math.sin((TAU * (2 + Math.floor(R(7) * 3)) * t) / D + R(8) * TAU), a = 0.25 + 0.75 * face * face;
    q.dot(x, y, C[face > 0.85 ? 4 : face > 0.5 ? 3 : 2], a);
    if (!near) continue;
    if (R(9) < 0.6) q.dot(x + 1, y, C[2], a * 0.8);
    if (face > 0.7) q.glow(x, y, 6, C[3], 0.3 * (face - 0.7) / 0.3);
  }
}

export const drawBack = (p, t, o) => motes(clip(p, meta), t, o, 0);
export const draw = (p, t, o) => motes(clip(p, meta), t, o, 1);
