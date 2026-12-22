# pixelfx, vendored

Pixel-art effects drawn in code, from [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx), commit `5294518`, MIT (see `LICENSE` and `NOTICE.md`).

- `core/`: as in the original. `index.d.ts` is ours.
- `fx/transitions/`: as in the original.
- `fx/ambience/`: the original `weather` effects, changed to lie over a picture (no dark veil, no ground); each file says what changed. `embers`, `dust`, `torch` and `lightning` are ours.
- The other folders of `fx/`: the action effects, as in the original. Left out: `pickups`, `critters`, `moves`, and 21 effects that redraw the body of the original's mannequin (blink, hit-flash, electrified, glitch, warp, disintegrate, dissolve-burn, respawn-beam, shatter-death, soul-rise, bleeding, burning, frozen, haste, petrified, poisoned, rage, curse, freeze).
- `manifest.ts`: size, origin, length, moment of impact and palette of each action effect, taken from its `meta`.

The Patch Pixel font of the original gallery is not covered by the MIT license and is not included.
