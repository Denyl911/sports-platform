# Todo

Every concrete item open in the repository, worth doing and not needed right now: ranked P0–P3 by what it costs users or the project, never by who has asked. Nothing here waits for a caller; an entry is judged by the use case it opens or the cost it removes.

**Rules of this file.** An entry opens with its whole claim in bold and closes with a `Needs:` or `What would settle it:` line, which is what makes a blocker that has quietly stopped being one findable. **Nothing built and nothing decided stays here**: when something ships its entry leaves entirely (no strikethrough, no "done"); what was learned moves to [`history.md`](./history.md), and what is a decision already made goes in [`decided.md`](./decided.md). A defect is never left off. A small thing that opens no use case and is not needed now is not added.

---

## P2

**The migration ledger is empty.** `packages/db/drizzle/` has no generated migrations — `db:generate` has never been run — and every schema build today comes from `db:push` (tests, CI's service container). That is fine while nothing is deployed; the moment an environment exists that runs `db:migrate`, it has nothing to apply.
Needs: the first `bun run db:generate` against the current schema, with the generated files committed and CI keeping `db:push` for its ephemeral base; what would settle it is `db:migrate` on a fresh instance producing the same schema `db:push` does.

**CI's `check` gate is a mutating scan.** The workspace `check` scripts run `biome check --write`; in CI the fixes are written to a throwaway filesystem and the run can pass green over formatting drift that a local run would have fixed. A gate that quietly auto-repairs the thing it checks is weaker than the same check without the flag.
Needs: a non-mutating variant for CI (`biome check` without `--write`, keeping the local `--write` ergonomics); what would settle it is a deliberately misformatted file landing in a PR and the gate going red on it.

**Creating an edition carries its dates and status from the start.** The inline form creates only name+category (`apps/web/src/routes/admin/tournaments/$tournamentId.tsx:125,179`); dates and status live only in `EditionEditDialog`, forcing a second step for data known at creation time.
Needs: start/end dates and status in the inline form with `Field` and inline error, on the same contract; what would settle it is creating an edition with its dates in one submit.

**The remaining mapped react-bits enter with their surfaces.** Four bits landed with P2 (`RubberSegment`, `GlideSelect`, `PulseHeart`, `Stepper`); the rest of the probed catalog still maps to surfaces without them: `JellyRadio` (stage-type picker), `StatusMark` (match status badge), `WarmTooltip` (icon-only actions in dense tables), `BlurText`/`ScrollReveal` (public page titles, one of the two), `HoldButton`/`FuseButton` (destructive confirm and its undo window), `GradualBlur` (ticker edges), `LogoLoop` (participating clubs), `SpotlightCard` (tournament and edition cards), `AnimatedContent`/`FadeContent` (section and media reveals).
Needs: each bit vendored into `packages/ui/src/components/bits/` with the token pass, its engine's dependencies declared in `packages/ui/package.json`, the bundle delta measured per bit, a `prefers-reduced-motion` variant and a tap/keyboard alternative for every gesture; what would settle it is each named surface carrying its bit with the gate green.

## P3

**The last Eden payload casts live in two admin files.** The P3 pass removed every `as never` on an Eden mutation call except two writes in files under active edit: stage creation (`apps/web/src/routes/admin/stages/$stageId.tsx`) and team creation (`apps/web/src/routes/admin/teams/index.tsx`); the router-context cast in `apps/web/src/providers/AppProviders.tsx` is structural, not a contract cast, and stays with its biome-ignore.
Needs: the same typed-payload treatment on those two calls (the schemas already carry the types); what would settle it is `grep -rn "as never" apps/web/src` reporting only `AppProviders.tsx`.

**The edition dialog still reads its errors only in a toast.** Venue and profile forms now use `Field` with the contract message under the field (`admin/venues/$venueId.tsx`, `profile.tsx`); `EditionEditDialog` (inside `admin/tournaments/$tournamentId.tsx`) is the last dialog with loose `Label` and toast-only errors.
Needs: the same `Field` + inline error there (the file is under active edit); what would settle it is a duplicate-name 409 readable under the field in the edition dialog, not only in a toast.

**The contract travels in the admin too: `as never` goes.** 28 casts across `apps/web` mute Eden's typecheck on those mutations (the web README promises "sin as never"); venues and matches are the most repeated.
Needs: real `@sports/schemas` types per mutation, and a decision on whether a scan counts the casts so the debt cannot grow back; what would settle it is `grep "as never" apps/web/src` at zero with typecheck green.

**Dialogs put the error under the field, like the lists do.** `EditDialog` and the detail forms use loose `Label` without an error slot (`EditionEditDialog`, `admin/venues/$venueId.tsx:96-140`, `profile.tsx:88-120`) while the create lists use `Field`; domain errors are read only in the toast.
Needs: `Field` inside the dialogs with the contract message under the field; what would settle it is a duplicate-name 409 readable under the field, not only in a toast.

**Stage order is not typed by hand.** Creating a stage asks for a numeric `sequence_order` (`apps/web/src/routes/admin/editions/$editionId.tsx:169`), which duplicates; `SortableStageList` already reorders by drag.
Needs: create at the end (max+1) and reorder only by dnd; what would settle it is creating two stages in a row asking for no number.

**Invitations show their real uses and expiry.** The UI fixes "un solo uso… 7 días" (`apps/web/src/routes/admin/stages/$stageId.tsx:360-363,1014`) although the contract allows other values (`apps/api/src/services/invitation.service.ts:47-58`).
Needs: a form with `maxUses`/expiry and a read-back of the created token; what would settle it is creating a 5-use invitation and the UI saying so.

**The admin adapts to what each role can do.** The layout admits referee/statistician into all of `/admin` (`apps/web/src/routes/admin.tsx:14-16`) but the dashboard and nav do not adapt, and `useCanTournamentRole` does not hide actions on the stage page.
Needs: nav and actions per role (referee to their matches, statistician to capture), beyond the global guard; what would settle it is a referee not seeing "crear torneo" and seeing their assigned matches.

**The legacy token names leave the components: semantic utilities everywhere.** 81 files and ~570 occurrences still speak the alias bridge (`--sea-ink`, `--sea-ink-soft`, `--line`, `--chip-bg`, `--chip-line`, `--surface`, `--surface-strong`, `--lagoon`, `--lagoon-deep`, `--palm`, `--kicker`, `--foam`, `--header-bg`, `--inset-glint`); the bridge exists only so the theme swap landed without a visual regression, and it is a second vocabulary until it is paid.
Needs: a mechanical pass per file to the semantic utilities (`text-foreground`, `text-muted-foreground`, `border-border`, `bg-accent`, `bg-card`, `bg-muted`, `bg-primary`/`text-primary`, `text-chart-2`, …), the alias block deleted from `packages/ui/src/styles.css` at the end, and both-mode screenshots per touched surface; what would settle it is a grep for the legacy names in `apps/web/src` and `packages/ui/src` at zero with the gate green.
