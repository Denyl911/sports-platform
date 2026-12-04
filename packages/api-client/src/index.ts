/**
 * @sports/api-client — Cliente RPC Eden Treaty + Hooks TanStack Query
 *
 * Thin wrappers sobre `treaty<App>` (`apps/api/src/app.ts:80`) con
 * TanStack Query para web (TanStack Start) y mobile (Tauri).
 *
 * @example
 * ```ts
 * import { createApiClient, unwrap } from "@sports/api-client"
 * import { useTournaments } from "@sports/api-client/hooks"
 *
 * const client = createApiClient({
 *   baseUrl: import.meta.env.VITE_API_URL,
 *   getToken: () => localStorage.getItem("accessToken"),
 *   onUnauthorized: () => window.location.href = "/login"
 * })
 *
 * // Treaty directo (thin)
 * const { data } = await client.tournaments.get({ query: {} })
 * const tournaments = await unwrap(client.tournaments.get({ query: {} }))
 *
 * // Hook
 * const { data } = useTournaments(client)
 * ```
 */

export type { ApiClient, ApiClientOptions } from "./client";
export {
	ApiError,
	createApiClient,
	getApiErrorMessage,
	isApiError,
	unwrap,
	unwrapSafe,
	uploadToPresignedUrl,
} from "./client";
export { getDefaultApiUrl, resolveBaseUrl } from "./config";
export * from "./live";
export * from "./queryKeys";
export { queryKeys } from "./queryKeys";
// Barrel completo del módulo de tipos: todo lo que @sports/schemas deriva
// viaja al consumidor (el contrato no se reimprime aquí por partes).
export type * from "./types";
