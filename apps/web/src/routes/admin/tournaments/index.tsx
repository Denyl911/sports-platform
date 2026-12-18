import { getApiErrorMessage } from "@sports/api-client";
import {
	useDeleteTournament,
	useSports,
	useTournaments,
} from "@sports/api-client/hooks";
import {
	ArrowRight,
	Button,
	Card,
	DECORATIVE,
	Plus,
	Select,
	Skeleton,
	Trash2,
	toast,
	useConfirm,
} from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AdminListPager } from "../../../components/AdminListPager";
import { AdminPageHeader } from "../../../components/AdminPageHeader";
import { FirstTournamentGuide } from "../../../components/FirstTournamentGuide";
import {
	type AdminListSearch,
	adminListFilters,
} from "../../../lib/admin-list";
import { api } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";

export const Route = createFileRoute("/admin/tournaments/")({
	component: AdminTournamentsPage,
});

function AdminTournamentsPage() {
	const navigate = useNavigate();
	const { hasRole } = useAuth();
	const canAdmin = hasRole("admin", "super_admin");
	const search = Route.useSearch() as AdminListSearch;
	const setAdminSearch = (patch: Partial<AdminListSearch>) => {
		navigate({
			to: "/admin/tournaments",
			search: { ...search, ...patch },
		});
	};
	const { data: tournamentsData, isPending } = useTournaments(
		api,
		adminListFilters(search),
	);
	const { data: sportsData } = useSports(api);
	const del = useDeleteTournament(api);
	const confirm = useConfirm();

	const envelope = tournamentsData as
		| {
				items: Array<{ id: string; name: string; sportId: string }>;
				total: number;
		  }
		| undefined;
	const tournaments = envelope?.items ?? [];
	const total = envelope?.total ?? 0;
	const sports =
		(
			sportsData as
				| { items: Array<{ id: string; name: string }>; total: number }
				| undefined
		)?.items ?? [];
	const sportNames = new Map(sports.map((sport) => [sport.id, sport.name]));

	const onDelete = async (id: string, name: string) => {
		const ok = await confirm({
			title: "Eliminar torneo",
			description: `Se elimina «${name}» y se pierden sus ediciones. No se puede deshacer.`,
			confirmLabel: "Eliminar",
		});
		if (!ok) return;
		try {
			await del.mutateAsync(id);
			toast.success("Torneo eliminado");
		} catch (err) {
			toast.error("No se pudo eliminar el torneo", getApiErrorMessage(err));
		}
	};

	return (
		<div className="space-y-6">
			<AdminPageHeader
				title="Torneos"
				description="Ediciones, etapas y equipos de cada competencia."
				actions={
					canAdmin && (
						<Button
							icon={Plus}
							onClick={() => void navigate({ to: "/admin/tournaments/new" })}
						>
							Crear torneo
						</Button>
					)
				}
			/>

			<AdminListPager
				search={search}
				total={total}
				itemOne="torneo"
				itemMany="torneos"
				hasOrder={false}
				extra={
					<span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
						Ordenar
						<Select
							aria-label="Ordenar los torneos"
							value={search.sort ?? ""}
							onChange={(e) =>
								setAdminSearch({
									sort: e.target.value === "name" ? "name" : undefined,
									order: e.target.value === "name" ? "asc" : undefined,
									page: undefined,
								})
							}
							className="w-40"
						>
							<option value="">Más recientes</option>
							<option value="name">Nombre A → Z</option>
						</Select>
					</span>
				}
				onPage={(p) => setAdminSearch({ page: p })}
				onOrder={(o) => setAdminSearch({ order: o, page: undefined })}
				onQuery={(qq) => setAdminSearch({ q: qq, page: undefined })}
			/>

			{isPending ? (
				<div className="space-y-2">
					<Skeleton className="h-14 rounded-lg" />
					<Skeleton className="h-14 rounded-lg" />
					<Skeleton className="h-14 rounded-lg" />
				</div>
			) : total === 0 ? (
				<FirstTournamentGuide cta={false} />
			) : tournaments.length === 0 ? (
				<p className="m-0 rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
					No hay torneos en esta página.
				</p>
			) : (
				<Card className="overflow-hidden p-0">
					<div className="divide-y divide-border/60">
						{tournaments.map((t) => (
							<div key={t.id} className="group flex items-center gap-1 px-2">
								<Link
									to="/admin/tournaments/$tournamentId"
									params={{ tournamentId: t.id }}
									className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-3 no-underline hover:bg-accent/40"
								>
									<span className="min-w-0 flex-1">
										<span className="block truncate text-sm font-medium text-foreground">
											{t.name}
										</span>
										<span className="block truncate text-xs text-muted-foreground">
											{sportNames.get(t.sportId) ?? t.sportId}
										</span>
									</span>
									<ArrowRight
										{...DECORATIVE}
										className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
									/>
								</Link>
								{canAdmin && (
									<Button
										variant="ghost"
										size="icon-sm"
										icon={Trash2}
										aria-label={`Eliminar ${t.name}`}
										title="Eliminar"
										className="shrink-0 text-muted-foreground hover:text-destructive"
										onClick={() => onDelete(t.id, t.name)}
									/>
								)}
							</div>
						))}
					</div>
				</Card>
			)}
		</div>
	);
}
