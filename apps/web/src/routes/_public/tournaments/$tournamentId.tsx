import { queryKeys, unwrap } from "@sports/api-client";
import type { QueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { api } from "../../../lib/api";

/**
 * La URL canónica de un torneo es su landing por slug (`/t/:slug`). La vieja
 * ruta por UUID se conserva solo como redirección para enlaces existentes.
 */
export const Route = createFileRoute("/_public/tournaments/$tournamentId")({
	loader: async ({ context, params }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const tournament = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.tournaments.detail(params.tournamentId),
			queryFn: () =>
				unwrap(api.tournaments({ tournamentId: params.tournamentId }).get()),
		});
		throw redirect({
			to: "/t/$slug",
			params: { slug: (tournament as { slug: string }).slug },
			replace: true,
		});
	},
	component: () => null,
});
