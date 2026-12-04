import { tournamentRegistrations } from "@sports/db/tables";
import {
	createInsertSchema,
	createSelectSchema,
	createUpdateSchema,
} from "drizzle-orm/typebox-legacy";
import type { Static } from "elysia";

/** Inscripción de equipo con su ciclo de revisión (ADR 018). */
export const selectTournamentRegistrationSchema = createSelectSchema(
	tournamentRegistrations,
);
export const insertTournamentRegistrationSchema = createInsertSchema(
	tournamentRegistrations,
);
export const updateTournamentRegistrationSchema = createUpdateSchema(
	tournamentRegistrations,
);

export type TournamentRegistration = Static<
	typeof selectTournamentRegistrationSchema
>;
export type InsertTournamentRegistration = Static<
	typeof insertTournamentRegistrationSchema
>;
export type UpdateTournamentRegistration = Static<
	typeof updateTournamentRegistrationSchema
>;
