# React-bits comes in vendored, with the dependencies its engine needs, dressed in tokens

**Status:** accepted
**Topic:** ui, dependencies

## Context

Fases 2–3: the identity layer arrives — headline animation, animated list, live marker countup, marquee. The team is implementing an existing asset library: they implement the [react-bits](https://github.com/DavidHDev/react-bits) components, in their `packages/ui`. Vendoring is decided by the plan — what was left open is how they integrate, since two of the six add-on packages that its CLI pulled in (`gsap`, `@hugeicons/react`) attempted to impose their own runtime and icon set.

## Decision

**A bit keeps the dependencies its engine needs — the one-runtime rule is lifted by this amendment.** gsap, `@gsap/react`, an icon pack the engine reads: any dependency a vendored component declares is allowed, declared in `packages/ui/package.json` like any other, and its bundle cost is measured per bit when it lands instead of refused up front. The bits land vendored through `@react-bits/*-TS-TW` (shadcn registry) with their own engine when they ship one; `SplitText` shipped rewritten on `motion/react` and stays rewritten (reverting working code buys nothing), `CountUp` (motion) and `AnimatedList` (pure React) stay as-is. `motion` remains the runtime for hand-written UI; a bit is never hand-rewritten to dodge a dependency it legitimately needs.

**One door for the product's icons; a bit may carry the pack its engine reads.** `@hugeicons/react` first arrived only to paint demo sample items; where a bit's engine genuinely reads an icon pack, that pack is declared in `packages/ui` and stays inside the vendored module — app code never imports it. The product's own icons keep the single barrel — [`src/components/ui/icon.ts`](../../packages/ui/src/components/ui/icon.ts) — which re-exports the set the product actually uses (named exports: `export *` would collide with the package's own `Table` and `Sheet`), the `LucideIcon` type and the `DECORATIVE` props every icon spreads. The app imports `Trophy` from `@sports/ui`; **nothing outside that module imports `lucide-react`**, which is also what keeps the dependency where it is declared (`apps/web` does not declare it and, with the layering matrix allowing external imports in the web region, a direct import there would compile, pass the gate and be a lie). The rules are in the module header, the vocabulary is its table, and `glyphs` in `scripts/checks.ts` (ADR 007) refuses a glyph drawn as text.

**The color language is the semantic set in `styles.css` — oklch, shadcn names, one mode switch.** The theme is the shadcn semantic token set (`--background`, `--card`, `--primary`, `--muted`, `--accent`, `--border`, `--ring`, charts, sidebar) in oklch, dark via the `.dark` class (`@custom-variant dark`); the site's mode decides the appearance and every token resolves at its use site, so a vendored bit that speaks shadcn classes enters without a restyle, and a bit with its own palette is restyled to this set. The legacy repo names (`--sea-ink`, `--lagoon`, `--chip-bg`, …) survive only as `var()` aliases of the semantic set — a declared bridge, ranked for removal in `docs/todo.md` (P3) — and they map by polarity, not by name: chip surfaces alias `--accent` (dark in dark), never `--secondary`, which the theme inverts in dark. New hand-written UI speaks the semantic names directly.

**License on record.** react-bits is **MIT + Commons Clause 1.0**: allowed to use bits in this product (open or paid); prohibited to sell, sub-license, or redistribute the components themselves (alone or as a bundle). Before importing new bits: read the same license.

## What was rejected

- **Refusing a bit for its dependencies (the former one-runtime rule).** Lifted by this amendment: the catalog's engines are battle-tested, and rewriting each to `motion` is the miniature-physics tax the next bullet refuses. The guard that replaces it: the engine's dependencies declared in `packages/ui`, the bundle delta measured per bit, and no app-level import of a bit's private pack.
- **Hand-write each effect with no anchor.** Re-inventing battle-tested easing/reveal logic is a ticket drawn for a small bug; the vendored engine that survives (CountUp, AnimatedList) shows what is worth reusing.
- **Allowing palette per bit.** It is exactly the drift between layers that the repo refuses twice over; the tokens are the SSOT.
- **Suppression comments in the vendor places.** `noArrayIndexKey` walks with `strict` for the repo, but in `src/components/bits/` it goes down to `warn` via override in `biome.json`: react-bits engines (CountUp roll slots, AnimatedList rows) identify rows positionally and interior JSX anchors cover half the case. The cutoff point is that directory; a bit is not written outside of it with indices "because the override tolerates it".
- **Undeclared dependencies.** A bit's engine deps live in `packages/ui/package.json`; an import that resolves only by hoisting is the invisible bug the icon door was built against, whatever the package.

## Consequences

`packages/ui` carries `motion` plus whatever engines the vendored bits declare (gsap where a bit ships on it); the lockfile is the inventory and the bundle delta is measured per bit when it lands. `components.json` in `packages/ui` is the vendor config: new bits go through `bunx shadcn@latest add "@react-bits/<Name>-TS-TW"` followed by token pass, dependency realignment and relative import check — the CLI misplaces files and rewrites deps (`docs/history.md`), so place by hand or realign after. The SSR comes for free in the stance already taken here (effects run client-side); a bit that requires WebGL/three only comes in lazy + justified in its ADR.
