# Todo

Every concrete item open in the repository, worth doing and not needed right now: ranked P0–P3 by what it costs users or the project, never by who has asked. Nothing here waits for a caller; an entry is judged by the use case it opens or the cost it removes.

**Rules of this file.** An entry opens with its whole claim in bold and closes with a `Needs:` or `What would settle it:` line, which is what makes a blocker that has quietly stopped being one findable. **Nothing built and nothing decided stays here**: when something ships its entry leaves entirely (no strikethrough, no "done"); what was learned moves to [`history.md`](./history.md), and what is a decision already made goes in [`decided.md`](./decided.md). A defect is never left off. A small thing that opens no use case and is not needed now is not added.

---

## P2

**Cards y formularios del admin no comparten ritmo.** Las tarjetas de edición usan `p-3` y amontonan nombre, badges, fechas y acciones; las de creación usan `p-4`; los forms mezclan `gap-3`, `self-end` y campos de anchos distintos. `apps/web/src/routes/admin/tournaments/index.tsx`, `.../$tournamentId.tsx` y `.../editions/$editionId.tsx`.
Needs: primitivas `AdminCard` (header/body/footer, `p-5`/`p-6`, radio y borde del sistema) y `AdminForm` (`grid gap-4 sm:grid-cols-2`, fila de acciones), migrar alta de torneo, ediciones, etapas y revisión; what would settle it is las mismas pantallas a 1440 y 1024 sin cards apretadas ni botones `self-end`.

**La validación y el feedback del admin son solo toasts.** El alta de torneo no muestra error bajo el campo; etapa y acciones usan `toast` sin estado persistente, sin link de siguiente paso y con botones que no reflejan validez.
Needs: errores inline en todos los forms de alta, submit deshabilitado si falta lo requerido, éxito con acción ("Ir a ediciones"), skeletons y estados vacíos revisados; what would settle it is completar los flujos con teclado y ver el error junto al campo y la acción siguiente en el feedback.

**El workspace de edición/etapa mezcla guía, alta, lista y revisión en una columna.** La página de edición apila steps, form de etapa, lista sortable y cola de inscripciones con el mismo peso visual; la etapa es un megapágina con tabs.
Needs: secciones del workspace (Resumen, Etapas, Inscripciones) con encabezado y acciones propias, badge de pendientes de revisión y jerarquía consistente; what would settle it is entrar a una edición y saber de un vistazo qué falta y dónde se hace.
