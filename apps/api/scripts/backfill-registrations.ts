/**
 * Backfill de inscripciones existentes al ciclo de ADR 018.
 *
 * Cada `stage_team_registrations` previa se convierte en una inscripción
 * `validated` de su edición, con la etapa como destino. Es idempotente: la
 * unique (edition_id, team_id) hace que una segunda corrida no duplique.
 *
 * Uso: DATABASE_URL=... bun apps/api/scripts/backfill-registrations.ts
 */
import { db } from "@sports/db";
import { sql } from "drizzle-orm";

const result = await db.execute(sql`
	insert into tournament_registrations
		(tournament_id, edition_id, stage_id, team_id, status, reviewed_at, review_note)
	select
		e.tournament_id,
		s.edition_id,
		s.id,
		r.team_id,
		'validated',
		now(),
		'Backfill: inscripción existente de la etapa'
	from stage_team_registrations r
	join tournament_stages s on s.id = r.stage_id
	join tournament_editions e on e.id = s.edition_id
	on conflict (edition_id, team_id) do nothing
`);

console.log("✓ backfill de inscripciones aplicado", result);
process.exit(0);
