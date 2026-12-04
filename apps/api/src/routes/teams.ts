// @ts-nocheck

import {
	insertTeamSchema,
	selectTeamSchema,
	teamFilterQuerySchema,
	teamIdParamsSchema,
	tournamentRefParamsSchema,
	updateTeamSchema,
} from "@sports/schemas";
import { Elysia, t } from "elysia";
import { errorMessageSchema, successSchema } from "../lib/openapi-helpers";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import {
	requireTeamRole,
	requireTournamentRole,
} from "../middlewares/role.guard";
import {
	createTeam,
	deleteTeam,
	findTeamById,
	listTeams,
	updateTeam,
} from "../services/team.service";

export const teamsRoutes = new Elysia({ tags: ["Teams"] })
	.use(jwtMiddleware)
	.get(
		"/tournaments/:tournamentId/teams",
		async ({ params, query }) => listTeams(query, params.tournamentId),
		{
			params: tournamentRefParamsSchema,
			query: teamFilterQuerySchema,
			response: {
				200: t.Object({ items: t.Array(selectTeamSchema), total: t.Integer() }),
				400: errorMessageSchema,
			},
			detail: {
				summary: "Listar equipos del torneo",
				description:
					"Lectura pública y acotada al torneo. Filtros: `clubId`, `category`. Retorna `{ items, total }`.",
				tags: ["Teams"],
			},
		},
	)
	.post(
		"/tournaments/:tournamentId/teams",
		async ({ params, body }) =>
			createTeam({ ...body, tournamentId: params.tournamentId }),
		{
			auth: true,
			params: tournamentRefParamsSchema,
			body: t.Omit(insertTeamSchema, ["tournamentId"]),
			beforeHandle: requireTournamentRole("organizer"),
			response: {
				200: selectTeamSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Crear equipo en el torneo",
				description:
					"Requiere `organizer` del torneo. 400 si `clubId` es de otro torneo; 409 si el nombre ya existe en el torneo.",
				tags: ["Teams"],
			},
		},
	)
	.get("/teams/:id", async ({ params }) => findTeamById(params.id), {
		params: teamIdParamsSchema,
		response: {
			200: selectTeamSchema,
			400: errorMessageSchema,
			404: errorMessageSchema,
		},
		detail: {
			summary: "Obtener equipo por ID",
			description: "Lectura pública. 404 si no existe.",
			tags: ["Teams"],
		},
	})
	.patch(
		"/teams/:id",
		async ({ params, body }) => updateTeam(params.id, body),
		{
			auth: true,
			params: teamIdParamsSchema,
			body: t.Omit(updateTeamSchema, ["tournamentId"]),
			beforeHandle: requireTeamRole("organizer"),
			response: {
				200: selectTeamSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Actualizar equipo",
				description: "Requiere `organizer` del torneo del equipo.",
				tags: ["Teams"],
			},
		},
	)
	.delete(
		"/teams/:id",
		async ({ params }) => {
			await deleteTeam(params.id);
			return { success: true };
		},
		{
			auth: true,
			params: teamIdParamsSchema,
			beforeHandle: requireTeamRole("organizer"),
			response: {
				200: successSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Eliminar equipo",
				description: "Requiere `organizer` del torneo del equipo.",
				tags: ["Teams"],
			},
		},
	);
