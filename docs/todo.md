# Todo

Every concrete item open in the repository, worth doing and not needed right now: ranked P0–P3 by what it costs users or the project, never by who has asked. Nothing here waits for a caller; an entry is judged by the use case it opens or the cost it removes.

**Rules of this file.** An entry opens with its whole claim in bold and closes with a `Needs:` or `What would settle it:` line, which is what makes a blocker that has quietly stopped being one findable. **Nothing built and nothing decided stays here**: when something ships its entry leaves entirely (no strikethrough, no "done"); what was learned moves to [`history.md`](./history.md), and what is a decision already made goes in [`decided.md`](./decided.md). A defect is never left off. A small thing that opens no use case and is not needed now is not added.

---
## P2

**La ventana de inscripción se configura por API o SQL, no desde el admin.** La edición ya tiene `registration_opens_at/closes_at` y el service los respeta, pero el formulario de edición (inline y diálogo) no expone las dos fechas; hoy hay que fijarlas por API (que además espera `Date`).
Needs: campos de apertura/cierre en el formulario de edición con validación apertura ≤ cierre; what would settle it is crear o editar una edición con su ventana desde el navegador y usarla en una inscripción.
