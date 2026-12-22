// Made for Fable Screen, in the manner of pixelfx's weather: the light of torches out of sight, not the torches.
import { fit, loopNoise, TAU } from "../../core/index.js";
import { rows, bayer } from "./_lib.js";

export const meta = {
  name: "Torchlight",
  desc: "Warm light spills in from both sides in soft steps, leaning and flickering as if torches burned just out of the picture.",
  tags: ["weather", "torch", "fire", "light", "indoors", "ambient", "loop"],
  size: [320, 180],
  origin: [160, 170],
  duration: 6,
  loop: true,
  fps: 30,
  bg: "sky",
  options: { palette: ["#701a14", "#a8301a", "#e0561e", "#ff8a2a", "#ffc46a"], seed: 2 },
};

const D = 6, STEPS = 7;
const TORCHES = [{ x: -178, y: -62, r: 190 }, { x: 178, y: -70, r: 175 }];

export function draw(p, t, o) {
  const C = fit(o.palette, 5);
  // each flame leans and breathes on its own; quick flutters over a slow swell
  const T = TORCHES.map((f, i) => {
    const n = (r, s) => loopNoise(t / D, r, o.seed * 7 + i * 13 + s);
    return { x: f.x + 7 * n(5, 1), y: f.y + 5 * n(5, 2), r: f.r * (0.92 + 0.1 * n(2, 3) + 0.07 * n(11, 4)), k: 0.8 + 0.25 * n(9, 5) + 0.08 * Math.sin((TAU * 3 * t) / D + i) };
  });
  rows(p, meta, -170, 9, (y, R) => {
    for (let i = 0; i < 320; i++) {
      const x = i - 160 + 0.5;
      let e = 0;
      for (const f of T) {
        const d = Math.hypot(x - f.x, (y - f.y) * 1.15) / f.r;
        if (d < 1) e += f.k * (1 - d) * (1 - d);
      }
      if (e <= 0) continue;
      const lv = Math.floor(Math.min(1, e) * STEPS + bayer(i, y));
      if (lv <= 0) continue;
      R.l[i] = C[Math.min(4, 1 + (lv >> 1))];
      R.k[i] = (lv / STEPS) * 0.8;
    }
  });
}
