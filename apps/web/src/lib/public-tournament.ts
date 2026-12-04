import { queryKeys, unwrap } from "@sports/api-client";
import type { QueryClient } from "@tanstack/react-query";
import { api } from "./api";

export interface PublicTournamentOption {
	id: string;
	name: string;
}

/** Precarga los torneos públicos para resolver el tenant de una lista. */
export async function loadPublicTournaments(
	qc: QueryClient,
): Promise<PublicTournamentOption[]> {
	const data = await qc.query({
		staleTime: "static",
		queryKey: queryKeys.tournaments.list(),
		queryFn: () => unwrap(api.tournaments.get({ query: {} })),
	});
	return (data as { items: PublicTournamentOption[] }).items;
}

/** El `tournamentId` de la URL si existe; si no, el primero publicado. */
export function pickTournamentId(
	requested: string | undefined,
	tournaments: PublicTournamentOption[],
): string {
	if (requested && tournaments.some((t) => t.id === requested)) {
		return requested;
	}
	return tournaments[0]?.id ?? "";
}
