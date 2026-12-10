# Todo

Every concrete item open in the repository, worth doing and not needed right now: ranked P0–P3 by what it costs users or the project, never by who has asked. Nothing here waits for a caller; an entry is judged by the use case it opens or the cost it removes.

**Rules of this file.** An entry opens with its whole claim in bold and closes with a `Needs:` or `What would settle it:` line, which is what makes a blocker that has quietly stopped being one findable. **Nothing built and nothing decided stays here**: when something ships its entry leaves entirely (no strikethrough, no "done"); what was learned moves to [`history.md`](./history.md), and what is a decision already made goes in [`decided.md`](./decided.md). A defect is never left off. A small thing that opens no use case and is not needed now is not added.

---

## P2

**Las suscripciones no existen como dominio; la landing solo muestra planes placeholder.** `apps/web/src/lib/site.ts` es copy: no hay tablas de plan, suscripción, facturación ni límites aplicados. Necesita: modelo de datos (plan, suscripción por torneo u organización, estado y periodo), contrato con guard de límites, pantalla de gestión y el cobro real. What would settle it: el primer cobro o el primer límite que haya que hacer cumplir.
