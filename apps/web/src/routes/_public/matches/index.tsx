import { type MatchWithTeams, queryKeys, unwrap } from "@sports/api-client";
import { useMatches, useTournaments } from "@sports/api-client/hooks";
import {
	Badge,
	BlurText,
	DatePicker,
	EmptyState,
	Field,
	MATCH_STATUS_LABELS,
	MatchCard,
	type MatchStatus,
	Pagination,
	Select,
	Swords,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { api } from "../../../lib/api";
import { normalizePage } from "../../../lib/public-list";

const PAGE_SIZE = 20;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const STATUS_KEYS = Object.keys(MATCH_STATUS_LABELS) as MatchStatus[];

export interface MatchesSearch {
	status?: MatchStatus;
	tournamentId?: string;
	from?: string;
	to?: string;
	page?: number;
}

/** Los search params se leen por cast y se sanitizan acá (idiom del repo,
 * docs/decided.md): un filtro inválido en la URL se ignora, no rompe. */
function readSearch(raw: Record<string, unknown>): MatchesSearch {
	const statusRaw = typeof raw.status === "string" ? raw.status : "";
	const tournamentRaw =
		typeof raw.tournamentId === "string" ? raw.tournamentId : "";
	const fromRaw = typeof raw.from === "string" ? raw.from : "";
	const toRaw = typeof raw.to === "string" ? raw.to : "";
	return {
		status: STATUS_KEYS.find((key) => key === statusRaw),
		tournamentId: tournamentRaw || undefined,
		from: DATE_KEY.test(fromRaw) ? fromRaw : undefined,
		to: DATE_KEY.test(toRaw) ? toRaw : undefined,
		page: normalizePage(raw.page),
	};
}

function queryFilters(search: MatchesSearch) {
	return {
		...(search.status ? { status: search.status } : {}),
		...(search.tournamentId ? { tournamentId: search.tournamentId } : {}),
		// El día local del espectador acota el rango UTC de la API.
		...(search.from
			? { from: new Date(`${search.from}T00:00:00`).toISOString() }
			: {}),
		...(search.to
			? { to: new Date(`${search.to}T23:59:59.999`).toISOString() }
			: {}),
		limit: PAGE_SIZE,
		offset: ((search.page ?? 1) - 1) * PAGE_SIZE,
	};
}

export const Route = createFileRoute("/_public/matches/")({
	loaderDeps: ({ search }) => readSearch(search as Record<string, unknown>),
	loader: async ({ context, deps }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const filters = queryFilters(deps);
		await qc.query({
			queryKey: queryKeys.matches.list(filters),
			queryFn: () => unwrap(api.matches.get({ query: filters })),
			staleTime: "static",
		});
	},
	head: () => ({
		meta: [
			{ title: "Partidos — Sports Platform" },
			{
				name: "description",
				content:
					"Fixture de partidos: fecha, hora y sede de cada encuentro, filtrable por torneo, estado y fecha.",
			},
		],
	}),
	component: MatchesPage,
});

function MatchesPage() {
	const navigate = useNavigate();
	const search = readSearch(Route.useSearch() as Record<string, unknown>);
	const { data } = useMatches(api, queryFilters(search));
	const envelope = data as { items: MatchWithTeams[]; total: number };
	const matches = envelope?.items ?? [];
	const total = envelope?.total ?? 0;
	const { data: tournamentsData } = useTournaments(api, { limit: 100 });
	const tournamentsEnvelope = tournamentsData as {
		items: Array<{ id: string; name: string }>;
	};
	const tournaments = tournamentsEnvelope?.items ?? [];
	const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

	const setFilter = (patch: Partial<MatchesSearch>) => {
		void navigate({
			to: "/matches",
			search: { ...search, ...patch, page: undefined },
		});
	};

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<BlurText
					tag="h1"
					text="Partidos"
					className="text-2xl font-semibold tracking-tight sm:text-3xl"
					animateBy="words"
				/>
				<Badge variant="secondary">{total} partidos</Badge>
			</div>
			<div className="flex flex-wrap items-end gap-3">
				<Field label="Estado" htmlFor="match-status" className="min-w-40">
					<Select
						id="match-status"
						value={search.status ?? ""}
						onChange={(e) =>
							setFilter({
								status: (e.target.value || undefined) as
									| MatchStatus
									| undefined,
							})
						}
					>
						<option value="">Todos los estados</option>
						{STATUS_KEYS.map((key) => (
							<option key={key} value={key}>
								{MATCH_STATUS_LABELS[key]}
							</option>
						))}
					</Select>
				</Field>
				<Field label="Torneo" htmlFor="match-tournament" className="min-w-48">
					<Select
						id="match-tournament"
						value={search.tournamentId ?? ""}
						onChange={(e) =>
							setFilter({ tournamentId: e.target.value || undefined })
						}
					>
						<option value="">Todos los torneos</option>
						{tournaments.map((t) => (
							<option key={t.id} value={t.id}>
								{t.name}
							</option>
						))}
					</Select>
				</Field>
				<Field label="Desde" htmlFor="match-from">
					<DatePicker
						id="match-from"
						value={search.from ?? ""}
						onChange={(value) => setFilter({ from: value || undefined })}
						placeholder="Desde"
					/>
				</Field>
				<Field label="Hasta" htmlFor="match-to">
					<DatePicker
						id="match-to"
						value={search.to ?? ""}
						onChange={(value) => setFilter({ to: value || undefined })}
						placeholder="Hasta"
					/>
				</Field>
			</div>
			<div className="grid gap-3 sm:grid-cols-2">
				{matches.map((m) => (
					<Link
						key={m.id}
						to="/matches/$matchId"
						params={{ matchId: m.id }}
						search={
							search.tournamentId
								? { tournamentId: search.tournamentId }
								: undefined
						}
						className="no-underline"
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
							roundLabel={
								m.roundNumber != null ? `Jornada ${m.roundNumber}` : null
							}
						/>
					</Link>
				))}
			</div>
			{matches.length === 0 && (
				<EmptyState
					icon={Swords}
					title="No hay partidos con esos filtros"
					description="Prueba con otro torneo, estado o rango de fechas."
				/>
			)}
			<Pagination
				page={search.page ?? 1}
				pageCount={pageCount}
				total={total}
				itemOne="partido"
				itemMany="partidos"
				onChange={(page) =>
					void navigate({
						to: "/matches",
						search: { ...search, page: page > 1 ? page : undefined },
					})
				}
			/>
		</div>
	);
}
