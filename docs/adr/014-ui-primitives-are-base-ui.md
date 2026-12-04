# UI primitives are Base UI, and the vendored shadcn components compose on them

**Status:** accepted
**Topic:** ui, dependencies

## Context

The UI overhaul (the P0/P1 entries in [`docs/todo.md`](../todo.md)) replaces the public shell and gives the admin its own: a collapsible sidebar, an account dropdown, tooltips on dense actions, and later a command palette. The repository's current primitives are hand-rolled — [`dialog.tsx`](../../packages/ui/src/components/ui/dialog.tsx) and [`sheet.tsx`](../../packages/ui/src/components/ui/sheet.tsx) carry their own focus, Escape and scroll-lock code and import nothing. shadcn documents each component in two primitive variants (Radix and Base UI), so the same recipes exist on either; what is missing is the choice and the rule, not a capability.

## Decision

**`@base-ui/react` is the primitive layer of `@sports/ui`.** It is declared in [`packages/ui/package.json`](../../packages/ui/package.json) and nowhere else. New shadcn components — the sidebar's collapsible structure, the account dropdown menu, tooltips, and later popover, select and menubar — compose on Base UI primitives, are vendored through the shadcn recipe, and are restyled to the semantic tokens of ADR 009 like every other vendored piece. Base UI's optional peers (`date-fns`, `@date-fns/tz`) stay uninstalled until a component actually needs them; the lockfile is the inventory.

**The overlay components already in the repo migrate when their slice touches them, keeping their public API.** `EditDialog`, `Sheet` and `Confirm` are used from many call sites; their props do not change, their internals move to Base UI's Dialog on the shell slices (S1/S2 of the plan). From this decision on, no new hand-rolled overlay or menu is written: a surface that needs one takes the Base UI composition and the token pass. A call site never imports `@base-ui/react` directly — the door is `@sports/ui`, the same door the icon barrel built (ADR 009).

## What was rejected

- **Radix as the primitive layer.** Equivalent capability and a stable package, but Base UI is the successor maintained by the same authors and the variant shadcn currently documents; choosing Radix would not shrink the bundle and would split the recipe source from the library the repo follows. If Radix later becomes the only maintained option, this ADR is edited in place (ADR 006), not forked.
- **Hand-rolling the new primitives.** Focus trap, roving aria, collision-aware positioning and keyboard menu semantics are the miniature-physics tax ADR 009 already refuses for bits; the dialog and sheet carry hand-written versions of a subset, which is exactly what the migration ends.
- **One primitive library per app.** Two vocabularies, two behaviours and hoisting bugs; the icon door is the precedent that a single package-level door works.

## Consequences

The bundle cost of each primitive is measured when its first component lands, like a bit. SSR keeps the stance already taken: overlays render client-side, and Base UI's portal does not change that. Until a slice migrates `dialog.tsx`/`sheet.tsx`, the two implementations coexist; the rule that keeps that transitional state honest is that no new hand-rolled overlay enters, and the slice that touches an old one pays for it.