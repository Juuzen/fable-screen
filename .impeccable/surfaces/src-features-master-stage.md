---
version: 1
slug: 'src-features-master-stage'
primary_target: 'src/features/master/stage'
related_targets: []
---

# Regia (Master home, `#/master/stage`)

Mode: Operate. Audience: the GM at the table, on a laptop (1366–1536 px), mid-session, talking while operating. 6–15 areas, 10–25 scenes per area. Wrong if: too many steps to go live, unclear what the players see, overloaded UI. Selection never changes the player screen; going live is one press (button, Enter, double click).

## Direction contract

THESIS: Left to right is the GM's thought: where I am (area), what I pick (scene), what I show (preview → on air). Refuses the media-library default where preview and on-air live in a modal or a hidden drawer: both monitors are always in sight.

OWN-WORLD: La Cartuccia Ritrovata on the Master: slate-950 ground, slate-900 rules, indigo-600 as the single accent for selection and the one primary command; rose-500/600 only for on-air (tally border, IN ONDA tag, dot). The on-air monitor sits in the JRPG window (cartridge-blue gradient, white 3px frame, double inner rule). Cinzel small caps for the area heading and scene titles on monitors; Inter for everything operated.

STORY: The GM sees at once what is on air (rose frame, area dot, card tag), browses areas and scenes without touching the screen, checks the preview, and sends it with one press; battle scenes prepare and start from the same place; blackout, texts and music are under the on-air monitor.

FIRST VIEWPORT: Command strip on top. Column 1 (≈232 px): areas list, cover 52×32 + name + scene count, rose dot on the area on air, "+ Nuova". Column 2 (flex): area title in Cinzel, "+ Scena", grid of 16:9 scene cards (3 columns at 1366, more when wider), selected = indigo ring + tint, on air = rose ring + IN ONDA tag. Column 3 (≈400 px): Anteprima monitor of the selected scene, name + music + transition, full-width indigo "Manda in onda" (Enter); under it the JRPG window "In onda" with the program monitor, blackout, then text toggles and music (phases 14–15).

FORM: Tre colonne (option 3 of the dealt hand; my list position 2 of 6). seed:586d5f93fbf0bfb4. Signature move: the on-air monitor as the JRPG window with the rose tally frame, echoed on the card and the area dot. Signature interaction: keyboard flow (←/→/↑/↓ select, Enter goes live, B blackout), drag cards to reorder or drop on an area.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
