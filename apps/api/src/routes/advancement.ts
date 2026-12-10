import {
	advanceStageResultSchema,
	generateBracketResultSchema,
	stageQualifiersSchema,
	stageRefParamsSchema,
} from "@sports/schemas";
import { Elysia, t } from "elysia";
import { errorMessageSchema } from "../lib/openapi-helpers";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import { requireStageRole } from "../middlewares/role.guard";
import {
	generateBracket,
	listStageQualifiers,
	syncAdvancement,
} from "../services/advancement.service";

export const advancementRoutes = new Elysia({
	prefix: "/stages",
	tags: ["Advancement"],
})
	.use(jwtMiddleware)
	.get(
		"/:stageId/qualifiers",
		async ({ params }) => listStageQualifiers(params.stageId),
		{
			params: stageRefParamsSchema,
			response: {
				200: stageQualifiersSchema,
				400: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Previa de clasificados de la etapa",
				description:
					"Lectura pública. La posición de cada equipo en la etapa y la regla de avance aplicada: `qualified` marca a los que pasan a la etapa siguiente. Con grupos se rankea por tabla de cada grupo (`qualifyPerGroup`); sin grupos, por una tabla general con los puntos del deporte (`qualifyTop`) o, desde una llave, por los ganadores de la última ronda cerrada. `groupId` es null en la tabla general. La regla viaja en `rule` (`null` si la etapa no alimenta a nadie). 2 round trips, fijados por `query-budgets.test.ts` (ADR 008).",
				tags: ["Advancement"],
			},
		},
	)
	.post(
		"/:stageId/advance",
		async ({ params }) => syncAdvancement(params.stageId),
		{
			auth: true,
			params: stageRefParamsSchema,
			response: {
				200: advanceStageResultSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			beforeHandle: requireStageRole("organizer"),
			detail: {
				summary: "Materializar los clasificados en la etapa siguiente",
				description:
					"Requiere `organizer` de la etapa. Recomputa los clasificados (regla + tabla de grupos, tabla general o ganadores de la llave) y los inscribe en la etapa siguiente (la de menor `sequenceOrder` mayor), ajustando `seedNumber` y quitando los que ya no clasifican. No-op si la etapa no tiene regla, no hay etapa siguiente, o la etapa siguiente ya empezó (razón en `reason`).",
				tags: ["Advancement"],
			},
		},
	)
	.post(
		"/:stageId/bracket",
		async ({ params, query }) =>
			generateBracket(params.stageId, query.force === "true"),
		{
			auth: true,
			params: stageRefParamsSchema,
			query: t.Object({
				force: t.Optional(t.String()),
			}),
			response: {
				200: generateBracketResultSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			beforeHandle: requireStageRole("organizer"),
			detail: {
				summary: "Generar la llave (directa o doble eliminación)",
				description:
					"Requiere `organizer` de la etapa. Crea las rondas y enlaza nextMatchId/nextMatchSlot a partir de los clasificados (etapa anterior con regla) o de los inscritos; en doble eliminación arma además el cuadro de perdedores (loserNextMatchId/loserNextMatchSlot), la gran final y su revancha si el perdedor gana la final. Los byes se siembran directamente en la ronda siguiente: no se crean partidos fantasma. 409 si ya hay partidos (usa ?force=true para regenerar, solo si no empezó).",
				tags: ["Advancement"],
			},
		},
	);
