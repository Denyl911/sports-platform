import { type MatchWithTeams, queryKeys, unwrap } from "@sports/api-client";
import {
	AnimatedContent,
	AnimatedList,
	ArrowRight,
	Badge,
	Clock,
	CountUp,
	DECORATIVE,
	Dumbbell,
	EmptyState,
	Heart,
	MATCH_STATUS_LABELS,
	MatchCard,
	Medal,
	Radio,
	SplitText,
	SpotlightCard,
	Swords,
	Trophy,
	Users,
} from "@sports/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import LiveTicker from "../../components/LiveTicker";
import { SectionHeader } from "../../components/SectionHeader";
import { api } from "../../lib/api";
import { useFavorite } from "../../lib/favorites";

type TournamentItem = {
	id: string;
	slug: string;
	name: string;
	sportId: string;
	description?: string | null;
};

const LIVE_QUERY = { status: "in_progress", limit: 6 } as const;
const RECENT_QUERY = { status: "finished", limit: 6 } as const;

export const Route = createFileRoute("/_public/")({
	loader: async ({ context }) => {
		const qc = (
			context as { queryClient: import("@tanstack/react-query").QueryClient }
		).queryClient;
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.tournaments.list(),
			queryFn: () => unwrap(api.tournaments.get({ query: {} })),
		});
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.sports.list(),
			queryFn: () => unwrap(api.sports.get({ query: {} })),
		});
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.matches.list({ ...LIVE_QUERY }),
			queryFn: () => unwrap(api.matches.get({ query: { ...LIVE_QUERY } })),
		});
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.matches.list({ ...RECENT_QUERY }),
			queryFn: () => unwrap(api.matches.get({ query: { ...RECENT_QUERY } })),
		});
	},
	head: () => ({
		meta: [
			{ title: "Sports Platform — Resultados y marcadores en vivo" },
			{
				name: "description",
				content:
					"Partidos en vivo, resultados recientes y torneos multideporte en curso.",
			},
		],
	}),
	component: HomePage,
});

function HomePage() {
	const navigate = useNavigate();
	const favorite = useFavorite();
	const { data: tournamentsData } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.list(),
		queryFn: () => unwrap(api.tournaments.get({ query: {} })),
	});
	const { data: sportsData } = useSuspenseQuery({
		queryKey: queryKeys.sports.list(),
		queryFn: () => unwrap(api.sports.get({ query: {} })),
	});
	const sportsEnvelope = sportsData as {
		items: Array<{ id: string; name: string }>;
	};
	const sportNames = new Map(
		(sportsEnvelope.items ?? []).map((s) => [s.id, s.name]),
	);
	const { data: liveData } = useSuspenseQuery({
		queryKey: queryKeys.matches.list({ ...LIVE_QUERY }),
		queryFn: () => unwrap(api.matches.get({ query: { ...LIVE_QUERY } })),
	});
	const { data: recentData } = useSuspenseQuery({
		queryKey: queryKeys.matches.list({ ...RECENT_QUERY }),
		queryFn: () => unwrap(api.matches.get({ query: { ...RECENT_QUERY } })),
	});

	const tournamentsEnvelope = tournamentsData as {
		items: TournamentItem[];
		total: number;
	};
	const tournaments = tournamentsEnvelope.items.slice(0, 6);
	const liveEnvelope = liveData as { items: MatchWithTeams[]; total: number };
	const recentEnvelope = recentData as {
		items: MatchWithTeams[];
		total: number;
	};
	const liveMatches = liveEnvelope.items;
	const recentMatches = recentEnvelope.items;

	return (
		<main className="flex-1">
			<section className="relative isolate overflow-hidden border-b border-border/60">
				<div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
					<div className="absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(70%_60%_at_50%_-10%,var(--accent),transparent_70%)]" />
					<div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:56px_56px] opacity-40 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
				</div>

				<div className="page-wrap px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
					<div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
						<div>
							<p className="island-kicker mb-4">
								Fixture, tablas y marcadores en vivo
							</p>
							<SplitText
								tag="h1"
								text="El torneo se juega. Vos lo seguís."
								className="display-title max-w-[20ch] text-4xl leading-[1.05] font-extrabold tracking-tight text-foreground sm:text-6xl lg:text-7xl"
								textAlign="left"
								effect="rise"
								splitType="words"
								staggerSeconds={0.05}
								durationSeconds={0.85}
							/>
							<p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
								Todos tus torneos en un solo lugar: próximos partidos, tablas de
								posiciones, planteles y el marcador al instante.
							</p>
							<div className="mt-8 flex flex-wrap items-center gap-3">
								<Link
									to="/tournaments"
									className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground no-underline shadow-[0_12px_30px_-12px_var(--primary)] transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-primary/90"
								>
									<Trophy {...DECORATIVE} className="size-4" />
									Ver torneos
									<ArrowRight {...DECORATIVE} className="size-4" />
								</Link>
								<Link
									to="/matches"
									className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card/70 px-6 text-sm font-semibold text-foreground no-underline backdrop-blur transition-colors hover:bg-accent"
								>
									<Swords {...DECORATIVE} className="size-4" />
									Fixture y resultados
								</Link>
							</div>
						</div>

						<HeroPanel
							liveMatches={liveMatches}
							liveTotal={liveEnvelope.total}
							recentTotal={recentEnvelope.total}
							tournamentTotal={tournamentsEnvelope.total}
						/>
					</div>
				</div>

				<LiveTicker />
			</section>

			<div className="page-wrap space-y-16 px-4 py-12 sm:px-6 sm:py-16 lg:space-y-20">
				{favorite && (
					<Link
						to="/matches"
						search={{ tournamentId: favorite.id }}
						className="group block no-underline"
					>
						<div className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border border-primary/25 bg-primary/8 px-5 py-4 transition-colors group-hover:bg-primary/12">
							<div className="flex items-center gap-3">
								<span className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground">
									<Heart {...DECORATIVE} className="size-4" />
								</span>
								<div>
									<p className="m-0 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
										Tu torneo
									</p>
									<p className="m-0 text-base font-bold text-foreground">
										{favorite.name}
									</p>
								</div>
							</div>
							<span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
								Ver fixture
								<ArrowRight
									{...DECORATIVE}
									className="size-4 transition-transform group-hover:translate-x-0.5"
								/>
							</span>
						</div>
					</Link>
				)}

				<AnimatedContent distance={24} duration={0.8} once>
					<section>
						<SectionHeader
							icon={Trophy}
							title="Torneos destacados"
							subtitle="Competiciones abiertas y en curso."
							action={
								<Link
									to="/tournaments"
									className="inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline"
								>
									Ver todos
									<ArrowRight {...DECORATIVE} className="size-4" />
								</Link>
							}
						/>
						<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
							{tournaments.map((t) => (
								<SpotlightCard
									key={t.id}
									className="h-full rounded-[1.5rem] p-0"
									spotlightColor="var(--primary)"
									intensity={0.1}
								>
									<Link
										to="/tournaments/$tournamentId"
										params={{ tournamentId: t.id }}
										className="group relative block h-full p-5 no-underline"
									>
										<div
											aria-hidden
											className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-primary/15 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
										/>
										<div className="relative flex items-start justify-between gap-3">
											<div className="min-w-0">
												<h3 className="m-0 truncate text-base font-bold text-foreground">
													{t.name}
												</h3>
												<p className="m-0 mt-1 line-clamp-2 text-sm text-muted-foreground">
													{t.description?.trim() ||
														"Fixture, posiciones y resultados."}
												</p>
											</div>
											<ArrowRight
												{...DECORATIVE}
												className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
											/>
										</div>
										<div className="relative mt-4">
											<Badge
												variant="outline"
												className="gap-1.5 border-border bg-background/60"
											>
												<Dumbbell {...DECORATIVE} className="size-3.5" />
												{sportNames.get(t.sportId) ?? t.sportId}
											</Badge>
										</div>
									</Link>
								</SpotlightCard>
							))}
						</div>
						{tournaments.length === 0 && (
							<EmptyState
								icon={Trophy}
								title="Aún no hay torneos publicados"
								description="Cuando se abra una competición aparece aquí."
							/>
						)}
					</section>
				</AnimatedContent>

				<AnimatedContent distance={24} duration={0.8} once>
					<section>
						<SectionHeader
							icon={Radio}
							title="En vivo ahora"
							subtitle={
								liveEnvelope.total > 0
									? `${liveEnvelope.total} ${liveEnvelope.total === 1 ? "partido" : "partidos"} en juego.`
									: "Sin partidos en juego en este momento."
							}
							action={
								<Link
									to="/matches"
									className="inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline"
								>
									Ver fixture
									<ArrowRight {...DECORATIVE} className="size-4" />
								</Link>
							}
						/>
						{liveMatches.length > 0 ? (
							<AnimatedList
								items={liveMatches.map((m) => ({
									id: m.id,
									icon: (
										<span className="mt-1.5 h-2 w-2 rounded-full bg-primary" />
									),
									title: `${m.homeTeam?.name ?? "Por definir"} vs ${
										m.awayTeam?.name ?? "Por definir"
									}`,
									description: MATCH_STATUS_LABELS[m.status] ?? m.status,
									meta: (
										<span className="inline-flex items-baseline gap-1 font-black text-foreground tabular-nums">
											<CountUp to={m.homeScore} duration={1.2} />
											<span className="text-xs text-muted-foreground">:</span>
											<CountUp to={m.awayScore} duration={1.2} />
										</span>
									),
								}))}
								onItemSelect={(item) => {
									if (typeof item === "object" && item && "id" in item) {
										void navigate({
											to: "/matches/$matchId",
											params: { matchId: String(item.id) },
										});
									}
								}}
								width="100%"
								maxHeight={400}
								animation="pop"
								stagger={0.06}
							/>
						) : (
							<EmptyState
								icon={Swords}
								title="Sin partidos en vivo ahora"
								description="Cuando un partido empiece, su marcador aparece aquí en directo."
							/>
						)}
					</section>
				</AnimatedContent>

				<AnimatedContent distance={24} duration={0.8} once>
					<section>
						<SectionHeader
							icon={Clock}
							title="Resultados recientes"
							subtitle="Los últimos partidos finalizados."
						/>
						<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
							{recentMatches.map((m) => (
								<Link
									key={m.id}
									to="/matches/$matchId"
									params={{ matchId: m.id }}
									className="block no-underline"
								>
									<MatchCard
										homeTeam={
											m.homeTeam ?? { id: `${m.id}-home`, name: "Por definir" }
										}
										awayTeam={
											m.awayTeam ?? { id: `${m.id}-away`, name: "Por definir" }
										}
										homeScore={m.homeScore}
										awayScore={m.awayScore}
										status={m.status}
										scheduledAt={m.scheduledAt}
										venueName={m.venue?.name}
									/>
								</Link>
							))}
						</div>
						{recentMatches.length === 0 && (
							<EmptyState
								icon={Medal}
								title="Aún no hay resultados"
								description="Cuando los partidos se jueguen, sus marcadores se listan aquí."
							/>
						)}
					</section>
				</AnimatedContent>

				<section className="rounded-[2rem] border border-border bg-card/60 px-6 py-8 text-center sm:px-10">
					<UserCta />
				</section>
			</div>
		</main>
	);
}

function HeroPanel({
	liveMatches,
	liveTotal,
	recentTotal,
	tournamentTotal,
}: {
	liveMatches: MatchWithTeams[];
	liveTotal: number;
	recentTotal: number;
	tournamentTotal: number;
}) {
	return (
		<aside className="relative overflow-hidden rounded-[1.75rem] border border-border/80 bg-card/75 p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-6">
			<div className="flex items-center justify-between gap-3">
				<p className="m-0 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
					Marcador en vivo
				</p>
				<span className="inline-flex items-center gap-1.5 rounded-full bg-primary/12 px-2.5 py-1 text-[11px] font-semibold text-primary">
					<span className="relative flex size-1.5">
						<span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
						<span className="relative inline-flex size-1.5 rounded-full bg-primary" />
					</span>
					{liveTotal} en juego
				</span>
			</div>

			<div className="mt-4 space-y-2">
				{liveMatches.length > 0 ? (
					liveMatches.slice(0, 3).map((m) => (
						<Link
							key={m.id}
							to="/matches/$matchId"
							params={{ matchId: m.id }}
							className="flex items-center justify-between gap-3 rounded-2xl bg-background/60 px-3.5 py-3 no-underline transition-colors hover:bg-accent"
						>
							<span className="min-w-0 text-sm font-medium text-foreground">
								<span className="block truncate">
									{m.homeTeam?.name ?? "Por definir"}
								</span>
								<span className="block truncate text-muted-foreground">
									{m.awayTeam?.name ?? "Por definir"}
								</span>
							</span>
							<span className="shrink-0 text-lg font-black text-foreground tabular-nums">
								{m.homeScore} : {m.awayScore}
							</span>
						</Link>
					))
				) : (
					<p className="m-0 rounded-2xl bg-background/60 px-4 py-6 text-center text-sm text-muted-foreground">
						No hay partidos en juego ahora mismo.
					</p>
				)}
			</div>

			<div className="mt-5 grid grid-cols-2 gap-3 border-t border-border/70 pt-4">
				<Stat value={tournamentTotal} label="torneos" />
				<Stat value={recentTotal} label="partidos jugados" />
			</div>
		</aside>
	);
}

function Stat({ value, label }: { value: number; label: string }) {
	return (
		<div>
			<p className="m-0 text-2xl font-black tracking-tight text-foreground tabular-nums">
				<CountUp to={value} duration={1} />
			</p>
			<p className="m-0 text-xs font-medium text-muted-foreground">{label}</p>
		</div>
	);
}

function UserCta() {
	return (
		<>
			<p className="m-0 text-sm font-semibold tracking-wider text-muted-foreground uppercase">
				Organizás un torneo
			</p>
			<p className="mx-auto mt-2 max-w-xl text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
				Creá la competencia, cargá el fixture y dejanos el marcador en vivo.
			</p>
			<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
				<Link
					to="/auth/register"
					className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
				>
					Crear cuenta
					<ArrowRight {...DECORATIVE} className="size-4" />
				</Link>
				<Link
					to="/about"
					className="inline-flex h-10 items-center gap-2 rounded-full border border-border px-5 text-sm font-semibold text-foreground no-underline transition-colors hover:bg-accent"
				>
					<Users {...DECORATIVE} className="size-4" />
					Cómo funciona
				</Link>
			</div>
		</>
	);
}
