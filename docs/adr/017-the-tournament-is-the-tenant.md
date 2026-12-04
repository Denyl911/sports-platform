# The tournament is the tenant: teams, players, venues and clubs live inside it

**Status:** accepted
**Topic:** data-model, authorization, urls

## Context

The platform is becoming multi-tenant per tournament. Today every catalog is global: `clubs` and `teams` exist once for the whole platform (`teams.clubId` optional, `clubs.name` unique globally), `players` are global persons with a globally unique `id_card_number`, and `venues` are global rows referenced by matches of any tournament. A team can be inscribed in stages of different tournaments, and the same player row can appear in rosters of different tournaments. RBAC already scopes writes through the tournament chain for tournament resources (ADR 002), but catalog writes are global-role writes (`requireGlobalRole("admin", "organizer")` for teams, players and clubs; `admin` for venues).

P5 asks for: every catalog except sports scoped to a tournament; teams as first-class citizens with clubs optional and second-class; RBAC adapted; and each tournament with its own public landing URL. The current model cannot express any of that: a team created for tournament A is selectable in tournament B, a venue belongs to everyone, and a player's identity is a global row (ADR 013 redacts it globally).

## Decision

**`tournaments` is the tenancy root, and `sports` is the only global catalog.** Concretely:

- `tournaments` gains a unique, immutable `slug` generated at creation (slugified name plus a numeric suffix on collision). Names can change; the slug does not, so the public URL never breaks.
- `clubs.tournamentId` is required; club names are unique per tournament; clubs stay optional. A team may have no club.
- `teams.tournamentId` is required; team names are unique per tournament; `clubId` stays nullable but must reference a club **of the same tournament**. The database keeps a simple `ON DELETE SET NULL` FK because deleting a club must null only the club, and a composite `(tournamentId, clubId)` FK would try to null the tournament and violate its `NOT NULL`; the same-tenant rule is enforced in the team create/update service and pinned by its tests. Teams are first-class: they exist, are listed, and are inscribed without a club.
- `players.tournamentId` is required; `id_card_number` becomes unique per tournament instead of globally; a person in two tournaments is two registration identities, which is the unit the organizer verifies. Redaction of identity (ADR 013) becomes tournament-scoped: the organizer of that tournament and global admins see it; everyone else sees the redacted player. ADR 013 is amended in the slice that lands this.
- `venues.tournamentId` is required; names unique per tournament. A match's venue must belong to the tournament of its stage.
- `sports` stays a global, admin-managed catalog; a tournament selects one sport.
- Stage registrations, rosters, matches, standings and invitations keep their existing chain (edition → stage). The services add the tenant checks that the database can express only partially: a team inscribed in a stage, a player in a roster, a venue or team in a match must all belong to the tournament resolved through that chain, covered by tests.
- **RBAC:** catalog writes stop being global-role writes. Creating or editing a team, player, venue or club requires `organizer` membership in the entity's tournament (global admins bypass). Sports and users remain global-admin. Public reads are tournament-filtered; there is no public list that mixes tenants.
- **URLs:** the public tournament landing is `/t/:slug` and carries the tournament's whole public story (editions, stages, fixture, standings, teams, venues, follow). Its sections link to the existing canonical resource URLs (`/matches/:id`, `/teams/:id`, …), which keep their shape but are only reached with tenant context. The global catalog pages (`/teams`, `/players`, `/clubs`, `/venues`) disappear as global lists; `/sports` remains. Admin keeps UUID paths under `/admin`.

**Migration is one schema change with a backfill, paid now because nothing is deployed** (the migration ledger is empty and `db:push` builds every environment). The backfill is a copy, not a merge: a team registered in two tournaments becomes one team row per tournament, remapping its stage registrations; players are copied per tournament through their roster and match-event usage; venues are copied per tournament through their matches; clubs are copied through their teams and may disappear when a team had none. Rows with no chain to a tournament are reported and fail the backfill instead of being guessed.

## What was rejected

- **Global catalogs with a `tournamentId` filter in the UI.** The row still belongs to everyone; tournament A could inscribe tournament B's team and a leaked list exposes other tenants.
- **Global teams with per-tournament rosters only.** It keeps team identity shared and makes the team's own data (logo, staff, verification) ambiguous across tenants; it also contradicts the directive that teams are first-class per tournament.
- **A global person entity with per-tournament registration profiles.** Cleaner for identity dedupe, but it adds a second identity layer and moves verification away from the registration; the tournament-scoped player row is the unit this product verifies. A future person entity can consolidate later without blocking this tenancy.
- **One PostgreSQL schema or database per tournament.** Operational cost and migration fan-out for a platform that already authorizes by tournament row; tenancy by column and FK is enough at this size.
- **Keeping unscoped catalog endpoints with a required query param.** The route would still exist for every tenant and the guard would have to trust the query; nested tournament resources make the tenant part of the path and of the guard.

## Consequences

This is a breaking API and URL change and lands as one CHANGELOG entry when the schema slice ships. The derived contracts change shape (`teams.tournamentId`, tournament-scoped unique keys), so `@sports/schemas`, routes, hooks, admin pages and public pages move in the same coordinated change, not as separate patches. The implementation is sliced in [`docs/todo.md`](../todo.md): schema and backfill; API and RBAC; client hooks; `/t/:slug` landing; then removal of the global catalog routes. ADR 013 is edited in place in the slice that changes the redaction scope, and ADR 002's resolver table grows the new entities (team, player, venue, club) so the guard reads the tenant from the row instead of from a global role.