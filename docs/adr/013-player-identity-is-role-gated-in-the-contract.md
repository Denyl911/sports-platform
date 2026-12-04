# Player identity is role-gated in the contract, redacted in the service

**Status:** accepted
**Topic:** api, privacy

## Context

`GET /tournaments/:tournamentId/players` and `GET /players/:id` are public reads — the spectator catalog — and the derived select schema carried `idCardNumber` (the DNI) and `birthDate` for every viewer; the public list and profile rendered both. An identity document is not spectator data. The admin and tournament organizer need them to create and edit players, so the fields cannot simply leave the contract.

## Decision

**One contract, optional sensitive fields, redaction in the service.** `selectPlayerSchema` declares `idCardNumber` and `birthDate` optional (a `createSelectSchema` refine, still derived from the table): present means staff, absent means redacted. `player.service` strips both keys unless the viewer is a global `admin`/`super_admin` **or an `organizer` member of the player's tournament** — anonymous included — on both read paths; the redaction is domain logic and lives there, not in the route and not in the client. The membership check is `canSeePlayerIdentity`, one query only for authenticated non-admin viewers; the roster reads use the same check with the edition's or team's tournament. The reads take their viewer from a new `viewer` macro on `jwtMiddleware`: an optional resolve where a missing or invalid token means anonymous, never a 401 on a public read. Mutations stay staff-guarded and return full rows. The public views render neither field. **Every public read that carries a player row joins the same pair:** `redactIdentity` is exported and `roster.service` applies it to the player ref of `listRoster` and `listRostersByEdition` (the team plantel and the edition plantel), with the same `viewer` macro on their routes — a roster is not a back door to the identity the catalog redacts.

On the HTTP wire `birthDate` travels as the date-only string (`"2001-05-04"`), so the select contract keeps `format: "date"`; the in-process Eden treaty adapter hands back a `Date` object for the same column (an adapter artifact, not the wire shape), which is why the regression test normalizes with `new Date(...)` before comparing.

## What was rejected

- **Stripping the fields from every read.** The admin loses identity management, and an admin-only twin endpoint duplicates the read surface and its hooks for one entity.
- **Redacting in the web views only.** The data still travels to every anonymous client; privacy by client is not privacy. The defect was exactly this: the views hid nothing and the API served everything.
- **A separate public DTO beside the staff DTO.** Two read contracts for one row drift; the optional field says "staff only" in one place, and the type travels to the client as `string | null | undefined`.
- **Composing the redacted shape with `t.Intersect`.** Elysia's validator does not accept allOf as a response schema (`docs/history.md`); the refine on the derived schema is the sanctioned extension point.

## Consequences

Anonymous responses lack both keys, pinned by `apps/api/test/players-privacy.test.ts` (anonymous list+detail, admin detail, organizer of the tournament, organizer of another tournament, referee detail, anonymous edition plantel + team plantel). The OpenAPI descriptions name the gate. The public list loses its DNI column and the profile its DNI/birth lines; the admin keeps them where the role allows. A future sensitive field — or a new public read carrying a player row — joins the same refine + `redactIdentity` pair, not a new endpoint.
