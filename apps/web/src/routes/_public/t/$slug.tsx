import { queryKeys, unwrap } from "@sports/api-client";
import {
	ArrowRight,
	Badge,
	CalendarDays,
	Card,
	CardTitle,
	ChevronDown,
	DECORATIVE,
	EDITION_STATUS_LABELS,
	type EditionStatus,
	EmptyState,
	Layers,
	MapPin,
	MatchCard,
	type MatchStatus,
	PulseHeart,
	Radio,
	Swords,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ActivePhaseCard } from "../../../components/ActivePhaseCard";
import { CollapsibleSection } from "../../../components/CollapsibleSection";
import { CompetitionNav } from "../../../components/CompetitionNav";
import { LiveMatchCard } from "../../../components/LiveMatchCard";
import { SectionHeader } from "../../../components/SectionHeader";
import {
	type PhaseEdition,
	type PhaseMatch,
	type PhaseStage,
	pickActiveEdition,
	pickActiveStage,
} from "../../../lib/active-phase";
import { api } from "../../../lib/api";
import {
	clearFavorite,
	subscribeFavorite,
	useFavorite,
} from "../../../lib/favorites";
import { formatDateOnly } from "../../../lib/fixture-date";
import { isKnockoutStage } from "../../../lib/stage-types";

type LandingTournament = {
	id: string;
	slug: string;
	name: string;
	sportId: string;
	description?: string | null;
};

type LandingEdition = PhaseEdition & {
	status: EditionStatus;
};

type LandingStage = PhaseStage;

type LandingMatch = {
	id: string;
	status: MatchStatus;
	stageId: string;
	homeTeam?: { id: string; name: string } | null;
	awayTeam?: { id: string; name: string } | null;
	homeScore?: number | null;
	awayScore?: number | null;
	scheduledAt?: string | null;
	venue?: { name: string } | null;
};

export const Route = createFileRoute("/_public/t/$slug")({
	loader: async ({ context, params }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const bySlug = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.tournaments.list({ slug: params.slug }),
			queryFn: () =>
				unwrap(api.tournaments.get({ query: { slug: params.slug } })),
		});
		const tournament = (bySlug as { items: LandingTournament[]; total: number })
			.items[0];
		if (!tournament) throw notFound();

		const editionsData = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.editions.listByTournament(tournament.id),
			queryFn: () =>
				unwrap(api.tournaments({ tournamentId: tournament.id }).editions.get()),
		});
		await Promise.all([
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.sports.list(),
				queryFn: () => unwrap(api.sports.get({ query: {} })),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.matches.list({
					tournamentId: tournament.id,
					status: "scheduled",
					limit: 6,
				}),
				queryFn: () =>
					unwrap(
						api.matches.get({
							query: {
								tournamentId: tournament.id,
								status: "scheduled",
								limit: 6,
							},
						}),
					),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.matches.list({
					tournamentId: tournament.id,
					status: "in_progress",
					limit: 6,
				}),
				queryFn: () =>
					unwrap(
						api.matches.get({
							query: {
								tournamentId: tournament.id,
								status: "in_progress",
								limit: 6,
							},
						}),
					),
			}),
		]);

		// Las etapas de la edición activa: la fase actual se resuelve con ellas
		// y con los partidos ya precargados.
		const editions = (editionsData as { items: LandingEdition[] }).items;
		const activeEdition = pickActiveEdition(editions);
		if (activeEdition) {
			await qc.query({
				staleTime: "static",
				queryKey: queryKeys.stages.listByEdition(activeEdition.id),
				queryFn: () =>
					unwrap(
						api.tournaments
							.editions({ editionId: activeEdition.id })
							.stages.get(),
					),
			});
		}
		return tournament;
	},
	head: ({ loaderData }) => {
		const tournament = loaderData as LandingTournament | undefined;
		return {
			meta: [
				{ title: `${tournament?.name ?? "Torneo"} — Sports Platform` },
				{
					name: "description",
					content:
						tournament?.description?.trim() ||
						"Ediciones, fixture, tablas de posiciones, equipos y sedes del torneo.",
				},
			],
		};
	},
	component: TournamentLandingPage,
});

function TournamentLandingPage() {
	const { slug } = Route.useParams();
	const { data: bySlug } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.list({ slug }),
		queryFn: () => unwrap(api.tournaments.get({ query: { slug } })),
	});
	const tournament = (bySlug as { items: LandingTournament[] }).items[0]!;

	const { data: editionsData } = useSuspenseQuery({
		queryKey: queryKeys.editions.listByTournament(tournament.id),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId: tournament.id }).editions.get()),
	});
	const { data: sportsData } = useSuspenseQuery({
		queryKey: queryKeys.sports.list(),
		queryFn: () => unwrap(api.sports.get({ query: {} })),
	});
	const { data: scheduledData } = useSuspenseQuery({
		queryKey: queryKeys.matches.list({
			tournamentId: tournament.id,
			status: "scheduled",
			limit: 6,
		}),
		queryFn: () =>
			unwrap(
				api.matches.get({
					query: {
						tournamentId: tournament.id,
						status: "scheduled",
						limit: 6,
					},
				}),
			),
	});
	const { data: liveData } = useSuspenseQuery({
		queryKey: queryKeys.matches.list({
			tournamentId: tournament.id,
			status: "in_progress",
			limit: 6,
		}),
		queryFn: () =>
			unwrap(
				api.matches.get({
					query: {
						tournamentId: tournament.id,
						status: "in_progress",
						limit: 6,
					},
				}),
			),
	});

	const editions = (editionsData as { items: LandingEdition[] }).items;
	const activeEdition = pickActiveEdition(editions);
	const { data: stagesData } = useQuery({
		queryKey: queryKeys.stages.listByEdition(activeEdition?.id ?? ""),
		queryFn: () =>
			unwrap(
				api.tournaments
					.editions({ editionId: activeEdition?.id ?? "" })
					.stages.get(),
			),
		enabled: !!activeEdition,
		staleTime: "static",
	});
	const stages =
		(stagesData as { items: LandingStage[] } | undefined)?.items ?? [];

	const sportName =
		(sportsData as { items: Array<{ id: string; name: string }> }).items.find(
			(sport) => sport.id === tournament.sportId,
		)?.name ?? "Deporte";
	const scheduled = (scheduledData as { items: LandingMatch[] }).items;
	const live = (liveData as { items: LandingMatch[] }).items;
	const matches = [...live, ...scheduled];
	const activeStage = activeEdition
		? pickActiveStage(stages, matches as PhaseMatch[])
		: null;
	const nextMatch =
		live[0] ??
		[...scheduled].sort(
			(a, b) =>
				new Date(a.scheduledAt ?? 0).getTime() -
				new Date(b.scheduledAt ?? 0).getTime(),
		)[0] ??
		null;
	const stageNameById = new Map(stages.map((stage) => [stage.id, stage.name]));

	const favorite = useFavorite();
	const following = favorite?.id === tournament.id;

	return (
		<div className="flex-1">
			<section className="relative isolate overflow-hidden border-b border-border/60">
				<div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
					<div className="absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(70%_60%_at_50%_-10%,var(--accent),transparent_70%)]" />
				</div>
				<div className="page-wrap px-4 py-12 sm:px-6 sm:py-16">
					<p className="island-kicker mb-3">{sportName}</p>
					<h1 className="display-title max-w-[24ch] text-4xl font-semibold tracking-tight text-foreground sm:text-6xl">
						{tournament.name}
					</h1>
					<p className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
						{tournament.description?.trim() ||
							"Fixture, tablas, equipos y sedes del torneo."}
					</p>
					<div className="mt-7 flex flex-wrap items-center gap-3">
						{activeStage && activeEdition ? (
							<Link
								to="/stages/$stageId"
								params={{ stageId: activeStage.id }}
								search={{
									editionId: activeEdition.id,
									tournamentId: tournament.id,
								}}
								className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground no-underline transition-colors hover:bg-primary/90"
							>
								<Layers {...DECORATIVE} className="size-4" />
								Ver fase actual
							</Link>
						) : (
							<Link
								to="/matches"
								search={{ tournamentId: tournament.id }}
								className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground no-underline transition-colors hover:bg-primary/90"
							>
								<Swords {...DECORATIVE} className="size-4" />
								Fixture del torneo
							</Link>
						)}
						<Link
							to="/matches"
							search={{ tournamentId: tournament.id }}
							className="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-card px-6 text-sm font-medium text-foreground no-underline transition-colors hover:bg-accent"
						>
							Todos los partidos
						</Link>
						<span className="inline-flex items-center gap-2.5 rounded-md border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground">
							<PulseHeart
								liked={following}
								onChange={(liked) => {
									if (liked) {
										subscribeFavorite({
											id: tournament.id,
											name: tournament.name,
											slug: tournament.slug,
										});
									} else {
										clearFavorite();
									}
								}}
								showCount={false}
								size={28}
								label={
									following ? "Dejar de seguir el torneo" : "Seguir el torneo"
								}
							/>
							{following ? "Siguiendo" : "Seguir"}
						</span>
					</div>
					<CompetitionNav
						className="mt-6"
						tournament={{ id: tournament.id, slug: tournament.slug }}
						edition={activeEdition ? { id: activeEdition.id } : null}
						stage={activeStage ? { id: activeStage.id } : null}
						hasBracket={isKnockoutStage(activeStage?.stageType)}
						active="tournament"
					/>
				</div>
			</section>

			<div className="page-wrap space-y-14 px-4 py-12 sm:px-6 lg:space-y-20">
				<section id="ahora">
					<SectionHeader
						icon={Radio}
						title="Ahora"
						subtitle={
							live.length > 0
								? "Partidos en juego y lo que viene."
								: "Los próximos partidos del torneo."
						}
						action={
							<Link
								to="/matches"
								search={{ tournamentId: tournament.id }}
								className="inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline"
							>
								Ver todos
								<ArrowRight {...DECORATIVE} className="size-4" />
							</Link>
						}
					/>
					{live.length > 0 && (
						<div className="grid gap-3 sm:grid-cols-2">
							{live.map((match) => (
								<LiveMatchCard
									key={match.id}
									search={{ tournamentId: tournament.id }}
									match={{
										...match,
										roundLabel: stageNameById.get(match.stageId),
									}}
								/>
							))}
						</div>
					)}
					{scheduled.length > 0 && (
						<div className={live.length > 0 ? "mt-5" : undefined}>
							<h3 className="mb-2 text-sm font-bold text-foreground">
								Próximos
							</h3>
							<div className="grid gap-3 sm:grid-cols-2">
								{scheduled.slice(0, 4).map((match) => (
									<Link
										key={match.id}
										to="/matches/$matchId"
										params={{ matchId: match.id }}
										search={{ tournamentId: tournament.id }}
										className="no-underline"
									>
										<MatchCard
											homeTeam={
												match.homeTeam ?? {
													id: `${match.id}-home`,
													name: "Por definir",
												}
											}
											awayTeam={
												match.awayTeam ?? {
													id: `${match.id}-away`,
													name: "Por definir",
												}
											}
											homeScore={match.homeScore}
											awayScore={match.awayScore}
											status={match.status}
											scheduledAt={match.scheduledAt}
											venueName={match.venue?.name}
											roundLabel={stageNameById.get(match.stageId)}
										/>
									</Link>
								))}
							</div>
						</div>
					)}
					{live.length === 0 && scheduled.length === 0 && (
						<EmptyState
							icon={Swords}
							title="Sin partidos todavía"
							description="Cuando el fixture esté programado, los partidos aparecen acá."
						/>
					)}
				</section>

				<ActivePhaseCard
					tournamentId={tournament.id}
					edition={activeEdition}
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

				<section>
					<SectionHeader
						icon={CalendarDays}
						title="Ediciones"
						subtitle="La activa primero; el resto, a un click."
					/>
					{editions.length === 0 ? (
						<EmptyState
							icon={CalendarDays}
							title="Sin ediciones todavía"
							description="Cuando se abra una edición, aparece aquí con sus etapas y tablas."
						/>
					) : (
						<>
							{activeEdition && (
								<Link
									to="/editions/$editionId"
									params={{ editionId: activeEdition.id }}
									className="group block no-underline"
								>
									<Card className="flex flex-wrap items-center justify-between gap-4 border-primary/30 p-5 transition-colors hover:border-primary/60">
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-2">
												<CardTitle className="text-lg">
													{activeEdition.name}
												</CardTitle>
												<Badge variant="success">Actual</Badge>
												<Badge variant="secondary">
													{EDITION_STATUS_LABELS[activeEdition.status] ??
														activeEdition.status}
												</Badge>
											</div>
											<p className="mt-1 text-sm text-muted-foreground">
												{activeEdition.startDate
													? formatDateOnly(activeEdition.startDate)
													: "Sin fechas"}
												{activeEdition.endDate &&
													` – ${formatDateOnly(activeEdition.endDate)}`}
												{activeStage && ` · ${activeStage.name}`}
											</p>
										</div>
										<ArrowRight
											{...DECORATIVE}
											className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
										/>
									</Card>
								</Link>
							)}
							{editions.length > 1 && (
								<details className="group mt-2 rounded-2xl border border-border bg-card">
									<summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
										Todas las ediciones ({editions.length})
										<ChevronDown
											{...DECORATIVE}
											className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
										/>
									</summary>
									<div className="grid gap-2 border-t border-border p-3 sm:grid-cols-2">
										{editions
											.filter((edition) => edition.id !== activeEdition?.id)
											.map((edition) => (
												<Link
													key={edition.id}
													to="/editions/$editionId"
													params={{ editionId: edition.id }}
													className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm no-underline hover:bg-accent"
												>
													<span className="min-w-0">
														<span className="block truncate font-semibold text-foreground">
															{edition.name}
														</span>
														<span className="block text-xs text-muted-foreground">
															{EDITION_STATUS_LABELS[edition.status] ??
																edition.status}
														</span>
													</span>
													<ArrowRight
														{...DECORATIVE}
														className="size-3.5 shrink-0 text-muted-foreground"
													/>
												</Link>
											))}
									</div>
								</details>
							)}
						</>
					)}
				</section>

				<section className="space-y-3">
					<h2 className="text-lg font-semibold tracking-tight">
						Más del torneo
					</h2>
					<CollapsibleSection
						title="Equipos"
						description="Inscriptos en el torneo."
					>
						{(open) =>
							open ? <TournamentTeams tournamentId={tournament.id} /> : null
						}
					</CollapsibleSection>
					<CollapsibleSection
						title="Sedes"
						description="Canchas y ubicaciones del torneo."
					>
						{(open) =>
							open ? <TournamentVenues tournamentId={tournament.id} /> : null
						}
					</CollapsibleSection>
				</section>
			</div>
		</div>
	);
}

function TournamentTeams({ tournamentId }: { tournamentId: string }) {
	const { data, isPending } = useQuery({
		queryKey: queryKeys.teams.list(tournamentId, { limit: 100 }),
		queryFn: () =>
			unwrap(
				api.tournaments({ tournamentId }).teams.get({ query: { limit: 100 } }),
			),
	});
	const teams =
		(data as { items: Array<{ id: string; name: string }> } | undefined)
			?.items ?? [];
	if (isPending)
		return <p className="text-sm text-muted-foreground">Cargando equipos…</p>;
	if (teams.length === 0)
		return (
			<p className="text-sm text-muted-foreground">Sin equipos todavía.</p>
		);
	return (
		<div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
			{teams.map((team) => (
				<Link
					key={team.id}
					to="/teams/$teamId"
					params={{ teamId: team.id }}
					className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-foreground no-underline hover:bg-accent"
				>
					{team.name}
					<ArrowRight
						{...DECORATIVE}
						className="size-3.5 text-muted-foreground"
					/>
				</Link>
			))}
		</div>
	);
}

function TournamentVenues({ tournamentId }: { tournamentId: string }) {
	const { data, isPending } = useQuery({
		queryKey: queryKeys.venues.list(tournamentId, { limit: 100 }),
		queryFn: () =>
			unwrap(
				api.tournaments({ tournamentId }).venues.get({ query: { limit: 100 } }),
			),
	});
	const venues =
		(
			data as
				| {
						items: Array<{
							id: string;
							name: string;
							address?: string | null;
							fieldCount?: number;
						}>;
				  }
				| undefined
		)?.items ?? [];
	if (isPending)
		return <p className="text-sm text-muted-foreground">Cargando sedes…</p>;
	if (venues.length === 0)
		return <p className="text-sm text-muted-foreground">Sin sedes todavía.</p>;
	return (
		<div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
			{venues.map((venue) => (
				<Link
					key={venue.id}
					to="/venues/$venueId"
					params={{ venueId: venue.id }}
					className="rounded-xl border border-border px-3 py-2 text-sm no-underline hover:bg-accent"
				>
					<span className="block truncate font-semibold text-foreground">
						{venue.name}
					</span>
					<span className="flex items-center gap-1 text-xs text-muted-foreground">
						<MapPin {...DECORATIVE} className="size-3" />
						{venue.address ?? "Sin dirección"} · {venue.fieldCount ?? 1} cancha
						{(venue.fieldCount ?? 1) === 1 ? "" : "s"}
					</span>
				</Link>
			))}
		</div>
	);
}
