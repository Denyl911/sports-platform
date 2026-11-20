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

**AdminFlowSteps marks the real step and navigates.** The chain omits registrations and the stage page always marks `current="group"` (`apps/web/src/components/AdminFlowSteps.tsx:16-30`, `admin/stages/$stageId.tsx:397`); the badges are not clickable. The guide teaches a chain that does not match the page's state.
Needs: the current step derived from state (no groups → registrations), badges as links to their section, and registrations in the chain; what would settle it is entering a stage without groups marking registrations and the badge leading there.

**The stage megapage navigates by sections.** 1089 lines with seven stacked sections — invite, teams, groups, advance, fixture (`apps/web/src/routes/admin/stages/$stageId.tsx:383-760`): everything is scroll and memory.
Needs: tabs or anchors with state in the URL without breaking the search params that already travel (`editionId`, `tournamentId`); what would settle it is `?tab=fixture` opening on the fixture and a deep-link keeping its context.

**Public filters travel in the URL.** Tournaments, matches, teams and players keep their filters in local state (`tournaments/index.tsx:49`, `matches/index.tsx:45`, `teams/index.tsx:44`, `players/index.tsx:36`): a view cannot be shared and back does not return to it. The admin already solved this with `lib/admin-list.ts`.
Needs: one search-params convention for the public lists, with the admin normalizer as the reference; what would settle it is filtering, reloading and sharing preserving the view.

**The public fixture filters by date and group and names its zone.** `PublicFixture.tsx:35-90` shows matchdays without filters and `lib/fixture-date.ts:10-17` formats in the browser's local time without labeling the zone: an assistant in another zone does not know what time they are reading.
Needs: date/group/venue filters and a visible zone label (or a zone picker); what would settle it is a fixture read from another zone showing converted, labeled times.

**Team and player pages tell their story.** A team is name+club+category+raw ID (`apps/web/src/routes/teams/$teamId.tsx:64-76`); a player has no teams or matches (`players/$playerId.tsx:55-63`). Both are dead ends for someone following a team.
Needs: the team's matches, its edition roster and the standings where it appears; the player's teams and matches; the IDs out; what would settle it is a team page linking its next matches and its table.

**Following a favorite tournament works without an account.** There are no favorites anywhere on the site, and login always lands on `/admin` even without a role (`apps/web/src/routes/auth/login.tsx:38`). A spectator has no path back to their tournament.
Needs: local following (localStorage) with a "Mi torneo" entry on home/header leading to its fixture, and a role-less login landing on home; what would settle it is marking a favorite and returning to the site landing on its fixture.

**Every public page names its tournament and links back up.** Edition "Etapas" (`editions/$editionId.tsx:73`), stage "Etapa" (`stages/$stageId.tsx:87`), table "Tabla" (`standings/$groupId.tsx:78`) carry no name and no breadcrumb; `StandingsTable` does not link its teams. `TournamentHeader` already accepts edition/stage/group props and never receives them.
Needs: `TournamentHeader` with the chain's props plus public breadcrumbs, and teams linked in the standings; what would settle it is every public page naming its tournament/edition/stage/group and linking up the chain.

**Micro-interactions enter where the gesture communicates state, from react-bits under ADR 009 as amended.** The catalog was probed at the registry (`reactbits.dev/r/<Name>-TS-TW.json`, `dependencies`), and since the amendment a bit keeps what its engine needs: `RubberSegment`, `JellyRadio`, `StatusMark`, `WarmTooltip`, `BlurText` ride `motion`; `HoldButton`, `SpotlightCard`, `GradualBlur`, `LogoLoop` ride nothing; `AnimatedContent`, `FadeContent`, `ScrollReveal` ride gsap and enter on gsap; `PulseHeart`, `Stepper`, `GlideSelect`, `FuseButton` carry `@hugeicons` inside the vendored module, declared in `packages/ui`. The mapping: `PulseHeart` is the follow button of the favorite-tournament item, `Stepper` replaces the `AdminFlowSteps` badges, `RubberSegment` is the public status filter and the stage tabs, `GlideSelect` the sport picker, `JellyRadio` the stage-type picker, `StatusMark` the match status badge, `HoldButton`/`FuseButton` the destructive confirm and its undo window, `WarmTooltip` the icon-only actions in dense tables, `BlurText`/`ScrollReveal` the public page titles (one of the two, chosen when it lands), `AnimatedContent` the reveal of public sections and stage tab panels, `FadeContent` the venue and edition media, `GradualBlur` the ticker edges, `LogoLoop` the participating clubs of a tournament, `SpotlightCard` the tournament and edition cards that are static today.
Needs: each bit vendored into `packages/ui/src/components/bits/` with the token pass, its engine's dependencies declared in `packages/ui/package.json` (no hoisting-only imports), the bundle delta measured per bit, a `prefers-reduced-motion` variant and a tap/keyboard alternative for every gesture (the shadcn CLI misplaces files and rewrites deps — `docs/history.md` — so place by hand or realign after); what would settle it is each named surface carrying its bit with the gate green.

**Every surface this plan touches passes the Web Interface Guidelines audit.** The `web-design-guidelines` skill (`npx skills add vercel-labs/agent-skills@web-design-guidelines -g`, installed user-level) fetches Vercel's live guidelines and reviews each touched file; the first pass already names one finding: the public status filter is a `<Select>` without a label or `aria-label` (`apps/web/src/routes/matches/index.tsx:59`). The recurring axes for this repo: visible `focus-visible` on every control, `aria-live` on the live score and the toasts, `tabular-nums` in score and standings columns, filters/tabs/pagination in the URL, `overscroll-behavior: contain` in sheets and dialogs, `Intl.*` for every date and number, reduced-motion on every new loop, and long-content handling in every card.
Needs: the audit run per surface as its item lands, findings fixed in the same change; what would settle it is a clean audit report on the public match list, the match detail, the venue page and the stage admin page.

## P3

**Budget rows cover the public lists only.** `apps/api/test/query-budgets.test.ts` pins the eight list calls at their measured costs (every one: 2 — items plus the envelope's total). Detail reads (`GET /matches/:id` with its relations), `GET /:id` pairings elsewhere, and filtered writes-adjacent reads have no rows, so an N+1 there ships as green as ever.
Needs: a row per read as each earns scrutiny — the row is one label, one measured count, one call; what would settle it is any endpoint whose first row is measured and pinned.

**The RBAC sweep is file-grained.** The guard check in `scripts/checks.ts` pairs a `require<Role>` guard with a route *file*: a file that already guarded one mutation can grow a second without one and the sweep stays green. The real contract is per endpoint, not per file.
Needs: per-endpoint pairing (each `.post/.patch/.put/.delete` resolved to the builder chain that carries it), with the same `PUBLIC_MUTATIONS` escape; what would settle it is a test fixture with two mutations in one file, one guarded and one not, going red.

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
