---
version: 1
slug: "src-windowmain-js"
primary_target: "src/WindowMain.js"
related_targets: ["src/WindowFilter.js","src/WindowWizard.js","src/settingsManager.js","src/WindowCredits.js","src/overlay.css"]
---

# Calquyt windows (userscript UI over wplace.live)

Scope: every Calquyt window (main, color filter, templates/wizard, settings, credits). Mode: Operate.
Audience and job: the author alone, desktop, painting a template on wplace; needs progress, remaining colors and the overlay toggle at a glance, everything else folded.
Constraints: floating movable windows over a full-screen map; plain DOM via the Overlay builder; French copy; no synthetic events.

## Direction contract

THESIS: Calquyt is a paint-by-numbers kit: the remaining colors are numbered paint pots that empty as you paint. It refuses the dark rounded glass overlay every wplace script ships.

OWN-WORLD: White kit board, 2px ink outlines (#16130f), one cobalt band (#2348d6) per window carrying name and controls, kit-label yellow (#ffd23f) for the primary action and the on state of the calque switch. System UI stack; rank by weight and case, one working text size (13-14px), tabular numerals everywhere. Template colors are the only other colors.

STORY: The painter opens wplace, reads how far the template is, sees which pot holds the most paint left, middle-clicks a cross of that color, paints, and watches that pot drain.

FIRST VIEWPORT: Main window, 340px wide, over the map at the top-left (user: "en haut a gauche stp"; draggable, recenter button returns it there): cobalt band (CALQUYT + calque switch + fold; the % shows in the band while collapsed), progress block (correct/total in large tabular figures, %, drawn bar, remaining pixels, charges), grid of numbered pots (5 per row, level = remaining share, empty pots struck "fini"), a fresh-only status line, a folded Calque section (template select, pivot, lock/unlock, add image, remove, nudge arrows when unlocked, account line), footer buttons Templates (yellow), Couleurs, Réglages, Crédits.

FORM: Paint-by-numbers kit, position 4 of 7 on the grounded list, seed:9bebcbfb5ba9c5e1. Raises: rank by weight and case with one text size (from timetable); tabular aligned counters (from datamatics).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
