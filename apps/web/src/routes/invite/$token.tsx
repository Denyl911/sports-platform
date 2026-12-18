import { getApiErrorMessage, uploadToPresignedUrl } from "@sports/api-client";
import {
	useAddRegistrationPlayer,
	useClubs,
	useCreateRegistration,
	useDeleteRegistrationPlayer,
	useInvitationInfo,
	useRegistration,
	useRegistrationMediaUpload,
	useSubmitRegistration,
	useTeams,
	useUpdateRegistration,
	useUpdateRegistrationPlayer,
} from "@sports/api-client/hooks";
import {
	Badge,
	Button,
	Card,
	Field,
	Input,
	Plus,
	SearchableSelect,
	Skeleton,
	Trash2,
	toast,
} from "@sports/ui";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as React from "react";
import { api } from "../../lib/api";

export const Route = createFileRoute("/invite/$token")({
	head: () => ({
		meta: [
			{ title: "Inscripción de equipo — Sports Platform" },
			{
				name: "description",
				content:
					"Inscribe tu equipo y sus jugadores en el torneo usando un link de invitación.",
			},
		],
	}),
	component: InvitePage,
});

interface RegistrationPlayer {
	id: string;
	firstName: string;
	lastName: string;
	birthDate?: string | null;
	idCardNumber?: string | null;
	jerseyNumber?: number | null;
	position?: string | null;
	isCaptain: boolean;
	photoMediaId?: string | null;
	photoUrl?: string;
}

interface RegistrationDetail {
	registration: {
		id: string;
		status:
			| "draft"
			| "submitted"
			| "changes_requested"
			| "validated"
			| "rejected";
		reviewNote?: string | null;
	};
	team: { id: string; name: string; clubId?: string | null };
	edition: {
		id: string;
		name: string;
		registrationOpensAt?: Date | string | null;
		registrationClosesAt?: Date | string | null;
	};
	stage: { id: string; name: string };
	tournament: { id: string; name: string; slug: string };
	players: RegistrationPlayer[];
	editAllowed: boolean;
	submitAllowed: boolean;
}

const STATUS_LABELS: Record<
	RegistrationDetail["registration"]["status"],
	string
> = {
	draft: "Borrador",
	submitted: "En revisión",
	changes_requested: "Cambios pedidos",
	validated: "Validada",
	rejected: "Rechazada",
};

const TOKEN_KEY = (invitation: string) => `registration-token:${invitation}`;
const ID_KEY = (invitation: string) => `registration-id:${invitation}`;

function InvitePage() {
	const { token } = Route.useParams();
	const { data: info, isPending, error } = useInvitationInfo(token);
	const [registrationId, setRegistrationId] = React.useState(() =>
		typeof window === "undefined"
			? ""
			: (window.localStorage.getItem(ID_KEY(token)) ?? ""),
	);
	const [editToken, setEditToken] = React.useState(() =>
		typeof window === "undefined"
			? ""
			: (window.localStorage.getItem(TOKEN_KEY(token)) ?? ""),
	);

	React.useEffect(() => {
		if (!registrationId) {
			const storedId = window.localStorage.getItem(ID_KEY(token));
			const storedToken = window.localStorage.getItem(TOKEN_KEY(token));
			if (storedId && storedToken) {
				setRegistrationId(storedId);
				setEditToken(storedToken);
			}
		}
	}, [registrationId, token]);

	const remember = (id: string, edit: string) => {
		window.localStorage.setItem(ID_KEY(token), id);
		window.localStorage.setItem(TOKEN_KEY(token), edit);
		setRegistrationId(id);
		setEditToken(edit);
	};

	if (isPending) {
		return (
			<main
				id="main"
				className="page-wrap flex min-h-screen items-center justify-center px-4"
			>
				<div className="w-full max-w-md space-y-4">
					<Skeleton className="h-8 w-3/4" />
					<Skeleton className="h-4 w-full" />
					<Skeleton className="h-64 w-full rounded-2xl" />
				</div>
			</main>
		);
	}

	if (error || !info) {
		return (
			<main
				id="main"
				className="page-wrap flex min-h-screen items-center justify-center px-4"
			>
				<Card className="w-full max-w-md p-6 text-center">
					<h1 className="text-xl font-bold text-foreground">
						Link inválido o expirado
					</h1>
					<p className="mt-2 text-sm text-muted-foreground">
						Este link de inscripción no es válido o ha expirado. Contacta al
						organizador del torneo para obtener uno nuevo.
					</p>
					<Link
						to="/"
						className="mt-4 inline-block text-sm font-semibold text-foreground no-underline hover:underline"
					>
						Ir al inicio
					</Link>
				</Card>
			</main>
		);
	}

	return (
		<main
			id="main"
			className="page-wrap flex min-h-screen items-center justify-center px-4 py-12"
		>
			<div className="w-full max-w-2xl space-y-6">
				<div className="text-center">
					<p className="island-kicker mb-2">Inscripción de equipo</p>
					<h1 className="display-title text-3xl font-bold text-foreground">
						{info.tournamentName}
					</h1>
					<p className="mt-1 text-sm text-muted-foreground">
						{info.editionName} — {info.stageName}
					</p>
				</div>

				{registrationId && editToken ? (
					<RegistrationWizard
						registrationId={registrationId}
						editToken={editToken}
						tenantId={info.tournamentId}
						onForget={() => {
							window.localStorage.removeItem(ID_KEY(token));
							window.localStorage.removeItem(TOKEN_KEY(token));
							setRegistrationId("");
							setEditToken("");
						}}
					/>
				) : (
					<RegistrationCreate
						token={token}
						tenantId={info.tournamentId}
						onCreated={remember}
					/>
				)}
			</div>
		</main>
	);
}

function RegistrationCreate({
	token,
	tenantId,
	onCreated,
}: {
	token: string;
	tenantId: string;
	onCreated: (id: string, editToken: string) => void;
}) {
	const create = useCreateRegistration(api);
	const { data: teamsData } = useTeams(api, tenantId, undefined, {
		enabled: !!tenantId,
	});
	const { data: clubsData } = useClubs(api, tenantId, undefined, {
		enabled: !!tenantId,
	});
	const [mode, setMode] = React.useState<"existing" | "new">("new");
	const [teamId, setTeamId] = React.useState("");
	const [name, setName] = React.useState("");
	const [clubId, setClubId] = React.useState("");

	const teams =
		(teamsData as { items: Array<{ id: string; name: string }> } | undefined)
			?.items ?? [];
	const clubs =
		(clubsData as { items: Array<{ id: string; name: string }> } | undefined)
			?.items ?? [];

	React.useEffect(() => {
		if (teams.length && !teamId) setTeamId(teams[0]?.id ?? "");
	}, [teams, teamId]);

	const onSubmit = async (event: React.SyntheticEvent) => {
		event.preventDefault();
		try {
			const result = await create.mutateAsync({
				token,
				body:
					mode === "existing"
						? { teamId }
						: { newTeam: { name: name.trim(), clubId: clubId || undefined } },
			});
			onCreated(result.registration.id, result.editToken);
			toast.success("Inscripción creada", "Ahora completá el plantel.");
		} catch (err) {
			toast.error("No se pudo crear la inscripción", getApiErrorMessage(err));
		}
	};

	return (
		<Card className="p-6">
			<form onSubmit={onSubmit} className="space-y-4">
				<div className="flex gap-2">
					<Button
						type="button"
						variant={mode === "existing" ? "default" : "ghost"}
						size="sm"
						onClick={() => setMode("existing")}
						className="flex-1"
					>
						Equipo existente
					</Button>
					<Button
						type="button"
						variant={mode === "new" ? "default" : "ghost"}
						size="sm"
						onClick={() => setMode("new")}
						className="flex-1"
					>
						Equipo nuevo
					</Button>
				</div>

				{mode === "existing" ? (
					<Field label="Equipo" htmlFor="registration-team">
						<SearchableSelect
							id="registration-team"
							value={teamId}
							onChange={setTeamId}
							options={teams.map((team) => ({
								value: team.id,
								label: team.name,
							}))}
							placeholder="Buscar equipo…"
							ariaLabel="Equipo"
						/>
					</Field>
				) : (
					<div className="grid gap-3 sm:grid-cols-2">
						<Field label="Nombre del equipo" htmlFor="registration-name">
							<Input
								id="registration-name"
								value={name}
								onChange={(event) => setName(event.target.value)}
								required
							/>
						</Field>
						<Field label="Club (opcional)" htmlFor="registration-club">
							<SearchableSelect
								id="registration-club"
								value={clubId}
								onChange={setClubId}
								allowEmptyValue
								clearable
								options={[
									{ value: "", label: "Sin club" },
									...clubs.map((club) => ({
										value: club.id,
										label: club.name,
									})),
								]}
								placeholder="Buscar club…"
								ariaLabel="Club (opcional)"
							/>
						</Field>
					</div>
				)}

				<Button type="submit" disabled={create.isPending} icon={Plus}>
					{create.isPending ? "Creando…" : "Crear inscripción"}
				</Button>
			</form>
		</Card>
	);
}

function RegistrationWizard({
	registrationId,
	editToken,
	tenantId,
	onForget,
}: {
	registrationId: string;
	editToken: string;
	tenantId: string;
	onForget: () => void;
}) {
	const { data, isPending, error } = useRegistration(
		api,
		registrationId,
		editToken,
	);
	const update = useUpdateRegistration(api);
	const submit = useSubmitRegistration(api);
	const addPlayer = useAddRegistrationPlayer(api);
	const { data: clubsData } = useClubs(api, tenantId, undefined, {
		enabled: !!tenantId,
	});
	const clubs =
		(clubsData as { items: Array<{ id: string; name: string }> } | undefined)
			?.items ?? [];
	const detail = data as RegistrationDetail | undefined;
	const [teamName, setTeamName] = React.useState("");
	const [clubId, setClubId] = React.useState("");
	const [newPlayer, setNewPlayer] = React.useState({
		firstName: "",
		lastName: "",
		idCardNumber: "",
		jerseyNumber: "",
		position: "",
		isCaptain: false,
	});

	React.useEffect(() => {
		if (!detail) return;
		setTeamName(detail.team.name);
		setClubId(detail.team.clubId ?? "");
	}, [detail]);

	if (error) {
		return (
			<Card className="p-6 text-center">
				<h2 className="text-lg font-bold text-foreground">
					Inscripción no disponible
				</h2>
				<p className="mt-2 text-sm text-muted-foreground">
					El token de edición no corresponde. Si perdiste el acceso, pedile al
					organizador que lo rote.
				</p>
				<Button variant="ghost" size="sm" className="mt-3" onClick={onForget}>
					Volver a empezar
				</Button>
			</Card>
		);
	}

	if (isPending || !detail) return <Skeleton className="h-64 rounded-2xl" />;

	const editable = detail.editAllowed;
	const status = detail.registration.status;

	const saveTeam = async () => {
		try {
			await update.mutateAsync({
				id: registrationId,
				token: editToken,
				body: { teamName: teamName.trim(), clubId: clubId || null },
			});
			toast.success("Equipo guardado");
		} catch (err) {
			toast.error("No se pudo guardar", getApiErrorMessage(err));
		}
	};

	const onAddPlayer = async (event: React.SyntheticEvent) => {
		event.preventDefault();
		try {
			await addPlayer.mutateAsync({
				id: registrationId,
				token: editToken,
				body: {
					firstName: newPlayer.firstName.trim(),
					lastName: newPlayer.lastName.trim(),
					idCardNumber: newPlayer.idCardNumber.trim() || null,
					jerseyNumber: newPlayer.jerseyNumber
						? Number(newPlayer.jerseyNumber)
						: null,
					position: newPlayer.position.trim() || null,
					isCaptain: newPlayer.isCaptain,
				},
			});
			setNewPlayer({
				firstName: "",
				lastName: "",
				idCardNumber: "",
				jerseyNumber: "",
				position: "",
				isCaptain: false,
			});
			toast.success("Jugador agregado");
		} catch (err) {
			toast.error("No se pudo agregar", getApiErrorMessage(err));
		}
	};

	const onSubmitRegistration = async () => {
		try {
			await submit.mutateAsync({ id: registrationId, token: editToken });
			toast.success("Inscripción enviada", "El organizador la revisará.");
		} catch (err) {
			toast.error("No se pudo enviar", getApiErrorMessage(err));
		}
	};

	return (
		<div className="space-y-5">
			<Card className="flex flex-wrap items-center justify-between gap-3 p-5">
				<div>
					<p className="m-0 text-xs font-medium text-muted-foreground">
						{detail.tournament.name} · {detail.edition.name}
					</p>
					<h2 className="m-0 mt-1 text-xl font-bold text-foreground">
						{detail.team.name}
					</h2>
				</div>
				<Badge
					variant={
						status === "validated"
							? "default"
							: status === "rejected"
								? "destructive"
								: "secondary"
					}
				>
					{STATUS_LABELS[status]}
				</Badge>
			</Card>

			{detail.registration.reviewNote && (
				<Card className="border-warning/40 bg-warning/10 p-4 text-sm text-foreground">
					<span className="font-semibold">Nota del organizador: </span>
					{detail.registration.reviewNote}
				</Card>
			)}

			<Card className="space-y-3 p-5">
				<h3 className="m-0 text-base font-bold text-foreground">Equipo</h3>
				<div className="grid gap-3 sm:grid-cols-2">
					<Field label="Nombre" htmlFor="wizard-team-name">
						<Input
							id="wizard-team-name"
							value={teamName}
							onChange={(event) => setTeamName(event.target.value)}
							disabled={!editable}
						/>
					</Field>
					<Field label="Club" htmlFor="wizard-club">
						<SearchableSelect
							id="wizard-club"
							value={clubId}
							onChange={setClubId}
							allowEmptyValue
							clearable
							options={[
								{ value: "", label: "Sin club" },
								...clubs.map((club) => ({
									value: club.id,
									label: club.name,
								})),
							]}
							placeholder="Buscar club…"
							ariaLabel="Club"
						/>
					</Field>
				</div>
				{editable && (
					<Button size="sm" onClick={saveTeam} disabled={update.isPending}>
						Guardar equipo
					</Button>
				)}
			</Card>

			<Card className="space-y-4 p-5">
				<div className="flex items-center justify-between gap-2">
					<h3 className="m-0 text-base font-bold text-foreground">Jugadores</h3>
					<Badge variant="secondary">
						{detail.players.length}{" "}
						{detail.players.length === 1 ? "jugador" : "jugadores"}
					</Badge>
				</div>

				{detail.players.length === 0 ? (
					<p className="m-0 text-sm text-muted-foreground">
						Agregá los jugadores del plantel.
					</p>
				) : (
					<div className="space-y-3">
						{detail.players.map((player) => (
							<PlayerRow
								key={player.id}
								registrationId={registrationId}
								editToken={editToken}
								player={player}
								editable={editable}
							/>
						))}
					</div>
				)}

				{editable && (
					<form
						onSubmit={onAddPlayer}
						className="space-y-3 border-t border-border pt-4"
					>
						<div className="grid gap-2 sm:grid-cols-2">
							<Input
								placeholder="Nombre"
								value={newPlayer.firstName}
								onChange={(event) =>
									setNewPlayer((p) => ({
										...p,
										firstName: event.target.value,
									}))
								}
								required
							/>
							<Input
								placeholder="Apellido"
								value={newPlayer.lastName}
								onChange={(event) =>
									setNewPlayer((p) => ({
										...p,
										lastName: event.target.value,
									}))
								}
								required
							/>
							<Input
								placeholder="DNI (opcional)"
								value={newPlayer.idCardNumber}
								onChange={(event) =>
									setNewPlayer((p) => ({
										...p,
										idCardNumber: event.target.value,
									}))
								}
							/>
							<Input
								placeholder="Dorsal"
								type="number"
								min={0}
								max={99}
								value={newPlayer.jerseyNumber}
								onChange={(event) =>
									setNewPlayer((p) => ({
										...p,
										jerseyNumber: event.target.value,
									}))
								}
							/>
							<Input
								placeholder="Posición"
								value={newPlayer.position}
								onChange={(event) =>
									setNewPlayer((p) => ({
										...p,
										position: event.target.value,
									}))
								}
							/>
							<label className="flex items-center gap-2 text-sm text-foreground">
								<input
									type="checkbox"
									checked={newPlayer.isCaptain}
									onChange={(event) =>
										setNewPlayer((p) => ({
											...p,
											isCaptain: event.target.checked,
										}))
									}
								/>
								Capitán
							</label>
						</div>
						<Button
							type="submit"
							size="sm"
							icon={Plus}
							disabled={addPlayer.isPending}
						>
							Agregar jugador
						</Button>
					</form>
				)}
			</Card>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="m-0 text-xs text-muted-foreground">
					Guardá este link en el mismo navegador para volver a tu inscripción.
				</p>
				{editable && (
					<Button onClick={onSubmitRegistration} disabled={submit.isPending}>
						{submit.isPending ? "Enviando…" : "Enviar a revisión"}
					</Button>
				)}
			</div>
		</div>
	);
}

function PlayerRow({
	registrationId,
	editToken,
	player,
	editable,
}: {
	registrationId: string;
	editToken: string;
	player: RegistrationPlayer;
	editable: boolean;
}) {
	const update = useUpdateRegistrationPlayer(api);
	const remove = useDeleteRegistrationPlayer(api);
	const presign = useRegistrationMediaUpload(api);
	const [firstName, setFirstName] = React.useState(player.firstName);
	const [lastName, setLastName] = React.useState(player.lastName);
	const [jerseyNumber, setJerseyNumber] = React.useState(
		player.jerseyNumber?.toString() ?? "",
	);
	const [position, setPosition] = React.useState(player.position ?? "");
	const [isCaptain, setIsCaptain] = React.useState(player.isCaptain);
	const [uploading, setUploading] = React.useState(false);

	const save = async () => {
		try {
			await update.mutateAsync({
				id: registrationId,
				playerId: player.id,
				token: editToken,
				body: {
					firstName: firstName.trim(),
					lastName: lastName.trim(),
					jerseyNumber: jerseyNumber ? Number(jerseyNumber) : null,
					position: position.trim() || null,
					isCaptain,
				},
			});
			toast.success("Jugador guardado");
		} catch (err) {
			toast.error("No se pudo guardar", getApiErrorMessage(err));
		}
	};

	const onRemove = async () => {
		try {
			await remove.mutateAsync({
				id: registrationId,
				playerId: player.id,
				token: editToken,
			});
			toast.success("Jugador quitado");
		} catch (err) {
			toast.error("No se pudo quitar", getApiErrorMessage(err));
		}
	};

	const onPhoto = async (file: File) => {
		setUploading(true);
		try {
			const presigned = await presign.mutateAsync({
				id: registrationId,
				token: editToken,
				body: {
					fileName: file.name,
					mimeType: file.type || "image/jpeg",
					mediaType: "image",
					fileSize: file.size,
				},
			});
			await uploadToPresignedUrl(presigned.uploadUrl, file);
			await update.mutateAsync({
				id: registrationId,
				playerId: player.id,
				token: editToken,
				body: { photoMediaId: presigned.mediaId },
			});
			toast.success("Foto subida");
		} catch (err) {
			toast.error("No se pudo subir la foto", getApiErrorMessage(err));
		} finally {
			setUploading(false);
		}
	};

	return (
		<div className="rounded-2xl border border-border bg-background/50 p-3">
			<div className="flex flex-wrap items-center gap-2">
				{player.photoUrl ? (
					<img
						src={player.photoUrl}
						alt={`Foto de ${player.firstName} ${player.lastName}`}
						className="size-10 rounded-full object-cover"
					/>
				) : (
					<span className="grid size-10 place-items-center rounded-full bg-accent text-xs font-bold text-foreground">
						{player.firstName.slice(0, 1)}
						{player.lastName.slice(0, 1)}
					</span>
				)}
				<Input
					value={firstName}
					onChange={(event) => setFirstName(event.target.value)}
					disabled={!editable}
					className="w-32"
					aria-label="Nombre"
				/>
				<Input
					value={lastName}
					onChange={(event) => setLastName(event.target.value)}
					disabled={!editable}
					className="w-32"
					aria-label="Apellido"
				/>
				<Input
					value={jerseyNumber}
					onChange={(event) => setJerseyNumber(event.target.value)}
					disabled={!editable}
					type="number"
					min={0}
					max={99}
					className="w-20"
					aria-label="Dorsal"
				/>
				<Input
					value={position}
					onChange={(event) => setPosition(event.target.value)}
					disabled={!editable}
					placeholder="Posición"
					className="w-28"
					aria-label="Posición"
				/>
				<label className="flex items-center gap-1.5 text-xs text-foreground">
					<input
						type="checkbox"
						checked={isCaptain}
						onChange={(event) => setIsCaptain(event.target.checked)}
						disabled={!editable}
					/>
					Capitán
				</label>
				{editable && (
					<>
						<label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-foreground">
							{uploading ? "Subiendo…" : "Foto"}
							<input
								type="file"
								accept="image/*"
								className="hidden"
								onChange={(event) => {
									const file = event.target.files?.[0];
									if (file) void onPhoto(file);
								}}
							/>
						</label>
						<Button size="sm" onClick={save} disabled={update.isPending}>
							Guardar
						</Button>
						<Button
							variant="ghost"
							size="icon-sm"
							icon={Trash2}
							aria-label="Quitar jugador"
							onClick={onRemove}
							disabled={remove.isPending}
						/>
					</>
				)}
			</div>
			{!editable && player.isCaptain && (
				<Badge variant="secondary" className="mt-2">
					Capitán
				</Badge>
			)}
		</div>
	);
}
