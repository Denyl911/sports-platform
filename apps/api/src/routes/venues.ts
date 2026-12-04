// @ts-nocheck

import {
	insertVenueSchema,
	selectVenueSchema,
	tournamentRefParamsSchema,
	updateVenueSchema,
	venueFilterQuerySchema,
	venueIdParamsSchema,
} from "@sports/schemas";
import { Elysia, t } from "elysia";
import { errorMessageSchema, successSchema } from "../lib/openapi-helpers";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import {
	requireTournamentRole,
	requireVenueRole,
} from "../middlewares/role.guard";
import {
	createVenue,
	deleteVenue,
	findVenueById,
	listVenues,
	updateVenue,
} from "../services/venue.service";

export const venuesRoutes = new Elysia({ tags: ["Venues"] })
	.use(jwtMiddleware)
	.get(
		"/tournaments/:tournamentId/venues",
		async ({ params, query }) => listVenues(query, params.tournamentId),
		{
			params: tournamentRefParamsSchema,
			query: venueFilterQuerySchema,
			response: {
				200: t.Object({
					items: t.Array(selectVenueSchema),
					total: t.Integer(),
				}),
				400: errorMessageSchema,
			},
			detail: {
				summary: "Listar sedes del torneo",
				description:
					"Lectura pública y acotada al torneo. Filtro `search` y orden.",
				tags: ["Venues"],
			},
		},
	)
	.post(
		"/tournaments/:tournamentId/venues",
		async ({ params, body }) =>
			createVenue({ ...body, tournamentId: params.tournamentId }),
		{
			auth: true,
			params: tournamentRefParamsSchema,
			body: t.Omit(insertVenueSchema, ["tournamentId"]),
			beforeHandle: requireTournamentRole("organizer"),
			response: {
				200: selectVenueSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Crear sede en el torneo",
				description:
					"Requiere `organizer` del torneo. 409 si el nombre ya existe en ese torneo.",
				tags: ["Venues"],
			},
		},
	)
	.get("/venues/:id", async ({ params }) => findVenueById(params.id), {
		params: venueIdParamsSchema,
		response: {
			200: selectVenueSchema,
			400: errorMessageSchema,
			404: errorMessageSchema,
		},
		detail: {
			summary: "Obtener sede por ID",
			description: "Lectura pública. 400 si `id` no es UUID. 404 si no existe.",
			tags: ["Venues"],
		},
	})
	.patch(
		"/venues/:id",
		async ({ params, body }) => updateVenue(params.id, body),
		{
			auth: true,
			params: venueIdParamsSchema,
			body: t.Omit(updateVenueSchema, ["tournamentId"]),
			beforeHandle: requireVenueRole("organizer"),
			response: {
				200: selectVenueSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Actualizar sede",
				description: "Requiere `organizer` del torneo de la sede.",
				tags: ["Venues"],
			},
		},
	)
	.delete(
		"/venues/:id",
		async ({ params }) => {
			await deleteVenue(params.id);
			return { success: true };
		},
		{
			auth: true,
			params: venueIdParamsSchema,
			beforeHandle: requireVenueRole("organizer"),
			response: {
				200: successSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Eliminar sede",
				description: "Requiere `organizer` del torneo de la sede.",
				tags: ["Venues"],
			},
		},
	);
