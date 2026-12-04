// @ts-nocheck

import {
	registrationDetailSchema,
	registrationRefParamsSchema,
	registrationReviewSchema,
	registrationUpdateSchema,
	registrationWithTeamSchema,
	selectTournamentRegistrationSchema,
} from "@sports/schemas";
import { Elysia } from "elysia";
import { errorMessageSchema } from "../lib/openapi-helpers";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import { requireTournamentRegistrationRole } from "../middlewares/role.guard";
import {
	getRegistrationDetail,
	reviewRegistration,
	submitRegistration,
	updateRegistration,
} from "../services/tournament-registration.service";

function editToken(headers: Record<string, string | undefined>) {
	return headers["x-registration-token"] ?? null;
}

/**
 * Inscripción con ciclo de revisión (ADR 018). El capitán usa el token de
 * edición por cabecera; el organizador usa su sesión y el guard del torneo.
 */
export const tournamentRegistrationsRoutes = new Elysia({
	prefix: "/tournament-registrations",
	tags: ["Registrations"],
})
	.use(jwtMiddleware)
	.get(
		"/:id",
		async ({ params, headers }) =>
			getRegistrationDetail(params.id, editToken(headers)),
		{
			params: registrationRefParamsSchema,
			response: {
				200: registrationDetailSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Leer la inscripción con el token de edición",
				description:
					"El capitán lee su inscripción con `x-registration-token`. 403 si el token no corresponde.",
				tags: ["Registrations"],
			},
		},
	)
	.patch(
		"/:id",
		async ({ params, headers, body }) =>
			updateRegistration(params.id, editToken(headers) ?? "", body),
		{
			params: registrationRefParamsSchema,
			body: registrationUpdateSchema,
			response: {
				200: registrationDetailSchema,
				400: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Corregir el equipo de la inscripción",
				description:
					"Solo en draft/changes_requested y dentro del periodo de inscripción.",
				tags: ["Registrations"],
			},
		},
	)
	.post(
		"/:id/submit",
		async ({ params, headers }) =>
			submitRegistration(params.id, editToken(headers) ?? ""),
		{
			params: registrationRefParamsSchema,
			response: {
				200: selectTournamentRegistrationSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Enviar la inscripción a revisión",
				description:
					"El capitán la envía con su token; queda bloqueada para edición hasta la revisión.",
				tags: ["Registrations"],
			},
		},
	)
	.post(
		"/:id/review",
		async ({ params, body, userId }) =>
			reviewRegistration(params.id, userId, body.action, body.note),
		{
			auth: true,
			params: registrationRefParamsSchema,
			body: registrationReviewSchema,
			beforeHandle: requireTournamentRegistrationRole("organizer"),
			response: {
				200: selectTournamentRegistrationSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Validar, rechazar o pedir correcciones",
				description:
					"Requiere `organizer` del torneo. Validar inscribe el equipo en la etapa dentro de la misma transacción. Reject/request_changes exigen nota.",
				tags: ["Registrations"],
			},
		},
	);

export { registrationWithTeamSchema };
