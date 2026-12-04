import { type Player, queryKeys, unwrap } from "@sports/api-client";
import {
	ArrowRight,
	BlurText,
	Card,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EmptyState,
	Input,
	Search,
	UserRound,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { TournamentField } from "../../../components/TournamentField";
import { api } from "../../../lib/api";
import { normalizeFilterText } from "../../../lib/public-list";
import {
	loadPublicTournaments,
	type PublicTournamentOption,
	pickTournamentId,
} from "../../../lib/public-tournament";

export interface PlayersSearch {
	search?: string;
	tournamentId?: string;
}

/** Los search params se leen por cast y se sanitizan acá (idiom del repo,
 * docs/decided.md): un filtro inválido en la URL se ignora, no rompe. */
function readSearch(raw: Record<string, unknown>): PlayersSearch {
	return {
		search: normalizeFilterText(raw.search),
		tournamentId: normalizeFilterText(raw.tournamentId),
	};
}

function queryFilters(search: PlayersSearch) {
	return search.search ? { search: search.search } : {};
}

export const Route = createFileRoute("/_public/players/")({
	validateSearch: (
		search: Record<string, unknown>,
	): { search?: string; tournamentId?: string } => ({
		search: normalizeFilterText(search.search),
		tournamentId: normalizeFilterText(search.tournamentId),
	}),
	loaderDeps: ({ search }) => readSearch(search as Record<string, unknown>),
	loader: async ({ context, deps }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const tournaments = await loadPublicTournaments(qc);
		const tournamentId = pickTournamentId(deps.tournamentId, tournaments);
		if (!tournamentId) return;
		const filters = queryFilters(deps);
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.players.list(tournamentId, filters),
			queryFn: () =>
				unwrap(
					api.tournaments({ tournamentId }).players.get({ query: filters }),
				),
		});
	},
	head: () => ({
		meta: [{ title: "Jugadores — Sports Platform" }],
	}),
	component: PlayersPage,
});

function PlayersPage() {
	const navigate = useNavigate();
	const search = readSearch(Route.useSearch() as Record<string, unknown>);
	const filters = queryFilters(search);

	const { data: tournamentsData } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.list(),
		queryFn: () => unwrap(api.tournaments.get({ query: {} })),
	});
	const tournaments = (tournamentsData as { items: PublicTournamentOption[] })
		.items;
	const tournamentId = pickTournamentId(search.tournamentId, tournaments);
	const { data } = useQuery({
		queryKey: queryKeys.players.list(tournamentId, filters),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId }).players.get({ query: filters })),
		enabled: !!tournamentId,
	});
	// Eden entrega unknown (unwrap sin genérico): la API ya validó la
	// respuesta contra el contrato; acá se nombra con los tipos del esquema.
	// La cédula y el nacimiento solo llegan a staff (ADR 013); la vista
	// pública únicamente muestra el nombre.
	const playersEnvelope = data as
		| { items: Player[]; total: number }
		| undefined;
	const players = playersEnvelope?.items ?? [];

	// La búsqueda viaja a la URL con debounce: cada tecla no es una
	// navegación. El input sigue a la URL cuando cambia desde afuera (back).
	const [input, setInput] = React.useState(search.search ?? "");
	React.useEffect(() => {
		setInput(search.search ?? "");
	}, [search.search]);
	React.useEffect(() => {
		const t = setTimeout(() => {
			const next = input || undefined;
			if (next !== search.search) {
				void navigate({
					to: "/players",
					search: { ...search, search: next },
				});
			}
		}, 300);
		return () => clearTimeout(t);
	}, [input]);

	return (
		<div className="demo-page space-y-4">
			<BlurText
				tag="h1"
				text="Jugadores"
				className="demo-title"
				animateBy="words"
			/>
			<TournamentField
				id="players-tournament"
				tournaments={tournaments}
				value={tournamentId}
				onChange={(value) =>
					navigate({
						to: "/players",
						search: { ...search, tournamentId: value },
					})
				}
				className="w-64"
			/>
			<div className="relative">
				<Search
					{...DECORATIVE}
					className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					placeholder="Buscar por nombre o apellido…"
					aria-label="Buscar por nombre o apellido"
					value={input}
					onChange={(e) => setInput(e.target.value)}
					className="max-w-sm pl-9"
				/>
			</div>
			<div className="grid gap-3 sm:grid-cols-2">
				{players.map((p) => (
					<Link
						key={p.id}
						to="/players/$playerId"
						params={{ playerId: p.id }}
						className="no-underline"
					>
						<Card className="p-4 hover:border-primary">
							<CardHeader className="flex flex-row items-center justify-between gap-2 p-0">
								<CardTitle className="text-base">
									{p.firstName} {p.lastName}
								</CardTitle>
								<ArrowRight
									{...DECORATIVE}
									className="size-4 shrink-0 text-muted-foreground"
								/>
							</CardHeader>
						</Card>
					</Link>
				))}
			</div>
			{players.length === 0 && (
				<EmptyState
					icon={UserRound}
					title="No hay jugadores"
					description={
						search.search
							? "Ningún jugador coincide con la búsqueda."
							: "Aún no se publica ningún jugador."
					}
				/>
			)}
		</div>
	);
}
