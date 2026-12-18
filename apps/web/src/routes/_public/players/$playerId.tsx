import {
	type MatchDetail,
	type MatchWithTeams,
	type Player,
	queryKeys,
	type TournamentRoster,
	unwrap,
} from "@sports/api-client";
import {
	Badge,
	CalendarClock,
	Card,
	DECORATIVE,
	EmptyState,
	MATCH_STATUS_LABELS,
	type MatchStatus,
	matchStatusBadgeVariant,
	Swords,
	UserRound,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MatchTimeline } from "../../../components/live-ui";
import { api } from "../../../lib/api";
import { formatDay, formatTime } from "../../../lib/fixture-date";

// Claves del dominio players para la historia del jugador: cuelgan de
// players.all() para que la invalidación jerárquica las alcance (mismo
// criterio que editionRostersKey en la página de edición).
const playerRostersKey = (playerId: string) =>
	[...queryKeys.players.all(), "rosters", playerId] as const;
const playerMatchesKey = (playerId: string) =>
	[...queryKeys.players.all(), "matches", playerId] as const;

// La historia entra completa en una ventana: planteles del jugador y sus
// partidos con eventos (2 round trips cada lectura, ADR 008).
const PLAYER_MATCH_LIMIT = 100;

interface PlayerRosterItem {
	roster: TournamentRoster;
	team: { id: string; name: string };
	edition: { id: string; name: string };
}

type PlayerMatch = MatchWithTeams & {
	sportId: string;
	events: MatchDetail["events"];
};

export const Route = createFileRoute("/_public/players/$playerId")({
	loader: async ({ context, params }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const player = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.players.detail(params.playerId),
			queryFn: () => unwrap(api.players({ id: params.playerId }).get()),
		});
		await Promise.all([
			qc.query({
				staleTime: "static",
				queryKey: playerRostersKey(params.playerId),
				queryFn: () =>
					unwrap(api.players({ id: params.playerId }).rosters.get()),
			}),
			qc.query({
				staleTime: "static",
				queryKey: playerMatchesKey(params.playerId),
				queryFn: () =>
					unwrap(
						api
							.players({ id: params.playerId })
							.matches.get({ query: { limit: PLAYER_MATCH_LIMIT } }),
					),
			}),
		]);
		// Los eventos se nombran con el catálogo del deporte: se precarga con
		// la misma clave que lee la página para no mostrar códigos crudos.
		const matchesEnvelope = qc.getQueryData(
			playerMatchesKey(params.playerId),
		) as { items: Array<{ sportId: string }> } | undefined;
		const sportIds = Array.from(
			new Set(
				(matchesEnvelope?.items ?? [])
					.map((m) => m.sportId)
					.filter((id) => id !== ""),
			),
		);
		await Promise.all(
			sportIds.map((sportId) =>
				qc.query({
					staleTime: "static",
					queryKey: queryKeys.sports.eventTypes(sportId),
					queryFn: () =>
						unwrap(
							api.sports({ id: sportId })["event-types"].get({ query: {} }),
						),
				}),
			),
		);
		return player;
	},
	head: ({ loaderData }) => {
		const p = loaderData as
			| { firstName?: string; lastName?: string }
			| undefined;
		const name = [p?.firstName, p?.lastName].filter(Boolean).join(" ");
		return {
			meta: [
				{ title: `${name || "Jugador"} — Sports Platform` },
				{
					name: "description",
					content: "Ficha del jugador: equipos e incidencias en los partidos.",
				},
			],
		};
	},
	component: PlayerDetailPage,
});

function PlayerDetailPage() {
	const { playerId } = Route.useParams();
	const { data } = useSuspenseQuery({
		queryKey: queryKeys.players.detail(playerId),
		queryFn: () => unwrap(api.players({ id: playerId }).get()),
	});
	// La cédula y el nacimiento solo llegan a staff (ADR 013): la ficha
	// pública únicamente muestra el nombre, nunca la identidad sensible.
	const p = data as Player;

	const { data: rostersData } = useSuspenseQuery({
		queryKey: playerRostersKey(playerId),
		queryFn: () => unwrap(api.players({ id: playerId }).rosters.get()),
	});
	const rostersEnvelope = rostersData as {
		items: PlayerRosterItem[];
		total: number;
	};
	const rosters = rostersEnvelope.items;

	const { data: matchesData } = useSuspenseQuery({
		queryKey: playerMatchesKey(playerId),
		queryFn: () =>
			unwrap(
				api
					.players({ id: playerId })
					.matches.get({ query: { limit: PLAYER_MATCH_LIMIT } }),
			),
	});
	const matchesEnvelope = matchesData as {
		items: PlayerMatch[];
		total: number;
	};
	const matches = matchesEnvelope.items;

	// Los eventos se nombran con el catálogo del deporte de cada partido
	// ("goal" → "Gol"): un deporte por consulta, cacheado por sportId.
	const sportIds = Array.from(
		new Set(matches.map((m) => m.sportId).filter((id) => id !== "")),
	);
	const eventTypeQueries = useQueries({
		queries: sportIds.map((sportId) => ({
			queryKey: queryKeys.sports.eventTypes(sportId),
			queryFn: () =>
				unwrap(api.sports({ id: sportId })["event-types"].get({ query: {} })),
			staleTime: "static" as const,
		})),
	});
	const labelsBySport = new Map<string, Record<string, string>>();
	for (const [index, query] of eventTypeQueries.entries()) {
		const envelope = query.data as
			| { items: Array<{ code: string; name: string }> }
			| undefined;
		const labels: Record<string, string> = {};
		for (const eventType of envelope?.items ?? []) {
			labels[eventType.code] = eventType.name;
		}
		labelsBySport.set(sportIds[index], labels);
	}

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-6">
			<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
				{p.firstName} {p.lastName}
			</h1>

			<div>
				<h2 className="text-lg font-semibold tracking-tight mb-3">Planteles</h2>
				{rosters.length === 0 ? (
					<EmptyState
						icon={UserRound}
						title="Sin planteles"
						description="El jugador no está inscrito en ningún plantel de una edición."
					/>
				) : (
					<div className="grid gap-3 sm:grid-cols-2">
						{rosters.map(({ roster: r, team, edition }) => (
							<Card key={r.id} className="p-4">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<Link
										to="/teams/$teamId"
										params={{ teamId: team.id }}
										search={{ editionId: edition.id }}
										className="text-base font-bold no-underline hover:underline"
									>
										{team.name}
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
								<Link
									to="/editions/$editionId"
									params={{ editionId: edition.id }}
									className="mt-1 inline-block text-sm text-muted-foreground no-underline hover:underline"
								>
									{edition.name}
								</Link>
							</Card>
						))}
					</div>
				)}
			</div>

			<div>
				<h2 className="text-lg font-semibold tracking-tight mb-3">
					Partidos con eventos
				</h2>
				{matches.length === 0 ? (
					<EmptyState
						icon={Swords}
						title="Sin partidos con eventos"
						description="Los partidos donde el jugador registre eventos aparecen aquí."
					/>
				) : (
					<div className="space-y-3">
						{matches.map((match) => (
							<PlayerMatchCard
								key={match.id}
								match={match}
								labels={labelsBySport.get(match.sportId)}
							/>
						))}
					</div>
				)}
			</div>
		</div>
	);
}

function PlayerMatchCard({
	match,
	labels,
}: {
	match: PlayerMatch;
	labels?: Record<string, string>;
}) {
	const status = match.status as MatchStatus;
	const showScore = status !== "scheduled" && status !== "cancelled";
	const teams = [
		...(match.homeTeam ? [match.homeTeam] : []),
		...(match.awayTeam ? [match.awayTeam] : []),
	];

	return (
		<Card className="p-4">
			<Link
				to="/matches/$matchId"
				params={{ matchId: match.id }}
				className="no-underline"
			>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<span
						className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground"
						suppressHydrationWarning
					>
						<CalendarClock {...DECORATIVE} className="size-3.5 shrink-0" />
						{match.scheduledAt
							? `${formatDay(match.scheduledAt)} · ${formatTime(match.scheduledAt)}`
							: "Sin programar"}
					</span>
					<Badge variant={matchStatusBadgeVariant(status)} className="gap-1">
						{MATCH_STATUS_LABELS[status]}
					</Badge>
				</div>
				<div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
					<span className="truncate text-sm font-bold">
						{match.homeTeam?.name ?? "Por definir"}
					</span>
					<span className="text-lg font-semibold tabular-nums text-foreground">
						{showScore ? `${match.homeScore} : ${match.awayScore}` : "vs"}
					</span>
					<span className="truncate text-right text-sm font-bold">
						{match.awayTeam?.name ?? "Por definir"}
					</span>
				</div>
			</Link>
			<div className="mt-3">
				<MatchTimeline events={match.events} teams={teams} labels={labels} />
			</div>
		</Card>
	);
}
