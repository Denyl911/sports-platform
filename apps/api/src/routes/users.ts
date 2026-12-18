import {
	addTournamentMemberSchema,
	selectTournamentMemberSchema,
	tournamentMemberRefParamsSchema,
	updateTournamentMemberRoleSchema,
	updateUserSchema,
	userCreateSchema,
	userFilterQuerySchema,
	userPublicSchema,
	userRefParamsSchema,
} from "@sports/schemas";
import { Elysia, t } from "elysia";
import { errorMessageSchema, successSchema } from "../lib/openapi-helpers";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import {
	requireGlobalRole,
	requireMembershipRole,
	requireTournamentRole,
} from "../middlewares/role.guard";
import { DomainError } from "../services/errors";
import {
	addTournamentMember,
	createUser,
	deleteUser,
	findUserById,
	listMembershipsByUser,
	listUsers,
	removeTournamentMember,
	updateTournamentMemberRole,
	updateUser,
} from "../services/user.service";

export const usersRoutes = new Elysia({ prefix: "/users", tags: ["Users"] })
	.use(jwtMiddleware)
	.get("/", async ({ query }) => listUsers(query), {
		auth: true,
		query: userFilterQuerySchema,
		response: {
			200: t.Object({ items: t.Array(userPublicSchema), total: t.Integer() }),
			400: errorMessageSchema,
			401: errorMessageSchema,
			403: errorMessageSchema,
		},
		beforeHandle: requireGlobalRole("admin"),
		detail: {
			summary: "Listar usuarios",
			description:
				"Requiere rol global `admin`. Filtros: `role`, `isActive`. Paginado `limit`/`offset`. Retorna usuarios sin `passwordHash`.",
			tags: ["Users"],
		},
	})
	.get("/me/memberships", async ({ userId }) => listMembershipsByUser(userId), {
		auth: true,
		response: {
			200: t.Object({
				items: t.Array(
					t.Object({
						membership: selectTournamentMemberSchema,
						tournament: t.Object({
							id: t.String({ format: "uuid" }),
							name: t.String(),
						}),
					}),
				),
				total: t.Integer(),
			}),
			401: errorMessageSchema,
		},
		detail: {
			summary: "Listar mis membresías",
			description:
				"Membresías del usuario autenticado en torneos, con el torneo resuelto. No exige rol global.",
			tags: ["Users"],
		},
	})
	.get("/:userId", async ({ params }) => findUserById(params.userId), {
		auth: true,
		params: userRefParamsSchema,
		response: {
			200: userPublicSchema,
			400: errorMessageSchema,
			401: errorMessageSchema,
			403: errorMessageSchema,
			404: errorMessageSchema,
		},
		beforeHandle: requireGlobalRole("admin"),
		detail: {
			summary: "Obtener usuario por ID",
			description: "Requiere `admin` global. Retorna usuario público sin hash.",
			tags: ["Users"],
		},
	})
	.post(
		"/",
		async ({ body, userRole }) => {
			assertCanGrantRole(body.role, userRole);
			return createUser(body);
		},
		{
			auth: true,
			body: userCreateSchema,
			response: {
				200: userPublicSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				409: errorMessageSchema,
			},
			beforeHandle: requireGlobalRole("admin"),
			detail: {
				summary: "Crear usuario",
				description:
					"Requiere `admin` global. Hashea la contraseña con `Bun.password`. 409 si el email ya existe.",
				tags: ["Users"],
			},
		},
	)
	.patch(
		"/:userId",
		async ({ params, body, userRole }) => {
			assertCanGrantRole(body.role, userRole);
			return updateUser(params.userId, body);
		},
		{
			auth: true,
			params: userRefParamsSchema,
			body: updateUserSchema,
			response: {
				200: userPublicSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			beforeHandle: requireGlobalRole("admin"),
			detail: {
				summary: "Actualizar usuario",
				description:
					"Requiere `admin` global. No permite actualizar `passwordHash` directo (usar `POST /auth/change-password`).",
				tags: ["Users"],
			},
		},
	)
	.delete(
		"/:userId",
		async ({ params }) => {
			await deleteUser(params.userId);
			return { success: true };
		},
		{
			auth: true,
			params: userRefParamsSchema,
			beforeHandle: requireGlobalRole("admin"),
			response: {
				200: successSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			detail: {
				summary: "Eliminar usuario",
				description:
					"Requiere `admin` global. 409 si tiene membresías referenciadas (FK).",
				tags: ["Users"],
			},
		},
	)
	.post(
		"/:userId/memberships",
		async ({ params, body }) =>
			addTournamentMember({ ...body, userId: params.userId }),
		{
			auth: true,
			params: userRefParamsSchema,
			body: t.Omit(addTournamentMemberSchema, ["userId"]),
			response: {
				200: selectTournamentMemberSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
				409: errorMessageSchema,
			},
			beforeHandle: requireTournamentRole("organizer"),
			detail: {
				summary: "Asignar rol de usuario en un torneo",
				description:
					"Requiere `organizer` en el torneo del body. 409 si ya es miembro. Roles válidos: `organizer`, `referee`, `statistician`, `viewer_staff`.",
				tags: ["Users"],
			},
		},
	)
	.get(
		"/:userId/memberships",
		async ({ params }) => listMembershipsByUser(params.userId),
		{
			auth: true,
			params: userRefParamsSchema,
			response: {
				200: t.Object({
					items: t.Array(
						t.Object({
							membership: selectTournamentMemberSchema,
							tournament: t.Object({
								id: t.String({ format: "uuid" }),
								name: t.String(),
							}),
						}),
					),
					total: t.Integer(),
				}),
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			beforeHandle: requireGlobalRole("admin"),
			detail: {
				summary: "Listar membresías de un usuario",
				description:
					"Requiere `admin` global. Retorna `{ items: { membership, tournament }[], total }` con el torneo de cada membresía.",
				tags: ["Users"],
			},
		},
	);

export const membershipItemRoutes = new Elysia({
	prefix: "/memberships",
	tags: ["Memberships"],
})
	.use(jwtMiddleware)
	.patch(
		"/:memberId",
		async ({ params, body }) =>
			updateTournamentMemberRole(params.memberId, body.role ?? ""),
		{
			auth: true,
			params: tournamentMemberRefParamsSchema,
			body: updateTournamentMemberRoleSchema,
			response: {
				200: selectTournamentMemberSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			beforeHandle: requireMembershipRole("organizer"),
			detail: {
				summary: "Cambiar rol de la membresía",
				description:
					"Requiere `organizer` del torneo de la membresía. Valida rol dentro del enum permitido para torneos.",
				tags: ["Memberships"],
			},
		},
	)
	.delete(
		"/:memberId",
		async ({ params }) => {
			await removeTournamentMember(params.memberId);
			return { success: true };
		},
		{
			auth: true,
			params: tournamentMemberRefParamsSchema,
			beforeHandle: requireMembershipRole("organizer"),
			response: {
				200: successSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Quitar membresía",
				description: "Requiere `organizer` del torneo de la membresía.",
				tags: ["Memberships"],
			},
		},
	);

// El rol global super_admin no se otorga desde una cuenta admin: solo otro
// super_admin puede crearlo o ascender a alguien. El guard global deja pasar
// a admin, así que la regla vive en el borde del contrato.
function assertCanGrantRole(role: string | undefined, userRole: string) {
	if (role === "super_admin" && userRole !== "super_admin") {
		throw DomainError.forbidden(
			"Solo un super_admin puede otorgar el rol super_admin",
		);
	}
}
