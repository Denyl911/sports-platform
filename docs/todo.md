# Todo

Every concrete item open in the repository, worth doing and not needed right now: ranked P0–P3 by what it costs users or the project, never by who has asked. Nothing here waits for a caller; an entry is judged by the use case it opens or the cost it removes.

**Rules of this file.** An entry opens with its whole claim in bold and closes with a `Needs:` or `What would settle it:` line, which is what makes a blocker that has quietly stopped being one findable. **Nothing built and nothing decided stays here**: when something ships its entry leaves entirely (no strikethrough, no "done"); what was learned moves to [`history.md`](./history.md), and what is a decision already made goes in [`decided.md`](./decided.md). A defect is never left off. A small thing that opens no use case and is not needed now is not added.

---

## P5

**Adaptar app a un SaS** que todos los catalogos exeptuando el de deportes sean por torneo. que equipos o teams sean cidudadanos de primera clase dejando los clubes en segunda clase y opcionales. Adaptar RBAC. Cada torneo deberia de tener una url con su landing propia y toda la info del torneo.
Needs: un ADR que decida la tenencia de catálogos (por torneo vs global), equipos de primera clase con clubes opcionales, el impacto en RBAC y en las URLs antes de mover código;
**Mejorar el flujo de inscripcion por link de invitacion** Desde el link un capitan de equipo puede inscribir a su equipo con todos sus datos y tambien a sus jugadores (inclutyendo fotos). Debe de existir un "Periodo de inscripcion" durante el cual el link es valido. Esa inscripcion despues debe de ser verificada y validada por un organizador para validar que los datos sean correctos o indicar correcciones o errores al capitan del equipo que se intenta registrar. Mientras la cedula no sea validada y el periodo de inscripcion siga abierto el capitan puede editar los datos de su equipo y jugadores. Una vez validada ya no los podra modificar.
