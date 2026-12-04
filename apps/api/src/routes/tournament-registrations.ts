// @ts-nocheck

import {
	presignedUrlRequestSchema,
	presignedUrlResponseSchema,
	registrationDetailSchema,
	registrationPlayerCreateSchema,
	registrationPlayerUpdateSchema,
	registrationRefParamsSchema,
	registrationReviewSchema,
	registrationUpdateSchema,
	registrationWithTeamSchema,
	selectTournamentRegistrationPlayerSchema,
	selectTournamentRegistrationSchema,
} from "@sports/schemas";
import { Elysia, t } from "elysia";
import { errorMessageSchema } from "../lib/openapi-helpers";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import { requireTournamentRegistrationRole } from "../middlewares/role.guard";
import {
	addRegistrationPlayer,
	createRegistrationMediaUpload,
	deleteRegistrationPlayer,
	getRegistrationDetail,
	reviewRegistration,
	submitRegistration,
	updateRegistration,
	updateRegistrationPlayer,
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
		"/:id/players",
		async ({ params, headers, body }) =>
			addRegistrationPlayer(params.id, editToken(headers) ?? "", body),
		{
			params: registrationRefParamsSchema,
			body: registrationPlayerCreateSchema,
			response: {
				200: selectTournamentRegistrationPlayerSchema,
				400: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Agregar jugador a la inscripción",
				description:
					"Con el token de edición, dentro del periodo y en draft/changes_requested. Un capitán y DNI únicos por inscripción.",
				tags: ["Registrations"],
			},
		},
	)
	.patch(
		"/:id/players/:playerId",
		async ({ params, headers, body }) =>
			updateRegistrationPlayer(
				params.id,
				params.playerId,
				editToken(headers) ?? "",
				body,
			),
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
				playerId: t.String({ format: "uuid" }),
			}),
			body: registrationPlayerUpdateSchema,
			response: {
				200: selectTournamentRegistrationPlayerSchema,
				400: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Corregir un jugador de la inscripción",
				description:
					"Con el token de edición. Si la inscripción ya se materializó, refleja el cambio en player y roster.",
				tags: ["Registrations"],
			},
		},
	)
	.delete(
		"/:id/players/:playerId",
		async ({ params, headers }) =>
			deleteRegistrationPlayer(
				params.id,
				params.playerId,
				editToken(headers) ?? "",
			),
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
				playerId: t.String({ format: "uuid" }),
			}),
			response: {
				200: t.Object({ success: t.Literal(true) }),
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Quitar un jugador de la inscripción",
				description:
					"Con el token de edición; si estaba materializado, sale del plantel.",
				tags: ["Registrations"],
			},
		},
	)
	.post(
		"/:id/media/presigned-url",
		async ({ params, headers, body }) =>
			createRegistrationMediaUpload(params.id, editToken(headers) ?? "", body),
		{
			params: registrationRefParamsSchema,
			body: presignedUrlRequestSchema,
			response: {
				200: presignedUrlResponseSchema,
				400: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "URL prefirmada para la foto de un jugador",
				description:
					"El token de edición autoriza la subida; el asset queda ligado a la inscripción y solo se publica al validar.",
				tags: ["Registrations"],
			},
		},
	)
	.get(
		"/:id/review",
		async ({ params }) => getRegistrationDetail(params.id, null, true),
		{
			auth: true,
			params: registrationRefParamsSchema,
			beforeHandle: requireTournamentRegistrationRole("organizer"),
			response: {
				200: registrationDetailSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Leer la inscripción como organizador (revisión)",
				description:
					"Requiere `organizer` del torneo. Incluye plantel y nota de revisión.",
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
