import { getApiErrorMessage, queryKeys, unwrap } from "@sports/api-client";
import {
	useAddPlayerToRoster,
	useAttachMedia,
	useCreatePlayer,
	useEntityMedia,
	usePlayers,
	useRemovePlayerFromRoster,
	useRoster,
	useUpdateRosterEntry,
	useUpdateTeam,
} from "@sports/api-client/hooks";
import {
	Badge,
	Button,
	Card,
	CardHeader,
	CardTitle,
	EditDialog,
	EmptyState,
	Field,
	Input,
	Label,
	Pencil,
	Plus,
	Save,
	Select,
	Skeleton,
	Trash2,
	toast,
	Users,
	useConfirm,
} from "@sports/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as React from "react";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { EntityImageUpload } from "../../../components/EntityImageUpload";
import { api } from "../../../lib/api";

export const Route = createFileRoute("/admin/teams/$teamId")({
	component: AdminTeamDetailPage,
});

function AdminTeamDetailPage() {
	const { teamId } = Route.useParams();
	const search = Route.useSearch() as { editionId?: string };
	const editionId = search.editionId ?? null;
	const { data, isPending } = useQuery({
		queryKey: queryKeys.teams.detail(teamId),
		queryFn: () => unwrap(api.teams({ id: teamId }).get()),
	});
	const team = data as
		| {
				id: string;
				name: string;
				clubId: string | null;
				tournamentId: string;
		  }
		| undefined;
	const update = useUpdateTeam(api);
	const attach = useAttachMedia(api);
	const mediaQc = useQueryClient();
	const { data: mediaData } = useEntityMedia(api, "team", teamId);
	const [crestPreview, setCrestPreview] = React.useState<string | null>(null);
	const featuredCrest =
		(
			mediaData as
				| {
						items: Array<{
							isFeatured: boolean;
							media: { publicUrl: string };
						}>;
				  }
				| undefined
		)?.items.find((item) => item.isFeatured)?.media.publicUrl ??
		(
			mediaData as
				| { items: Array<{ media: { publicUrl: string } }> }
				| undefined
		)?.items[0]?.media.publicUrl;
	const [name, setName] = React.useState("");
	React.useEffect(() => {
		if (team) {
			setName(team.name);
		}
	}, [team]);
	if (isPending) return <Skeleton className="h-64 rounded-xl" />;
	if (!team)
		return (
			<EmptyState
				icon={Users}
				title="Equipo no encontrado"
				description="El equipo no existe o la consulta falló. Vuelve a la lista para intentarlo."
			/>
		);
	const onUpdate = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await update.mutateAsync({
				id: teamId,
				body: { name },
			});
			toast.success("Equipo guardado");
		} catch (err) {
			toast.error("No se pudo guardar el equipo", getApiErrorMessage(err));
		}
	};
	return (
		<div className="space-y-6">
			<AdminBreadcrumbs
				pieces={[
					{ label: "Admin", to: "/admin" },
					{ label: "Equipos", to: "/admin/teams" },
					{ label: team.name },
				]}
			/>
			<Card className="p-4">
				<CardHeader className="p-0 pb-2">
					<CardTitle>Editar equipo</CardTitle>
				</CardHeader>
				<div className="mb-4">
					<EntityImageUpload
						label="Escudo"
						value={crestPreview ?? featuredCrest}
						alt={`Escudo de ${team.name}`}
						onChange={async (image) => {
							await attach.mutateAsync({
								entityType: "team",
								entityId: teamId,
								mediaId: image.mediaId,
								isFeatured: true,
							});
							setCrestPreview(image.previewUrl);
							void mediaQc.invalidateQueries({
								queryKey: ["entity-media", "team", teamId],
							});
						}}
					/>
				</div>
				<form onSubmit={onUpdate} className="space-y-3">
					<div>
						<Label>Nombre</Label>
						<Input
							value={name}
							onChange={(e) => setName(e.target.value)}
							required
						/>
					</div>
					<Button type="submit" icon={Save} disabled={update.isPending}>
						Guardar
					</Button>
				</form>
			</Card>
			<RosterCard
				teamId={teamId}
				teamName={team.name}
				editionId={editionId}
				tournamentId={team.tournamentId}
			/>
		</div>
	);
}

function RosterCard({
	teamId,
	teamName,
	editionId,
	tournamentId,
}: {
	teamId: string;
	teamName: string;
	editionId: string | null;
	tournamentId: string;
}) {
	const { data: playersData } = usePlayers(api, tournamentId);
	const players =
		(
			playersData as
				| {
						items: Array<{ id: string; firstName: string; lastName: string }>;
						total: number;
				  }
				| undefined
		)?.items ?? [];

	return (
		<Card className="p-4">
			<CardHeader className="p-0 pb-2">
				<CardTitle>Plantilla de {teamName}</CardTitle>
			</CardHeader>
			{!editionId ? (
				<p className="text-sm text-muted-foreground">
					Abre esta página desde una etapa con «Gestionar plantilla» para elegir
					la edición cuyo plantel quieres editar.
				</p>
			) : (
				<RosterSection
					editionId={editionId}
					teamId={teamId}
					tournamentId={tournamentId}
					players={players}
				/>
			)}
		</Card>
	);
}

function RosterSection({
	editionId,
	teamId,
	tournamentId,
	players,
}: {
	editionId: string;
	teamId: string;
	tournamentId: string;
	players: Array<{ id: string; firstName: string; lastName: string }>;
}) {
	const { data: rosterData, isPending } = useRoster(api, editionId, teamId);
	const addPlayer = useAddPlayerToRoster(api);
	const createPlayer = useCreatePlayer(api);
	const removePlayer = useRemovePlayerFromRoster(api);
	const confirm = useConfirm();
	const [playerId, setPlayerId] = React.useState("");
	const [newPlayer, setNewPlayer] = React.useState({
		firstName: "",
		lastName: "",
		idCardNumber: "",
	});

	const roster =
		(
			rosterData as
				| {
						items: Array<{
							roster: {
								id: string;
								jerseyNumber?: number | null;
								position?: string | null;
								isCaptain?: boolean | null;
							};
							player: { id: string; firstName: string; lastName: string };
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];
	const availablePlayers = players.filter(
		(player) => !roster.some((entry) => entry.player.id === player.id),
	);

	React.useEffect(() => {
		if (
			availablePlayers.length &&
			!availablePlayers.some((player) => player.id === playerId)
		) {
			setPlayerId(availablePlayers[0]!.id);
		}
	}, [availablePlayers, playerId]);

	const onAdd = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!playerId) return;
		try {
			await addPlayer.mutateAsync({
				editionId,
				teamId,
				body: { playerId },
			});
			toast.success("Jugador añadido a la plantilla");
		} catch (err) {
			toast.error("No se pudo añadir el jugador", getApiErrorMessage(err));
		}
	};

	const onCreateAndAdd = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		const firstName = newPlayer.firstName.trim();
		const lastName = newPlayer.lastName.trim();
		if (!firstName || !lastName) {
			toast.error("Nombre y apellido son obligatorios");
			return;
		}
		try {
			const created = (await createPlayer.mutateAsync({
				tournamentId,
				firstName,
				lastName,
				idCardNumber: newPlayer.idCardNumber.trim() || null,
			})) as { id?: string } | undefined;
			if (created?.id) {
				await addPlayer.mutateAsync({
					editionId,
					teamId,
					body: { playerId: created.id },
				});
			}
			setNewPlayer({ firstName: "", lastName: "", idCardNumber: "" });
			toast.success("Jugador creado y añadido");
		} catch (err) {
			toast.error("No se pudo crear el jugador", getApiErrorMessage(err));
		}
	};

	const onRemovePlayer = async (rosterId: string, playerName: string) => {
		const ok = await confirm({
			title: "Quitar jugador",
			description: `Se quita a «${playerName}» de la plantilla. No se puede deshacer.`,
			confirmLabel: "Quitar",
		});
		if (!ok) return;
		try {
			await removePlayer.mutateAsync(rosterId);
			toast.success("Jugador quitado de la plantilla");
		} catch {
			toast.error("No se pudo quitar al jugador de la plantilla");
		}
	};

	const [editingEntry, setEditingEntry] = React.useState<
		(typeof roster)[number] | null
	>(null);

	return (
		<div className="space-y-3">
			<form
				onSubmit={onCreateAndAdd}
				className="rounded-xl border border-border bg-background/50 p-3"
			>
				<p className="m-0 text-sm font-semibold text-foreground">
					Crear jugador y sumarlo al plantel
				</p>
				<div className="mt-2 flex flex-wrap items-end gap-2">
					<Input
						value={newPlayer.firstName}
						onChange={(e) =>
							setNewPlayer((p) => ({ ...p, firstName: e.target.value }))
						}
						placeholder="Nombre"
						aria-label="Nombre del jugador nuevo"
						className="w-36"
					/>
					<Input
						value={newPlayer.lastName}
						onChange={(e) =>
							setNewPlayer((p) => ({ ...p, lastName: e.target.value }))
						}
						placeholder="Apellido"
						aria-label="Apellido del jugador nuevo"
						className="w-36"
					/>
					<Input
						value={newPlayer.idCardNumber}
						onChange={(e) =>
							setNewPlayer((p) => ({ ...p, idCardNumber: e.target.value }))
						}
						placeholder="DNI (opcional)"
						aria-label="DNI del jugador nuevo"
						className="w-36"
					/>
					<Button
						type="submit"
						size="sm"
						icon={Plus}
						disabled={
							createPlayer.isPending ||
							addPlayer.isPending ||
							!newPlayer.firstName.trim() ||
							!newPlayer.lastName.trim()
						}
					>
						Crear y añadir
					</Button>
				</div>
			</form>
			{availablePlayers.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					{players.length === 0
						? "El catálogo del torneo aún no tiene jugadores; creá el primero arriba."
						: "Todos los jugadores del catálogo ya están en esta plantilla."}
				</p>
			) : (
				<form onSubmit={onAdd} className="flex flex-wrap gap-3">
					<Field
						label="Jugador"
						htmlFor="roster-player"
						className="min-w-40 flex-1"
					>
						<Select
							id="roster-player"
							value={playerId}
							onChange={(e) => setPlayerId(e.target.value)}
						>
							{availablePlayers.map((player) => (
								<option key={player.id} value={player.id}>
									{player.firstName} {player.lastName}
								</option>
							))}
						</Select>
					</Field>
					<Button
						type="submit"
						icon={Plus}
						className="self-end"
						disabled={addPlayer.isPending || !playerId}
					>
						Añadir
					</Button>
				</form>
			)}
			{isPending ? (
				<Skeleton className="h-20 rounded-xl" />
			) : roster.length === 0 ? (
				<EmptyState
					icon={Users}
					title="Plantilla vacía"
					description="Añade jugadores del catálogo con el formulario de arriba."
				/>
			) : (
				<div className="space-y-1">
					{roster.map(({ roster: entry, player }) => (
						<div
							key={entry.id}
							className="rounded-lg border border-border bg-accent/60 p-4 flex items-center justify-between gap-2 text-sm"
						>
							<span className="flex flex-wrap items-center gap-1">
								<span>
									{player.firstName} {player.lastName}
								</span>
								{entry.jerseyNumber != null && (
									<Badge variant="outline">#{entry.jerseyNumber}</Badge>
								)}
								{entry.position && (
									<Badge variant="secondary">{entry.position}</Badge>
								)}
								{entry.isCaptain && <Badge>capitán</Badge>}
							</span>
							<span className="flex gap-1">
								<Button
									variant="ghost"
									size="icon-sm"
									icon={Pencil}
									aria-label={`Editar ${player.firstName} ${player.lastName}`}
									title="Editar ficha"
									onClick={() => setEditingEntry({ roster: entry, player })}
								/>
								<Button
									variant="destructive"
									size="sm"
									icon={Trash2}
									onClick={() =>
										onRemovePlayer(
											entry.id,
											`${player.firstName} ${player.lastName}`,
										)
									}
								>
									Quitar
								</Button>
							</span>
						</div>
					))}
				</div>
			)}
			{editingEntry && (
				<RosterEditDialog
					entry={editingEntry.roster}
					playerName={`${editingEntry.player.firstName} ${editingEntry.player.lastName}`}
					onClose={() => setEditingEntry(null)}
				/>
			)}
		</div>
	);
}

function RosterEditDialog({
	entry,
	playerName,
	onClose,
}: {
	entry: {
		id: string;
		jerseyNumber?: number | null;
		position?: string | null;
		isCaptain?: boolean | null;
	};
	playerName: string;
	onClose: () => void;
}) {
	const updateEntry = useUpdateRosterEntry(api);
	const [jersey, setJersey] = React.useState(
		entry.jerseyNumber != null ? String(entry.jerseyNumber) : "",
	);
	const [position, setPosition] = React.useState(entry.position ?? "");
	const [isCaptain, setIsCaptain] = React.useState(entry.isCaptain ?? false);

	const onSubmit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await updateEntry.mutateAsync({
				id: entry.id,
				body: {
					jerseyNumber: jersey === "" ? null : Number(jersey),
					position: position || null,
					isCaptain,
				},
			});
			toast.success("Ficha del jugador actualizada");
			onClose();
		} catch (err) {
			toast.error("No se pudo actualizar la ficha", getApiErrorMessage(err));
		}
	};

	return (
		<EditDialog
			open
			onClose={onClose}
			title={`Editar ${playerName}`}
			description="Dorsal del 0 al 99, libre en el plantel, y un solo capitán por equipo."
			footer={
				<>
					<Button variant="ghost" size="sm" onClick={onClose}>
						Cancelar
					</Button>
					<Button
						size="sm"
						icon={Save}
						onClick={onSubmit}
						disabled={updateEntry.isPending}
					>
						Guardar
					</Button>
				</>
			}
		>
			<form onSubmit={onSubmit} className="space-y-3">
				<div className="grid gap-3 sm:grid-cols-2">
					<div>
						<Label>Dorsal (0–99)</Label>
						<Input
							type="number"
							min={0}
							max={99}
							value={jersey}
							onChange={(e) => setJersey(e.target.value)}
							placeholder="Sin dorsal"
						/>
					</div>
					<div>
						<Label>Posición</Label>
						<Input
							value={position}
							onChange={(e) => setPosition(e.target.value)}
							placeholder="DEL / DEF / …"
							maxLength={30}
						/>
					</div>
				</div>
				<div>
					<Label>Capitán</Label>
					<Select
						value={String(isCaptain)}
						onChange={(e) => setIsCaptain(e.target.value === "true")}
					>
						<option value="false">no</option>
						<option value="true">sí</option>
					</Select>
				</div>
			</form>
		</EditDialog>
	);
}
