import { type MatchWithTeams, queryKeys, unwrap } from "@sports/api-client";
import {
	useMatches,
	useMyMemberships,
	useTournaments,
	useUsers,
} from "@sports/api-client/hooks";
import {
	ArrowRight,
	Button,
	DECORATIVE,
	EmptyState,
	Layers,
	MATCH_STATUS_LABELS,
	Radio,
	Swords,
	Trophy,
	Users,
} from "@sports/ui";
import { useQueries } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AdminNextStep } from "../../components/AdminNextStep";
import { AdminPageHeader } from "../../components/AdminPageHeader";
import { useActiveTournament } from "../../components/admin-tournament";
import { SectionHeader } from "../../components/SectionHeader";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatDay, formatTime } from "../../lib/fixture-date";

export const Route = createFileRoute("/admin/")({
	component: AdminDashboard,
});

function AdminDashboard() {
	const { user, hasRole } = useAuth();
	const isAdmin = hasRole("admin", "super_admin");
	const isStaff = !isAdmin && hasRole("referee", "statistician");
	const { data: tournamentsData } = useTournaments(api);
	const { data: liveData } = useMatches(api, { status: "in_progress" });
	const { data: usersData } = useUsers(api, undefined, { enabled: isAdmin });

	const tournamentsTotal =
		(tournamentsData as { total: number } | undefined)?.total ?? 0;
	const usersTotal = (usersData as { total: number } | undefined)?.total;
	const live = liveData as
		| { items?: MatchWithTeams[]; total: number }
		| undefined;

	const meta = [
		`${tournamentsTotal} ${tournamentsTotal === 1 ? "torneo" : "torneos"}`,
		isAdmin && usersTotal != null ? `${usersTotal} usuarios` : null,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<div className="space-y-6">
			<AdminPageHeader
				kicker={isStaff ? "Tu trabajo del día" : meta}
				title={isStaff ? "Tus partidos" : "Panel"}
				description={
					isStaff
						? "Los torneos en los que tenés un rol y sus partidos."
						: "El estado de la competencia y el próximo paso."
				}
			/>

			{isStaff ? (
				user && <MyMatches userId={user.id} />
			) : (
				<>
					<NextStep />
					<LiveMatches items={live?.items ?? []} total={live?.total ?? 0} />
				</>
			)}
		</div>
	);
}

/** El próximo paso, calculado con el contexto que el shell ya tiene. */
function NextStep() {
	const navigate = useNavigate();
	const { activeTournament, activeStage } = useActiveTournament();

	if (!activeTournament) {
		return (
			<AdminNextStep
				icon={Trophy}
				title="Creá tu primer torneo"
				description="Deporte, torneo, edición y primera etapa en un solo flujo."
				action={
					<Button
						onClick={() => void navigate({ to: "/admin/tournaments/new" })}
					>
						Crear torneo
					</Button>
				}
			/>
		);
	}

	if (!activeStage) {
		return (
			<AdminNextStep
				icon={Layers}
				title={`Armá la estructura de ${activeTournament.name}`}
				description="Creá una edición y su primera etapa para empezar a jugar."
				action={
					<Button
						variant="outline"
						onClick={() =>
							void navigate({
								to: "/admin/tournaments/$tournamentId",
								params: { tournamentId: activeTournament.id },
							})
						}
					>
						Abrir ficha
					</Button>
				}
			/>
		);
	}

	return (
		<AdminNextStep
			icon={Users}
			title={`Trabajá en ${activeStage.name}`}
			description="Inscribí equipos, armá grupos y generá el fixture."
			action={
				<Button
					variant="outline"
					onClick={() =>
						void navigate({
							to: "/admin/stages/$stageId",
							params: { stageId: activeStage.id },
							search: {
								editionId: activeStage.editionId,
								tournamentId: activeTournament.id,
							},
						})
					}
				>
					Abrir etapa
				</Button>
			}
		/>
	);
}

/** Los partidos en curso, como filas de marcador. */
function LiveMatches({
	items,
	total,
}: {
	items: MatchWithTeams[];
	total: number;
}) {
	return (
		<section>
			<SectionHeader
				icon={Radio}
				title="En vivo"
				subtitle={
					total === 0
						? "Sin partidos en curso."
						: `${total} ${total === 1 ? "partido" : "partidos"} en curso`
				}
			/>
			{items.length > 0 && (
				<div className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
					{items.slice(0, 5).map((match) => (
						<Link
							key={match.id}
							to="/admin/matches/$matchId"
							params={{ matchId: match.id }}
							className="flex items-center gap-3 px-4 py-3 no-underline transition-colors hover:bg-accent/40"
						>
							<span className="min-w-0 flex-1">
								<span className="block truncate text-sm font-medium text-foreground">
									{match.homeTeam?.name ?? "Por definir"}{" "}
									<span className="text-muted-foreground">vs</span>{" "}
									{match.awayTeam?.name ?? "Por definir"}
								</span>
								<span className="block truncate text-xs text-muted-foreground">
									{MATCH_STATUS_LABELS[match.status] ?? match.status}
									{match.venue ? ` · ${match.venue.name}` : ""}
									{match.scheduledAt
										? ` · ${formatDay(match.scheduledAt)} ${formatTime(match.scheduledAt)}`
										: ""}
								</span>
							</span>
							<span className="shrink-0 font-mono text-sm font-medium text-foreground tabular-nums">
								{match.homeScore}–{match.awayScore}
							</span>
						</Link>
					))}
				</div>
			)}
		</section>
	);
}

function MyMatches({ userId }: { userId: string }) {
	const { data } = useMyMemberships(api, userId);
	const memberships =
		(
			data as
				| {
						items: Array<{
							membership: { role: string };
							tournament: { id: string; name: string };
						}>;
				  }
				| undefined
		)?.items ?? [];
	const tournaments = memberships.slice(0, 3).map((item) => item.tournament);
	const queries = useQueries({
		queries: tournaments.map((tournament) => ({
			queryKey: queryKeys.matches.list({
				tournamentId: tournament.id,
				limit: 6,
			}),
			queryFn: () =>
				unwrap(
					api.matches.get({
						query: { tournamentId: tournament.id, limit: 6 },
					}),
				),
		})),
	});

	const matches = queries.flatMap((query, index) => {
		const tournament = tournaments[index];
		const items =
			(query.data as { items?: MatchWithTeams[] } | undefined)?.items ?? [];
		return items.map((match) => ({
			...match,
			tournamentName: tournament?.name ?? "Torneo",
		}));
	});

	return (
		<section>
			{matches.length === 0 ? (
				<EmptyState
					icon={Swords}
					title="Sin partidos asignados"
					description="Cuando te sumen a un torneo con partidos, aparecen aquí."
				/>
			) : (
				<div className="grid gap-3 sm:grid-cols-2">
					{matches.slice(0, 6).map((match) => (
						<Link
							key={match.id}
							to="/admin/matches/$matchId"
							params={{ matchId: match.id }}
							className="no-underline"
						>
							<div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40">
								<div className="min-w-0">
									<p className="m-0 text-xs font-medium text-muted-foreground">
										{match.tournamentName}
									</p>
									<p className="m-0 truncate text-sm font-medium text-foreground">
										{match.homeTeam?.name ?? "Por definir"} vs{" "}
										{match.awayTeam?.name ?? "Por definir"}
									</p>
									<p className="m-0 text-xs text-muted-foreground">
										{MATCH_STATUS_LABELS[match.status] ?? match.status}
										{match.scheduledAt
											? ` · ${formatDay(match.scheduledAt)} ${formatTime(match.scheduledAt)}`
											: ""}
									</p>
								</div>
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
	);
}
