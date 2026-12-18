import {
	queryKeys,
	type StageFixture as StageFixtureResponse,
	unwrap,
} from "@sports/api-client";
import {
	Badge,
	DECORATIVE,
	type EditionStatus,
	Table2,
	TournamentHeader,
	Users,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { BracketSections } from "../../../components/BracketSections";
import { CollapsibleSection } from "../../../components/CollapsibleSection";
import { CompetitionNav } from "../../../components/CompetitionNav";
import { LiveMatchCard } from "../../../components/LiveMatchCard";
import {
	type FixtureFilters,
	PublicFixture,
} from "../../../components/PublicFixture";
import { StandingsBoard } from "../../../components/StandingsBoard";
import { api } from "../../../lib/api";
import { normalizeFilterText } from "../../../lib/public-list";
import { StageTypeLabels } from "../../../lib/stage-types";

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export interface StageSearch {
	// Contexto de la cadena: llega por search desde la página padre
	// (no hay GET single de etapa en la API; idiom del repo).
	editionId?: string;
	tournamentId?: string;
	// Filtros del fixture público (client-side sobre el fixture completo).
	day?: string;
	groupId?: string;
	venueId?: string;
}

/** Los search params se leen por cast y se sanitizan acá (idiom del repo,
 * docs/decided.md): un filtro inválido en la URL se ignora, no rompe. */
function readSearch(raw: Record<string, unknown>): StageSearch {
	const dayRaw = typeof raw.day === "string" ? raw.day : "";
	return {
		editionId: normalizeFilterText(raw.editionId),
		tournamentId: normalizeFilterText(raw.tournamentId),
		day: DATE_KEY.test(dayRaw) ? dayRaw : undefined,
		groupId: normalizeFilterText(raw.groupId),
		venueId: normalizeFilterText(raw.venueId),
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

export const Route = createFileRoute("/_public/stages/$stageId")({
	loaderDeps: ({ search }) => readSearch(search as Record<string, unknown>),
	loader: async ({ context, params, deps }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		await Promise.all([
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.groups.listByStage(params.stageId),
				queryFn: () =>
					unwrap(
						api.tournaments.stages({ stageId: params.stageId }).groups.get(),
					),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.matches.fixture(params.stageId),
				queryFn: () =>
					unwrap(api.stages({ stageId: params.stageId }).fixture.get()),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.registrations.byStage(params.stageId),
				queryFn: () =>
					unwrap(api.stages({ stageId: params.stageId }).registrations.get()),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.stages.qualifiers(params.stageId),
				queryFn: () =>
					unwrap(api.stages({ stageId: params.stageId }).qualifiers.get()),
			}),
		]);

		// La cadena se precarga con las mismas claves que lee la página: el
		// nombre de la etapa sale de la lista de su edición.
		let stageName: string | undefined;
		let edition: EditionRow | undefined;
		if (deps.editionId) {
			const editionId = deps.editionId;
			const [, stagesData] = await Promise.all([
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
			const stagesEnvelope = stagesData as { items: StageRow[] };
			stageName = stagesEnvelope.items.find(
				(s) => s.id === params.stageId,
			)?.name;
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
		return { stageName };
	},
	head: ({ loaderData }) => {
		const data = loaderData as { stageName?: string } | undefined;
		return {
			meta: [
				{ title: `${data?.stageName ?? "Etapa"} — Sports Platform` },
				{
					name: "description",
					content:
						"Fixture por jornada, grupos y equipos inscritos de la etapa.",
				},
			],
		};
	},
	component: StageDetailPage,
});

function StageDetailPage() {
	const { stageId } = Route.useParams();
	const navigate = useNavigate();
	const search = readSearch(Route.useSearch() as Record<string, unknown>);

	const { data: groupsData } = useSuspenseQuery({
		queryKey: queryKeys.groups.listByStage(stageId),
		queryFn: () => unwrap(api.tournaments.stages({ stageId }).groups.get()),
	});
	const { data: matchesData } = useSuspenseQuery({
		queryKey: queryKeys.matches.fixture(stageId),
		queryFn: () => unwrap(api.stages({ stageId }).fixture.get()),
	});
	const { data: regsData } = useSuspenseQuery({
		queryKey: queryKeys.registrations.byStage(stageId),
		queryFn: () => unwrap(api.stages({ stageId }).registrations.get()),
	});
	const { data: qualifiersData } = useSuspenseQuery({
		queryKey: queryKeys.stages.qualifiers(stageId),
		queryFn: () => unwrap(api.stages({ stageId }).qualifiers.get()),
	});

	const groupsEnvelope = groupsData as {
		items: Array<{ id: string; name: string }>;
		total: number;
	};
	const groups = groupsEnvelope.items;
	const fixtureEnvelope = matchesData as StageFixtureResponse;
	const matches = fixtureEnvelope.items;
	const regsEnvelope = regsData as {
		items: Array<{
			registration: { id: string; teamId: string; groupId: string | null };
			team: { id: string; name: string };
		}>;
		total: number;
	};
	const registrations = regsEnvelope.items;
	const qualifiers =
		(
			qualifiersData as
				| {
						items: Array<{
							groupId: string | null;
							groupName: string;
							position: number;
							qualified: boolean;
							team: { id: string; name: string };
							stats?: {
								played: number;
								won: number;
								drawn: number;
								lost: number;
								points: number;
								scoreFor: number;
								scoreAgainst: number;
							};
						}>;
				  }
				| undefined
		)?.items ?? [];
	const groupNames = new Map(groups.map((g) => [g.id, g.name]));
	const hasBracket = matches.some((match) => match.nextMatchId);

	// Contexto público: los nombres salen del cache que el loader precargó;
	// un deep-link sin search dispara las lecturas una vez (useQuery).
	const editionId = search.editionId;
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
		| { id: string; name: string; sportId: string; slug: string }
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
	const knockout =
		hasBracket ||
		stage?.stageType === "single_elimination" ||
		stage?.stageType === "double_elimination";
	const liveMatches = matches.filter((match) => match.status === "in_progress");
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
			? [
					{
						label: tournament.name,
						to: `/tournaments/${tournamentId}`,
					},
				]
			: []),
		...(editionId && edition
			? [{ label: edition.name, to: `/editions/${editionId}` }]
			: []),
		{ label: stage?.name ?? "Etapa" },
	];

	const fixtureFilters: FixtureFilters = {
		day: search.day,
		groupId: search.groupId,
		venueId: search.venueId,
	};
	const setFixtureFilter = (patch: Partial<FixtureFilters>) => {
		void navigate({
			to: "/stages/$stageId",
			params: { stageId },
			search: { ...search, ...patch },
		});
	};

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-6">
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
				/>
			)}
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
					{stage?.name ?? "Etapa"}
				</h1>
				<Badge variant="outline">
					{stage ? StageTypeLabels[stage.stageType] : "Etapa"}
				</Badge>
			</div>
			{tournament && (
				<CompetitionNav
					tournament={{ id: tournament.id, slug: tournament.slug }}
					edition={edition ? { id: edition.id } : null}
					stage={{ id: stageId }}
					hasBracket={hasBracket}
					active="stage"
				/>
			)}

			{liveMatches.length > 0 && (
				<section>
					<h2 className="text-lg font-semibold tracking-tight mb-2">En vivo</h2>
					<div className="grid gap-3 sm:grid-cols-2">
						{liveMatches.map((match) => (
							<LiveMatchCard key={match.id} match={match} />
						))}
					</div>
				</section>
			)}

			{knockout && (
				<section id="llave" className="scroll-mt-24">
					<h2 className="text-lg font-semibold tracking-tight mb-2">Llave</h2>
					<BracketSections items={matches} />
				</section>
			)}

			<section id="posiciones" className="scroll-mt-24">
				<h2 className="text-lg font-semibold tracking-tight mb-2">
					Tabla de posiciones
				</h2>
				<StandingsBoard
					items={qualifiers}
					showQualified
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
					onOpenGroup={(groupId) => {
						void navigate({
							to: "/standings/$groupId",
							params: { groupId },
							search: { stageId, editionId, tournamentId },
						});
					}}
				/>
			</section>

			<section id="fixture" className="scroll-mt-24">
				<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
					<h2 className="text-lg font-semibold tracking-tight">Fixture</h2>
					<Badge variant="secondary">{matches.length} partidos</Badge>
				</div>
				<PublicFixture
					items={matches}
					groups={groups}
					roundLabel={hasBracket ? "Ronda" : "Jornada"}
					filters={fixtureFilters}
					onFiltersChange={setFixtureFilter}
				/>
			</section>

			<CollapsibleSection
				title="Equipos inscriptos"
				description={`${registrations.length} equipos en la etapa.`}
			>
				<div className="flex flex-col gap-1">
					{registrations.map(({ registration, team }) => (
						<div
							key={registration.id}
							className="rounded-lg border border-border bg-accent/60 p-4 flex items-center justify-between gap-2 text-sm"
						>
							<Link
								to="/teams/$teamId"
								params={{ teamId: team.id }}
								search={{ editionId, tournamentId }}
								className="flex items-center gap-1.5 font-semibold no-underline"
							>
								<Users
									{...DECORATIVE}
									className="size-4 shrink-0 text-muted-foreground"
								/>
								{team.name}
							</Link>
							{registration.groupId && groupNames.get(registration.groupId) ? (
								<Badge variant="secondary" className="gap-1.5">
									<Table2 {...DECORATIVE} className="size-3.5" />
									{groupNames.get(registration.groupId)}
								</Badge>
							) : (
								<Badge variant="outline">sin grupo</Badge>
							)}
						</div>
					))}
					{registrations.length === 0 && (
						<p className="m-0 text-sm text-muted-foreground">
							Sin inscripciones.
						</p>
					)}
				</div>
			</CollapsibleSection>
		</div>
	);
}
