import { getApiErrorMessage } from "@sports/api-client";
import {
	useCreateTournament,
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
	Field,
	Input,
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
import { useActiveTournament } from "../../../components/admin-tournament";
import { AdminPanel } from "../../../components/admin-ui";
import { FirstTournamentGuide } from "../../../components/FirstTournamentGuide";
import { SportPicker } from "../../../components/SportPicker";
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
	const { setActiveTournamentId } = useActiveTournament();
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
	const create = useCreateTournament(api);
	const del = useDeleteTournament(api);
	const confirm = useConfirm();

	const [name, setName] = React.useState("");
	const [sportId, setSportId] = React.useState("");
	const [nameError, setNameError] = React.useState<string | null>(null);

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

	const onCreate = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!name.trim()) {
			setNameError("El nombre es obligatorio.");
			return;
		}
		try {
			const created = (await create.mutateAsync({ name, sportId })) as
				| { id?: string }
				| undefined;
			setName("");
			setNameError(null);
			toast.success(
				"Torneo creado",
				`«${name.trim()}» está listo; seguí con su edición.`,
			);
			// Crear un torneo abre su workspace: ahí vive el próximo paso
			// (la edición) y el torneo queda activo para el resto del admin.
			if (created?.id) {
				setActiveTournamentId(created.id);
				navigate({
					to: "/admin/tournaments/$tournamentId",
					params: { tournamentId: created.id },
				});
			}
		} catch (err) {
			setNameError(getApiErrorMessage(err));
			toast.error("No se pudo crear el torneo", getApiErrorMessage(err));
		}
	};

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
			<h1 className="demo-title">Torneos</h1>

			{canAdmin && (
				<AdminPanel
					title="Crear torneo"
					description="Un torneo es la competición. Al crearlo se abre su ficha para crear la edición y, dentro, las etapas y los partidos."
				>
					<form onSubmit={onCreate} className="mt-3 space-y-4">
						<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
							<SportPicker value={sportId} onChange={setSportId} />
							<div className="space-y-3">
								<Field label="Nombre" htmlFor="t-name" error={nameError}>
									<Input
										id="t-name"
										value={name}
										onChange={(e) => setName(e.target.value)}
										placeholder="Copa Apertura"
									/>
								</Field>
								<Button
									type="submit"
									icon={Plus}
									className="w-full"
									disabled={create.isPending || !sportId || !name.trim()}
								>
									{create.isPending ? "Creando…" : "Crear torneo"}
								</Button>
								<p className="m-0 text-xs text-muted-foreground">
									Al crearlo se abre su ficha para cargar la edición y, dentro,
									las etapas y los partidos.
								</p>
							</div>
						</div>
					</form>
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
		</div>
	);
}
