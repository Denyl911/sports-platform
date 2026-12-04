# Todo

Every concrete item open in the repository, worth doing and not needed right now: ranked P0–P3 by what it costs users or the project, never by who has asked. Nothing here waits for a caller; an entry is judged by the use case it opens or the cost it removes.

**Rules of this file.** An entry opens with its whole claim in bold and closes with a `Needs:` or `What would settle it:` line, which is what makes a blocker that has quietly stopped being one findable. **Nothing built and nothing decided stays here**: when something ships its entry leaves entirely (no strikethrough, no "done"); what was learned moves to [`history.md`](./history.md), and what is a decision already made goes in [`decided.md`](./decided.md). A defect is never left off. A small thing that opens no use case and is not needed now is not added.

---

## P0

**The shell wastes the viewport and leaks the browser canvas.** The public container is capped at 1080px (`packages/ui/src/styles.css:253`) and `body` carries neither a background nor a full-height flex column (`apps/web/src/routes/__root.tsx:62-70`), so a 1920px monitor gets two dead gutters and any route shorter than the viewport exposes the UA canvas; the admin adds a second 1080px cap inside a 224px sidebar (`apps/web/src/routes/admin.tsx:21`).
Needs: one fluid container (public `max-w-[1600px]` with `px` clamp, admin full-bleed), `body` `bg-background text-foreground min-h-dvh flex flex-col`, route `main` as `flex-1`, admin `min-h-dvh` grid; what would settle it is 1920×1080 and 390×844 screenshots of a short route (`/about`), a list (`/matches`) and `/admin` in both modes with no canvas visible.

**The header is a bordered bar and its login button fails AA.** `Header.tsx` renders a sticky full-width strip with a text logo, underline nav links and 12px actions; "Entrar" is white on `--lagoon` = primary `oklch(0.6723 0.1606 244.9955)`, measured **2.94:1** contrast (white needs 4.5:1 at 12px; foreground ink gives 6.3:1).
Needs: a floating centered pill (rounded-full, card/80 backdrop-blur, elevated after scroll, motion active indicator, ≥14px semibold actions), filled login with a foreground that measures ≥4.5:1 in both modes, mobile menu restyled; what would settle it is a contrast script over the rendered tokens and 1440/390 screenshots of the pill at rest and scrolled.

**Admin renders the public header, footer and live ticker above its own shell.** `__root.tsx` wraps every route in `Header`/`Footer`, and `admin.tsx` nests its 1080px page under them, so `/admin` shows the public nav, the ticker and the footer (and the sidebar is a 224px column pinned inside that cap).
Needs: two shells — a pathless `_public` layout for the public routes (login/register/invite stay standalone) and an admin shell (`min-h-dvh`, shadcn `Sidebar` composed on Base UI per ADR 014, sticky topbar with breadcrumbs, content full width, mobile sheet nav); an ADR records the split and its rejected alternative (conditional chrome inside `__root`); what would settle it is `/admin` screenshots with no public chrome and a sidebar the full viewport height, plus every public route still rendering its header.

**Hero and footer are the oldest surfaces.** The landing hero is a rounded `island-shell` with a Georgia `display-title` and two drifting blobs (`apps/web/src/routes/index.tsx:122-160`), and the footer is a 14-line bordered strip rendered on every route (`apps/web/src/components/Footer.tsx`).
Needs: a full-bleed hero (react-bits background bit, `BlurText`/`SplitText` headline, real CTAs, live scores strip inside it with `GradualBlur` edges) and the footer deleted; what would settle it is landing screenshots at 1440 and 390 in both modes with no bordered hero box and no footer.

## P1

**Typography and spacing are ad hoc and three font families load.** `styles.css` imports Fraunces and Manrope, `__root.tsx` loads Inter, and display titles resolve to `--font-serif: Georgia` (`packages/ui/src/styles.css:26,45`); spacing is per-file `mb-3`/`mt-2`/`p-4` guesses.
Needs: one self-hosted variable Inter (`--font-display` alias with tight tracking), a documented rhythm (section `space-y-16/24`, card `p-5/6`, container `px` clamp, panel radius from the `--radius` scale) applied to shell, landing and admin dashboard; what would settle it is browser font requests ≈1 and the three surfaces passing a spacing walkthrough.

**User-facing copy leaks implementation words.** The admin surfaces say "El backend valida…" (`admin/editions/$editionId.tsx:280`, `admin/teams/$teamId.tsx:400`, `admin/tournaments/$tournamentId.tsx:565`), "La API reparte los cruces…" (`components/StageFixture.tsx:692`) and "corré `bun run db:seed:sports`" (`admin/matches/$matchId.tsx:468`); the mobile menu and profile print the raw role enum (`Header.tsx:245`, `profile.tsx:46`).
Needs: the sentences rewritten in domain language and role labels mapped in `apps/web/src/lib/roles.ts`; what would settle it is a grep for backend/API/seed/bun in JSX text at zero and the profile showing "Administrador" instead of `admin`.

**Public lists and detail pages live in one narrow column.** Tables and card grids inherit the 1080px cap and detail pages stack content and metadata vertically even at `lg`.
Needs: fluid table shells and card grids that use the full container, and a two-column detail layout (content + metadata rail) at `lg` for tournament, match, team and venue; what would settle it is 1920×1080 screenshots of a list and a detail page with no unused side space and the rail beside the content.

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

**Stage order is not typed by hand.** Creating a stage asks for a numeric `sequence_order` (`apps/web/src/routes/admin/editions/$editionId.tsx:169`), which duplicates; `SortableStageList` already reorders by drag.
Needs: create at the end (max+1) and reorder only by dnd; what would settle it is creating two stages in a row asking for no number.

**Invitations show their real uses and expiry.** The UI fixes "un solo uso… 7 días" (`apps/web/src/routes/admin/stages/$stageId.tsx:360-363,1014`) although the contract allows other values (`apps/api/src/services/invitation.service.ts:47-58`).
Needs: a form with `maxUses`/expiry and a read-back of the created token; what would settle it is creating a 5-use invitation and the UI saying so.

**The admin adapts to what each role can do.** The layout admits referee/statistician into all of `/admin` (`apps/web/src/routes/admin.tsx:14-16`) but the dashboard and nav do not adapt, and `useCanTournamentRole` does not hide actions on the stage page.
Needs: nav and actions per role (referee to their matches, statistician to capture), beyond the global guard; what would settle it is a referee not seeing "crear torneo" and seeing their assigned matches.

**The legacy token names leave the components: semantic utilities everywhere.** 81 files and ~570 occurrences still speak the alias bridge (`--sea-ink`, `--sea-ink-soft`, `--line`, `--chip-bg`, `--chip-line`, `--surface`, `--surface-strong`, `--lagoon`, `--lagoon-deep`, `--palm`, `--kicker`, `--foam`, `--header-bg`, `--inset-glint`); the bridge exists only so the theme swap landed without a visual regression, and it is a second vocabulary until it is paid.
Needs: a mechanical pass per file to the semantic utilities (`text-foreground`, `text-muted-foreground`, `border-border`, `bg-accent`, `bg-card`, `bg-muted`, `bg-primary`/`text-primary`, `text-chart-2`, …), the alias block deleted from `packages/ui/src/styles.css` at the end, and both-mode screenshots per touched surface; what would settle it is a grep for the legacy names in `apps/web/src` and `packages/ui/src` at zero with the gate green.
