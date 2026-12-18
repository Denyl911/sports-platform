import { queryKeys, unwrap } from "@sports/api-client";
import { useSports, useTournaments } from "@sports/api-client/hooks";
import {
	ArrowLeft,
	ArrowRight,
	Badge,
	BlurText,
	Button,
	CardContent,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EmptyState,
	Select,
	Skeleton,
	SportIcon,
	SpotlightCard,
	Trophy,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { api } from "../../../lib/api";
import { normalizePage } from "../../../lib/public-list";

// El filtro de deporte y la ventana del pager viajan en la URL (compartibles
// por atrás y por enlace); el normalizador sanea en un solo lugar, sin
// `validateSearch` en la route (docs/decided.md explica el tax).
const PAGE_SIZES = [10, 20, 50];
const DEFAULT_PAGE_SIZE = 20;

interface TournamentsSearch {
	sportId?: string;
	page?: number;
	limit?: number;
}

function normalizeTournamentsSearch(
	search: Record<string, unknown>,
): TournamentsSearch {
	const limit = Number(search.limit);
	return {
		sportId:
			typeof search.sportId === "string" && search.sportId
				? search.sportId
				: undefined,
		page: normalizePage(search.page),
		limit: PAGE_SIZES.includes(limit) ? limit : undefined,
	};
}

export const Route = createFileRoute("/_public/tournaments/")({
	loader: async ({ context, location }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const search = normalizeTournamentsSearch(
			location.search as Record<string, unknown>,
		);
		const limit = search.limit ?? DEFAULT_PAGE_SIZE;
		const offset = ((search.page ?? 1) - 1) * limit;
		await Promise.all([
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.tournaments.list({
					sportId: search.sportId,
					limit,
					offset,
				}),
				queryFn: () =>
					unwrap(
						api.tournaments.get({
							query: { sportId: search.sportId, limit, offset },
						}),
					),
			}),
			qc.query({
				staleTime: "static",
				queryKey: queryKeys.sports.list(),
				queryFn: () => unwrap(api.sports.get({ query: {} })),
			}),
		]);
	},
	head: () => ({
		meta: [
			{ title: "Torneos — Sports Platform" },
			{
				name: "description",
				content: "Todos los torneos de la plataforma, filtrables por deporte.",
			},
		],
	}),
	component: TournamentsPage,
});

function TournamentsPage() {
	const navigate = useNavigate();
	const search = normalizeTournamentsSearch(
		Route.useSearch() as Record<string, unknown>,
	);
	const sportId = search.sportId;
	const limit = search.limit ?? DEFAULT_PAGE_SIZE;
	const page = search.page ?? 1;
	const offset = (page - 1) * limit;

	const setSearch = (patch: Partial<TournamentsSearch>) => {
		navigate({ to: "/tournaments", search: { ...search, ...patch } });
	};

	const { data, isPending, error } = useTournaments(api, {
		sportId,
		limit,
		offset,
	});
	const { data: sportsData } = useSports(api);

	if (isPending)
		return (
			<div className="page-wrap py-8 sm:py-12">
				<Skeleton className="h-32 w-full" />
			</div>
		);
	if (error)
		return (
			<div className="page-wrap py-8 sm:py-12">
				<div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-foreground">
					{String(error)}
				</div>
			</div>
		);

	const envelope = data as
		| {
				items: Array<{
					id: string;
					slug: string;
					name: string;
					sportId: string;
					description?: string | null;
				}>;
				total: number;
		  }
		| undefined;
	const tournaments = envelope?.items ?? [];
	const total = envelope?.total ?? 0;
	const sportsEnvelope = sportsData as
		| { items: Array<{ id: string; name: string }>; total: number }
		| undefined;
	const sports = sportsEnvelope?.items ?? [];
	const sportNames = new Map(sports.map((s) => [s.id, s.name]));
	const totalPages = Math.ceil(total / limit);

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<BlurText
					tag="h1"
					text="Torneos"
					className="text-2xl font-semibold tracking-tight sm:text-3xl"
					animateBy="words"
				/>
				<Badge variant="secondary">{total} total</Badge>
			</div>

			<div className="flex flex-wrap gap-2">
				<Select
					aria-label="Filtrar por deporte"
					value={sportId ?? ""}
					onChange={(e) =>
						setSearch({ sportId: e.target.value || undefined, page: undefined })
					}
					className="max-w-xs"
				>
					<option value="">Todos los deportes</option>
					{sports.map((s) => (
						<option key={s.id} value={s.id}>
							{s.name}
						</option>
					))}
				</Select>
				<Select
					aria-label="Torneos por página"
					value={String(limit)}
					onChange={(e) =>
						setSearch({ limit: Number(e.target.value), page: undefined })
					}
				>
					{PAGE_SIZES.map((size) => (
						<option key={size} value={size}>
							{size} por página
						</option>
					))}
				</Select>
				{sportId && (
					<Button
						variant="ghost"
						onClick={() => setSearch({ sportId: undefined, page: undefined })}
					>
						Limpiar filtro
					</Button>
				)}
			</div>

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{tournaments.map((t) => (
					<Link
						key={t.id}
						to="/t/$slug"
						params={{ slug: t.slug }}
						className="no-underline"
					>
						<SpotlightCard
							className="h-full rounded-[1.25rem] p-4"
							spotlightColor="var(--primary)"
							intensity={0.1}
						>
							<CardHeader className="flex flex-row items-center justify-between gap-2 p-0 pb-2">
								<CardTitle className="text-base">{t.name}</CardTitle>
								<ArrowRight
									{...DECORATIVE}
									className="size-4 shrink-0 text-muted-foreground"
								/>
							</CardHeader>
							<CardContent className="p-0">
								<p className="text-sm text-muted-foreground line-clamp-2">
									{t.description ?? "Sin descripción"}
								</p>
								<div className="mt-3 flex gap-2">
									<Badge variant="outline" className="gap-1.5">
										<SportIcon
											sportId={t.sportId}
											className="size-5 border-0 bg-transparent text-xs"
										/>
										{sportNames.get(t.sportId) ?? "Deporte"}
									</Badge>
								</div>
							</CardContent>
						</SpotlightCard>
					</Link>
				))}
			</div>
			{tournaments.length === 0 && (
				<EmptyState
					icon={Trophy}
					title={
						sportId ? "Sin torneos para este deporte" : "No hay torneos aún"
					}
					description={
						sportId
							? "Probá con otro deporte o limpiá el filtro."
							: "Cuando se publique el primer torneo, aparece en esta lista."
					}
					action={
						sportId ? (
							<Button
								variant="secondary"
								onClick={() =>
									setSearch({ sportId: undefined, page: undefined })
								}
							>
								Limpiar filtro
							</Button>
						) : undefined
					}
				/>
			)}

			<div className="flex items-center justify-between pt-2">
				<Button
					variant="secondary"
					icon={ArrowLeft}
					disabled={page <= 1}
					onClick={() =>
						setSearch({ page: page - 1 > 1 ? page - 1 : undefined })
					}
				>
					Anterior
				</Button>
				<span className="text-sm text-muted-foreground">
					Página {page} de {Math.max(1, totalPages)} — {total} torneos
				</span>
				<Button
					variant="secondary"
					icon={ArrowRight}
					disabled={offset + limit >= total}
					onClick={() => setSearch({ page: page + 1 })}
				>
					Siguiente
				</Button>
			</div>
		</div>
	);
}
