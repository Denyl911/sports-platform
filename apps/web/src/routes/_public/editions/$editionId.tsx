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
	TournamentHeader,
	Users,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { StageTypeLabels } from "../../../components/SortableStageList";
import { api } from "../../../lib/api";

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
				queryKey: editionRostersKey(params.editionId),
				queryFn: () =>
					unwrap(
						api.tournaments
							.editions({ editionId: params.editionId })
							.rosters.get(),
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

	const { data: tournamentData } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.detail(edition.tournamentId),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId: edition.tournamentId }).get()),
	});
	const tournament = tournamentData as {
		id: string;
		name: string;
		sportId: string;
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
		<div className="demo-page space-y-6">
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
			<h1 className="demo-title">{edition.name}</h1>

			<div>
				<h2 className="demo-section-title mb-3">Etapas</h2>
				<div className="grid gap-3 sm:grid-cols-2">
					{stages.map((s) => (
						<Link
							key={s.id}
							to="/stages/$stageId"
							params={{ stageId: s.id }}
							search={chainSearch}
							className="no-underline"
						>
							<Card className="p-4 hover:border-(--lagoon-deep)">
								<CardHeader className="p-0">
									<CardTitle className="text-base">{s.name}</CardTitle>
								</CardHeader>
								<CardContent className="p-0">
									<div className="flex gap-2 mt-2">
										<Badge variant="outline">
											{StageTypeLabels[s.stageType]}
										</Badge>
										<Badge variant="secondary">Etapa {s.sequenceOrder}</Badge>
									</div>
								</CardContent>
							</Card>
						</Link>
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

			<RosterSection
				editionId={editionId}
				tournamentId={edition.tournamentId}
				stages={stages}
			/>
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
	const { data } = useSuspenseQuery({
		queryKey: editionRostersKey(editionId),
		queryFn: () =>
			unwrap(api.tournaments.editions({ editionId }).rosters.get()),
	});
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
		<div>
			<h2 className="demo-section-title mb-2">Plantel</h2>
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
								className="inline-flex items-center gap-1.5 text-sm font-bold text-(--lagoon-deep) no-underline underline-offset-4 hover:underline"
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
										className="demo-list-item flex items-center justify-between gap-2 text-sm"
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
