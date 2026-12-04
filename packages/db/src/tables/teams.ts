import { sql } from "drizzle-orm";
import { check } from "drizzle-orm/pg-core/checks";
import { uuid, varchar } from "drizzle-orm/pg-core/columns";
import { index, uniqueIndex } from "drizzle-orm/pg-core/indexes";
import { pgTable } from "drizzle-orm/pg-core/table";
import { clubs } from "./clubs";
import { tournaments } from "./tournaments";

export const teams = pgTable(
	"teams",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		tournamentId: uuid("tournament_id")
			.references(() => tournaments.id, { onDelete: "cascade" })
			.notNull(),
		// El club es opcional; el service valida que sea del mismo torneo.
		// La FK simple permite borrar el club sin tocar el torneo del equipo.
		clubId: uuid("club_id").references(() => clubs.id, {
			onDelete: "set null",
		}),
		name: varchar("name", { length: 100 }).notNull(),
		category: varchar("category", { length: 50 }),
	},
	(t) => [
		// Índices de consulta
		index("teams_club_id_idx").on(t.clubId),
		uniqueIndex("teams_tournament_name_unique").on(t.tournamentId, t.name),
		uniqueIndex("teams_tournament_id_unique").on(t.tournamentId, t.id),
		index("teams_category_idx").on(t.category),
		check("team_name_not_empty", sql`length(trim(${t.name})) > 0`),
	],
);
