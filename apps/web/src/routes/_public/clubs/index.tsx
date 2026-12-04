import { queryKeys, unwrap } from "@sports/api-client";
import {
	ArrowRight,
	BlurText,
	Building2,
	Card,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EmptyState,
	LogoLoop,
} from "@sports/ui";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { TournamentField } from "../../../components/TournamentField";
import { api } from "../../../lib/api";
import { normalizeFilterText } from "../../../lib/public-list";
import {
	loadPublicTournaments,
	type PublicTournamentOption,
	pickTournamentId,
} from "../../../lib/public-tournament";

export interface ClubsSearch {
	tournamentId?: string;
}

function readSearch(raw: Record<string, unknown>): ClubsSearch {
	return { tournamentId: normalizeFilterText(raw.tournamentId) };
}

export const Route = createFileRoute("/_public/clubs/")({
	validateSearch: (
		search: Record<string, unknown>,
	): { tournamentId?: string } => ({
		tournamentId: normalizeFilterText(search.tournamentId),
	}),
	loaderDeps: ({ search }) => readSearch(search as Record<string, unknown>),
	loader: async ({ context, deps }) => {
		const qc = (
			context as { queryClient: import("@tanstack/react-query").QueryClient }
		).queryClient;
		const tournaments = await loadPublicTournaments(qc);
		const tournamentId = pickTournamentId(deps.tournamentId, tournaments);
		if (!tournamentId) return;
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.clubs.list(tournamentId),
			queryFn: () =>
				unwrap(api.tournaments({ tournamentId }).clubs.get({ query: {} })),
		});
	},
	head: () => ({
		meta: [{ title: "Clubes — Sports Platform" }],
	}),
	component: ClubsPage,
});

function ClubsPage() {
	const navigate = useNavigate();
	const search = readSearch(Route.useSearch() as Record<string, unknown>);
	const { data: tournamentsData } = useSuspenseQuery({
		queryKey: queryKeys.tournaments.list(),
		queryFn: () => unwrap(api.tournaments.get({ query: {} })),
	});
	const tournaments = (tournamentsData as { items: PublicTournamentOption[] })
		.items;
	const tournamentId = pickTournamentId(search.tournamentId, tournaments);
	const { data } = useQuery({
		queryKey: queryKeys.clubs.list(tournamentId),
		queryFn: () =>
			unwrap(api.tournaments({ tournamentId }).clubs.get({ query: {} })),
		enabled: !!tournamentId,
	});
	const clubs =
		(
			data as
				| {
						items: Array<{
							id: string;
							name: string;
							logoUrl?: string | null;
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];

	return (
		<div className="demo-page space-y-4">
			<BlurText
				tag="h1"
				text="Clubes"
				className="demo-title"
				animateBy="words"
			/>
			<TournamentField
				id="clubs-tournament"
				tournaments={tournaments}
				value={tournamentId}
				onChange={(value) =>
					navigate({ to: "/clubs", search: { tournamentId: value } })
				}
				className="w-64"
			/>
			{clubs.length > 0 && (
				<div className="py-1">
					<LogoLoop
						logos={clubs.map((c) => ({
							node: (
								<span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-sm font-semibold text-foreground">
									{c.logoUrl ? (
										<img
											src={c.logoUrl}
											alt=""
											className="size-5 rounded-full object-cover"
										/>
									) : (
										<span className="grid size-5 place-items-center rounded-full bg-primary/15 text-[10px] font-black text-primary">
											{c.name.slice(0, 2).toUpperCase()}
										</span>
									)}
									{c.name}
								</span>
							),
							title: c.name,
							href: `/clubs/${c.id}`,
						}))}
						logoHeight={32}
						gap={12}
						speed={28}
						pauseOnHover
						fadeOut
						fadeOutColor="var(--background)"
						ariaLabel="Clubes del catálogo"
					/>
				</div>
			)}
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{clubs.map((c) => (
					<Link
						key={c.id}
						to="/clubs/$clubId"
						params={{ clubId: c.id }}
						className="no-underline"
					>
						<Card className="p-4 hover:border-primary">
							<CardHeader className="p-0">
								<div className="flex items-center gap-3">
									{c.logoUrl ? (
										<img
											src={c.logoUrl}
											alt={`Escudo de ${c.name}`}
											className="h-10 w-10 rounded-full object-cover"
										/>
									) : (
										<span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-base font-black text-foreground">
											{c.name.charAt(0).toUpperCase()}
										</span>
									)}
									<CardTitle className="text-base">{c.name}</CardTitle>
									<ArrowRight
										{...DECORATIVE}
										className="ml-auto size-4 shrink-0 text-muted-foreground"
									/>
								</div>
							</CardHeader>
						</Card>
					</Link>
				))}
			</div>
			{clubs.length === 0 && (
				<EmptyState
					icon={Building2}
					title="No hay clubes"
					description="Aún no se publica ningún club."
				/>
			)}
		</div>
	);
}
