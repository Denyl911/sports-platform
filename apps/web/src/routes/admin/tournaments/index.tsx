import { getApiErrorMessage } from "@sports/api-client";
import {
	useDeleteTournament,
	useSports,
	useTournaments,
} from "@sports/api-client/hooks";
import {
	ArrowRight,
	Badge,
	Button,
	Card,
	CardTitle,
	DECORATIVE,
	Plus,
	Select,
	Skeleton,
	Trash2,
	toast,
	useConfirm,
} from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { AdminListPager } from "../../../components/AdminListPager";
import { AdminPanel } from "../../../components/admin-ui";
import { CreateTournamentWizard } from "../../../components/CreateTournamentWizard";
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
	const [wizardOpen, setWizardOpen] = React.useState(false);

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
			<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
				Torneos
			</h1>

			{canAdmin && (
				<AdminPanel
					title="Crear torneo"
					description="Deporte, torneo, edición y primera etapa en un solo flujo guiado."
				>
					<Button icon={Plus} onClick={() => setWizardOpen(true)}>
						Crear torneo
					</Button>
				</AdminPanel>
			)}

			<AdminListPager
				search={search}
				total={total}
				itemOne="torneo"
				itemMany="torneos"
				hasOrder={false}
				extra={
					<span className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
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
				<div className="grid gap-3 sm:grid-cols-2">
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
				</div>
			) : tournaments.length === 0 ? (
				<FirstTournamentGuide cta={false} />
			) : (
				<div className="grid gap-3 sm:grid-cols-2">
					{tournaments.map((t) => (
						<Card
							key={t.id}
							className="group flex flex-col justify-between gap-3 p-4"
						>
							<div className="flex items-start justify-between gap-3">
								<div className="min-w-0">
									<CardTitle className="truncate text-base">{t.name}</CardTitle>
									<Badge variant="outline" className="mt-2">
										{sportNames.get(t.sportId) ?? t.sportId}
									</Badge>
								</div>
								{canAdmin && (
									<Button
										variant="destructive"
										size="icon-sm"
										icon={Trash2}
										aria-label="Eliminar"
										title="Eliminar"
										className="shrink-0"
										onClick={() => onDelete(t.id, t.name)}
									/>
								)}
							</div>
							<Link
								to="/admin/tournaments/$tournamentId"
								params={{ tournamentId: t.id }}
								className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-foreground no-underline"
							>
								Ediciones y etapas
								<ArrowRight
									{...DECORATIVE}
									className="size-4 transition-transform group-hover:translate-x-0.5"
								/>
							</Link>
						</Card>
					))}
				</div>
			)}
			{wizardOpen && (
				<CreateTournamentWizard onClose={() => setWizardOpen(false)} />
			)}
		</div>
	);
}
