import { type Club, queryKeys, type Team, unwrap } from "@sports/api-client";
import {
	ArrowRight,
	Badge,
	BlurText,
	Building2,
	Card,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EmptyState,
	GlideSelect,
	Input,
	Search,
	Users,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { TournamentField } from "../../../components/TournamentField";
import { api } from "../../../lib/api";
import { normalizeFilterText } from "../../../lib/public-list";
import {
	loadPublicTournaments,
	type PublicTournamentOption,
	pickTournamentId,
} from "../../../lib/public-tournament";

export interface TeamsSearch {
	clubId?: string;
	category?: string;
	tournamentId?: string;
}

/** Los search params se leen por cast y se sanitizan acá (idiom del repo,
 * docs/decided.md): un filtro inválido en la URL se ignora, no rompe. */
function readSearch(raw: Record<string, unknown>): TeamsSearch {
	return {
		clubId: normalizeFilterText(raw.clubId),
		category: normalizeFilterText(raw.category),
		tournamentId: normalizeFilterText(raw.tournamentId),
	};
}

function queryFilters(search: TeamsSearch) {
	return {
		...(search.clubId ? { clubId: search.clubId } : {}),
		...(search.category ? { category: search.category } : {}),
	};
}

export const Route = createFileRoute("/_public/teams/")({
	validateSearch: (
		search: Record<string, unknown>,
	): { clubId?: string; category?: string; tournamentId?: string } => ({
		clubId: normalizeFilterText(search.clubId),
		category: normalizeFilterText(search.category),
		tournamentId: normalizeFilterText(search.tournamentId),
	}),
	loaderDeps: ({ search }) => readSearch(search as Record<string, unknown>),
	loader: async ({ context, deps }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const tournaments = await loadPublicTournaments(qc);
		const tournamentId = pickTournamentId(deps.tournamentId, tournaments);
		if (!tournamentId) return;
		const filters = queryFilters(deps);
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.teams.list(tournamentId, filters),
			queryFn: () =>
				unwrap(api.tournaments({ tournamentId }).teams.get({ query: filters })),
		});
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.clubs.list(tournamentId),
			queryFn: () =>
				unwrap(api.tournaments({ tournamentId }).clubs.get({ query: {} })),
		});
	},
	head: () => ({
		meta: [{ title: "Equipos — Sports Platform" }],
	}),
	component: TeamsPage,
});

function TeamsPage() {
	const navigate = useNavigate();
	const search = readSearch(Route.useSearch() as Record<string, unknown>);
	const filters = queryFilters(search);

	const { data: tournamentsData } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.list(),
		queryFn: () => unwrap(api.tournaments.get({ query: {} })),
	});
	const tournaments = (tournamentsData as { items: PublicTournamentOption[] })
		.items;
	const tournamentId = pickTournamentId(search.tournamentId, tournaments);
	const { data } = useQuery({
		queryKey: queryKeys.teams.list(tournamentId, filters),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId }).teams.get({ query: filters })),
		enabled: !!tournamentId,
	});
	const { data: clubsData } = useQuery({
		queryKey: queryKeys.clubs.list(tournamentId),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId }).clubs.get({ query: {} })),
		enabled: !!tournamentId,
	});
	// Eden entrega unknown (unwrap sin genérico): la API ya validó la
	// respuesta contra el contrato; acá se nombra con los tipos del esquema.
	const teamsEnvelope = data as { items: Team[]; total: number } | undefined;
	const teams = teamsEnvelope?.items ?? [];
	const clubsEnvelope = clubsData as
		| { items: Club[]; total: number }
		| undefined;
	const clubs = clubsEnvelope?.items ?? [];
	const clubName = new Map(clubs.map((c) => [c.id, c.name]));

	const setFilter = (patch: Partial<TeamsSearch>) => {
		void navigate({ to: "/teams", search: { ...search, ...patch } });
	};

	// La categoría viaja a la URL con debounce: cada tecla no es una
	// navegación. El input sigue a la URL cuando cambia desde afuera (back).
	const [categoryInput, setCategoryInput] = React.useState(
		search.category ?? "",
	);
	React.useEffect(() => {
		setCategoryInput(search.category ?? "");
	}, [search.category]);
	React.useEffect(() => {
		const t = setTimeout(() => {
			const next = categoryInput || undefined;
			if (next !== search.category) setFilter({ category: next });
		}, 300);
		return () => clearTimeout(t);
	}, [categoryInput]);

	return (
		<div className="demo-page space-y-4">
			<BlurText
				tag="h1"
				text="Equipos"
				className="demo-title"
				animateBy="words"
			/>
			<TournamentField
				id="teams-tournament"
				tournaments={tournaments}
				value={tournamentId}
				onChange={(value) =>
					navigate({
						to: "/teams",
						search: { ...search, tournamentId: value },
					})
				}
				className="w-64"
			/>
			<div className="flex flex-wrap items-center gap-3">
				<GlideSelect
					ariaLabel="Filtrar por club"
					placeholder="Todos los clubes"
					showTags={false}
					menuWidth={240}
					options={[
						{ value: "", label: "Todos los clubes" },
						...clubs.map((c) => ({ value: c.id, label: c.name })),
					]}
					value={search.clubId ?? ""}
					onChange={(value) => setFilter({ clubId: value || undefined })}
				/>
				<div className="relative">
					<Search
						{...DECORATIVE}
						className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
					/>
					<Input
						value={categoryInput}
						onChange={(e) => setCategoryInput(e.target.value)}
						placeholder="Categoría (ej. open)"
						aria-label="Filtrar por categoría"
						className="max-w-xs pl-9"
					/>
				</div>
			</div>
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{teams.map((t) => (
					<Link
						key={t.id}
						to="/teams/$teamId"
						params={{ teamId: t.id }}
						className="no-underline"
					>
						<Card className="p-4 hover:border-primary">
							<CardHeader className="flex flex-row items-center justify-between gap-2 p-0">
								<CardTitle className="text-base">{t.name}</CardTitle>
								<ArrowRight
									{...DECORATIVE}
									className="size-4 shrink-0 text-muted-foreground"
								/>
							</CardHeader>
							<div className="mt-2 flex gap-2">
								<Badge variant="outline" className="gap-1.5">
									<Building2 {...DECORATIVE} className="size-3.5" />
									{t.clubId ? (clubName.get(t.clubId) ?? "Club") : "Sin club"}
								</Badge>
								{t.category && <Badge>{t.category}</Badge>}
							</div>
						</Card>
					</Link>
				))}
			</div>
			{teams.length === 0 && (
				<EmptyState
					icon={Users}
					title="No hay equipos con esos filtros"
					description="Prueba con otro club o categoría en los filtros de arriba."
				/>
			)}
		</div>
	);
}
