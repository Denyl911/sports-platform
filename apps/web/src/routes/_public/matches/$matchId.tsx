import { type MatchDetail, queryKeys, unwrap } from "@sports/api-client";
import { useGroupLive, useMatchLive } from "@sports/api-client/live";
import {
	Card,
	CardHeader,
	CardTitle,
	Clock,
	DECORATIVE,
	EmptyState,
	MATCH_STATUS_LABELS,
	StandingsTable,
	VenuePill,
} from "@sports/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as React from "react";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import {
	AnimatedScore,
	LiveBadge,
	MatchTimeline,
} from "../../../components/live-ui";
import { api, getStoredAccessToken } from "../../../lib/api";
import { formatDay, formatTime } from "../../../lib/fixture-date";

export const Route = createFileRoute("/_public/matches/$matchId")({
	loader: async ({ context, params }) => {
		const qc = (
			context as { queryClient: import("@tanstack/react-query").QueryClient }
		).queryClient;
		const match = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.matches.detail(params.matchId),
			queryFn: () => unwrap(api.matches({ id: params.matchId }).get()),
		});
		return match;
	},
	// Título con los nombres reales: Fase 1.1 puso los equipos en el contrato.
	head: ({ loaderData }) => {
		const m = loaderData as MatchDetail | undefined;
		const home = m?.homeTeam?.name ?? "Por definir";
		const away = m?.awayTeam?.name ?? "Por definir";
		return {
			meta: [
				{ title: `${home} vs ${away} — Sports Platform` },
				{
					name: "description",
					content:
						"Marcador en vivo, eventos y tabla del partido en Sports Platform.",
				},
			],
		};
	},
	component: MatchDetailPage,
});

function MatchDetailPage() {
	const { matchId } = Route.useParams();
	const { data: matchData } = useSuspenseQuery({
		queryKey: queryKeys.matches.detail(matchId),
		queryFn: () => unwrap(api.matches({ id: matchId }).get()),
	});
	const match = matchData as MatchDetail;

	// Un solo socket por página; `updateCache` actualiza el marcador en cache
	// y las tablas revalidan solas (standingKeys invalidadas por el hook).
	const live = useMatchLive(matchId, {
		getToken: getStoredAccessToken,
		updateCache: true,
	});
	useGroupLive(match.groupId ?? "", {
		enabled: !!match.groupId,
		getToken: getStoredAccessToken,
		updateCache: true,
	});

	const teams = React.useMemo(
		() =>
			[
				...(match.homeTeam ? [match.homeTeam] : []),
				...(match.awayTeam ? [match.awayTeam] : []),
			].map(({ id, name }) => ({ id, name })),
		[match.homeTeam, match.awayTeam],
	);
	const tournamentQuery = match.tournament
		? `?tournamentId=${match.tournament.id}`
		: "";
	const chain = [
		...(match.tournament
			? [
					{
						label: match.tournament.name,
						to: `/tournaments/${match.tournament.id}`,
					},
				]
			: []),
		...(match.edition
			? [
					{
						label: match.edition.name,
						to: `/editions/${match.edition.id}${tournamentQuery}`,
					},
				]
			: []),
		...(match.stage
			? [
					{
						label: match.stage.name,
						to: `/stages/${match.stage.id}${tournamentQuery}`,
					},
				]
			: []),
		{ label: "Partido" },
	];

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-6">
			<AdminBreadcrumbs pieces={chain} />
			{/* El hero muestra los equipos como texto; el h1 de la página es este. */}
			<h1 className="sr-only">
				{match.homeTeam?.name ?? "Por definir"} vs{" "}
				{match.awayTeam?.name ?? "Por definir"}
			</h1>
			<div
				className={`grid gap-6 ${
					match.groupId
						? "lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start"
						: ""
				}`}
			>
				<div className="min-w-0 space-y-6">
					{/* Hero en vivo: equipos, marcador que late al anotar, insignia honesta. */}
					<Card className="relative overflow-hidden p-5 sm:p-6">
						<div className="mb-3 flex items-center justify-between gap-3">
							<span className="text-xs font-medium text-muted-foreground">
								{match.groupId ? "Fase de grupos" : "Partido"}
							</span>
							<LiveBadge status={live.status} matchStatus={match.status} />
						</div>
						<div className="flex items-center justify-between gap-4">
							<HeroTeam name={match.homeTeam?.name} />
							<div className="flex flex-col items-center gap-2">
								{match.status === "scheduled" ||
								match.status === "cancelled" ? (
									<span className="text-2xl font-semibold text-muted-foreground">
										vs
									</span>
								) : (
									<AnimatedScore
										homeScore={match.homeScore ?? 0}
										awayScore={match.awayScore ?? 0}
									/>
								)}
								<span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
									<Clock {...DECORATIVE} className="size-3.5 shrink-0" />
									{MATCH_STATUS_LABELS[match.status]} · minuto{" "}
									{match.events.at(-1)?.minuteOrSecond != null
										? `${match.events.at(-1)!.minuteOrSecond}'`
										: "—"}
								</span>
								<span className="text-xs font-bold text-muted-foreground">
									{match.scheduledAt
										? `${formatDay(match.scheduledAt)} · ${formatTime(match.scheduledAt)}`
										: "Sin fecha programada"}
								</span>
							</div>
							<HeroTeam name={match.awayTeam?.name} />
						</div>
					</Card>
					{match.venue && (
						<Link
							to="/venues/$venueId"
							params={{ venueId: match.venue.id }}
							className="no-underline"
						>
							<VenuePill
								name={match.venue.name}
								address={match.venue.address}
							/>
						</Link>
					)}

					<Card className="p-4">
						<CardHeader className="p-0 pb-3">
							<CardTitle className="text-base">Cronología</CardTitle>
						</CardHeader>
						{match.events.length === 0 ? (
							<EmptyState
								icon={Clock}
								title="Sin eventos todavía"
								description="Cada gol, tarjeta o cambio que se registre aparece aquí al momento."
							/>
						) : (
							<MatchTimeline events={match.events} teams={teams} />
						)}
					</Card>
				</div>
				<aside className="space-y-4 lg:sticky lg:top-24">
					{match.groupId && <GroupStandingsInline groupId={match.groupId} />}
				</aside>
			</div>
		</div>
	);
}

function HeroTeam({ name }: { name?: string | null }) {
	return (
		<div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
			<div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-accent text-sm font-semibold sm:h-14 sm:w-14">
				{(name ?? "?").slice(0, 2).toUpperCase()}
			</div>
			<span className="truncate text-sm font-bold text-foreground sm:text-base">
				{name ?? "Por definir"}
			</span>
		</div>
	);
}

function GroupStandingsInline({ groupId }: { groupId: string }) {
	const { data } = useSuspenseQuery({
		queryKey: queryKeys.standings.byGroup(groupId),
		queryFn: () => unwrap(api.groups({ groupId }).standings.get()),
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
	return <StandingsTable rows={rows} caption="Posiciones del grupo" />;
}
