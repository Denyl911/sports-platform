import { queryKeys, unwrap } from "@sports/api-client";
import { useGroupLive } from "@sports/api-client/live";
import {
	Badge,
	DECORATIVE,
	type EditionStatus,
	Radio,
	StandingsTable,
	TournamentHeader,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { api, getStoredAccessToken } from "../../../lib/api";
import { normalizeFilterText } from "../../../lib/public-list";
import { StageTypeLabels } from "../../../lib/stage-types";

export interface StandingsSearch {
	// Contexto de la cadena: llega por search desde la página padre
	// (no hay GET single de grupo en la API; idiom del repo).
	stageId?: string;
	editionId?: string;
	tournamentId?: string;
}

/** Los search params se leen por cast y se sanitizan acá (idiom del repo,
 * docs/decided.md): un filtro inválido en la URL se ignora, no rompe. */
function readSearch(raw: Record<string, unknown>): StandingsSearch {
	return {
		stageId: normalizeFilterText(raw.stageId),
		editionId: normalizeFilterText(raw.editionId),
		tournamentId: normalizeFilterText(raw.tournamentId),
	};
}

interface StageRow {
	id: string;
	name: string;
	stageType: keyof typeof StageTypeLabels;
	sequenceOrder: number;
}

interface EditionRow {
	id: string;
	name: string;
	status: EditionStatus;
	startDate?: string | null;
	endDate?: string | null;
	tournamentId: string;
}

export const Route = createFileRoute("/_public/standings/$groupId")({
	loaderDeps: ({ search }) => readSearch(search as Record<string, unknown>),
	loader: async ({ context, params, deps }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.standings.byGroup(params.groupId),
			queryFn: () =>
				unwrap(api.groups({ groupId: params.groupId }).standings.get()),
		});

		// La cadena se precarga con las mismas claves que lee la página: el
		// nombre del grupo sale de la lista de su etapa.
		let groupName: string | undefined;
		if (deps.stageId) {
			const stageId = deps.stageId;
			const groupsData = await qc.query({
				staleTime: "static",
				queryKey: queryKeys.groups.listByStage(stageId),
				queryFn: () => unwrap(api.tournaments.stages({ stageId }).groups.get()),
			});
			const groupsEnvelope = groupsData as {
				items: Array<{ id: string; name: string }>;
			};
			groupName = groupsEnvelope.items.find(
				(g) => g.id === params.groupId,
			)?.name;
		}
		let edition: EditionRow | undefined;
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
					queryKey: queryKeys.stages.listByEdition(editionId),
					queryFn: () =>
						unwrap(api.tournaments.editions({ editionId }).stages.get()),
				}),
			]);
			edition = qc.getQueryData(queryKeys.editions.detail(editionId)) as
				| EditionRow
				| undefined;
		}
		const tournamentId = deps.tournamentId ?? edition?.tournamentId;
		if (tournamentId) {
			await Promise.all([
				qc.query({
					staleTime: "static",
					queryKey: queryKeys.tournaments.detail(tournamentId),
					queryFn: () => unwrap(api.tournaments({ tournamentId }).get()),
				}),
				qc.query({
					staleTime: "static",
					queryKey: queryKeys.sports.list(),
					queryFn: () => unwrap(api.sports.get({ query: {} })),
				}),
			]);
		}
		return { groupName };
	},
	head: ({ loaderData }) => {
		const data = loaderData as { groupName?: string } | undefined;
		return {
			meta: [
				{
					title: `${data?.groupName ?? "Tabla de posiciones"} — Sports Platform`,
				},
				{
					name: "description",
					content: "Posiciones del grupo en vivo: PJ, PG, PE, PP y puntos.",
				},
			],
		};
	},
	component: StandingsPage,
});

function StandingsPage() {
	const { groupId } = Route.useParams();
	const search = readSearch(Route.useSearch() as Record<string, unknown>);
	const { data } = useSuspenseQuery({
		queryKey: queryKeys.standings.byGroup(groupId),
		queryFn: () => unwrap(api.groups({ groupId }).standings.get()),
	});
	const live = useGroupLive(groupId, {
		getToken: getStoredAccessToken,
		updateCache: true,
	});

	const standings = data as {
		items: Array<{
			standing: {
				id: string;
				rankPosition: number | null;
				played: number;
				won: number;
				drawn: number;
				lost: number;
				points: number;
				scoreFor: number;
				scoreAgainst: number;
				scoreDifference: number;
			};
			team: { id: string; name: string };
		}>;
		total: number;
	};
	const rows = standings.items.map(({ standing, team }) => ({
		id: standing.id,
		team: { id: team.id, name: team.name },
		played: standing.played,
		won: standing.won,
		drawn: standing.drawn,
		lost: standing.lost,
		points: standing.points,
		scoreFor: standing.scoreFor,
		scoreAgainst: standing.scoreAgainst,
		scoreDifference: standing.scoreDifference,
		rankPosition: standing.rankPosition,
	}));

	// Contexto público: los nombres salen del cache que el loader precargó;
	// un deep-link sin search dispara las lecturas una vez (useQuery).
	const { stageId, editionId } = search;
	const { data: groupsData } = useQuery({
		queryKey: queryKeys.groups.listByStage(stageId ?? ""),
		queryFn: () =>
			unwrap(api.tournaments.stages({ stageId: stageId ?? "" }).groups.get()),
		enabled: !!stageId,
		staleTime: "static",
	});
	const groupsEnvelope = groupsData as
		| { items: Array<{ id: string; name: string }> }
		| undefined;
	const group = groupsEnvelope?.items.find((g) => g.id === groupId);
	const { data: editionData } = useQuery({
		queryKey: queryKeys.editions.detail(editionId ?? ""),
		queryFn: () =>
			unwrap(api.tournaments.editions({ editionId: editionId ?? "" }).get()),
		enabled: !!editionId,
		staleTime: "static",
	});
	const edition = editionData as EditionRow | undefined;
	const tournamentId = search.tournamentId ?? edition?.tournamentId;
	const { data: tournamentData } = useQuery({
		queryKey: queryKeys.tournaments.detail(tournamentId ?? ""),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId: tournamentId ?? "" }).get()),
		enabled: !!tournamentId,
		staleTime: "static",
	});
	const tournament = tournamentData as
		| { id: string; name: string; sportId: string }
		| undefined;
	const { data: stagesData } = useQuery({
		queryKey: queryKeys.stages.listByEdition(editionId ?? ""),
		queryFn: () =>
			unwrap(
				api.tournaments.editions({ editionId: editionId ?? "" }).stages.get(),
			),
		enabled: !!editionId,
		staleTime: "static",
	});
	const stagesEnvelope = stagesData as { items: StageRow[] } | undefined;
	const stage = stagesEnvelope?.items.find((s) => s.id === stageId);
	const { data: sportsData } = useQuery({
		queryKey: queryKeys.sports.list(),
		queryFn: () => unwrap(api.sports.get({ query: {} })),
		enabled: !!tournamentId,
		staleTime: "static",
	});
	const sportsEnvelope = sportsData as
		| { items: Array<{ id: string; name: string }> }
		| undefined;
	const sportName = sportsEnvelope?.items.find(
		(s) => s.id === tournament?.sportId,
	)?.name;

	const chain = [
		...(tournamentId && tournament
			? [{ label: tournament.name, to: `/tournaments/${tournamentId}` }]
			: []),
		...(editionId && edition
			? [{ label: edition.name, to: `/editions/${editionId}` }]
			: []),
		...(stageId && stage
			? [{ label: stage.name, to: `/stages/${stageId}` }]
			: []),
		{ label: group?.name ?? "Grupo" },
	];

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-4">
			<AdminBreadcrumbs pieces={chain} />
			{tournament && (
				<TournamentHeader
					tournament={{
						id: tournament.id,
						name: tournament.name,
						sportId: tournament.sportId,
						sportName: sportName ?? "Deporte",
					}}
					edition={
						edition
							? {
									id: edition.id,
									name: edition.name,
									status: edition.status,
									startDate: edition.startDate,
									endDate: edition.endDate,
								}
							: null
					}
					stage={
						stage
							? {
									id: stage.id,
									name: stage.name,
									stageTypeLabel: StageTypeLabels[stage.stageType],
									sequenceOrder: stage.sequenceOrder,
								}
							: null
					}
					group={group ? { id: group.id, name: group.name } : null}
				/>
			)}
			<div className="flex items-center gap-2">
				<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
					{group?.name ?? "Tabla de posiciones"}
				</h1>
				<Badge
					variant={live.isOpen ? "success" : "secondary"}
					className="gap-1.5"
				>
					<Radio {...DECORATIVE} className="size-3.5" />
					{live.status}
				</Badge>
			</div>
			<StandingsTable
				rows={rows}
				renderTeamName={(team) => (
					<Link
						to="/teams/$teamId"
						params={{ teamId: team.id }}
						search={{ editionId, tournamentId }}
						className="font-semibold no-underline hover:underline"
					>
						{team.name}
					</Link>
				)}
			/>
			{live.lastError && (
				<div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-foreground text-sm">
					{live.lastError.message}
				</div>
			)}
		</div>
	);
}
