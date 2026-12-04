import {
	insertPlayerSchema,
	matchWithTeamsSchema,
	paginationQuerySchema,
	playerIdParamsSchema,
	playerSearchQuerySchema,
	selectMatchEventSchema,
	selectPlayerSchema,
	selectTeamSchema,
	selectTournamentEditionSchema,
	selectTournamentRosterSchema,
	updatePlayerSchema,
} from "@sports/schemas";
import { Elysia, t } from "elysia";
import { errorMessageSchema, successSchema } from "../lib/openapi-helpers";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import { requireGlobalRole } from "../middlewares/role.guard";
import {
	createPlayer,
	deletePlayer,
	findPlayerById,
	listPlayerMatches,
	listPlayerRosters,
	listPlayers,
	updatePlayer,
} from "../services/player.service";

// Planteles del jugador: equipo y edición con nombre propio; la fila del
// jugador no viaja en la respuesta (ADR 013).
const playerRosterItemSchema = t.Object({
	roster: selectTournamentRosterSchema,
	team: t.Pick(selectTeamSchema, ["id", "name"]),
	edition: t.Pick(selectTournamentEditionSchema, ["id", "name"]),
});

// Partido del jugador con sus eventos (como autor o asistencia) y el
// deporte del torneo, para que la vista los nombre con el catálogo.
const playerMatchWithEventsSchema = t.Object({
	...matchWithTeamsSchema.properties,
	sportId: t.String(),
	events: t.Array(selectMatchEventSchema),
});

export const playersRoutes = new Elysia({
	prefix: "/players",
	tags: ["Players"],
})
	.use(jwtMiddleware)
	.get("/", async ({ query, viewer }) => listPlayers(query, viewer?.role), {
		viewer: true,
		query: playerSearchQuerySchema,
		response: {
			200: t.Object({ items: t.Array(selectPlayerSchema), total: t.Integer() }),
			400: errorMessageSchema,
		},
		detail: {
			summary: "Listar jugadores",
			description:
				"Lectura pública. Query opcional `search` filtra por apellido o nombre. Retorna `{ items, total }`; la cédula y el nacimiento solo viajan a admin/super_admin/organizer (ADR 013).",
			tags: ["Players"],
		},
	})
	.get(
		"/:id",
		async ({ params, viewer }) => findPlayerById(params.id, viewer?.role),
		{
			viewer: true,
			params: playerIdParamsSchema,
			response: {
				200: selectPlayerSchema,
				400: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Obtener jugador por ID",
				description:
					"Lectura pública. 404 si no existe. La cédula y el nacimiento solo viajan a admin/super_admin/organizer (ADR 013).",
				tags: ["Players"],
			},
		},
	)
	.get("/:id/rosters", async ({ params }) => listPlayerRosters(params.id), {
		params: playerIdParamsSchema,
		response: {
			200: t.Object({
				items: t.Array(playerRosterItemSchema),
				total: t.Integer(),
			}),
			400: errorMessageSchema,
			404: errorMessageSchema,
		},
		detail: {
			summary: "Listar planteles del jugador",
			description:
				"Lectura pública. Retorna `{ items: { roster, team, edition }[], total }` con el equipo y la edición (`{ id, name }`) de cada plantilla, ordenados por edición más reciente, equipo y dorsal. 404 si el jugador no existe. La respuesta no incluye la fila del jugador: sin cédula ni nacimiento (ADR 013).",
			tags: ["Players"],
		},
	})
	.get(
		"/:id/matches",
		async ({ params, query }) => listPlayerMatches(params.id, query),
		{
			params: playerIdParamsSchema,
			query: paginationQuerySchema,
			response: {
				200: t.Object({
					items: t.Array(playerMatchWithEventsSchema),
					total: t.Integer(),
				}),
				400: errorMessageSchema,
			},
			detail: {
				summary: "Listar partidos del jugador con sus eventos",
				description:
					"Lectura pública. Partidos donde el jugador registró eventos (como autor o como asistencia), con sus eventos filtrados, equipos y sede resueltos y el `sportId` del torneo. Paginado con `limit`/`offset`. 2 round trips (items + total, ADR 008). Un jugador sin eventos responde lista vacía.",
				tags: ["Players"],
			},
		},
	)
	.post("/", async ({ body }) => createPlayer(body), {
		auth: true,
		body: insertPlayerSchema,
		response: {
			200: selectPlayerSchema,
			400: errorMessageSchema,
			401: errorMessageSchema,
			403: errorMessageSchema,
			409: errorMessageSchema,
		},
		beforeHandle: requireGlobalRole("admin", "organizer"),
		detail: {
			summary: "Registrar jugador",
			description:
				"Requiere rol global `admin` u `organizer`. 409 si `idCardNumber` ya existe.",
			tags: ["Players"],
		},
	})
	.patch("/:id", async ({ params, body }) => updatePlayer(params.id, body), {
		auth: true,
		params: playerIdParamsSchema,
		body: t.Omit(updatePlayerSchema, ["tournamentId"]),
		response: {
			200: selectPlayerSchema,
			400: errorMessageSchema,
			401: errorMessageSchema,
			403: errorMessageSchema,
			404: errorMessageSchema,
			409: errorMessageSchema,
		},
		beforeHandle: requireGlobalRole("admin", "organizer"),
		detail: {
			summary: "Actualizar jugador",
			description:
				"Requiere rol global `admin` u `organizer`. 409 si `idCardNumber` colisiona.",
			tags: ["Players"],
		},
	})
	.delete(
		"/:id",
		async ({ params }) => {
			await deletePlayer(params.id);
			return { success: true };
		},
		{
			auth: true,
			params: playerIdParamsSchema,
			beforeHandle: requireGlobalRole("admin"),
			response: {
				200: successSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Eliminar jugador",
				description:
					"Solo `admin` global. 409 si está referenciado por eventos o plantillas.",
				tags: ["Players"],
			},
		},
	);
