import { sql } from "drizzle-orm";
import { check } from "drizzle-orm/pg-core/checks";
import {
	doublePrecision,
	integer,
	text,
	uuid,
	varchar,
} from "drizzle-orm/pg-core/columns";
import { uniqueIndex } from "drizzle-orm/pg-core/indexes";
import { pgTable } from "drizzle-orm/pg-core/table";
import { tournaments } from "./tournaments";

export const venues = pgTable(
	"venues",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		tournamentId: uuid("tournament_id")
			.references(() => tournaments.id, { onDelete: "cascade" })
			.notNull(),
		name: varchar("name", { length: 100 }).notNull(),
		address: text("address"),
		fieldCount: integer("field_count").default(1).notNull(),
		latitude: doublePrecision("latitude"),
		longitude: doublePrecision("longitude"),
	},
	(t) => [
		check("field_count_non_negative", sql`${t.fieldCount} >= 0`),
		uniqueIndex("venues_tournament_name_unique").on(t.tournamentId, t.name),
		uniqueIndex("venues_tournament_id_unique").on(t.tournamentId, t.id),
	],
);
