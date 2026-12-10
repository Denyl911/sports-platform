# Public tournament pages lead with the active phase

**Status:** accepted
**Topic:** ui, routing, product

## Context

The public tournament site was a catalogue in storage order: the tournament landing put editions, teams and venues before the next match; the edition page put the full roster before the stages; and the stage page scrolled through groups, teams, standings, fixture and bracket in the same order for every format. Reaching the thing a player, attendee or follower wants (the match in play, the table, the bracket) took three or more clicks and a scroll, and the chain breadcrumb said where you were but not where you could go.

## Decision

**Every public tournament page answers "what is happening now" first.** A deterministic helper (`apps/web/src/lib/active-phase.ts`) picks the active edition (in progress, then registration, then newest) and the active stage (live match, then next scheduled match, then last with results, then first). The landing, edition and stage pages lead with that phase, a shared `CompetitionNav` links tournament, edition, stage, standings, fixture and bracket in one click, and reference material (teams, venues, roster, registered teams) moves to collapsed sections that load when opened. The stage page orders by format: standings before fixture for leagues and Swiss, bracket before fixture for knockout. Empty sections are not rendered. The public header switches with the context: inside a tournament it shows the tournament name and a competition nav (tournament, matches, sports) instead of the SaaS nav (product, pricing), and the sign-up CTA gives way to login or the account menu.

## What was rejected

- **Keeping the catalogue order and adding a separate dashboard route.** It would split the same data into two surfaces that drift; the landing itself has to answer the first question.
- **Making the visitor choose edition and stage before seeing anything.** The phase is derivable from the data; a picker is the fallback for browsing, not the entry.
- **A tab per section on the stage page.** Tabs hide the fixture from someone who came to see it; anchors plus ordered sections keep everything present and let `CompetitionNav` jump.
- **Polling for live matches.** The API already fans out per match over WebSocket; a live card subscribes to its own channel and the rest of the page stays SSR.

## Consequences

The landing loader adds the stages of the active edition and the live matches, while teams and venues leave the first render. The stage page gains stable section ids (`#posiciones`, `#fixture`, `#llave`) that other surfaces link to. A page without tournament context (a deep link without `editionId`/`tournamentId`) still renders its data but hides `CompetitionNav`. The active-phase heuristic is presentation-only: no API endpoint or domain rule changes.
