import { sql } from "drizzle-orm";
import { check } from "drizzle-orm/pg-core/checks";
import {
	boolean,
	date,
	integer,
	uuid,
	varchar,
} from "drizzle-orm/pg-core/columns";
import { index, uniqueIndex } from "drizzle-orm/pg-core/indexes";
import { pgTable } from "drizzle-orm/pg-core/table";
import { mediaAssets } from "./media-assets";
import { players } from "./players";
import { tournamentRegistrations } from "./tournament-registrations";
import { tournamentRosters } from "./tournament-rosters";

/**
 * Jugador de una inscripción antes de validar (ADR 018). Se materializa como
 * player + roster recién al validar; `playerId`/`rosterId` recuerdan la fila
 * creada para que una revalidación actualice en vez de duplicar.
 */
export const tournamentRegistrationPlayers = pgTable(
	"tournament_registration_players",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		registrationId: uuid("registration_id")
			.references(() => tournamentRegistrations.id, { onDelete: "cascade" })
			.notNull(),
		firstName: varchar("first_name", { length: 60 }).notNull(),
		lastName: varchar("last_name", { length: 60 }).notNull(),
		birthDate: date("birth_date"),
		idCardNumber: varchar("id_card_number", { length: 30 }),
		jerseyNumber: integer("jersey_number"),
		position: varchar("position", { length: 30 }),
		isCaptain: boolean("is_captain").default(false).notNull(),
		photoMediaId: uuid("photo_media_id").references(() => mediaAssets.id, {
			onDelete: "set null",
		}),
		playerId: uuid("player_id").references(() => players.id, {
			onDelete: "set null",
		}),
		rosterId: uuid("roster_id").references(() => tournamentRosters.id, {
			onDelete: "set null",
		}),
	},
	(t) => [
		uniqueIndex("registration_player_id_card_unique")
			.on(t.registrationId, t.idCardNumber)
			.where(sql`${t.idCardNumber} IS NOT NULL`),
		uniqueIndex("registration_player_captain_unique")
			.on(t.registrationId)
			.where(sql`${t.isCaptain}`),
		check(
			"registration_player_jersey_valid",
			sql`${t.jerseyNumber} IS NULL OR (${t.jerseyNumber} >= 0 AND ${t.jerseyNumber} <= 99)`,
		),
		check(
			"registration_player_name_not_empty",
			sql`length(trim(${t.firstName})) > 0 AND length(trim(${t.lastName})) > 0`,
		),
		index("registration_players_registration_idx").on(t.registrationId),
	],
);
