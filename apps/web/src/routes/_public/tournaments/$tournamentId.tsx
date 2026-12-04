import { queryKeys, unwrap } from "@sports/api-client";
import {
	Badge,
	CalendarDays,
	CardContent,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EDITION_STATUS_LABELS,
	type EditionStatus,
	EmptyState,
	PulseHeart,
	SpotlightCard,
	TournamentHeader,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { api } from "../../../lib/api";
import {
	clearFavorite,
	subscribeFavorite,
	useFavorite,
} from "../../../lib/favorites";
import { formatDateOnly } from "../../../lib/fixture-date";

export const Route = createFileRoute("/_public/tournaments/$tournamentId")({
	loader: async ({ context, params }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const tournament = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.tournaments.detail(params.tournamentId),
			queryFn: () =>
				unwrap(api.tournaments({ tournamentId: params.tournamentId }).get()),
		});
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.editions.listByTournament(params.tournamentId),
			queryFn: () =>
				unwrap(
					api.tournaments({ tournamentId: params.tournamentId }).editions.get(),
				),
		});
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.sports.list(),
			queryFn: () => unwrap(api.sports.get({ query: {} })),
		});
		return tournament;
	},
	head: ({ loaderData }) => {
		const t = loaderData as { name?: string } | undefined;
		return {
			meta: [
				{ title: `${t?.name ?? "Torneo"} — Sports Platform` },
				{
					name: "description",
					content:
						"Ediciones, etapas y resultados del torneo en Sports Platform.",
				},
			],
		};
	},
	component: TournamentDetailPage,
});

function TournamentDetailPage() {
	const { tournamentId } = Route.useParams();
	const { data: tournament } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.detail(tournamentId),
		queryFn: () => unwrap(api.tournaments({ tournamentId }).get()),
	});
	const { data: editionsData } = useSuspenseQuery({
		queryKey: queryKeys.editions.listByTournament(tournamentId),
		queryFn: () => unwrap(api.tournaments({ tournamentId }).editions.get()),
	});
	const { data: sportsData } = useSuspenseQuery({
		queryKey: queryKeys.sports.list(),
		queryFn: () => unwrap(api.sports.get({ query: {} })),
	});

	const t = tournament as {
		id: string;
		name: string;
		sportId: string;
		description?: string | null;
	};
	const editionsEnvelope = editionsData as {
		items: Array<{
			id: string;
			name: string;
			status: EditionStatus;
			startDate?: string | null;
			endDate?: string | null;
		}>;
		total: number;
	};
	const editions = editionsEnvelope.items;
	const sportsEnvelope = sportsData as {
		items: Array<{ id: string; name: string }>;
		total: number;
	};
	const sportName = sportsEnvelope.items.find((s) => s.id === t.sportId)?.name;
	const favorite = useFavorite();
	const following = favorite?.id === t.id;

	return (
		<div className="demo-page space-y-6">
			<TournamentHeader
				tournament={{
					id: t.id,
					name: t.name,
					sportId: t.sportId,
					sportName: sportName ?? "Deporte",
				}}
			/>
			<div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
				<aside className="space-y-4">
					<div className="flex items-center gap-2.5">
						<PulseHeart
							liked={following}
							onChange={(liked) => {
								if (liked) subscribeFavorite({ id: t.id, name: t.name });
								else clearFavorite();
							}}
							showCount={false}
							size={36}
							label={
								following ? "Dejar de seguir el torneo" : "Seguir el torneo"
							}
						/>
						<span className="text-sm font-semibold text-foreground">
							{following ? "Siguiendo este torneo" : "Seguir este torneo"}
						</span>
					</div>
					<p className="m-0 text-sm text-muted-foreground">
						{t.description ?? "Sin descripción"}
					</p>
				</aside>

				<div>
					<h2 className="demo-section-title mb-3">Ediciones</h2>
					<div className="grid gap-3 sm:grid-cols-2">
						{editions.map((e) => (
							<Link
								key={e.id}
								to="/editions/$editionId"
								params={{ editionId: e.id }}
								className="no-underline"
							>
								<SpotlightCard
									className="rounded-[1.25rem] p-4"
									spotlightColor="var(--primary)"
									intensity={0.1}
								>
									<CardHeader className="p-0 pb-2">
										<CardTitle className="text-base">{e.name}</CardTitle>
									</CardHeader>
									<CardContent className="p-0">
										<Badge variant="secondary">
											{EDITION_STATUS_LABELS[e.status]}
										</Badge>
										<div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
											<CalendarDays
												{...DECORATIVE}
												className="size-3.5 shrink-0"
											/>
											{e.startDate
												? formatDateOnly(e.startDate)
												: e.endDate
													? "Sin inicio"
													: "Sin fechas"}
											{e.endDate && ` – ${formatDateOnly(e.endDate)}`}
										</div>
									</CardContent>
								</SpotlightCard>
							</Link>
						))}
					</div>
					{editions.length === 0 && (
						<EmptyState
							icon={CalendarDays}
							title="Sin ediciones"
							description="Este torneo todavía no tiene ediciones publicadas."
						/>
					)}
				</div>
			</div>
		</div>
	);
}
