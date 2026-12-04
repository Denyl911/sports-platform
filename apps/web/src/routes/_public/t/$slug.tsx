import { queryKeys, unwrap } from "@sports/api-client";
import {
	ArrowRight,
	Badge,
	CalendarDays,
	Card,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EDITION_STATUS_LABELS,
	type EditionStatus,
	EmptyState,
	MapPin,
	MatchCard,
	type MatchStatus,
	PulseHeart,
	Swords,
	Table2,
	Users,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SectionHeader } from "../../../components/SectionHeader";
import { api } from "../../../lib/api";
import {
	clearFavorite,
	subscribeFavorite,
	useFavorite,
} from "../../../lib/favorites";
import { formatDateOnly } from "../../../lib/fixture-date";

type LandingTournament = {
	id: string;
	slug: string;
	name: string;
	sportId: string;
	description?: string | null;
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

		await Promise.all([
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.editions.listByTournament(tournament.id),
				queryFn: () =>
					unwrap(
						api.tournaments({ tournamentId: tournament.id }).editions.get(),
					),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.sports.list(),
				queryFn: () => unwrap(api.sports.get({ query: {} })),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.teams.list(tournament.id),
				queryFn: () =>
					unwrap(
						api
							.tournaments({ tournamentId: tournament.id })
							.teams.get({ query: {} }),
					),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.venues.list(tournament.id),
				queryFn: () =>
					unwrap(
						api
							.tournaments({ tournamentId: tournament.id })
							.venues.get({ query: {} }),
					),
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
		]);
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
	const { data: teamsData } = useSuspenseQuery({
		queryKey: queryKeys.teams.list(tournament.id),
		queryFn: () =>
			unwrap(
				api
					.tournaments({ tournamentId: tournament.id })
					.teams.get({ query: {} }),
			),
	});
	const { data: venuesData } = useSuspenseQuery({
		queryKey: queryKeys.venues.list(tournament.id),
		queryFn: () =>
			unwrap(
				api
					.tournaments({ tournamentId: tournament.id })
					.venues.get({ query: {} }),
			),
	});
	const { data: matchesData } = useSuspenseQuery({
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

	const editions = (
		editionsData as {
			items: Array<{
				id: string;
				name: string;
				status: EditionStatus;
				startDate?: string | null;
				endDate?: string | null;
			}>;
		}
	).items;
	const sportName =
		(sportsData as { items: Array<{ id: string; name: string }> }).items.find(
			(sport) => sport.id === tournament.sportId,
		)?.name ?? "Deporte";
	const teams = (
		teamsData as {
			items: Array<{ id: string; name: string; category?: string | null }>;
		}
	).items;
	const venues = (
		venuesData as {
			items: Array<{
				id: string;
				name: string;
				address?: string | null;
				fieldCount?: number;
			}>;
		}
	).items;
	const upcoming = (
		matchesData as {
			items: Array<{
				id: string;
				status: MatchStatus;
				homeTeam?: { id: string; name: string } | null;
				awayTeam?: { id: string; name: string } | null;
				homeScore?: number | null;
				awayScore?: number | null;
				scheduledAt?: string | null;
				venue?: { name: string } | null;
			}>;
		}
	).items;

	const favorite = useFavorite();
	const following = favorite?.id === tournament.id;

	return (
		<main className="flex-1">
			<section className="relative isolate overflow-hidden border-b border-border/60">
				<div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
					<div className="absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(70%_60%_at_50%_-10%,var(--accent),transparent_70%)]" />
				</div>
				<div className="page-wrap px-4 py-12 sm:px-6 sm:py-16">
					<p className="island-kicker mb-3">{sportName}</p>
					<h1 className="display-title max-w-[24ch] text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl">
						{tournament.name}
					</h1>
					<p className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
						{tournament.description?.trim() ||
							"Fixture, tablas, equipos y sedes del torneo."}
					</p>
					<div className="mt-7 flex flex-wrap items-center gap-3">
						<Link
							to="/matches"
							search={{ tournamentId: tournament.id }}
							className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground no-underline shadow-[0_12px_30px_-12px_var(--primary)] transition hover:bg-primary/90"
						>
							<Swords {...DECORATIVE} className="size-4" />
							Fixture del torneo
						</Link>
						<span className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card/70 px-4 py-2.5 text-sm font-semibold text-foreground">
							<PulseHeart
								liked={following}
								onChange={(liked) => {
									if (liked) {
										subscribeFavorite({
											id: tournament.id,
											name: tournament.name,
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
				</div>
			</section>

			<div className="page-wrap space-y-14 px-4 py-12 sm:px-6 lg:space-y-20">
				<section>
					<SectionHeader
						icon={CalendarDays}
						title="Ediciones y posiciones"
						subtitle="Cada edición lleva a sus etapas, tablas y partidos."
						action={
							editions[0] ? (
								<Link
									to="/editions/$editionId"
									params={{ editionId: editions[0].id }}
									className="inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline"
								>
									Última edición
									<ArrowRight {...DECORATIVE} className="size-4" />
								</Link>
							) : undefined
						}
					/>
					{editions.length === 0 ? (
						<EmptyState
							icon={CalendarDays}
							title="Sin ediciones todavía"
							description="Cuando se abra una edición, aparece aquí con sus etapas y tablas."
						/>
					) : (
						<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
							{editions.map((edition) => (
								<Link
									key={edition.id}
									to="/editions/$editionId"
									params={{ editionId: edition.id }}
									className="group block no-underline"
								>
									<Card className="h-full p-5 transition-colors hover:border-primary/40">
										<CardHeader className="flex flex-row items-center justify-between gap-2 p-0 pb-2">
											<CardTitle className="text-base">
												{edition.name}
											</CardTitle>
											<ArrowRight
												{...DECORATIVE}
												className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
											/>
										</CardHeader>
										<div className="flex flex-wrap items-center gap-2">
											<Badge variant="secondary">
												{EDITION_STATUS_LABELS[edition.status] ??
													edition.status}
											</Badge>
											<span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
												<Table2 {...DECORATIVE} className="size-3.5" />
												{edition.startDate
													? formatDateOnly(edition.startDate)
													: "Sin fechas"}
												{edition.endDate &&
													` – ${formatDateOnly(edition.endDate)}`}
											</span>
										</div>
									</Card>
								</Link>
							))}
						</div>
					)}
				</section>

				<section>
					<SectionHeader
						icon={Users}
						title="Equipos"
						subtitle="Inscriptos en el torneo."
					/>
					{teams.length === 0 ? (
						<EmptyState
							icon={Users}
							title="Sin equipos todavía"
							description="Los equipos se suman al abrir las inscripciones."
						/>
					) : (
						<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
							{teams.map((team) => (
								<Link
									key={team.id}
									to="/teams/$teamId"
									params={{ teamId: team.id }}
									className="no-underline"
								>
									<div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/40">
										<span className="min-w-0">
											<span className="block truncate text-sm font-semibold text-foreground">
												{team.name}
											</span>
											<span className="block text-xs text-muted-foreground">
												{team.category ?? "Sin categoría"}
											</span>
										</span>
										<ArrowRight
											{...DECORATIVE}
											className="size-4 shrink-0 text-muted-foreground"
										/>
									</div>
								</Link>
							))}
						</div>
					)}
				</section>

				<section>
					<SectionHeader
						icon={MapPin}
						title="Sedes"
						subtitle="Canchas y ubicaciones del torneo."
					/>
					{venues.length === 0 ? (
						<EmptyState
							icon={MapPin}
							title="Sin sedes todavía"
							description="Las sedes del torneo aparecen aquí."
						/>
					) : (
						<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
							{venues.map((venue) => (
								<Link
									key={venue.id}
									to="/venues/$venueId"
									params={{ venueId: venue.id }}
									className="no-underline"
								>
									<div className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/40">
										<span className="block truncate text-sm font-semibold text-foreground">
											{venue.name}
										</span>
										<span className="block text-xs text-muted-foreground">
											{venue.address ?? "Sin dirección"} ·{" "}
											{venue.fieldCount ?? 1} cancha
											{(venue.fieldCount ?? 1) === 1 ? "" : "s"}
										</span>
									</div>
								</Link>
							))}
						</div>
					)}
				</section>

				<section>
					<SectionHeader
						icon={Swords}
						title="Próximos partidos"
						subtitle="El fixture programado del torneo."
						action={
							<Link
								to="/matches"
								search={{ tournamentId: tournament.id }}
								className="inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline"
							>
								Ver fixture
								<ArrowRight {...DECORATIVE} className="size-4" />
							</Link>
						}
					/>
					{upcoming.length === 0 ? (
						<EmptyState
							icon={Swords}
							title="Sin partidos programados"
							description="Cuando se arme el fixture, los próximos partidos aparecen aquí."
						/>
					) : (
						<div className="grid gap-3 sm:grid-cols-2">
							{upcoming.map((match) => (
								<Link
									key={match.id}
									to="/matches/$matchId"
									params={{ matchId: match.id }}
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
									/>
								</Link>
							))}
						</div>
					)}
				</section>
			</div>
		</main>
	);
}
