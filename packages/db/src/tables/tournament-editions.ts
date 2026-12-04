import { sql } from "drizzle-orm";
import { check } from "drizzle-orm/pg-core/checks";
import { date, timestamp, uuid, varchar } from "drizzle-orm/pg-core/columns";
import { index, uniqueIndex } from "drizzle-orm/pg-core/indexes";
import { pgTable } from "drizzle-orm/pg-core/table";
import { editionStatusEnum } from "./enums";
import { tournaments } from "./tournaments";

export const tournamentEditions = pgTable(
	"tournament_editions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		tournamentId: uuid("tournament_id")
			.references(() => tournaments.id, { onDelete: "cascade" })
			.notNull(),
		name: varchar("name", { length: 100 }).notNull(),
		category: varchar("category", { length: 50 }).notNull(),
		startDate: date("start_date"),
		endDate: date("end_date"),
		status: editionStatusEnum("status").default("draft").notNull(),
		// Ventana de inscripción de esta edición; null = sin restricción.
		registrationOpensAt: timestamp("registration_opens_at", {
			withTimezone: true,
		}),
		registrationClosesAt: timestamp("registration_closes_at", {
			withTimezone: true,
		}),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"edition_dates_valid",
			sql`${t.startDate} IS NULL OR ${t.endDate} IS NULL OR ${t.startDate} <= ${t.endDate}`,
		),
		check(
			"edition_registration_window_valid",
			sql`${t.registrationOpensAt} IS NULL OR ${t.registrationClosesAt} IS NULL OR ${t.registrationOpensAt} <= ${t.registrationClosesAt}`,
		),
		// Índices de consulta
		index("tournament_editions_tournament_id_idx").on(t.tournamentId),
		uniqueIndex("tournament_editions_tournament_id_unique").on(
			t.tournamentId,
			t.id,
		),
	],
);
