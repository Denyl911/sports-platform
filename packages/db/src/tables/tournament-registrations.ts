import { text, timestamp, uuid, varchar } from "drizzle-orm/pg-core/columns";
import { foreignKey } from "drizzle-orm/pg-core/foreign-keys";
import { index } from "drizzle-orm/pg-core/indexes";
import { pgTable } from "drizzle-orm/pg-core/table";
import { unique } from "drizzle-orm/pg-core/unique-constraint";
import { registrationStatusEnum } from "./enums";
import { teams } from "./teams";
import { tournamentEditions } from "./tournament-editions";
import { tournamentStages } from "./tournament-stages";
import { tournaments } from "./tournaments";
import { users } from "./users";

/**
 * Inscripción de un equipo a un torneo/edición, revisada por el organizador
 * (ADR 018). La inscripción de etapa se materializa recién al validar.
 * `editTokenHash` es el SHA-256 del token que el capitán recibe al crear la
 * inscripción; el link de invitación solo autoriza crearla.
 */
export const tournamentRegistrations = pgTable(
	"tournament_registrations",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		tournamentId: uuid("tournament_id")
			.references(() => tournaments.id, { onDelete: "cascade" })
			.notNull(),
		editionId: uuid("edition_id").notNull(),
		stageId: uuid("stage_id").notNull(),
		teamId: uuid("team_id").notNull(),
		status: registrationStatusEnum("status").default("draft").notNull(),
		createdBy: uuid("created_by").references(() => users.id, {
			onDelete: "set null",
		}),
		editTokenHash: varchar("edit_token_hash", { length: 64 }),
		submittedAt: timestamp("submitted_at", { withTimezone: true }),
		reviewedBy: uuid("reviewed_by").references(() => users.id, {
			onDelete: "set null",
		}),
		reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
		reviewNote: text("review_note"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		// Una inscripción por equipo y edición.
		unique("registration_edition_team_unique").on(t.editionId, t.teamId),
		// La cadena torneo → edición → etapa → equipo no cruza tenants.
		foreignKey({
			columns: [t.tournamentId, t.editionId],
			foreignColumns: [tournamentEditions.tournamentId, tournamentEditions.id],
			name: "registration_edition_same_tournament",
		}).onDelete("cascade"),
		foreignKey({
			columns: [t.tournamentId, t.teamId],
			foreignColumns: [teams.tournamentId, teams.id],
			name: "registration_team_same_tournament",
		}).onDelete("cascade"),
		foreignKey({
			columns: [t.editionId, t.stageId],
			foreignColumns: [tournamentStages.editionId, tournamentStages.id],
			name: "registration_stage_same_edition",
		}).onDelete("cascade"),
		index("tournament_registrations_edition_status_idx").on(
			t.editionId,
			t.status,
		),
		index("tournament_registrations_team_id_idx").on(t.teamId),
	],
);
