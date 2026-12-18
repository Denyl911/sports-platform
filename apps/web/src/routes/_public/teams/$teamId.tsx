import {
	type Club,
	type MatchWithTeams,
	queryKeys,
	type Team,
	type TournamentRoster,
	unwrap,
} from "@sports/api-client";
import {
	Badge,
	Building2,
	Card,
	DECORATIVE,
	EmptyState,
	MatchCard,
	type MatchStatus,
	Swords,
	Table2,
	Users,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useQueries, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { api } from "../../../lib/api";
import { compareFixtureItems } from "../../../lib/fixture-date";
import { normalizeFilterText } from "../../../lib/public-list";

export interface TeamSearch {
	// Contexto de edición: llega por search desde el plantel de la edición,
	// los inscriptos de la etapa o la tabla del grupo (idiom del repo).
	editionId?: string;
	tournamentId?: string;
}

/** Los search params se leen por cast y se sanitizan acá (idiom del repo,
 * docs/decided.md): un filtro inválido en la URL se ignora, no rompe. */
function readSearch(raw: Record<string, unknown>): TeamSearch {
	return {
		editionId: normalizeFilterText(raw.editionId),
		tournamentId: normalizeFilterText(raw.tournamentId),
	};
}

// La historia del equipo entra completa en una ventana: el filtro teamId
// devuelve sus partidos como local y como visita (2 round trips, ADR 008).
const TEAM_MATCH_LIMIT = 100;

interface RosterItem {
	roster: TournamentRoster;
	player: { id: string; firstName: string; lastName: string };
}

export const Route = createFileRoute("/_public/teams/$teamId")({
	loaderDeps: ({ search }) => readSearch(search as Record<string, unknown>),
	loader: async ({ context, params, deps }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const team = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.teams.detail(params.teamId),
			queryFn: () => unwrap(api.teams({ id: params.teamId }).get()),
		});
		// El club es opcional: se precarga solo si el equipo tiene uno.
		const teamRow = team as Team;
		const clubId = teamRow.clubId;
		const matchFilters = { teamId: params.teamId, limit: TEAM_MATCH_LIMIT };
		await Promise.all([
			...(clubId
				? [
						qc.query({
							staleTime: "static",
							queryKey: queryKeys.clubs.detail(clubId),
							queryFn: () => unwrap(api.clubs({ id: clubId }).get()),
						}),
					]
				: []),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.matches.list(matchFilters),
				queryFn: () => unwrap(api.matches.get({ query: matchFilters })),
			}),
		]);
		if (deps.editionId) {
			const editionId = deps.editionId;
			await Promise.all([
				qc.query({
					staleTime: "static",
					queryKey: queryKeys.editions.detail(editionId),
					queryFn: () => unwrap(api.tournaments.editions({ editionId }).get()),
				}),
				qc.query({
					staleTime: "static",
					queryKey: queryKeys.rosters.byEditionTeam(editionId, params.teamId),
					queryFn: () =>
						unwrap(
							api
								.editions({ editionId })
								.teams({ teamId: params.teamId })
								.roster.get(),
						),
				}),
			]);
		}
		return team;
	},
	head: ({ loaderData }) => {
		const t = loaderData as { name?: string } | undefined;
		return {
			meta: [
				{ title: `${t?.name ?? "Equipo"} — Sports Platform` },
				{
					name: "description",
					content: "Partidos y estadísticas del equipo en Sports Platform.",
				},
			],
		};
	},
	component: TeamDetailPage,
});

function TeamDetailPage() {
	const { teamId } = Route.useParams();
	const search = readSearch(Route.useSearch() as Record<string, unknown>);
	const { data } = useSuspenseQuery({
		queryKey: queryKeys.teams.detail(teamId),
		queryFn: () => unwrap(api.teams({ id: teamId }).get()),
	});
	const team = data as Team;
	// El club se precargó en el loader cuando existe: acá se lee de cache.
	const { data: clubData } = useQuery({
		queryKey: queryKeys.clubs.detail(team.clubId ?? ""),
		queryFn: () => unwrap(api.clubs({ id: team.clubId as string }).get()),
		enabled: !!team.clubId,
	});
	const club = clubData as Club | undefined;

	const matchFilters = { teamId, limit: TEAM_MATCH_LIMIT };
	const { data: matchesData } = useSuspenseQuery({
		queryKey: queryKeys.matches.list(matchFilters),
		queryFn: () => unwrap(api.matches.get({ query: matchFilters })),
	});
	const matchesEnvelope = matchesData as {
		items: MatchWithTeams[];
		total: number;
	};
	const matches = matchesEnvelope.items;
	const upcoming = matches
		.filter(
			(m) =>
				m.status === "scheduled" ||
				m.status === "in_progress" ||
				m.status === "paused",
		)
		.sort(compareFixtureItems);
	const results = matches
		.filter((m) => m.status === "finished" || m.status === "walkover")
		.sort(compareFixtureItems)
		.reverse();

	// Contexto de edición (si llega por search): nombre de la edición para
	// el plantel y la cadena del breadcrumb.
	const editionId = search.editionId;
	const { data: editionData } = useQuery({
		queryKey: queryKeys.editions.detail(editionId ?? ""),
		queryFn: () =>
			unwrap(api.tournaments.editions({ editionId: editionId ?? "" }).get()),
		enabled: !!editionId,
		staleTime: "static",
	});
	const edition = editionData as
		| { id: string; name: string; tournamentId: string }
		| undefined;
	const tournamentId = search.tournamentId ?? edition?.tournamentId;
	const { data: tournamentData } = useQuery({
		queryKey: queryKeys.tournaments.detail(tournamentId ?? ""),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId: tournamentId ?? "" }).get()),
		enabled: !!tournamentId,
		staleTime: "static",
	});
	const tournament = tournamentData as { id: string; name: string } | undefined;

	const chain = [
		...(tournamentId && tournament
			? [{ label: tournament.name, to: `/tournaments/${tournamentId}` }]
			: []),
		...(editionId && edition
			? [{ label: edition.name, to: `/editions/${editionId}` }]
			: []),
		{ label: team.name },
	];

	// Las tablas donde aparece: los grupos de sus partidos, con el nombre
	// resuelto por la lista de grupos de cada etapa (pocas etapas por equipo).
	const stageIds = Array.from(new Set(matches.map((m) => m.stageId)));
	const groupQueries = useQueries({
		queries: stageIds.map((stageId) => ({
			queryKey: queryKeys.groups.listByStage(stageId),
			queryFn: () => unwrap(api.tournaments.stages({ stageId }).groups.get()),
			staleTime: "static" as const,
		})),
	});
	const groupById = new Map<string, { name: string; stageId: string }>();
	for (const [index, query] of groupQueries.entries()) {
		const envelope = query.data as
			| { items: Array<{ id: string; name: string }> }
			| undefined;
		for (const group of envelope?.items ?? []) {
			groupById.set(group.id, { name: group.name, stageId: stageIds[index] });
		}
	}
	const standingGroups = Array.from(
		new Set(
			matches.map((m) => m.groupId).filter((id): id is string => id !== null),
		),
	);

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-6">
			{(editionId || tournamentId) && <AdminBreadcrumbs pieces={chain} />}
			<div>
				<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
					{team.name}
				</h1>
				<div className="mt-2 flex gap-2">
					<Badge variant="outline" className="gap-1.5">
						<Building2 {...DECORATIVE} className="size-3.5" />
						{team.clubId ? (club?.name ?? "Club") : "Sin club"}
					</Badge>
				</div>
			</div>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
				<div className="min-w-0 space-y-6">
					<div>
						<h2 className="text-lg font-semibold tracking-tight mb-3">
							Próximos partidos
						</h2>
						{upcoming.length === 0 ? (
							<EmptyState
								icon={Swords}
								title="Sin partidos programados"
								description="El equipo no tiene partidos pendientes en este momento."
							/>
						) : (
							<div className="grid gap-3 sm:grid-cols-2">
								{upcoming.map((m) => (
									<TeamMatchLink key={m.id} match={m} />
								))}
							</div>
						)}
					</div>

					<div>
						<h2 className="text-lg font-semibold tracking-tight mb-3">
							Resultados
						</h2>
						{results.length === 0 ? (
							<EmptyState
								icon={Swords}
								title="Sin resultados todavía"
								description="Los partidos finalizados del equipo aparecen aquí."
							/>
						) : (
							<div className="grid gap-3 sm:grid-cols-2">
								{results.map((m) => (
									<TeamMatchLink key={m.id} match={m} />
								))}
							</div>
						)}
					</div>
				</div>
				<aside className="space-y-6 lg:sticky lg:top-24">
					{editionId && (
						<TeamRosterSection
							editionId={editionId}
							teamId={teamId}
							editionName={edition?.name}
						/>
					)}

					{standingGroups.length > 0 && (
						<div>
							<h2 className="text-lg font-semibold tracking-tight mb-2">
								Tablas donde aparece
							</h2>
							<div className="flex flex-wrap gap-2">
								{standingGroups.map((groupId) => {
									const group = groupById.get(groupId);
									return (
										<Link
											key={groupId}
											to="/standings/$groupId"
											params={{ groupId }}
											search={{
												stageId: group?.stageId,
												editionId,
												tournamentId,
											}}
											className="no-underline"
										>
											<Badge variant="secondary" className="gap-1.5 px-3 py-1">
												<Table2 {...DECORATIVE} className="size-3.5" />
												{group?.name ?? "Tabla del grupo"}
											</Badge>
										</Link>
									);
								})}
							</div>
						</div>
					)}
				</aside>
			</div>
		</div>
	);
}

function TeamMatchLink({ match }: { match: MatchWithTeams }) {
	return (
		<Link
			to="/matches/$matchId"
			params={{ matchId: match.id }}
			className="no-underline"
		>
			<MatchCard
				homeTeam={
					match.homeTeam ?? { id: `${match.id}-home`, name: "Por definir" }
				}
				awayTeam={
					match.awayTeam ?? { id: `${match.id}-away`, name: "Por definir" }
				}
				homeScore={match.homeScore}
				awayScore={match.awayScore}
				status={match.status as MatchStatus}
				scheduledAt={match.scheduledAt}
				venueName={match.venue?.name}
				roundLabel={
					match.roundNumber != null ? `Jornada ${match.roundNumber}` : null
				}
			/>
		</Link>
	);
}

function TeamRosterSection({
	editionId,
	teamId,
	editionName,
}: {
	editionId: string;
	teamId: string;
	editionName?: string;
}) {
	const { data } = useQuery({
		queryKey: queryKeys.rosters.byEditionTeam(editionId, teamId),
		queryFn: () =>
			unwrap(api.editions({ editionId }).teams({ teamId }).roster.get()),
		staleTime: "static",
	});
	const envelope = data as { items: RosterItem[]; total: number } | undefined;
	const items = envelope?.items ?? [];

	return (
		<div>
			<h2 className="text-lg font-semibold tracking-tight mb-2">
				Plantel{editionName ? ` en ${editionName}` : " en la edición"}
			</h2>
			{items.length === 0 ? (
				<EmptyState
					icon={Users}
					title="Sin plantel en esta edición"
					description="El equipo no presentó plantel de jugadores para esta edición."
				/>
			) : (
				<Card className="p-4">
					<div className="space-y-1">
						{items.map(({ roster: r, player }) => (
							<div
								key={r.id}
								className="rounded-lg border border-border bg-accent/60 p-4 flex items-center justify-between gap-2 text-sm"
							>
								<Link
									to="/players/$playerId"
									params={{ playerId: player.id }}
									className="no-underline font-semibold"
								>
									{player.firstName} {player.lastName}
								</Link>
								<span className="flex gap-1">
									{r.jerseyNumber != null && (
										<Badge variant="outline">#{r.jerseyNumber}</Badge>
									)}
									{r.position && (
										<Badge variant="secondary">{r.position}</Badge>
									)}
									{r.isCaptain && <Badge>capitán</Badge>}
								</span>
							</div>
						))}
					</div>
				</Card>
			)}
		</div>
	);
}
