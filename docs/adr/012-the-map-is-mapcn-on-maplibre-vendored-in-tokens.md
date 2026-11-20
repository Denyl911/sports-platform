# The map is mapcn on MapLibre, vendored in tokens

**Status:** accepted
**Topic:** ui

## Context

The venue selector needs a map, and the first attempt carried two defects that a map choice has to answer. `leaflet@1.9` reads `window`, `document` and `navigator` at module scope: under Bun (the SSR runtime) a bare `import "leaflet"` throws `window is not defined` — measured in isolation, and only masked in the app because the admin SSR emits the auth shell before the map renders. And `react-leaflet@5`'s `MapContainer` takes `center`/`zoom` at mount only: the venue edit page loads its coordinates in a `useEffect` after mount, so the map kept the default center (Buenos Aires, zoom 10) while the marker of a Madrid venue sat ~40,000 px off-screen — measured in the browser. The product also asks for a map that looks like the rest of the site in both themes; the raster Leaflet tiles do not follow the theme. mapcn (https://mapcn.dev) was chosen for the design: MapLibre GL vector basemaps (CARTO positron / dark-matter) that switch light/dark with the document, markers, popups and controls in the shadcn idiom the repo already uses.

## Decision

Vendor mapcn's registry item `map` into [`packages/ui/src/components/ui/map.tsx`](../../packages/ui/src/components/ui/map.tsx), under ADR 009's vendoring rule: in tokens, provenance in the header, dependencies declared. MapLibre GL is the only map runtime and lives in `@sports/ui` (`maplibre-gl`, `@types/geojson`); nothing else imports a map library.

The vendored component is SSR-safe by construction: the static imports of `maplibre-gl` are type-only, the library loads through a dynamic `import()` guarded by `typeof window`, and `Map` renders its children only once the map instance exists on the client. The theme resolves from `document.documentElement`'s `class`/`data-theme` (MutationObserver) plus the system preference — exactly what the repo's theme script writes — so the basemap follows the manual toggle, not only the OS.

The vendoring is restyled, not copied blind: shadcn semantic classes (`bg-popover`, `text-foreground`, `border-border`, …) become the repo tokens (`--surface-strong`, `--sea-ink`, `--line`, …), the control labels are Spanish (`Acercar`, `Alejar`, `Mi ubicación`, `Pantalla completa`, `Orientar al norte`), the compass `<svg>` is `aria-hidden` (the button carries the name), and the icons enter through [`icon.ts`](../../packages/ui/src/components/ui/icon.ts) like every other icon. The internal binding is `MapCanvas`, exported as `Map`, so the module never shadows the global `Map`. The MapLibre worker loads from unpkg pinned to the installed version; under a strict CSP, self-host `maplibre-gl-worker.mjs` and `maplibre-gl-shared.mjs` side by side and point `setWorkerUrl` at them (the upstream installation note).

[`VenueMap.tsx`](../../apps/web/src/components/VenueMap.tsx) stays the domain wrapper in `apps/web`: click-to-select and late recentering are `useMap()` children (`Map`'s context), the recenter `easeTo`s when coordinates arrive after mount — the edit-page defect is gone by construction — the marker is draggable when the map is a picker, and coordinates are null-checked (`0` is a valid latitude/longitude, not "absent").

## What was rejected

- **Patching react-leaflet** (a recenter child plus a client-only boundary): it would fix the symptom and keep an SSR-unsafe dependency, a raster basemap that ignores the theme, and a second map runtime the day mapcn lands.
- **Two map runtimes** (leaflet for the picker, mapcn for the public site): leaflet is SSR-unsafe under Bun and its viewport props are mount-only; one map primitive serves the picker and the future public venue map.
- **A hand-rolled MapLibre wrapper**: mapcn already carries markers, popups, controls, theme resolution and the worker setup in the shadcn idiom; rewriting it is the miniature physics ADR 009 rejects for bits.

## Consequences

`leaflet`, `react-leaflet` and `@types/leaflet` leave `apps/web` in the same change (clean cutover, no shim). Upstream mapcn updates re-vendor the file and re-apply the token restyle; the provenance header names the source. The public venue map ([`docs/todo.md`](../todo.md)) becomes cheap on the same primitive, with attribution handled by MapLibre's `attributionControl`. The unpkg worker is a runtime network dependency: a deployment with a strict CSP or no egress self-hosts the two worker files, and that is a deploy-target decision, not a committed file.