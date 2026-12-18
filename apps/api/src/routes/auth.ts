import {
	authLoginResponseSchema,
	authRefreshSchema,
	authTokenPairSchema,
	userChangePasswordSchema,
	userCreateSchema,
	userLoginSchema,
	userPublicSchema,
} from "@sports/schemas";
import { Elysia } from "elysia";
import { accessTokenJwt, refreshTokenJwt } from "../lib/jwt";
import { errorMessageSchema, successSchema } from "../lib/openapi-helpers";
import { assertWithinRateLimit, clientAddress } from "../lib/rate-limit";
import { jwtMiddleware } from "../middlewares/auth.middleware";
import {
	changePassword,
	createUser,
	findAuthUser,
	verifyCredentials,
} from "../services/user.service";

export const authRoutes = new Elysia({ prefix: "/auth", tags: ["Auth"] })
	.use(accessTokenJwt)
	.use(refreshTokenJwt)
	.use(jwtMiddleware)
	.get("/me", async ({ user }) => user, {
		auth: true,
		response: {
			200: userPublicSchema,
			401: errorMessageSchema,
		},
		detail: {
			summary: "Usuario autenticado actual",
			description:
				"Requiere `Authorization: Bearer <accessToken>`. Retorna el usuario público sin `passwordHash`.",
			tags: ["Auth"],
		},
	})
	.post(
		"/login",
		async ({ body, set, accessToken, refreshToken, request, server }) => {
			assertWithinRateLimit(
				`login:${clientAddress(request, server)}`,
				10,
				60_000,
			);
			const user = await verifyCredentials(body.email, body.password);

			if (!user) {
				set.status = 401;
				return { message: "Invalid email or password" };
			}

			const tokenVersion = (await findAuthUser(user.id))?.tokenVersion ?? 0;
			return {
				accessToken: await accessToken.sign({
					sub: user.id,
					role: user.role,
					tv: tokenVersion,
				}),
				refreshToken: await refreshToken.sign({
					sub: user.id,
					tv: tokenVersion,
				}),
				user,
			};
		},
		{
			body: userLoginSchema,
			response: {
				200: authLoginResponseSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				429: errorMessageSchema,
			},
			detail: {
				summary: "Iniciar sesión",
				description:
					"Autentica con email y contraseña. Retorna par de tokens (access 1h, refresh 7d) y el usuario público sin `passwordHash`. 401 si credenciales inválidas o usuario inactivo.",
				tags: ["Auth"],
			},
		},
	)
	.post(
		"/register",
		async ({ body, request, server }) => {
			assertWithinRateLimit(
				`register:${clientAddress(request, server)}`,
				5,
				60_000,
			);
			// Registro público: fuerza role viewer_staff si no se especifica o si se intenta escalar
			const safeRole = body.role === "organizer" ? "organizer" : "viewer_staff";
			return createUser({ ...body, role: safeRole });
		},
		{
			body: userCreateSchema,
			response: {
				200: userPublicSchema,
				400: errorMessageSchema,
				409: errorMessageSchema,
				429: errorMessageSchema,
			},
			detail: {
				summary: "Registro público",
				description:
					"Crea un usuario sin autenticación. Solo permite roles `viewer_staff` u `organizer`; cualquier otro se normaliza a `viewer_staff`. 409 si el email ya existe.",
				tags: ["Auth"],
			},
		},
	)
	.post(
		"/refresh",
		async ({ body, set, accessToken, refreshToken, request, server }) => {
			assertWithinRateLimit(
				`refresh:${clientAddress(request, server)}`,
				60,
				60_000,
			);
			const payload = await refreshToken
				.verify(body.refreshToken)
				.catch(() => null);

			if (!payload || typeof payload !== "object" || !("sub" in payload)) {
				set.status = 401;
				return { message: "Invalid or expired refresh token" };
			}

			// Usuario fresco desde DB al renovar: rol, isActive y tokenVersion.
			const user = await findAuthUser((payload as { sub: string }).sub);
			if (!user) {
				set.status = 401;
				return { message: "Invalid or expired refresh token" };
			}
			if (!user.isActive) {
				set.status = 403;
				return { message: "User is inactive" };
			}
			// Un token emitido antes de un cambio de contraseña no se renueva.
			if ((payload as { tv?: number }).tv !== user.tokenVersion) {
				set.status = 401;
				return { message: "Invalid or expired refresh token" };
			}

			return {
				accessToken: await accessToken.sign({
					sub: user.id,
					role: user.role,
					tv: user.tokenVersion,
				}),
				refreshToken: await refreshToken.sign({
					sub: user.id,
					tv: user.tokenVersion,
				}),
			};
		},
		{
			body: authRefreshSchema,
			response: {
				200: authTokenPairSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				429: errorMessageSchema,
			},
			detail: {
				summary: "Refrescar tokens",
				description:
					"Intercambia un refreshToken válido por un nuevo par access/refresh. 401 si el token es inválido/expirado o el usuario ya no existe. 403 si el usuario está inactivo.",
				tags: ["Auth"],
			},
		},
	)
	.post(
		"/change-password",
		async ({ userId, body }) => {
			await changePassword(userId, body.currentPassword, body.newPassword);
			return { success: true };
		},
		{
			auth: true,
			body: userChangePasswordSchema,
			response: {
				200: successSchema,
				400: errorMessageSchema,
				401: errorMessageSchema,
				403: errorMessageSchema,
				404: errorMessageSchema,
			},
			detail: {
				summary: "Cambiar contraseña del usuario autenticado",
				description:
					"Requiere `Authorization: Bearer <accessToken>`. Valida la contraseña actual con `Bun.password.verify` y actualiza el hash. 401 si la contraseña actual es incorrecta.",
				tags: ["Auth"],
			},
		},
	);
