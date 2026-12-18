import { getApiErrorMessage } from "@sports/api-client";
import {
	useAttachMedia,
	useCreatePlayer,
	useDeletePlayer,
	usePlayers,
} from "@sports/api-client/hooks";
import {
	Button,
	Card,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EmptyState,
	Field,
	Input,
	Plus,
	Skeleton,
	Trash2,
	toast,
	UserRound,
	useConfirm,
} from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { AdminListPager } from "../../../components/AdminListPager";
import { useActiveTournament } from "../../../components/admin-tournament";
import { AdminPanel } from "../../../components/admin-ui";
import {
	EntityImageUpload,
	type UploadedImage,
} from "../../../components/EntityImageUpload";
import {
	type AdminListSearch,
	adminListFilters,
} from "../../../lib/admin-list";
import { api } from "../../../lib/api";

export const Route = createFileRoute("/admin/players/")({
	component: AdminPlayersPage,
});

function AdminPlayersPage() {
	const navigate = useNavigate();
	const setAdminSearch = (patch: Partial<AdminListSearch>) => {
		navigate({
			to: "/admin/players",
			search: { ...search, ...patch },
		});
	};
	const search = Route.useSearch() as AdminListSearch;
	const { activeTournamentId: tournamentId, activeTournament } =
		useActiveTournament();
	const { data: playersData, isPending } = usePlayers(
		api,
		tournamentId,
		adminListFilters(search),
		{ enabled: !!tournamentId },
	);
	const create = useCreatePlayer(api);
	const attach = useAttachMedia(api);
	const [photo, setPhoto] = React.useState<UploadedImage | null>(null);
	const del = useDeletePlayer(api);
	const confirm = useConfirm();
	const envelope = playersData as
		| {
				items: Array<{
					id: string;
					firstName: string;
					lastName: string;
					idCardNumber?: string | null;
				}>;
				total: number;
		  }
		| undefined;
	const players = envelope?.items ?? [];
	const total = envelope?.total ?? 0;
	const [firstName, setFirstName] = React.useState("");
	const [lastName, setLastName] = React.useState("");
	const [idCardNumber, setIdCardNumber] = React.useState("");
	const [errors, setErrors] = React.useState<Record<string, string | null>>({});

	const onCreate = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		const nextErrors: Record<string, string | null> = {};
		if (!firstName.trim()) nextErrors.firstName = "El nombre es obligatorio.";
		if (!lastName.trim()) nextErrors.lastName = "El apellido es obligatorio.";
		if (Object.keys(nextErrors).length) {
			setErrors(nextErrors);
			return;
		}
		try {
			const created = (await create.mutateAsync({
				tournamentId,
				firstName,
				lastName,
				idCardNumber: idCardNumber || null,
			})) as { id?: string } | undefined;
			if (created?.id && photo) {
				await attach.mutateAsync({
					entityType: "player",
					entityId: created.id,
					mediaId: photo.mediaId,
					isFeatured: true,
				});
			}
			setFirstName("");
			setLastName("");
			setIdCardNumber("");
			setPhoto(null);
			setErrors({});
			toast.success("Jugador creado");
		} catch (err) {
			setErrors({ lastName: getApiErrorMessage(err) });
			toast.error("No se pudo crear el jugador", getApiErrorMessage(err));
		}
	};

	const onDelete = async (id: string, name: string) => {
		const ok = await confirm({
			title: "Eliminar jugador",
			description: `Se elimina la ficha de «${name}». No se puede deshacer.`,
			confirmLabel: "Eliminar",
		});
		if (!ok) return;
		try {
			await del.mutateAsync(id);
			toast.success("Jugador eliminado");
		} catch (err) {
			toast.error("No se pudo eliminar el jugador", getApiErrorMessage(err));
		}
	};

	return (
		<div className="space-y-6">
			<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
				Jugadores
			</h1>
			{activeTournament && (
				<p className="m-0 text-sm text-muted-foreground">
					Torneo activo:{" "}
					<span className="font-semibold text-foreground">
						{activeTournament.name}
					</span>
				</p>
			)}
			{!tournamentId && (
				<p className="rounded-xl border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
					Elegí un torneo en la barra lateral para ver y crear elementos de su
					catálogo.
				</p>
			)}
			<AdminPanel title="Crear jugador">
				<form onSubmit={onCreate} className="mt-3 flex flex-wrap gap-2">
					<Field
						label="Nombre"
						htmlFor="player-first-name"
						className="flex-1 min-w-32"
						error={errors.firstName}
					>
						<Input
							id="player-first-name"
							value={firstName}
							onChange={(e) => setFirstName(e.target.value)}
							placeholder="Lucía"
						/>
					</Field>
					<Field
						label="Apellido"
						htmlFor="player-last-name"
						className="flex-1 min-w-32"
						error={errors.lastName}
					>
						<Input
							id="player-last-name"
							value={lastName}
							onChange={(e) => setLastName(e.target.value)}
							placeholder="García"
						/>
					</Field>
					<Field
						label="DNI (opcional)"
						htmlFor="player-id-card"
						className="flex-1 min-w-32"
					>
						<Input
							id="player-id-card"
							value={idCardNumber}
							onChange={(e) => setIdCardNumber(e.target.value)}
							placeholder="71234567"
						/>
					</Field>
					<EntityImageUpload
						label="Foto"
						value={photo?.previewUrl}
						onChange={setPhoto}
						alt="Foto del jugador"
					/>
					<Button
						type="submit"
						icon={Plus}
						className="self-end"
						disabled={
							create.isPending ||
							!tournamentId ||
							!(firstName.trim() && lastName.trim())
						}
					>
						Crear
					</Button>
				</form>
			</AdminPanel>
			<AdminListPager
				search={search}
				total={total}
				itemOne="jugador"
				itemMany="jugadores"
				onPage={(p) => setAdminSearch({ page: p })}
				onOrder={(o) => setAdminSearch({ order: o, page: undefined })}
				onQuery={(qq) => setAdminSearch({ q: qq, page: undefined })}
				hasSearch
			/>
			{isPending ? (
				<div className="grid gap-3 sm:grid-cols-2">
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
					<Skeleton className="h-28 rounded-xl" />
				</div>
			) : players.length === 0 ? (
				search.q ? (
					<EmptyState
						icon={UserRound}
						title={`Nada coincide con «${search.q}»`}
						description="Busca por apellido o nombre, o borra la búsqueda."
					/>
				) : (
					<EmptyState
						icon={UserRound}
						title="No hay jugadores"
						description="Crea el primer jugador con el formulario de arriba."
					/>
				)
			) : (
				<div className="grid gap-3 sm:grid-cols-2">
					{players.map((p) => (
						<Card key={p.id} className="p-4 flex flex-col">
							<Link
								to="/admin/players/$playerId"
								params={{ playerId: p.id }}
								className="no-underline"
							>
								<CardHeader className="p-0">
									<CardTitle className="flex items-center gap-2 text-base">
										<UserRound
											{...DECORATIVE}
											className="size-4 shrink-0 text-muted-foreground"
										/>
										{p.firstName} {p.lastName}
									</CardTitle>
								</CardHeader>
								<div className="text-xs text-muted-foreground">
									{p.idCardNumber ?? "—"}
								</div>
							</Link>
							<Button
								variant="destructive"
								size="icon-sm"
								icon={Trash2}
								aria-label="Eliminar"
								title="Eliminar"
								className="mt-2 self-start"
								onClick={() => onDelete(p.id, `${p.firstName} ${p.lastName}`)}
							/>
						</Card>
					))}
				</div>
			)}
		</div>
	);
}
