import {
	clubs,
	players,
	stageTeamRegistrations,
	teams,
	tournamentRosters,
} from "@sports/db/tables";
import {
	createInsertSchema,
	createSelectSchema,
	createUpdateSchema,
} from "drizzle-orm/typebox-legacy";
import { type Static, t } from "elysia";

// ==========================================
// 1. ESQUEMAS CRUD BASE (Generados desde DB)
// ==========================================

export const selectClubSchema = createSelectSchema(clubs);
export const insertClubSchema = createInsertSchema(clubs);
export const updateClubSchema = createUpdateSchema(clubs);

export const selectTeamSchema = createSelectSchema(teams);
export const insertTeamSchema = createInsertSchema(teams);
export const updateTeamSchema = createUpdateSchema(teams);

// La cédula y el nacimiento son identidad sensible: solo viajan a staff
// (admin/super_admin/organizer); el service los redacta para cualquier otro
// viewer, así que el contrato los declara opcionales (ADR 013).
export const selectPlayerSchema = createSelectSchema(players, {
	idCardNumber: t.Optional(t.Union([t.String({ maxLength: 30 }), t.Null()])),
	birthDate: t.Optional(t.Union([t.String({ format: "date" }), t.Null()])),
});
export const insertPlayerSchema = createInsertSchema(players, {
	birthDate: t.Optional(t.String({ format: "date" })),
});
export const updatePlayerSchema = createUpdateSchema(players);

export const selectStageTeamRegistrationSchema = createSelectSchema(
	stageTeamRegistrations,
);
export const insertStageTeamRegistrationSchema = createInsertSchema(
	stageTeamRegistrations,
);

export const selectTournamentRosterSchema =
	createSelectSchema(tournamentRosters);
export const insertTournamentRosterSchema =
	createInsertSchema(tournamentRosters);
export const updateTournamentRosterSchema =
	createUpdateSchema(tournamentRosters);

// ==========================================
// 2. DTOs PARA ENDPOINTS Y FORMULARIOS
// ==========================================

// Parámetros de ruta: /clubs/:id | /teams/:id | /players/:id
export const clubIdParamsSchema = t.Object({
	id: t.String({ format: "uuid" }),
});
export const teamIdParamsSchema = t.Object({
	id: t.String({ format: "uuid" }),
});
export const playerIdParamsSchema = t.Object({
	id: t.String({ format: "uuid" }),
});

// Query params para filtros: /teams?clubId=...&category=...
export const teamFilterQuerySchema = t.Object({
	clubId: t.Optional(t.String({ format: "uuid" })),
	category: t.Optional(t.String({ minLength: 1, maxLength: 50 })),
	order: t.Optional(t.Union([t.Literal("asc"), t.Literal("desc")])),
	limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
	offset: t.Optional(t.Numeric({ minimum: 0 })),
});

// Query params para búsqueda de jugadores: /players?search=...
export const playerSearchQuerySchema = t.Object({
	search: t.Optional(t.String({ minLength: 1, maxLength: 60 })),
	order: t.Optional(t.Union([t.Literal("asc"), t.Literal("desc")])),
	limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
	offset: t.Optional(t.Numeric({ minimum: 0 })),
});

// Query params para filtros: /clubs?limit=...&offset=...
export const clubFilterQuerySchema = t.Object({
	order: t.Optional(t.Union([t.Literal("asc"), t.Literal("desc")])),
	limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
	offset: t.Optional(t.Numeric({ minimum: 0 })),
});

// Parámetro de ruta: /rosters/:entryId
export const rosterEntryIdParamsSchema = t.Object({
	id: t.String({ format: "uuid" }),
});

// Parámetros de ruta de la colección: /editions/:editionId/teams/:teamId/roster
export const rosterCollectionParamsSchema = t.Object({
	editionId: t.String({ format: "uuid" }),
	teamId: t.String({ format: "uuid" }),
});

// Payload para asignar/quitar grupo y posición de una inscripción. `position`
// es el índice dentro del grupo (0-based); sin `groupId` se conserva el actual.
export const registrationGroupUpdateSchema = t.Object({
	groupId: t.Optional(t.Union([t.String({ format: "uuid" }), t.Null()])),
	position: t.Optional(t.Integer({ minimum: 0 })),
});

// Payload para registrar un equipo en una etapa (grupo opcional)
export const registerTeamInStageSchema = t.Object({
	stageId: t.String({ format: "uuid" }),
	groupId: t.Optional(t.String({ format: "uuid" })),
	teamId: t.String({ format: "uuid" }),
	seedNumber: t.Optional(t.Integer({ minimum: 1 })),
});

// Payload para inscribir un jugador en el plantel de una edición
export const addPlayerToRosterSchema = t.Pick(insertTournamentRosterSchema, [
	"editionId",
	"teamId",
	"playerId",
	"jerseyNumber",
	"position",
	"isCaptain",
]);

// ==========================================
// 3. TIPOS TYPESCRIPT INFERIDOS
// ==========================================

export type Club = Static<typeof selectClubSchema>;
export type InsertClub = Static<typeof insertClubSchema>;
export type UpdateClub = Static<typeof updateClubSchema>;
export type ClubFilterQuery = Static<typeof clubFilterQuerySchema>;
export type Team = Static<typeof selectTeamSchema>;
export type InsertTeam = Static<typeof insertTeamSchema>;
export type UpdateTeam = Static<typeof updateTeamSchema>;
export type Player = Static<typeof selectPlayerSchema>;
export type InsertPlayer = Static<typeof insertPlayerSchema>;
export type UpdatePlayer = Static<typeof updatePlayerSchema>;
export type StageTeamRegistration = Static<
	typeof selectStageTeamRegistrationSchema
>;
export type RegisterTeamInStage = Static<typeof registerTeamInStageSchema>;
export type RegistrationGroupUpdate = Static<
	typeof registrationGroupUpdateSchema
>;
export type TournamentRoster = Static<typeof selectTournamentRosterSchema>;
export type UpdateTournamentRoster = Static<
	typeof updateTournamentRosterSchema
>;
export type AddPlayerToRoster = Static<typeof addPlayerToRosterSchema>;
export type TeamFilterQuery = Static<typeof teamFilterQuerySchema>;
export type PlayerSearchQuery = Static<typeof playerSearchQuerySchema>;
