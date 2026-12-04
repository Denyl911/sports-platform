# Todo

Every concrete item open in the repository, worth doing and not needed right now: ranked P0–P3 by what it costs users or the project, never by who has asked. Nothing here waits for a caller; an entry is judged by the use case it opens or the cost it removes.

**Rules of this file.** An entry opens with its whole claim in bold and closes with a `Needs:` or `What would settle it:` line, which is what makes a blocker that has quietly stopped being one findable. **Nothing built and nothing decided stays here**: when something ships its entry leaves entirely (no strikethrough, no "done"); what was learned moves to [`history.md`](./history.md), and what is a decision already made goes in [`decided.md`](./decided.md). A defect is never left off. A small thing that opens no use case and is not needed now is not added.

---

## P5

**El esquema estrena tenencia por torneo.** `tournaments.slug` único; `clubs`, `teams`, `players` y `venues` ganan `tournamentId` obligatorio con uniques y FKs compuestas (club opcional del mismo torneo, dorsal/DNI único por torneo, sede única por torneo); `sports` queda global. La misma migración crea `tournament_registrations`, la ventana de inscripción de la edición y el hash del token de edición.
Needs: schema en `packages/db` + backfill que copie por torneo (equipos vía inscripciones/planteles, jugadores vía planteles/eventos, sedes vía partidos, clubes vía equipos) y falle ante filas sin cadena; what would settle it is `db:push` sobre una base vacía y sobre el seed actual, con las esquemas derivadas compilando.

**La API resuelve los catálogos desde el torneo y el RBAC desde la fila.** Rutas anidadas `/tournaments/:tournamentId/{clubs,teams,players,venues}`, guards que resuelven el torneo de la entidad (ADR 002) y exigen `organizer` de ese torneo; lecturas públicas filtradas por tenant; se retiran las rutas globales de catálogo (deportes y usuarios quedan globales). ADR 013 se edita en sitio para la redacción por torneo.
Needs: endpoints + tests de RBAC por rol y de aislamiento entre dos torneos; what would settle it is un organizador del torneo A recibiendo 403 sobre el catálogo del B y un anónimo sin listas mezcladas.

**El cliente deja de ofrecer catálogos globales.** Hooks y query keys por torneo, el admin elige/hereda el torneo en cada pantalla de catálogo, y se eliminan las páginas públicas globales de equipos, jugadores, clubes y sedes.
Needs: `@sports/api-client` + páginas admin; what would settle it is crear un equipo desde el torneo A y no poder seleccionarlo desde el B.

**Cada torneo tiene su landing en `/t/:slug`.** Slug inmutable generado al crear, landing con ediciones, etapas, fixture, posiciones, equipos y sedes, enlaces a las fichas canónicas, meta/SEO y redirección desde la URL UUID.
Needs: ruta pública + secciones + redirect; what would settle it is abrir `/t/:slug` y navegar todo el torneo sin ver IDs de otro tenant.

**La inscripción es un ciclo con periodo y estados.** La edición define ventana de inscripción; `tournament_registrations` modela `draft → submitted → changes_requested → validated/rejected` con transiciones explícitas, token de edición por inscripción, bloqueo al validar o cerrar el periodo y materialización transaccional de la inscripción de etapa y el plantel al validar; las inscripciones existentes se backfillean como validadas.
Needs: endpoints de crear/editar/enviar/revisar con token y tests de transiciones; what would settle it is un capitán bloqueado tras validar y una validación creando la inscripción de etapa y el plantel en una transacción.

**La inscripción completa carga equipo, jugadores y fotos, y el organizador la revisa.** Formulario del capitán desde el link (equipo, jugadores, dorsales, fotos) con subida prefirmada autorizada por el token de edición; cola de revisión por edición con validar/rechazar/pedir correcciones y nota; la página del link muestra el estado.
Needs: formulario, endpoint prefirmado con token, UI de revisión y publicación solo al validar; what would settle it is inscribir un equipo con dos jugadores y una foto, pedir corrección, corregir, validar y verlo publicado en la etapa.

