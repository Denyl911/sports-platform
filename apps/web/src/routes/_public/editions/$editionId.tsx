import { queryKeys, unwrap } from "@sports/api-client";
import {
	ArrowRight,
	Badge,
	Card,
	CardContent,
	CardHeader,
	CardTitle,
	DECORATIVE,
	type EditionStatus,
	EmptyState,
	Layers,
	LogoLoop,
	type MatchStatus,
	Skeleton,
	TournamentHeader,
	Users,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ActivePhaseCard } from "../../../components/ActivePhaseCard";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { CollapsibleSection } from "../../../components/CollapsibleSection";
import { CompetitionNav } from "../../../components/CompetitionNav";
import { LiveMatchCard } from "../../../components/LiveMatchCard";
import { pickActiveStage } from "../../../lib/active-phase";
import { api } from "../../../lib/api";
import { StageTypeLabels } from "../../../lib/stage-types";

// Planteles de la edición completa (todos los equipos con plantel). La clave
// cuelga del dominio rosters para que la invalidación jerárquica la alcance.
const editionRostersKey = (editionId: string) =>
	[...queryKeys.rosters.all(), "byEdition", editionId] as const;

interface EditionRow {
	id: string;
	name: string;
	status: EditionStatus;
	startDate?: string | null;
	endDate?: string | null;
	tournamentId: string;
}

interface StageRow {
	id: string;
	name: string;
	stageType: keyof typeof StageTypeLabels;
	sequenceOrder: number;
}

interface EditionMatch {
	id: string;
	stageId: string;
	status: MatchStatus;
	homeTeam?: { id: string; name: string } | null;
	awayTeam?: { id: string; name: string } | null;
	homeScore?: number | null;
	awayScore?: number | null;
	scheduledAt?: string | null;
	venue?: { name: string } | null;
}

export const Route = createFileRoute("/_public/editions/$editionId")({
	loader: async ({ context, params }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const edition = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.editions.detail(params.editionId),
			queryFn: () =>
				unwrap(api.tournaments.editions({ editionId: params.editionId }).get()),
		});
		const editionRow = edition as EditionRow;
		await Promise.all([
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.stages.listByEdition(params.editionId),
				queryFn: () =>
					unwrap(
						api.tournaments
							.editions({ editionId: params.editionId })
							.stages.get(),
					),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.matches.list({
					editionId: params.editionId,
					limit: 30,
				}),
				queryFn: () =>
					unwrap(
						api.matches.get({
							query: { editionId: params.editionId, limit: 30 },
						}),
					),
			}),
			// El encabezado público nombra el torneo y su deporte: la edición
			// ya trae el tournamentId, el catálogo de deportes es público.
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.tournaments.detail(editionRow.tournamentId),
				queryFn: () =>
					unwrap(
						api.tournaments({ tournamentId: editionRow.tournamentId }).get(),
					),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.sports.list(),
				queryFn: () => unwrap(api.sports.get({ query: {} })),
			}),
		]);
		return edition;
	},
	head: ({ loaderData }) => {
		const e = loaderData as { name?: string } | undefined;
		return {
			meta: [
				{ title: `${e?.name ?? "Edición"} — Sports Platform` },
				{
					name: "description",
					content: "Etapas y planteles de esta edición del torneo.",
				},
			],
		};
	},
	component: EditionDetailPage,
});

function EditionDetailPage() {
	const { editionId } = Route.useParams();
	const { data: editionData } = useSuspenseQuery({
		queryKey: queryKeys.editions.detail(editionId),
		queryFn: () => unwrap(api.tournaments.editions({ editionId }).get()),
	});
	const { data: stagesData } = useSuspenseQuery({
		queryKey: queryKeys.stages.listByEdition(editionId),
		queryFn: () => unwrap(api.tournaments.editions({ editionId }).stages.get()),
	});

	const edition = editionData as EditionRow;
	const stagesEnvelope = stagesData as { items: StageRow[]; total: number };
	const stages = stagesEnvelope.items;

	const { data: matchesData } = useSuspenseQuery({
		queryKey: queryKeys.matches.list({ editionId, limit: 30 }),
		queryFn: () => unwrap(api.matches.get({ query: { editionId, limit: 30 } })),
	});
	const editionMatches =
		(matchesData as { items: EditionMatch[] } | undefined)?.items ?? [];
	const activeStage = pickActiveStage(stages, editionMatches);
	const orderedStages = [...stages].sort((a, b) => {
		if (a.id === activeStage?.id) return -1;
		if (b.id === activeStage?.id) return 1;
		return a.sequenceOrder - b.sequenceOrder;
	});
	const liveMatches = editionMatches.filter(
		(match) => match.status === "in_progress",
	);
	const nextMatch =
		liveMatches[0] ??
		editionMatches
			.filter((match) => match.status === "scheduled")
			.sort(
				(a, b) =>
					new Date(a.scheduledAt ?? 0).getTime() -
					new Date(b.scheduledAt ?? 0).getTime(),
			)[0] ??
		null;
	const stageNameById = new Map(stages.map((stage) => [stage.id, stage.name]));

	const { data: tournamentData } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.detail(edition.tournamentId),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId: edition.tournamentId }).get()),
	});
	const tournament = tournamentData as {
		id: string;
		name: string;
		sportId: string;
		slug: string;
	};
	const { data: sportsData } = useSuspenseQuery({
		queryKey: queryKeys.sports.list(),
		queryFn: () => unwrap(api.sports.get({ query: {} })),
	});
	const sportsEnvelope = sportsData as {
		items: Array<{ id: string; name: string }>;
	};
	const sportName = sportsEnvelope.items.find(
		(s) => s.id === tournament.sportId,
	)?.name;

	const chain = [
		{ label: tournament.name, to: `/tournaments/${tournament.id}` },
		{ label: edition.name },
	];
	// La cadena viaja por search a las páginas hijas: etapa y equipo no
	// tienen GET single con contexto en la API (idiom del repo).
	const chainSearch = {
		editionId,
		tournamentId: edition.tournamentId,
	};

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-6">
			<AdminBreadcrumbs pieces={chain} />
			<TournamentHeader
				tournament={{
					id: tournament.id,
					name: tournament.name,
					sportId: tournament.sportId,
					sportName: sportName ?? "Deporte",
				}}
				edition={{
					id: edition.id,
					name: edition.name,
					status: edition.status,
					startDate: edition.startDate,
					endDate: edition.endDate,
				}}
			/>
			<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
				{edition.name}
			</h1>
			<CompetitionNav
				tournament={{ id: tournament.id, slug: tournament.slug }}
				edition={{ id: edition.id }}
				stage={activeStage ? { id: activeStage.id } : null}
				active="edition"
			/>

			{liveMatches.length > 0 && (
				<section>
					<h2 className="text-lg font-semibold tracking-tight mb-2">En vivo</h2>
					<div className="grid gap-3 sm:grid-cols-2">
						{liveMatches.slice(0, 4).map((match) => (
							<LiveMatchCard
								key={match.id}
								match={{
									...match,
									roundLabel: stageNameById.get(match.stageId),
								}}
							/>
						))}
					</div>
				</section>
			)}

			<ActivePhaseCard
				tournamentId={edition.tournamentId}
				edition={{ id: edition.id, name: edition.name }}
				stage={
					activeStage
						? {
								id: activeStage.id,
								name: activeStage.name,
								stageType: activeStage.stageType,
							}
						: null
				}
				nextMatch={nextMatch}
			/>

			<div>
				<h2 className="text-lg font-semibold tracking-tight mb-3">Etapas</h2>
				<div className="grid gap-3 sm:grid-cols-2">
					{orderedStages.map((s) => (
						<Card
							key={s.id}
							className={
								s.id === activeStage?.id
									? "border-primary/40 p-4"
									: "p-4 hover:border-primary"
							}
						>
							<CardHeader className="flex flex-row items-center justify-between gap-2 p-0">
								<CardTitle className="text-base">
									<Link
										to="/stages/$stageId"
										params={{ stageId: s.id }}
										search={chainSearch}
										className="no-underline hover:underline"
									>
										{s.name}
									</Link>
								</CardTitle>
								{s.id === activeStage?.id && (
									<Badge variant="success">Actual</Badge>
								)}
							</CardHeader>
							<CardContent className="p-0">
								<div className="mt-2 flex flex-wrap gap-2">
									<Badge variant="outline">
										{StageTypeLabels[s.stageType]}
									</Badge>
									<Badge variant="secondary">Etapa {s.sequenceOrder}</Badge>
								</div>
								<div className="mt-3 flex flex-wrap gap-3 text-sm">
									<Link
										to="/stages/$stageId"
										params={{ stageId: s.id }}
										search={chainSearch}
										hash="posiciones"
										className="font-semibold text-muted-foreground no-underline hover:text-foreground"
									>
										Posiciones
									</Link>
									<Link
										to="/stages/$stageId"
										params={{ stageId: s.id }}
										search={chainSearch}
										hash="fixture"
										className="font-semibold text-muted-foreground no-underline hover:text-foreground"
									>
										Fixture
									</Link>
								</div>
							</CardContent>
						</Card>
					))}
				</div>
				{stages.length === 0 && (
					<EmptyState
						icon={Layers}
						title="Sin etapas"
						description="La edición todavía no define etapas."
					/>
				)}
			</div>

			<CollapsibleSection
				title="Plantel"
				description="Jugadores por equipo en esta edición."
			>
				{(open) =>
					open ? (
						<RosterSection
							editionId={editionId}
							tournamentId={edition.tournamentId}
							stages={stages}
						/>
					) : null
				}
			</CollapsibleSection>
		</div>
	);
}

interface EditionRosterItem {
	roster: {
		id: string;
		jerseyNumber?: number | null;
		position?: string | null;
		isCaptain?: boolean | null;
	};
	player: { id: string; firstName: string; lastName: string };
	team: { id: string; name: string };
}

function RosterSection({
	editionId,
	tournamentId,
	stages,
}: {
	editionId: string;
	tournamentId: string;
	stages: Array<{ id: string; name: string }>;
}) {
	const { data, isPending } = useQuery({
		queryKey: editionRostersKey(editionId),
		queryFn: () =>
			unwrap(api.tournaments.editions({ editionId }).rosters.get()),
	});
	if (isPending) return <Skeleton className="h-24 rounded-xl" />;
	const rostersEnvelope = data as {
		items: EditionRosterItem[];
		total: number;
	};
	const items = rostersEnvelope.items;

	// Un equipo por tarjeta: el service ya ordena por nombre de equipo, así
	// que agrupar en orden de aparición conserva ese orden.
	const byTeam = new Map<
		string,
		{ team: { id: string; name: string }; players: EditionRosterItem[] }
	>();
	for (const item of items) {
		const group = byTeam.get(item.team.id);
		if (group) group.players.push(item);
		else byTeam.set(item.team.id, { team: item.team, players: [item] });
	}
	const firstStage = stages[0];

	return (
		<div className="space-y-4">
			{byTeam.size > 0 && (
				<div className="mb-4">
					<LogoLoop
						logos={Array.from(byTeam.values()).map(({ team }) => ({
							node: (
								<span className="rounded-full border border-border bg-card px-3 py-1 text-sm font-semibold text-foreground">
									{team.name}
								</span>
							),
							title: team.name,
							href: `/teams/${team.id}?editionId=${editionId}&tournamentId=${tournamentId}`,
						}))}
						logoHeight={32}
						gap={12}
						speed={30}
						pauseOnHover
						fadeOut
						fadeOutColor="var(--background)"
						ariaLabel="Equipos de la edición"
					/>
				</div>
			)}
			{items.length === 0 ? (
				<EmptyState
					icon={Users}
					title="Sin planteles en esta edición"
					description="Ningún equipo presentó su plantel de jugadores para esta edición."
					action={
						firstStage ? (
							<Link
								to="/stages/$stageId"
								params={{ stageId: firstStage.id }}
								search={{ editionId, tournamentId }}
								className="inline-flex items-center gap-1.5 text-sm font-bold text-primary no-underline underline-offset-4 hover:underline"
							>
								Ver la etapa
								<ArrowRight {...DECORATIVE} className="size-3.5" />
							</Link>
						) : undefined
					}
				/>
			) : (
				<div className="grid gap-3 sm:grid-cols-2">
					{Array.from(byTeam.values()).map(({ team, players }) => (
						<Card key={team.id} className="p-4">
							<CardHeader className="flex flex-row items-center justify-between gap-2 p-0 pb-2">
								<CardTitle className="text-base">
									<Link
										to="/teams/$teamId"
										params={{ teamId: team.id }}
										search={{ editionId, tournamentId }}
										className="no-underline hover:underline"
									>
										{team.name}
									</Link>
								</CardTitle>
								<Badge variant="secondary">
									{players.length}{" "}
									{players.length === 1 ? "jugador" : "jugadores"}
								</Badge>
							</CardHeader>
							<CardContent className="space-y-1 p-0">
								{players.map(({ roster: r, player }) => (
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
							</CardContent>
						</Card>
					))}
				</div>
			)}
		</div>
	);
}
