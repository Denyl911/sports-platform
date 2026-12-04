import { getApiErrorMessage } from "@sports/api-client";
import {
	useAttachMedia,
	useClubs,
	useCreateTeam,
	useDeleteTeam,
	useTeams,
} from "@sports/api-client/hooks";
import {
	Badge,
	Button,
	Card,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EmptyState,
	Field,
	Input,
	Plus,
	SearchableSelect,
	Select,
	Skeleton,
	Trash2,
	toast,
	Users,
	useConfirm,
} from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { AdminListPager } from "../../../components/AdminListPager";
import { useActiveTournament } from "../../../components/admin-tournament";
import { AdminPanel } from "../../../components/admin-ui";
import CategoryField from "../../../components/CategoryField";
import {
	EntityImageUpload,
	type UploadedImage,
} from "../../../components/EntityImageUpload";
import {
	type AdminListSearch,
	adminListFilters,
} from "../../../lib/admin-list";
import { api } from "../../../lib/api";
import { CATEGORIES } from "../../../lib/categories";

export const Route = createFileRoute("/admin/teams/")({
	component: AdminTeamsPage,
});

function AdminTeamsPage() {
	const navigate = useNavigate();
	const setAdminSearch = (patch: Partial<AdminListSearch>) => {
		navigate({
			to: "/admin/teams",
			search: { ...search, ...patch },
		});
	};
	const search = Route.useSearch() as AdminListSearch;
	// El filtro por club viaja en search params (server-side en el contrato).
	const clubFilter = (
		Route.useSearch() as AdminListSearch & { clubId?: string }
	).clubId;
	const { activeTournamentId: tournamentId, activeTournament } =
		useActiveTournament();
	const { data: teamsData, isPending } = useTeams(
		api,
		tournamentId,
		clubFilter
			? { ...adminListFilters(search, 20), clubId: clubFilter }
			: adminListFilters(search, 20),
		{ enabled: !!tournamentId },
	);
	const { data: clubsData } = useClubs(api, tournamentId);
	const create = useCreateTeam(api);
	const attach = useAttachMedia(api);
	const [crest, setCrest] = React.useState<UploadedImage | null>(null);
	const del = useDeleteTeam(api);
	const confirm = useConfirm();
	const envelope = teamsData as
		| {
				items: Array<{
					id: string;
					name: string;
					clubId: string | null;
					category?: string | null;
				}>;
				total: number;
		  }
		| undefined;
	const teams = envelope?.items ?? [];
	const total = envelope?.total ?? 0;
	const clubs =
		(
			clubsData as
				| {
						items: Array<{
							id: string;
							name: string;
							tournamentId: string;
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];
	const [name, setName] = React.useState("");
	const [clubId, setClubId] = React.useState("");
	const [category, setCategory] = React.useState("open");
	const [nameError, setNameError] = React.useState<string | null>(null);

	const tenantClubs = clubs.filter(
		(club) => club.tournamentId === tournamentId,
	);

	const onCreate = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!name.trim()) {
			setNameError("El nombre es obligatorio.");
			return;
		}
		try {
			const created = (await create.mutateAsync({
				name,
				tournamentId,
				clubId: clubId || undefined,
				category,
			})) as { id?: string } | undefined;
			if (created?.id && crest) {
				await attach.mutateAsync({
					entityType: "team",
					entityId: created.id,
					mediaId: crest.mediaId,
					isFeatured: true,
				});
			}
			setName("");
			setNameError(null);
			setCrest(null);
			toast.success("Equipo creado");
		} catch (err) {
			setNameError(getApiErrorMessage(err));
			toast.error("No se pudo crear el equipo", getApiErrorMessage(err));
		}
	};

	return (
		<div className="space-y-6">
			<h1 className="demo-title">Equipos</h1>
			{activeTournament && (
				<p className="m-0 text-sm text-muted-foreground">
					Torneo activo:{" "}
					<span className="font-semibold text-foreground">
						{activeTournament.name}
					</span>
				</p>
			)}
			<p className="text-sm text-muted-foreground">
				Los equipos son los grupos que compiten en los torneos. Cada equipo
				pertenece a un club y puede tener diferentes categorías (ej: 2015, 2016,
				etc.).
			</p>
			{!tournamentId && (
				<p className="rounded-xl border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
					Elegí un torneo en la barra lateral para ver y crear elementos de su
					catálogo.
				</p>
			)}
			<AdminPanel title="Crear equipo">
				<form onSubmit={onCreate} className="mt-3 flex flex-wrap gap-2">
					<Field
						label="Nombre"
						htmlFor="team-name"
						className="flex-1 min-w-40"
						error={nameError}
					>
						<Input
							id="team-name"
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="Ej: River Plate 2015"
							className="w-full"
						/>
					</Field>
					<div className="w-40">
						<label
							htmlFor="team-club"
							className="text-sm font-semibold leading-none text-foreground"
						>
							Club
						</label>
						<SearchableSelect
							id="team-club"
							value={clubId}
							onChange={setClubId}
							options={[
								{ value: "", label: "Sin club" },
								...tenantClubs.map((c) => ({
									value: c.id,
									label: c.name,
								})),
							]}
							placeholder="Buscar club…"
							ariaLabel="Club"
						/>
					</div>
					<div className="w-48">
						<label
							htmlFor="team-category"
							className="block text-sm font-semibold leading-none text-foreground"
						>
							Categoría
						</label>
						<CategoryField
							id="team-category"
							value={category}
							onChange={setCategory}
						/>
					</div>
					<EntityImageUpload
						label="Escudo"
						value={crest?.previewUrl}
						onChange={setCrest}
						alt="Escudo del equipo"
					/>
					<Button
						type="submit"
						icon={Plus}
						className="self-end"
						disabled={create.isPending || !tournamentId || !name.trim()}
					>
						Crear
					</Button>
				</form>
			</AdminPanel>
			<div className="flex flex-wrap items-end gap-2">
				<label
					htmlFor="teams-club-filter"
					className="text-xs font-bold text-muted-foreground"
				>
					Filtrar por club
				</label>
				<Select
					id="teams-club-filter"
					value={clubFilter ?? ""}
					onChange={(e) =>
						setAdminSearch({
							clubId: e.target.value || undefined,
							page: undefined,
						})
					}
					className="w-56"
				>
					<option value="">Todos los clubes</option>
					{clubs.map((c) => (
						<option key={c.id} value={c.id}>
							{c.name}
						</option>
					))}
				</Select>
				<AdminListPager
					search={search}
					total={total}
					itemOne="equipo"
					itemMany="equipos"
					onPage={(p) => setAdminSearch({ page: p })}
					onOrder={(o) => setAdminSearch({ order: o, page: undefined })}
					onQuery={(qq) => setAdminSearch({ q: qq, page: undefined })}
				/>
			</div>
			{isPending ? (
				<div className="grid gap-3 sm:grid-cols-2">
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
				</div>
			) : teams.length === 0 ? (
				<EmptyState
					icon={Users}
					title="No hay equipos"
					description={
						clubFilter
							? "Este club aún no tiene equipos."
							: "Crea el primer equipo con el formulario de arriba."
					}
				/>
			) : (
				<div className="grid gap-3 sm:grid-cols-2">
					{teams.map((t) => (
						<Card key={t.id} className="p-4 flex flex-col">
							<Link
								to="/admin/teams/$teamId"
								params={{ teamId: t.id }}
								className="no-underline"
							>
								<CardHeader className="p-0">
									<CardTitle className="flex items-center gap-2 text-base">
										<Users
											{...DECORATIVE}
											className="size-4 shrink-0 text-muted-foreground"
										/>
										{t.name}
									</CardTitle>
								</CardHeader>
								<Badge variant="outline">
									{CATEGORIES[t.category as keyof typeof CATEGORIES]?.label ??
										t.category}
								</Badge>
							</Link>
							<Button
								variant="destructive"
								size="icon-sm"
								icon={Trash2}
								aria-label="Eliminar"
								title="Eliminar"
								className="mt-2 self-start"
								onClick={async () => {
									const ok = await confirm({
										title: "Eliminar equipo",
										description: `Se elimina «${t.name}» y se pierden sus jugadores inscritos. No se puede deshacer.`,
										confirmLabel: "Eliminar",
									});
									if (!ok) return;
									try {
										await del.mutateAsync(t.id);
										toast.success("Equipo eliminado");
									} catch (err) {
										toast.error(
											"No se pudo eliminar el equipo",
											getApiErrorMessage(err),
										);
									}
								}}
							/>
						</Card>
					))}
				</div>
			)}
		</div>
	);
}
