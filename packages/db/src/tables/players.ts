import { sql } from "drizzle-orm";
import { check } from "drizzle-orm/pg-core/checks";
import { date, uuid, varchar } from "drizzle-orm/pg-core/columns";
import { index, uniqueIndex } from "drizzle-orm/pg-core/indexes";
import { pgTable } from "drizzle-orm/pg-core/table";
import { tournaments } from "./tournaments";

export const players = pgTable(
	"players",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		tournamentId: uuid("tournament_id")
			.references(() => tournaments.id, { onDelete: "cascade" })
			.notNull(),
		firstName: varchar("first_name", { length: 60 }).notNull(),
		lastName: varchar("last_name", { length: 60 }).notNull(),
		birthDate: date("birth_date"),
		idCardNumber: varchar("id_card_number", { length: 30 }),
	},
	(t) => [
		check(
			"birth_date_past",
			sql`${t.birthDate} IS NULL OR ${t.birthDate} <= CURRENT_DATE`,
		),
		index("players_last_name_idx").on(t.lastName),
		uniqueIndex("players_tournament_id_card_unique").on(
			t.tournamentId,
			t.idCardNumber,
		),
		uniqueIndex("players_tournament_id_unique").on(t.tournamentId, t.id),
	],
);
