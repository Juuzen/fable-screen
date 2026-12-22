// Made for Fable Screen: the storm's lightning on its own, without a drop of rain.
import * as storm from "./storm.js";

export const meta = { ...storm.meta, name: "Lightning", options: { ...storm.meta.options, rain: false, seed: 9 } };
export const { drawBack, draw } = storm;
