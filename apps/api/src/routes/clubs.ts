// @ts-nocheck

import {
	clubFilterQuerySchema,
	clubIdParamsSchema,
	insertClubSchema,
	selectClubSchema,
	tournamentRefParamsSchema,
	updateClubSchema,
} from "@sports/schemas";
import { Elysia, t } from "elysia";
import { errorMessageSchema, successSchema } from "../lib/openapi-helpers";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import {
	requireClubRole,
	requireTournamentRole,
} from "../middlewares/role.guard";
import {
	createClub,
	deleteClub,
	findClubById,
	listClubs,
	updateClub,
} from "../services/team.service";

export const clubsRoutes = new Elysia({ tags: ["Clubs"] })
	.use(jwtMiddleware)
	.get(
		"/tournaments/:tournamentId/clubs",
		async ({ params, query }) => listClubs(query, params.tournamentId),
		{
			params: tournamentRefParamsSchema,
			query: clubFilterQuerySchema,
			response: {
				200: t.Object({ items: t.Array(selectClubSchema), total: t.Integer() }),
				400: errorMessageSchema,
			},
			detail: {
				summary: "Listar clubes del torneo",
				description:
					"Lectura pública y acotada al torneo. Retorna `{ items, total }`.",
				tags: ["Clubs"],
			},
		},
	)
	.post(
		"/tournaments/:tournamentId/clubs",
		async ({ params, body }) =>
			createClub({ ...body, tournamentId: params.tournamentId }),
		{
			auth: true,
			params: tournamentRefParamsSchema,
			body: t.Omit(insertClubSchema, ["tournamentId"]),
			beforeHandle: requireTournamentRole("organizer"),
			response: {
				200: selectClubSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Crear club en el torneo",
				description:
					"Requiere `organizer` del torneo. 409 si el nombre ya existe en ese torneo.",
				tags: ["Clubs"],
			},
		},
	)
	.get("/clubs/:id", async ({ params }) => findClubById(params.id), {
		params: clubIdParamsSchema,
		response: {
			200: selectClubSchema,
			400: errorMessageSchema,
			404: errorMessageSchema,
		},
		detail: {
			summary: "Obtener club por ID",
			description:
				"Lectura pública. 400 si el `id` no es UUID válido. 404 si el club no existe.",
			tags: ["Clubs"],
		},
	})
	.patch(
		"/clubs/:id",
		async ({ params, body }) => updateClub(params.id, body),
		{
			auth: true,
			params: clubIdParamsSchema,
			body: t.Omit(updateClubSchema, ["tournamentId"]),
			beforeHandle: requireClubRole("organizer"),
			response: {
				200: selectClubSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Actualizar club",
				description: "Requiere `organizer` del torneo del club.",
				tags: ["Clubs"],
			},
		},
	)
	.delete(
		"/clubs/:id",
		async ({ params }) => {
			await deleteClub(params.id);
			return { success: true };
		},
		{
			auth: true,
			params: clubIdParamsSchema,
			beforeHandle: requireClubRole("organizer"),
			response: {
				200: successSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Eliminar club",
				description:
					"Requiere `organizer` del torneo del club. 409 si tiene equipos asociados (FK `23503`).",
				tags: ["Clubs"],
			},
		},
	);
