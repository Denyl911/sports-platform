import { getApiErrorMessage, queryKeys, unwrap } from "@sports/api-client";
import {
	useAddTournamentMember,
	useCreateEdition,
	useDeleteEdition,
	useRemoveMembership,
	useSports,
	useTournamentEditions,
	useTournamentMembers,
	useUpdateEdition,
	useUpdateMembershipRole,
	useUpdateTournament,
	useUsers,
} from "@sports/api-client/hooks";
import {
	ArrowRight,
	Badge,
	Button,
	CalendarDays,
	Card,
	DatePicker,
	DateTimePicker,
	DECORATIVE,
	EditDialog,
	EmptyState,
	Field,
	FuseButton,
	Input,
	Layers,
	Pencil,
	Plus,
	Save,
	Select,
	Skeleton,
	Trash2,
	toast,
	UserCog,
	useConfirm,
} from "@sports/ui";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { AdminNextStep } from "../../../components/AdminNextStep";
import { AdminPageHeader } from "../../../components/AdminPageHeader";
import { AdminTabs } from "../../../components/AdminTabs";
import { AdminPanel } from "../../../components/admin-ui";
import CategoryField from "../../../components/CategoryField";
import { api } from "../../../lib/api";
import {
	CATEGORIES,
	EDITION_STATUS,
	type EditionStatus,
} from "../../../lib/categories";
import {
	dateOnlyInput,
	formatDateOnly,
	localDateTimeInput,
} from "../../../lib/fixture-date";
import { ROLE_INFO } from "../../../lib/roles";

export const Route = createFileRoute("/admin/tournaments/$tournamentId")({
	component: AdminTournamentDetailPage,
});

const TOURNAMENT_TABS = ["overview", "editions", "members"] as const;
type TournamentTab = (typeof TOURNAMENT_TABS)[number];

function readTournamentTab(raw: unknown): TournamentTab | undefined {
	return TOURNAMENT_TABS.find((tab) => tab === raw);
}

function AdminTournamentDetailPage() {
	const { tournamentId } = Route.useParams();
	const { data: tournamentData } = useQuery({
		queryKey: queryKeys.tournaments.detail(tournamentId),
		queryFn: () => unwrap(api.tournaments({ tournamentId }).get()),
	});
	const { data: editionsData, isPending: editionsPending } =
		useTournamentEditions(api, tournamentId);
	const update = useUpdateTournament(api);
	const createEdition = useCreateEdition(api);
	const navigate = useNavigate();
	const deleteEdition = useDeleteEdition(api);

	const t = tournamentData as
		| {
				id: string;
				slug: string;
				name: string;
				sportId: string;
				description?: string | null;
		  }
		| undefined;
	const editions =
		(
			editionsData as
				| {
						items: Array<{
							id: string;
							name: string;
							status: string;
							category: string;
							startDate?: string | null;
							endDate?: string | null;
							registrationOpensAt?: string | Date | null;
							registrationClosesAt?: string | Date | null;
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];

	const search = Route.useSearch() as { tab?: string };
	const activeTab: TournamentTab =
		readTournamentTab(search.tab) ??
		(editions.length === 0 ? "editions" : "overview");
	const setTab = (tab: TournamentTab) => {
		void navigate({
			to: "/admin/tournaments/$tournamentId",
			params: { tournamentId },
			search: { tab },
		});
	};
	const { data: sportsData } = useSports(api);
	const sportName = (
		(sportsData as { items: Array<{ id: string; name: string }> } | undefined)
			?.items ?? []
	).find((sport) => sport.id === t?.sportId)?.name;

	const [name, setName] = React.useState("");
	const [eName, setEName] = React.useState("");
	const [eCategory, setECategory] = React.useState("open");
	const [eStatus, setEStatus] = React.useState<EditionStatus>("draft");
	const [eStartDate, setEStartDate] = React.useState("");
	const [eEndDate, setEEndDate] = React.useState("");
	const [eRegOpens, setERegOpens] = React.useState("");
	const [eRegCloses, setERegCloses] = React.useState("");
	const [eNameError, setENameError] = React.useState<string | null>(null);
	const [eDatesError, setEDatesError] = React.useState<string | null>(null);
	const [eWindowError, setEWindowError] = React.useState<string | null>(null);
	const [eFormError, setEFormError] = React.useState<string | null>(null);
	const [editingEdition, setEditingEdition] = React.useState<
		(typeof editions)[number] | null
	>(null);

	React.useEffect(() => {
		if (t) setName(t.name);
	}, [t]);

	if (!t)
		return (
			<div className="space-y-3">
				<Skeleton className="h-10 w-64 rounded-xl" />
				<Skeleton className="h-40 rounded-xl" />
				<Skeleton className="h-40 rounded-xl" />
			</div>
		);

	const onUpdate = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await update.mutateAsync({ tournamentId, body: { name } });
			toast.success("Torneo guardado");
		} catch (err) {
			toast.error("No se pudo guardar el torneo", getApiErrorMessage(err));
		}
	};

	const onCreateEdition = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		const trimmed = eName.trim();
		setENameError(null);
		setEDatesError(null);
		setEWindowError(null);
		setEFormError(null);
		if (!trimmed) {
			setENameError("Poné un nombre para la edición.");
			return;
		}
		if (eStartDate && eEndDate && eStartDate > eEndDate) {
			setEDatesError("La fecha de fin no puede ser anterior al inicio.");
			return;
		}
		if (eRegOpens && eRegCloses && eRegOpens > eRegCloses) {
			setEWindowError("La inscripción no puede cerrar antes de abrir.");
			return;
		}
		try {
			const created = (await createEdition.mutateAsync({
				tournamentId,
				body: {
					name: trimmed,
					category: eCategory,
					status: eStatus,
					...(eStartDate ? { startDate: eStartDate } : {}),
					...(eEndDate ? { endDate: eEndDate } : {}),
					registrationOpensAt: eRegOpens ? new Date(eRegOpens) : null,
					registrationClosesAt: eRegCloses ? new Date(eRegCloses) : null,
				},
			})) as { id?: string } | undefined;
			setEName("");
			setEStatus("draft");
			setEStartDate("");
			setEEndDate("");
			setERegOpens("");
			setERegCloses("");
			toast.success("Edición creada", `«${trimmed}» está lista.`, {
				label: "Abrir edición",
				onClick: () => {
					if (created?.id) {
						navigate({
							to: "/admin/editions/$editionId",
							params: { editionId: created.id },
							search: { tournamentId },
						});
					}
				},
			});
		} catch (err) {
			const message = getApiErrorMessage(err);
			if (/nombre|existe|duplic/i.test(message)) {
				setENameError(message);
			} else if (/fecha|rango|inicio|fin/i.test(message)) {
				setEDatesError(message);
			} else {
				setEFormError(message);
			}
		}
	};

	return (
		<div className="space-y-6">
			<AdminBreadcrumbs
				pieces={[
					{ label: "Torneos", to: "/admin/tournaments" },
					{ label: t.name },
				]}
			/>
			<AdminPageHeader
				kicker="Torneo"
				title={t.name}
				description={
					sportName
						? `Competición de ${sportName}.`
						: "La competición y sus ediciones."
				}
				actions={
					<>
						<Button
							variant="outline"
							size="sm"
							onClick={() =>
								void navigator.clipboard
									.writeText(`${window.location.origin}/t/${t.slug}`)
									.then(() =>
										toast.success("Link copiado", "Landing del torneo"),
									)
							}
						>
							Copiar landing
						</Button>
						<Button
							variant="outline"
							size="sm"
							onClick={() =>
								void navigator.clipboard
									.writeText(
										`${window.location.origin}/matches?tournamentId=${tournamentId}`,
									)
									.then(() =>
										toast.success("Link copiado", "Fixture del torneo"),
									)
							}
						>
							Copiar fixture
						</Button>
					</>
				}
			/>
			<AdminTabs
				tabs={[
					{ id: "overview", label: "Resumen" },
					{
						id: "editions",
						label: "Ediciones",
						icon: CalendarDays,
						count: editions.length,
					},
					{ id: "members", label: "Miembros", icon: UserCog },
				]}
				value={activeTab}
				onChange={setTab}
				ariaLabel="Secciones del torneo"
			/>
			{activeTab === "overview" && (
				<>
					{editions.length === 0 ? (
						<AdminNextStep
							icon={CalendarDays}
							title="Creá la edición"
							description="Es la temporada del torneo: habilita etapas, grupos y partidos."
							action={
								<Button
									size="sm"
									icon={Plus}
									onClick={() => setTab("editions")}
								>
									Crear edición
								</Button>
							}
						/>
					) : (
						<AdminNextStep
							icon={Layers}
							title="Abrí la edición"
							description={`«${editions[0]?.name}» espera sus etapas y equipos.`}
							action={
								<Link
									to="/admin/editions/$editionId"
									params={{ editionId: editions[0]!.id }}
									search={{ tournamentId }}
									className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline"
								>
									Abrir edición
								</Link>
							}
						/>
					)}
					<AdminPanel
						title="Datos del torneo"
						description="El nombre y la descripción que ven los participantes."
					>
						<form
							onSubmit={onUpdate}
							className="flex flex-wrap items-end gap-3"
						>
							<Field
								label="Nombre del torneo"
								htmlFor="tournament-name"
								className="min-w-56 flex-1"
							>
								<Input
									id="tournament-name"
									value={name}
									onChange={(e) => setName(e.target.value)}
								/>
							</Field>
							<Button type="submit" icon={Save} disabled={update.isPending}>
								Guardar
							</Button>
						</form>
					</AdminPanel>
				</>
			)}

			{activeTab === "editions" && (
				<AdminPanel
					title="Ediciones"
					description="La edición es la temporada concreta del torneo: fechas, categoría y ventana de inscripción. Sin edición no hay etapas ni partidos."
				>
					<form onSubmit={onCreateEdition} className="space-y-4">
						<div className="flex flex-wrap items-start gap-3">
							<Field
								label="Nombre"
								htmlFor="edition-name"
								error={eNameError}
								className="min-w-56 flex-1"
							>
								<Input
									id="edition-name"
									value={eName}
									onChange={(e) => setEName(e.target.value)}
									placeholder="2026"
									required
								/>
							</Field>
							<Field
								label="Categoría"
								htmlFor="edition-category"
								className="w-48"
							>
								<CategoryField
									id="edition-category"
									value={eCategory}
									onChange={setECategory}
								/>
							</Field>
						</div>
						<div className="flex flex-wrap items-start gap-3">
							<Field label="Inicio" htmlFor="edition-start" className="w-44">
								<DatePicker
									id="edition-start"
									value={eStartDate}
									onChange={setEStartDate}
									placeholder="Inicio"
								/>
							</Field>
							<Field
								label="Fin"
								htmlFor="edition-end"
								error={eDatesError}
								className="w-44"
							>
								<DatePicker
									id="edition-end"
									value={eEndDate}
									onChange={setEEndDate}
									placeholder="Fin"
								/>
							</Field>
							<Button
								type="submit"
								icon={Plus}
								className="sm:mt-6"
								disabled={createEdition.isPending || !eName.trim()}
							>
								{createEdition.isPending ? "Creando…" : "Crear edición"}
							</Button>
						</div>
						<div className="flex flex-wrap items-start gap-3">
							<Field
								label="Inscripción desde"
								htmlFor="edition-reg-opens"
								className="w-52"
							>
								<DateTimePicker
									id="edition-reg-opens"
									value={eRegOpens}
									onChange={setERegOpens}
									placeholder="Apertura"
								/>
							</Field>
							<Field
								label="Inscripción hasta"
								htmlFor="edition-reg-closes"
								error={eWindowError}
								className="w-52"
							>
								<DateTimePicker
									id="edition-reg-closes"
									value={eRegCloses}
									onChange={setERegCloses}
									placeholder="Cierre"
								/>
							</Field>
						</div>
						{eFormError && (
							<p role="alert" className="m-0 text-sm text-destructive">
								{eFormError}
							</p>
						)}
					</form>
					{editionsPending ? (
						<div className="mt-4 grid gap-2 sm:grid-cols-2">
							<Skeleton className="h-28 rounded-xl" />
							<Skeleton className="h-28 rounded-xl" />
							<Skeleton className="h-28 rounded-xl" />
							<Skeleton className="h-28 rounded-xl" />
						</div>
					) : editions.length === 0 ? (
						<EmptyState
							className="mt-4"
							icon={CalendarDays}
							title="Sin ediciones todavía"
							description="Crea la primera con el formulario de arriba: es el paso 2 de la cadena y habilita las etapas, los grupos y los partidos."
						/>
					) : (
						<div className="mt-4 grid gap-2 sm:grid-cols-2">
							{editions.map((ed) => (
								<Card
									key={ed.id}
									className="group flex flex-col justify-between gap-3 p-4"
								>
									<div className="flex items-start justify-between gap-2">
										<div className="min-w-0">
											<div className="truncate text-sm font-bold">
												{ed.name}
											</div>
											<div className="mt-2 flex flex-wrap gap-1.5">
												<Badge variant="secondary">
													{EDITION_STATUS[
														ed.status as keyof typeof EDITION_STATUS
													]?.label ?? ed.status}
												</Badge>
												<Badge variant="outline">
													{CATEGORIES[ed.category as keyof typeof CATEGORIES]
														?.label ?? ed.category}
												</Badge>
											</div>
											<div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
												<CalendarDays
													{...DECORATIVE}
													className="size-3.5 shrink-0"
												/>
												{ed.startDate
													? formatDateOnly(ed.startDate)
													: ed.endDate
														? "Sin inicio"
														: "Sin fechas"}
												{ed.endDate && ` – ${formatDateOnly(ed.endDate)}`}
											</div>
											{ed.registrationOpensAt && (
												<div className="mt-1 text-xs text-muted-foreground">
													Inscripción:{" "}
													{new Date(ed.registrationOpensAt).toLocaleString(
														"es-AR",
														{ dateStyle: "short", timeStyle: "short" },
													)}
													{ed.registrationClosesAt &&
														` – ${new Date(
															ed.registrationClosesAt,
														).toLocaleString("es-AR", {
															dateStyle: "short",
															timeStyle: "short",
														})}`}
												</div>
											)}
										</div>
										<div className="flex shrink-0 gap-1">
											<Button
												variant="ghost"
												size="icon-sm"
												icon={Pencil}
												aria-label="Editar"
												title="Editar"
												onClick={() => setEditingEdition(ed)}
											/>
											<FuseButton
												label="Eliminar"
												doneLabel="Eliminada"
												undoLabel="Deshacer"
												size="sm"
												undoWindow={4000}
												commitOn="fuseEnd"
												icon={<Trash2 {...DECORATIVE} className="size-3.5" />}
												onCommit={() => {
													deleteEdition.mutate(ed.id, {
														onSuccess: () => toast.success("Edición eliminada"),
														onError: (err) =>
															toast.error(
																"No se pudo eliminar la edición",
																getApiErrorMessage(err),
															),
													});
												}}
												onUndo={() => toast.success("Eliminación cancelada")}
											/>
										</div>
									</div>
									<Link
										to="/admin/editions/$editionId"
										params={{ editionId: ed.id }}
										search={{ tournamentId }}
										className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-foreground no-underline"
									>
										Etapas
										<ArrowRight
											{...DECORATIVE}
											className="size-4 transition-transform group-hover:translate-x-0.5"
										/>
									</Link>
								</Card>
							))}
						</div>
					)}
				</AdminPanel>
			)}
			{editingEdition && (
				<EditionEditDialog
					edition={editingEdition}
					onClose={() => setEditingEdition(null)}
				/>
			)}

			{activeTab === "members" && (
				<Card className="p-4">
					<h3 className="font-bold">Miembros</h3>
					<TournamentMembers tournamentId={tournamentId} />
				</Card>
			)}
		</div>
	);
}

type MemberRole = "organizer" | "referee" | "statistician" | "viewer_staff";

function TournamentMembers({ tournamentId }: { tournamentId: string }) {
	const { data: membersData } = useTournamentMembers(api, tournamentId);
	const { data: usersData } = useUsers(api);
	const addMember = useAddTournamentMember(api);

	const members =
		(
			membersData as
				| {
						items: Array<{
							membership: { id: string; userId: string; role: string };
							user: { id: string; fullName: string; email: string };
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];
	const users =
		(
			usersData as
				| {
						items: Array<{ id: string; fullName: string; email: string }>;
						total: number;
				  }
				| undefined
		)?.items ?? [];
	const memberUserIds = new Set(members.map((m) => m.membership.userId));
	const candidates = users.filter((u) => !memberUserIds.has(u.id));

	const [userId, setUserId] = React.useState("");
	const [role, setRole] = React.useState<MemberRole>("referee");

	React.useEffect(() => {
		if (candidates.length && !candidates.some((c) => c.id === userId)) {
			setUserId(candidates[0]!.id);
		}
	}, [candidates, userId]);

	const onAdd = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await addMember.mutateAsync({
				userId,
				body: { tournamentId, userId, role },
			});
			toast.success("Miembro asignado");
		} catch (err) {
			toast.error("No se pudo asignar el miembro", getApiErrorMessage(err));
		}
	};

	return (
		<div className="mt-3">
			<p className="text-sm text-muted-foreground">
				Asignar árbitro, estadístico u organizador. Requiere rol de organizador
				en el torneo.
			</p>
			<form onSubmit={onAdd} className="mt-2 flex flex-wrap gap-2">
				<Select
					value={userId}
					onChange={(e) => setUserId(e.target.value)}
					className="flex-1 min-w-40"
				>
					{candidates.map((u) => (
						<option key={u.id} value={u.id}>
							{u.fullName} ({u.email})
						</option>
					))}
				</Select>
				<Select
					value={role}
					onChange={(e) => setRole(e.target.value as MemberRole)}
					className="w-40"
				>
					{(
						Object.entries(ROLE_INFO) as [
							keyof typeof ROLE_INFO,
							(typeof ROLE_INFO)[keyof typeof ROLE_INFO],
						][]
					).map(([value, { label }]) => (
						<option key={value} value={value}>
							{label}
						</option>
					))}
				</Select>
				<Button
					type="submit"
					icon={Plus}
					disabled={addMember.isPending || !userId}
				>
					Asignar
				</Button>
			</form>
			<div className="mt-3 space-y-1">
				{members.map(({ membership, user }) => (
					<TournamentMemberRow
						key={membership.id}
						membership={membership}
						userName={user.fullName}
						userEmail={user.email}
					/>
				))}
				{members.length === 0 && (
					<EmptyState
						icon={UserCog}
						title="Sin miembros"
						description="Asigna referees, estadísticos u organizadores con el formulario de arriba."
						className="mt-3"
					/>
				)}
			</div>
		</div>
	);
}

function TournamentMemberRow({
	membership,
	userName,
	userEmail,
}: {
	membership: { id: string; userId: string; role: string };
	userName: string;
	userEmail: string;
}) {
	const updateRole = useUpdateMembershipRole(api);
	const remove = useRemoveMembership(api);
	const confirm = useConfirm();
	const [role, setRole] = React.useState<MemberRole>(
		membership.role as MemberRole,
	);

	const onSave = async () => {
		try {
			await updateRole.mutateAsync({
				memberId: membership.id,
				body: { role },
			});
			toast.success("Rol del miembro actualizado");
		} catch (err) {
			toast.error("No se pudo actualizar el rol", getApiErrorMessage(err));
		}
	};

	const onRemove = async () => {
		const ok = await confirm({
			title: "Quitar miembro",
			description: `Se quita a «${userName}» del torneo. No se puede deshacer.`,
			confirmLabel: "Quitar",
		});
		if (!ok) return;
		try {
			await remove.mutateAsync(membership.id);
			toast.success("Miembro quitado");
		} catch (err) {
			toast.error("No se pudo quitar el miembro", getApiErrorMessage(err));
		}
	};

	return (
		<div className="rounded-lg border border-border bg-accent/60 p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
			<span className="flex items-center gap-2">
				<span>
					{userName}{" "}
					<span className="text-muted-foreground">({userEmail})</span>
				</span>
				<Badge variant="secondary">
					{ROLE_INFO[membership.role as keyof typeof ROLE_INFO]?.label ??
						membership.role}
				</Badge>
			</span>
			<div className="flex items-center gap-2">
				<Select
					value={role}
					onChange={(e) => setRole(e.target.value as MemberRole)}
					className="w-36"
				>
					{(
						Object.entries(ROLE_INFO) as [
							keyof typeof ROLE_INFO,
							(typeof ROLE_INFO)[keyof typeof ROLE_INFO],
						][]
					).map(([value, { label }]) => (
						<option key={value} value={value}>
							{label}
						</option>
					))}
				</Select>
				<Button variant="ghost" size="sm" icon={Save} onClick={onSave}>
					Guardar
				</Button>
				<Button
					variant="destructive"
					size="sm"
					icon={Trash2}
					onClick={onRemove}
				>
					Quitar
				</Button>
			</div>
		</div>
	);
}

function EditionEditDialog({
	edition,
	onClose,
}: {
	edition: {
		id: string;
		name: string;
		status: string;
		category: string;
		startDate?: string | null;
		endDate?: string | null;
		registrationOpensAt?: string | Date | null;
		registrationClosesAt?: string | Date | null;
	};
	onClose: () => void;
}) {
	const updateEdition = useUpdateEdition(api);
	const [name, setName] = React.useState(edition.name);
	const [category, setCategory] = React.useState(edition.category);
	const [status, setStatus] = React.useState<EditionStatus>(
		edition.status as EditionStatus,
	);
	const [startDate, setStartDate] = React.useState(
		dateOnlyInput(edition.startDate),
	);
	const [endDate, setEndDate] = React.useState(dateOnlyInput(edition.endDate));
	const [regOpens, setRegOpens] = React.useState(
		localDateTimeInput(edition.registrationOpensAt),
	);
	const [regCloses, setRegCloses] = React.useState(
		localDateTimeInput(edition.registrationClosesAt),
	);
	const [nameError, setNameError] = React.useState<string | null>(null);
	const [datesError, setDatesError] = React.useState<string | null>(null);
	const [windowError, setWindowError] = React.useState<string | null>(null);
	const [formError, setFormError] = React.useState<string | null>(null);

	const onSubmit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		const trimmed = name.trim();
		setNameError(null);
		setDatesError(null);
		setWindowError(null);
		setFormError(null);
		if (!trimmed) {
			setNameError("Poné un nombre para la edición.");
			return;
		}
		if (startDate && endDate && startDate > endDate) {
			setDatesError("La fecha de fin no puede ser anterior al inicio.");
			return;
		}
		if (regOpens && regCloses && regOpens > regCloses) {
			setWindowError("La inscripción no puede cerrar antes de abrir.");
			return;
		}
		try {
			await updateEdition.mutateAsync({
				editionId: edition.id,
				body: {
					name: trimmed,
					category,
					status,
					...(startDate ? { startDate } : {}),
					...(endDate ? { endDate } : {}),
					registrationOpensAt: regOpens ? new Date(regOpens) : null,
					registrationClosesAt: regCloses ? new Date(regCloses) : null,
				},
			});
			toast.success("Edición guardada");
			onClose();
		} catch (err) {
			const message = getApiErrorMessage(err);
			if (/nombre|existe|duplic/i.test(message)) setNameError(message);
			else if (/fecha|rango|inicio|fin/i.test(message)) setDatesError(message);
			else setFormError(message);
		}
	};

	return (
		<EditDialog
			open
			onClose={onClose}
			title={`Editar edición ${edition.name}`}
			description="El estado sólo avanza en orden y las fechas deben ser coherentes."
			footer={
				<>
					<Button variant="ghost" size="sm" onClick={onClose}>
						Cancelar
					</Button>
					<Button
						size="sm"
						icon={Save}
						onClick={onSubmit}
						disabled={updateEdition.isPending}
					>
						Guardar
					</Button>
				</>
			}
		>
			<form onSubmit={onSubmit} className="space-y-3">
				<Field label="Nombre" htmlFor="edition-edit-name" error={nameError}>
					<Input
						id="edition-edit-name"
						value={name}
						onChange={(e) => setName(e.target.value)}
						required
					/>
				</Field>
				<div className="grid gap-3 sm:grid-cols-2">
					<Field label="Categoría" htmlFor="edition-edit-category">
						<CategoryField
							id="edition-edit-category"
							value={category}
							onChange={setCategory}
						/>
					</Field>
					<Field label="Estado" htmlFor="edition-edit-status">
						<Select
							id="edition-edit-status"
							value={status}
							onChange={(e) => setStatus(e.target.value as EditionStatus)}
						>
							{(
								Object.entries(EDITION_STATUS) as [
									keyof typeof EDITION_STATUS,
									(typeof EDITION_STATUS)[keyof typeof EDITION_STATUS],
								][]
							).map(([value, { label }]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</Select>
					</Field>
				</div>
				<div className="grid gap-3 sm:grid-cols-2">
					<Field label="Inicio" htmlFor="edition-edit-start">
						<DatePicker
							id="edition-edit-start"
							value={startDate}
							onChange={setStartDate}
							placeholder="Inicio"
						/>
					</Field>
					<Field label="Fin" htmlFor="edition-edit-end" error={datesError}>
						<DatePicker
							id="edition-edit-end"
							value={endDate}
							onChange={setEndDate}
							placeholder="Fin"
						/>
					</Field>
				</div>
				<div className="grid gap-3 sm:grid-cols-2">
					<Field label="Inscripción desde" htmlFor="edition-edit-reg-opens">
						<DateTimePicker
							id="edition-edit-reg-opens"
							value={regOpens}
							onChange={setRegOpens}
							placeholder="Apertura"
						/>
					</Field>
					<Field
						label="Inscripción hasta"
						htmlFor="edition-edit-reg-closes"
						error={windowError}
					>
						<DateTimePicker
							id="edition-edit-reg-closes"
							value={regCloses}
							onChange={setRegCloses}
							placeholder="Cierre"
						/>
					</Field>
				</div>
				{formError && (
					<p role="alert" className="m-0 text-sm text-destructive">
						{formError}
					</p>
				)}
			</form>
		</EditDialog>
	);
}
