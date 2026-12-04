import { tournamentRegistrations } from "@sports/db/tables";
import {
	createInsertSchema,
	createSelectSchema,
	createUpdateSchema,
} from "drizzle-orm/typebox-legacy";
import { type Static, t } from "elysia";
import { selectTeamSchema } from "./teams";
import {
	selectTournamentEditionSchema,
	selectTournamentSchema,
	selectTournamentStageSchema,
} from "./tournaments";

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

export const registrationRefParamsSchema = t.Object({
	id: t.String({ format: "uuid" }),
});

export const registrationTokenHeadersSchema = t.Object({
	"x-registration-token": t.String({ minLength: 20, maxLength: 128 }),
});

/** Datos que el capitán corrige mientras la inscripción no está validada. */
export const registrationUpdateSchema = t.Object({
	teamName: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
	clubId: t.Optional(t.Union([t.String({ format: "uuid" }), t.Null()])),
});

export const registrationReviewSchema = t.Object({
	action: t.Union([
		t.Literal("validate"),
		t.Literal("reject"),
		t.Literal("request_changes"),
	]),
	note: t.Optional(t.String({ maxLength: 500 })),
});

export const registrationWithTeamSchema = t.Object({
	registration: selectTournamentRegistrationSchema,
	team: t.Pick(selectTeamSchema, ["id", "name", "clubId"]),
});

export const registrationCreatedSchema = t.Object({
	...registrationWithTeamSchema.properties,
	editToken: t.String(),
});

export const registrationDetailSchema = t.Object({
	...registrationWithTeamSchema.properties,
	edition: t.Pick(selectTournamentEditionSchema, [
		"id",
		"name",
		"registrationOpensAt",
		"registrationClosesAt",
	]),
	stage: t.Pick(selectTournamentStageSchema, ["id", "name"]),
	tournament: t.Pick(selectTournamentSchema, ["id", "name", "slug"]),
	editAllowed: t.Boolean(),
	submitAllowed: t.Boolean(),
});

export type RegistrationDetail = Static<typeof registrationDetailSchema>;
