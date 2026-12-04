import { queryKeys, unwrap } from "@sports/api-client";
import {
	ArrowRight,
	BlurText,
	Card,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EmptyState,
	MapPin,
} from "@sports/ui";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { TournamentField } from "../../../components/TournamentField";
import { api } from "../../../lib/api";
import { normalizeFilterText } from "../../../lib/public-list";
import {
	loadPublicTournaments,
	type PublicTournamentOption,
	pickTournamentId,
} from "../../../lib/public-tournament";

export interface VenuesSearch {
	tournamentId?: string;
}

function readSearch(raw: Record<string, unknown>): VenuesSearch {
	return { tournamentId: normalizeFilterText(raw.tournamentId) };
}

export const Route = createFileRoute("/_public/venues/")({
	validateSearch: (
		search: Record<string, unknown>,
	): { tournamentId?: string } => ({
		tournamentId: normalizeFilterText(search.tournamentId),
	}),
	loaderDeps: ({ search }) => readSearch(search as Record<string, unknown>),
	loader: async ({ context, deps }) => {
		const qc = (
			context as { queryClient: import("@tanstack/react-query").QueryClient }
		).queryClient;
		const tournaments = await loadPublicTournaments(qc);
		const tournamentId = pickTournamentId(deps.tournamentId, tournaments);
		if (!tournamentId) return;
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.venues.list(tournamentId),
			queryFn: () =>
				unwrap(api.tournaments({ tournamentId }).venues.get({ query: {} })),
		});
	},
	head: () => ({
		meta: [{ title: "Sedes — Sports Platform" }],
	}),
	component: VenuesPage,
});

function VenuesPage() {
	const navigate = useNavigate();
	const search = readSearch(Route.useSearch() as Record<string, unknown>);
	const { data: tournamentsData } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.list(),
		queryFn: () => unwrap(api.tournaments.get({ query: {} })),
	});
	const tournaments = (tournamentsData as { items: PublicTournamentOption[] })
		.items;
	const tournamentId = pickTournamentId(search.tournamentId, tournaments);
	const { data } = useQuery({
		queryKey: queryKeys.venues.list(tournamentId),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId }).venues.get({ query: {} })),
		enabled: !!tournamentId,
	});
	const venues =
		(
			data as
				| {
						items: Array<{
							id: string;
							name: string;
							address?: string | null;
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];

	return (
		<div className="demo-page space-y-4">
			<BlurText
				tag="h1"
				text="Sedes"
				className="demo-title"
				animateBy="words"
			/>
			<TournamentField
				id="venues-tournament"
				tournaments={tournaments}
				value={tournamentId}
				onChange={(value) =>
					navigate({ to: "/venues", search: { tournamentId: value } })
				}
				className="w-64"
			/>
			<div className="grid gap-3 sm:grid-cols-2">
				{venues.map((v) => (
					<Link
						key={v.id}
						to="/venues/$venueId"
						params={{ venueId: v.id }}
						className="no-underline"
					>
						<Card className="p-4 hover:border-primary">
							<CardHeader className="flex flex-row items-center justify-between gap-2 p-0">
								<CardTitle className="text-base">{v.name}</CardTitle>
								<ArrowRight
									{...DECORATIVE}
									className="size-4 shrink-0 text-muted-foreground"
								/>
							</CardHeader>
							<p className="flex items-center gap-1.5 text-xs text-muted-foreground">
								<MapPin {...DECORATIVE} className="size-3.5 shrink-0" />
								{v.address ?? "Sin dirección"}
							</p>
						</Card>
					</Link>
				))}
			</div>
			{venues.length === 0 && (
				<EmptyState
					icon={MapPin}
					title="No hay sedes"
					description="Aún no se publica ninguna sede."
				/>
			)}
		</div>
	);
}
