# Todo

Every concrete item open in the repository, worth doing and not needed right now: ranked P0–P3 by what it costs users or the project, never by who has asked. Nothing here waits for a caller; an entry is judged by the use case it opens or the cost it removes.

**Rules of this file.** An entry opens with its whole claim in bold and closes with a `Needs:` or `What would settle it:` line, which is what makes a blocker that has quietly stopped being one findable. **Nothing built and nothing decided stays here**: when something ships its entry leaves entirely (no strikethrough, no "done"); what was learned moves to [`history.md`](./history.md), and what is a decision already made goes in [`decided.md`](./decided.md). A defect is never left off. A small thing that opens no use case and is not needed now is not added.

---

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

**Hace falta un script para hacer un seed de un super admin**
Needs: un script idempotente que cree el super admin contra la base configurada (sin credenciales en el repo); what would settle it is correrlo sobre una instancia limpia e iniciar sesión con esa cuenta.

## P4

**Migrar a Elysia v2 y Eden** Evaluar primero, si es viable se realiza y se verifica que nada se rompa
(https://next.elysiajs.com/quick-start/) Blog sobre migracion (https://elysiajs.com/blog/elysia-20.html)
Eden (https://next.elysiajs.com/eden/installation/) (https://next.elysiajs.com/eden/treaty/legacy/)
"Plugin versions
Use plugin versions whose Elysia peer dependency matches your application. The Elysia 2 plugin branches use prerelease versions; older plugin releases can depend on removed Elysia 1 APIs. Community entries below are a directory, not a compatibility guarantee."
Y revisar si nos sirve el plugin de tanstack query (https://github.com/xkelxmc/eden-tanstack-query)
Needs: un spike en rama que confirme si Elysia 2 + Eden 2 conservan los contratos derivados y el treaty (ADR 001 y ADR 003) y si el plugin de TanStack Query es compatible; what would settle it is el informe del spike y un ADR de decisión, no un commit de migración sobre master.


## P5

**Adaptar app a un SaS** que todos los catalogos exeptuando el de deportes sean por torneo. que equipos o teams sean cidudadanos de primera clase dejando los clubes en segunda clase y opcionales. Adaptar RBAC. Cada torneo deberia de tener una url con su landing propia y toda la info del torneo.
Needs: un ADR que decida la tenencia de catálogos (por torneo vs global), equipos de primera clase con clubes opcionales, el impacto en RBAC y en las URLs antes de mover código; what would settle it is ese ADR aceptado y los slices del plan en este archivo.
