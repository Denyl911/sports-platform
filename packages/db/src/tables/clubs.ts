import { text, timestamp, uuid, varchar } from "drizzle-orm/pg-core/columns";
import { uniqueIndex } from "drizzle-orm/pg-core/indexes";
import { pgTable } from "drizzle-orm/pg-core/table";
import { tournaments } from "./tournaments";

export const clubs = pgTable(
	"clubs",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		tournamentId: uuid("tournament_id")
			.references(() => tournaments.id, { onDelete: "cascade" })
			.notNull(),
		name: varchar("name", { length: 100 }).notNull(),
		logoUrl: text("logo_url"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("clubs_tournament_name_unique").on(t.tournamentId, t.name),
		uniqueIndex("clubs_tournament_id_unique").on(t.tournamentId, t.id),
	],
);
