# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the author of Calquyt, painting their own templates on wplace.live, on a desktop computer (Firefox + Tampermonkey, mouse and keyboard). Sessions are short and repeated: come back when charges are refilled, place pixels, leave.

## Product Purpose

Calquyt is a userscript that lays a template image over the wplace.live map so the painter knows exactly which pixel to place and in which color. Success means placing every charge on a correct pixel with no hesitation, and finishing a template without forgotten pixels.

## Positioning

A personal fork of Blue Marble (SwingTheVine, MPL-2.0) that stays strictly on the safe side of wplace's anti-cheat: it never fakes a click or an event. Painting stays manual; Calquyt makes it precise (wplace's color picker and middle-click eyedropper return the template color, "+" crosses mark pixels to fill, rings mark the last forgotten pixels).

## Operating Context

- Runs inside wplace.live, as floating windows on top of a full-screen map. The map is the work surface; Calquyt's windows must not steal it.
- Typical loop: open wplace, check progress, pick the next color (middle-click on a cross), paint, repeat until charges run out.
- Always visible during a session: progress (correct / total, remaining), remaining colors with counts, and a quick show/hide toggle of the overlay. Everything else (template upload and wizard, settings, credits, color sorting) can be folded away.
- Templates are stored per browser by Tampermonkey; import/export uses Blue Marble's JSON format (`whoami: "BlueMarble"`).

## Capabilities and Constraints

- Features kept from Blue Marble: template upload and placement by coordinates, multiple templates with draw order, color filter with per-color correct/total counts and sorting, pixel highlight patterns, template wizard, credits.
- Calquyt additions: color picker returns template colors, default template-colored "+" cross on pixels to fill, target rings when 30 or fewer pixels are left on a tile, cached tile rendering, no telemetry.
- Hard constraint: never dispatch synthetic events (palette, map, keys) — wplace's anti-cheat flags untrusted events on every paint request.
- Built with esbuild into a single standalone userscript; UI is built in plain DOM through the `Overlay` builder class, styled by `src/*.css` with mangled `bm-` class names. No framework.
- Published by GitHub Pages on every push to `main`.

## Brand Commitments

- Name: Calquyt. Credits to SwingTheVine and Blue Marble's contributors stay visible (MPL-2.0 and courtesy).
- Interface language: French only.

## Evidence on Hand

- Existing UI: `src/WindowMain.js`, `src/WindowFilter.js`, `src/WindowWizard.js`, `src/settingsManager.js` (settings window), `src/WindowCredits.js`, styles in `src/overlay.css` and `src/Window*.css`.
- No screenshots, users or testimonials beyond the author; do not invent any.

## Product Principles

1. The map comes first: every window is compact, movable and foldable, and never hides the area being painted.
2. Glanceable during painting: progress, remaining colors and the overlay toggle are readable in one look, without opening anything.
3. Manual painting, precise assistance: Calquyt informs and points, the painter clicks.
4. Fewer windows, fewer clicks: rare actions (upload, settings, credits) stay out of the way.

## Accessibility & Inclusion

No product-specific requirement established. Keep readable contrast over a busy, colorful map background.
