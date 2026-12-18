import { getApiErrorMessage } from "@sports/api-client";
import {
	useAdvanceStage,
	useAutoCreateGroups,
	useClubs,
	useCreateClub,
	useCreateGroup,
	useCreateInvitation,
	useCreateTeam,
	useDeactivateInvitation,
	useDeleteGroup,
	useGenerateBracket,
	useGroupsByStage,
	useRegisterTeam,
	useRegistrationsByStage,
	useStageInvitations,
	useStageQualifiers,
	useStagesByEdition,
	useTeams,
	useUnregisterTeam,
	useUpdateGroup,
	useUpdateStage,
} from "@sports/api-client/hooks";
import {
	Badge,
	Button,
	Card,
	DateTimePicker,
	EditDialog,
	EmptyState,
	Field,
	Input,
	Label,
	Layers,
	ListOrdered,
	Plus,
	Save,
	Select,
	Skeleton,
	Sparkles,
	Swords,
	Table2,
	Trash2,
	Trophy,
	toast,
	Users,
	useConfirm,
} from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import * as React from "react";
import {
	AdminBreadcrumbs,
	useEditionName,
	useStageName,
	useTournamentName,
} from "../../../components/AdminBreadcrumbs";
import { type AdminTabItem, AdminTabs } from "../../../components/AdminTabs";
import { useCanTournamentRole } from "../../../components/RoleGuard";
import { StageFixture } from "../../../components/StageFixture";
import {
	type BoardGroup,
	StageGroupsBoard,
} from "../../../components/StageGroupsBoard";
import { StandingsBoard } from "../../../components/StandingsBoard";
import { api } from "../../../lib/api";

/**
 * Las secciones de la etapa, en el orden de la cadena. La sección activa
 * viaja en la URL (?tab=fixture) junto al editionId/tournamentId que ya
 * trae la página: un deep-link abre en la sección pedida sin perder contexto.
 */
type StageTab = "teams" | "groups" | "standings" | "advance" | "fixture";

const STAGE_TABS: ReadonlyArray<AdminTabItem<StageTab>> = [
	{ id: "teams", label: "Inscripciones", icon: Users },
	{ id: "groups", label: "Grupos", icon: Table2 },
	{ id: "standings", label: "Posiciones", icon: ListOrdered },
	{ id: "advance", label: "Avance", icon: Trophy },
	{ id: "fixture", label: "Fixture", icon: Swords },
];

/** Un tab inválido en la URL se ignora, no rompe (idiom cast + normalizador).
 * `invite` fue un tab propio: sus links viejos abren Inscripciones. */
function readStageTab(raw: unknown): StageTab | undefined {
	if (raw === "invite") return "teams";
	return STAGE_TABS.find((tab) => tab.id === raw)?.id;
}

export const Route = createFileRoute("/admin/stages/$stageId")({
	component: AdminStageDetailPage,
});

function AdminStageDetailPage() {
	const { stageId } = Route.useParams();
	const navigate = useNavigate();
	// editionId/tournamentId llegan por search desde la página padre
	// (no existen endpoints GET single de stage/edition en la API).
	const search = Route.useSearch() as {
		editionId?: string;
		tournamentId?: string;
		tab?: string;
	};
	const editionId = search.editionId ?? null;
	const tournamentId = search.tournamentId ?? null;
	const tournamentName = useTournamentName(tournamentId);
	const editionName = useEditionName(tournamentId, editionId ?? "");
	const stageName = useStageName(editionId, stageId);

	const { data: groupsData, isPending: groupsPending } = useGroupsByStage(
		api,
		stageId,
	);
	const { data: regsData, isPending: regsPending } = useRegistrationsByStage(
		api,
		stageId,
	);
	const { data: teamsData } = useTeams(api, tournamentId ?? "", undefined, {
		enabled: !!tournamentId,
	});

	const createGroup = useCreateGroup(api);
	const deleteGroup = useDeleteGroup(api);
	const registerTeam = useRegisterTeam(api);
	const createTeam = useCreateTeam(api);
	const { data: clubsData } = useClubs(api, tournamentId ?? "", undefined, {
		enabled: !!tournamentId,
	});
	const confirm = useConfirm();

	const groups =
		(
			groupsData as
				| { items: Array<{ id: string; name: string }>; total: number }
				| undefined
		)?.items ?? [];
	const registrations =
		(
			regsData as
				| {
						items: Array<{
							registration: {
								id: string;
								teamId: string;
								groupId: string | null;
								position: number | null;
							};
							team: { id: string; name: string };
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];
	const teams =
		(
			teamsData as
				| { items: Array<{ id: string; name: string }>; total: number }
				| undefined
		)?.items ?? [];
	const registeredTeamIds = new Set(registrations.map((item) => item.team.id));
	const availableTeams = teams.filter(
		(team) => !registeredTeamIds.has(team.id),
	);
	const groupNameById = new Map(groups.map((group) => [group.id, group.name]));
	const unassignedCount = registrations.filter(
		(item) => item.registration.groupId === null,
	).length;

	// Sin ?tab=, la página abre en la sección que el estado pide **al entrar**:
	// después de la primera lectura la elección queda fija. Antes, inscribir al
	// segundo equipo cambiaba el default y saltaba a Grupos sin que nadie lo
	// pidiera.
	const defaultTabRef = React.useRef<StageTab | null>(null);
	if (defaultTabRef.current === null && !groupsPending && !regsPending) {
		// Los grupos son opcionales: con equipos suficientes el paso natural es
		// el fixture. Grupos queda como tab y como sugerencia, no como desvío.
		defaultTabRef.current = registrations.length < 2 ? "teams" : "fixture";
	}
	const activeTab =
		readStageTab(search.tab) ?? defaultTabRef.current ?? "teams";
	const { can: canManage } = useCanTournamentRole(
		tournamentId ?? null,
		"organizer",
	);
	const effectiveTab: StageTab = canManage ? activeTab : "fixture";
	const visibleTabs = canManage
		? STAGE_TABS
		: STAGE_TABS.filter((tab) => tab.id === "fixture");
	const setTab = (tab: StageTab) => {
		void navigate({
			to: "/admin/stages/$stageId",
			params: { stageId },
			search: {
				editionId: editionId ?? undefined,
				tournamentId: tournamentId ?? undefined,
				tab,
			},
		});
	};

	// Avance entre etapas: la regla vive en la etapa (advancementRules) y el
	// destino es la etapa con el menor sequenceOrder mayor dentro de la edición.
	const { data: editionStagesData } = useStagesByEdition(api, editionId ?? "");
	const editionStages =
		(
			editionStagesData as
				| {
						items: Array<{
							id: string;
							name: string;
							stageType: string;
							sequenceOrder: number;
							advancementRules?: {
								qualifyPerGroup?: number | null;
								qualifyTop?: number | null;
								seeding?: string;
							} | null;
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];
	const currentStage = editionStages.find((s) => s.id === stageId);
	const nextStage = editionStages
		.filter((s) => s.sequenceOrder > (currentStage?.sequenceOrder ?? 0))
		.sort((a, b) => a.sequenceOrder - b.sequenceOrder)[0];
	// El avance existe cuando hay a dónde avanzar y equipos suficientes para
	// calcular una previa: con grupos hace falta que estén repartidos; sin
	// grupos, alcanza con los inscriptos (tabla general o llave).
	const hasGroupedTeams = registrations.some(
		(item) => item.registration.groupId !== null,
	);
	const canAdvance =
		!!currentStage &&
		!!nextStage &&
		(groups.length > 0 ? hasGroupedTeams : registrations.length > 0);
	// La llave sí es de la propia etapa: no depende de la siguiente.
	const canGenerateBracket =
		currentStage?.stageType === "single_elimination" ||
		currentStage?.stageType === "double_elimination";
	const showAdvanceSection = canAdvance || canGenerateBracket;

	const { data: qualifiersData } = useStageQualifiers(api, stageId);
	const qualifiers =
		(
			qualifiersData as
				| {
						rule: {
							qualifyPerGroup?: number | null;
							qualifyTop?: number | null;
							seeding?: string;
						} | null;
						items: Array<{
							groupId: string | null;
							groupName: string;
							position: number;
							qualified: boolean;
							team: { id: string; name: string };
							stats?: {
								played: number;
								won: number;
								drawn: number;
								lost: number;
								points: number;
								scoreFor: number;
								scoreAgainst: number;
							};
						}>;
				  }
				| undefined
		)?.items ?? [];
	const qualifiersRule =
		(
			qualifiersData as
				| {
						rule: {
							qualifyPerGroup?: number | null;
							qualifyTop?: number | null;
							seeding?: string;
						} | null;
				  }
				| undefined
		)?.rule ?? null;

	const advanceStage = useAdvanceStage(api);
	const generateBracket = useGenerateBracket(api);
	const updateStage = useUpdateStage(api);

	const [qualifyPerGroup, setQualifyPerGroup] = React.useState("");
	const [qualifyTop, setQualifyTop] = React.useState("");
	const [seeding, setSeeding] = React.useState("linear");

	React.useEffect(() => {
		setQualifyPerGroup(
			currentStage?.advancementRules?.qualifyPerGroup
				? String(currentStage.advancementRules.qualifyPerGroup)
				: "",
		);
		setQualifyTop(
			currentStage?.advancementRules?.qualifyTop
				? String(currentStage.advancementRules.qualifyTop)
				: "",
		);
		if (currentStage?.advancementRules?.seeding) {
			setSeeding(currentStage.advancementRules.seeding);
		}
	}, [currentStage]);

	const onSaveAdvancement = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await updateStage.mutateAsync({
				stageId,
				body: {
					advancementRules: {
						// El campo que no aplica se limpia: una etapa que pasa de
						// grupos a tabla general no debe conservar la regla vieja.
						qualifyPerGroup:
							groups.length > 0 && qualifyPerGroup
								? Number(qualifyPerGroup)
								: null,
						qualifyTop:
							groups.length === 0 && qualifyTop ? Number(qualifyTop) : null,
						seeding: seeding as "cross" | "linear",
					},
				},
			});
			toast.success("Regla de avance guardada");
		} catch (err) {
			toast.error("No se pudo guardar la regla", getApiErrorMessage(err));
		}
	};

	const onAdvance = async () => {
		try {
			const r = await advanceStage.mutateAsync(stageId);
			if (r.synced) {
				toast.success(`Avance aplicado: ${r.registered} clasificados`);
			} else {
				toast.info(`Sin cambios: ${r.reason}`);
			}
		} catch (err) {
			toast.error("No se pudo aplicar el avance", getApiErrorMessage(err));
		}
	};

	const nextIsKnockout =
		nextStage?.stageType === "single_elimination" ||
		nextStage?.stageType === "double_elimination";
	const onAdvanceAndGenerate = async () => {
		if (!nextStage) return;
		try {
			const r = await advanceStage.mutateAsync(stageId);
			if (!r.synced) {
				toast.info(`Sin cambios: ${r.reason}`);
				return;
			}
			const bracket = await generateBracket.mutateAsync({
				stageId: nextStage.id,
			});
			toast.success(
				`${r.registered} clasificados · llave con ${bracket.created} partidos`,
			);
		} catch (err) {
			toast.error(
				"No se pudo aplicar el avance y generar la llave",
				getApiErrorMessage(err),
			);
		}
	};

	const onGenerateBracket = async (force = false) => {
		try {
			const r = await generateBracket.mutateAsync({ stageId, force });
			toast.success(`Llave generada: ${r.created} partidos`);
		} catch (err) {
			toast.error("No se pudo generar la llave", getApiErrorMessage(err));
		}
	};

	const [groupName, setGroupName] = React.useState("");
	const [teamId, setTeamId] = React.useState("");
	const [numGroups, setNumGroups] = React.useState(2);
	const autoCreateGroups = useAutoCreateGroups(api);
	const [editingGroup, setEditingGroup] = React.useState<
		(typeof groups)[number] | null
	>(null);
	const [showCreateTeam, setShowCreateTeam] = React.useState(false);
	const [newTeamName, setNewTeamName] = React.useState("");
	const [newTeamClubId, setNewTeamClubId] = React.useState("");
	const [showInviteDialog, setShowInviteDialog] = React.useState(false);
	const [invite, setInvite] = React.useState<{
		link: string;
		maxUses: number;
		expiresAt: string;
	} | null>(null);
	const createInvitation = useCreateInvitation(api);
	// El listado de invitaciones exige rol de organizador: un árbitro que solo
	// mira el fixture no debe disparar un 403.
	const { data: invitationsData } = useStageInvitations(api, stageId, {
		enabled: canManage,
	});
	const deactivateInvitation = useDeactivateInvitation(api);
	const invitations = (
		(
			invitationsData as
				| {
						items: Array<{
							id: string;
							token: string;
							expiresAt: string;
							maxUses: number;
							usesCount: number;
							isActive: boolean;
							createdAt: string;
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? []
	).sort(
		(a, b) =>
			Number(b.isActive) - Number(a.isActive) ||
			b.createdAt.localeCompare(a.createdAt),
	);

	React.useEffect(() => {
		if (availableTeams.length && !availableTeams.some((t) => t.id === teamId)) {
			setTeamId(availableTeams[0]!.id);
		}
	}, [availableTeams, teamId]);

	// Sugerencia de reparto: grupos de ~4 equipos, sin bajar de 2 ni pasar de 26.
	React.useEffect(() => {
		if (registrations.length >= 2) {
			setNumGroups(
				Math.max(2, Math.min(26, Math.round(registrations.length / 4))),
			);
		}
	}, [registrations.length]);

	const onCreateGroup = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await createGroup.mutateAsync({
				stageId,
				body: { name: groupName },
			});
			setGroupName("");
			toast.success("Grupo creado");
		} catch (err) {
			toast.error("No se pudo crear el grupo", getApiErrorMessage(err));
		}
	};

	const onDeleteGroup = async (groupId: string, name: string) => {
		const ok = await confirm({
			title: "Eliminar grupo",
			description: `Se elimina «${name}» y se sueltan sus inscripciones. No se puede deshacer.`,
			confirmLabel: "Eliminar",
		});
		if (!ok) return;
		try {
			await deleteGroup.mutateAsync(groupId);
			toast.success("Grupo eliminado");
		} catch (err) {
			toast.error("No se pudo eliminar el grupo", getApiErrorMessage(err));
		}
	};

	const onAutoCreateGroups = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await autoCreateGroups.mutateAsync({ stageId, numGroups });
			toast.success("Grupos creados y equipos repartidos");
		} catch (err) {
			toast.error("No se pudieron crear los grupos", getApiErrorMessage(err));
		}
	};

	const onDistributeUnassigned = async () => {
		try {
			await autoCreateGroups.mutateAsync({ stageId });
			toast.success("Equipos repartidos entre los grupos");
		} catch (err) {
			toast.error(
				"No se pudieron repartir los equipos",
				getApiErrorMessage(err),
			);
		}
	};

	const suggestGroups = (count: number) => {
		if (count < 2 || groups.length > 0 || activeTab === "groups") return;
		toast.info(
			"Ya hay equipos suficientes",
			"Armá grupos o generá el fixture para continuar.",
			{ label: "Ir a Grupos", onClick: () => setTab("groups") },
		);
	};

	const onRegister = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!teamId) {
			toast.error("Elige un equipo para inscribir");
			return;
		}
		try {
			await registerTeam.mutateAsync({ stageId, body: { teamId } });
			toast.success("Equipo inscrito");
			suggestGroups(registrations.length + 1);
		} catch (err) {
			toast.error("No se pudo inscribir el equipo", getApiErrorMessage(err));
		}
	};

	const onCreateTeam = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!tournamentId) {
			toast.error("Falta el torneo en la URL");
			return;
		}
		try {
			const team = (await createTeam.mutateAsync({
				tournamentId,
				name: newTeamName,
				clubId: newTeamClubId || undefined,
			})) as { id: string };
			// Inscribir automáticamente el equipo recién creado
			await registerTeam.mutateAsync({ stageId, body: { teamId: team.id } });
			toast.success("Equipo creado e inscripto");
			suggestGroups(registrations.length + 1);
			setShowCreateTeam(false);
			setNewTeamName("");
			setNewTeamClubId("");
		} catch (err) {
			toast.error("No se pudo crear el equipo", getApiErrorMessage(err));
		}
	};

	const onCreateInvitation = async (options: {
		maxUses: number;
		expiresAt?: string;
	}) => {
		try {
			const result = await createInvitation.mutateAsync({
				stageId,
				maxUses: options.maxUses,
				...(options.expiresAt
					? { expiresAt: new Date(options.expiresAt).toISOString() }
					: {}),
			});
			const baseUrl = window.location.origin;
			setInvite({
				link: `${baseUrl}/invite/${result.token}`,
				maxUses: result.maxUses,
				expiresAt: result.expiresAt,
			});
			toast.success("Link de invitación creado");
		} catch (err) {
			toast.error("No se pudo crear la invitación", getApiErrorMessage(err));
		}
	};

	const copyInvitationLink = (token: string) => {
		const origin = typeof window === "undefined" ? "" : window.location.origin;
		void navigator.clipboard
			.writeText(`${origin}/invite/${token}`)
			.then(() => toast.success("Link copiado"))
			.catch(() => toast.error("No se pudo copiar el link"));
	};

	const onRevokeInvitation = async (token: string) => {
		const ok = await confirm({
			title: "Revocar invitación",
			description:
				"El link deja de aceptar inscripciones. No se puede deshacer.",
			confirmLabel: "Revocar",
		});
		if (!ok) return;
		try {
			await deactivateInvitation.mutateAsync(token);
			toast.success("Invitación revocada");
		} catch (err) {
			toast.error("No se pudo revocar la invitación", getApiErrorMessage(err));
		}
	};

	return (
		<div className="space-y-6">
			<AdminBreadcrumbs
				pieces={[
					{ label: "Torneos", to: "/admin/tournaments" },
					...(tournamentId
						? [
								{
									label: tournamentName,
									to: `/admin/tournaments/${tournamentId}`,
								},
							]
						: []),
					...(editionId
						? [
								{
									label: editionName,
									to: `/admin/editions/${editionId}?tournamentId=${tournamentId ?? ""}`,
								},
							]
						: []),
					{ label: stageName },
				]}
			/>
			<div className="overflow-x-auto">
				{!canManage && (
					<p className="mb-3 rounded-xl border border-border bg-muted/60 p-3 text-sm text-muted-foreground">
						Vista de solo lectura: tu rol sigue el fixture y captura eventos
						desde la ficha del partido.
					</p>
				)}
				<AdminTabs
					tabs={visibleTabs.map((tab) => ({
						...tab,
						count:
							tab.id === "teams"
								? registrations.length
								: tab.id === "groups"
									? groups.length
									: undefined,
					}))}
					value={effectiveTab}
					onChange={setTab}
					ariaLabel="Secciones de la etapa"
				/>
			</div>
			{effectiveTab === "teams" && (
				<>
					<Card className="p-4">
						<div className="flex flex-wrap items-start justify-between gap-3">
							<div>
								<h3 className="font-bold">Invitar equipos</h3>
								<p className="mt-1 max-w-2xl text-sm text-muted-foreground">
									Genera un link para que los capitanes carguen su equipo y su
									plantel. Podés compartirlo o mostrar su código QR.
								</p>
							</div>
							<Button
								variant="outline"
								size="sm"
								icon={Plus}
								onClick={() => {
									setInvite(null);
									setShowInviteDialog(true);
								}}
							>
								Crear link
							</Button>
						</div>
						{invitations.length > 0 && (
							<div className="mt-3 space-y-1">
								{invitations.map((invitation) => (
									<div
										key={invitation.id}
										className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
									>
										<span className="flex min-w-0 flex-wrap items-center gap-2">
											<code className="truncate text-xs text-muted-foreground">
												{invitation.token.slice(0, 12)}…
											</code>
											<Badge
												variant={invitation.isActive ? "success" : "outline"}
											>
												{invitation.isActive ? "Activa" : "Inactiva"}
											</Badge>
											<span className="text-xs text-muted-foreground">
												{invitation.usesCount}/{invitation.maxUses} usos · vence
												el{" "}
												{new Date(invitation.expiresAt).toLocaleDateString(
													"es-AR",
													{ dateStyle: "medium" },
												)}
											</span>
										</span>
										<span className="flex items-center gap-1">
											<Button
												variant="outline"
												size="sm"
												onClick={() => copyInvitationLink(invitation.token)}
											>
												Copiar
											</Button>
											{invitation.isActive && (
												<Button
													variant="destructive"
													size="sm"
													icon={Trash2}
													onClick={() => onRevokeInvitation(invitation.token)}
													disabled={deactivateInvitation.isPending}
												>
													Revocar
												</Button>
											)}
										</span>
									</div>
								))}
							</div>
						)}
					</Card>
					<Card className="p-4">
						<h3 className="font-bold">Equipos</h3>
						<p className="mt-1 text-sm text-muted-foreground">
							Inscribe los equipos de la etapa. El grupo se asigna en la sección
							Grupos, arrastrando el equipo a su tabla.
						</p>
						<form onSubmit={onRegister} className="mt-2 flex gap-2">
							<Select
								value={teamId}
								onChange={(e) => setTeamId(e.target.value)}
								aria-label="Equipo"
								className="flex-1"
								disabled={availableTeams.length === 0}
							>
								{availableTeams.length === 0 ? (
									<option value="">
										Todos los equipos del catálogo ya están inscritos
									</option>
								) : (
									availableTeams.map((t) => (
										<option key={t.id} value={t.id}>
											{t.name}
										</option>
									))
								)}
							</Select>
							<Button
								type="submit"
								icon={Plus}
								disabled={registerTeam.isPending || availableTeams.length === 0}
							>
								Inscribir
							</Button>
						</form>
						<div className="mt-2">
							<Button
								variant="ghost"
								size="sm"
								icon={Plus}
								onClick={() => setShowCreateTeam(true)}
							>
								Crear equipo nuevo
							</Button>
						</div>
						<div className="mt-3 space-y-1">
							{registrations.map(({ registration, team }) => (
								<RegistrationRow
									key={registration.id}
									registration={registration}
									team={team}
									groupName={
										registration.groupId
											? (groupNameById.get(registration.groupId) ?? null)
											: null
									}
									editionId={editionId}
								/>
							))}
							{registrations.length === 0 && (
								<EmptyState
									icon={Users}
									title="Sin inscripciones"
									description="Inscribe el primer equipo con el formulario de arriba. Sin equipos inscritos no hay partidos."
								/>
							)}
						</div>
					</Card>
				</>
			)}

			{effectiveTab === "groups" && (
				<Card className="p-4">
					<h3 className="font-bold">Grupos</h3>
					<p className="mt-1 text-sm text-muted-foreground">
						El grupo es la unidad de la tabla y los cruces (Grupo A, Grupo B…).
						Son opcionales: creálos a mano o dejá que la app los arme al azar;
						después arrastrá los equipos para moverlos.
					</p>
					<div className="mt-3 grid gap-3 lg:grid-cols-2">
						<form
							onSubmit={onCreateGroup}
							className="flex flex-wrap items-end gap-2"
						>
							<Field
								label="Nombre del grupo"
								htmlFor="group-name"
								className="min-w-40 flex-1"
							>
								<Input
									id="group-name"
									value={groupName}
									onChange={(e) => setGroupName(e.target.value)}
									placeholder="Grupo A"
									required
								/>
							</Field>
							<Button
								type="submit"
								icon={Plus}
								disabled={createGroup.isPending}
							>
								Crear
							</Button>
						</form>
						<div className="rounded-xl border border-border bg-accent p-3">
							{groups.length === 0 ? (
								<>
									<p className="text-xs text-muted-foreground">
										Crea los grupos y reparte al azar a los equipos inscritos.
									</p>
									<form
										onSubmit={onAutoCreateGroups}
										className="mt-2 flex flex-wrap items-end gap-2"
									>
										<Field
											label="Número de grupos"
											htmlFor="auto-groups"
											className="w-36"
										>
											<Input
												id="auto-groups"
												type="number"
												min={2}
												max={Math.min(26, Math.max(2, registrations.length))}
												value={numGroups}
												onChange={(e) => setNumGroups(Number(e.target.value))}
												required
											/>
										</Field>
										<Button
											type="submit"
											variant="outline"
											icon={Sparkles}
											disabled={
												autoCreateGroups.isPending || registrations.length < 2
											}
										>
											{autoCreateGroups.isPending
												? "Creando…"
												: "Crear y repartir"}
										</Button>
									</form>
									{registrations.length < 2 && (
										<p className="mt-2 text-xs text-muted-foreground">
											Necesitas al menos 2 equipos inscritos para repartir.
										</p>
									)}
								</>
							) : (
								<>
									<p className="text-xs text-muted-foreground">
										La app solo reparte equipos sin grupo; nunca mueve lo que
										asignaste a mano.
									</p>
									{unassignedCount > 0 ? (
										<Button
											type="button"
											variant="outline"
											size="sm"
											icon={Sparkles}
											className="mt-2"
											onClick={onDistributeUnassigned}
											disabled={autoCreateGroups.isPending}
										>
											{autoCreateGroups.isPending
												? "Repartiendo…"
												: `Repartir ${unassignedCount} sin grupo`}
										</Button>
									) : (
										<p className="mt-2 text-xs text-muted-foreground">
											Todos los equipos tienen grupo.
										</p>
									)}
								</>
							)}
						</div>
					</div>
					{groupsPending ? (
						<div className="mt-3 flex flex-col gap-2">
							<Skeleton className="h-10 rounded-xl" />
							<Skeleton className="h-10 rounded-xl" />
						</div>
					) : groups.length === 0 ? (
						<EmptyState
							icon={Table2}
							title="Sin grupos (opcional)"
							description="Los grupos son opcionales: sin grupos, la etapa juega una liguilla única y su tabla general es la de la etapa. Creá grupos solo si querés tablas separadas."
							className="mt-3"
							action={
								<Button
									variant="outline"
									size="sm"
									onClick={() => setTab("fixture")}
								>
									Jugar sin grupos
								</Button>
							}
						/>
					) : (
						<div className="mt-3">
							<StageGroupsBoard
								groups={groups}
								registrations={registrations}
								onEditGroup={(group: BoardGroup) => setEditingGroup(group)}
								onDeleteGroup={(group: BoardGroup) =>
									onDeleteGroup(group.id, group.name)
								}
							/>
						</div>
					)}
				</Card>
			)}

			{effectiveTab === "standings" && (
				<StandingsBoard
					items={qualifiers}
					showQualified
					renderTeamName={(team) => (
						<Link
							to="/admin/teams/$teamId"
							params={{ teamId: team.id }}
							search={editionId ? { editionId } : {}}
							className="font-semibold no-underline hover:underline"
						>
							{team.name}
						</Link>
					)}
					onOpenGroup={(groupId) => {
						void navigate({
							to: "/admin/standings/$groupId",
							params: { groupId },
						});
					}}
				/>
			)}

			{effectiveTab === "advance" &&
				(showAdvanceSection && currentStage ? (
					<Card className="p-4">
						<h3 className="font-bold">Avance a la etapa siguiente</h3>
						{canAdvance && nextStage && (
							<>
								<p className="mt-1 text-sm text-muted-foreground">
									{groups.length > 0
										? `Cuántos equipos por grupo pasan a «${nextStage.name}».`
										: `Cuántos equipos de la tabla general pasan a «${nextStage.name}».`}
								</p>
								<form
									onSubmit={onSaveAdvancement}
									className="mt-3 flex flex-wrap items-end gap-3"
								>
									{groups.length > 0 ? (
										<Field
											label="Clasifican por grupo"
											htmlFor="adv-qualify"
											className="w-32"
										>
											<Input
												id="adv-qualify"
												type="number"
												min={1}
												value={qualifyPerGroup}
												onChange={(e) => setQualifyPerGroup(e.target.value)}
												placeholder="2"
											/>
										</Field>
									) : (
										<Field
											label="Clasifican (top)"
											htmlFor="adv-qualify-top"
											className="w-32"
											hint="Sobre la tabla general"
										>
											<Input
												id="adv-qualify-top"
												type="number"
												min={1}
												value={qualifyTop}
												onChange={(e) => setQualifyTop(e.target.value)}
												placeholder="2"
											/>
										</Field>
									)}
									<Field label="Cruce" htmlFor="adv-seeding" className="w-40">
										<Select
											id="adv-seeding"
											value={seeding}
											onChange={(e) => setSeeding(e.target.value)}
										>
											<option value="cross">Cruzado (A1 vs B2)</option>
											<option value="linear">Lineal (A1 vs B1)</option>
										</Select>
									</Field>
									<Button
										type="submit"
										icon={Save}
										disabled={updateStage.isPending}
									>
										{updateStage.isPending ? "Guardando…" : "Guardar regla"}
									</Button>
									{qualifiersRule && (
										<Button
											type="button"
											variant="outline"
											icon={Plus}
											disabled={advanceStage.isPending}
											onClick={onAdvance}
										>
											{advanceStage.isPending ? "Aplicando…" : "Aplicar avance"}
										</Button>
									)}
									{nextIsKnockout && (
										<Button
											type="button"
											icon={Sparkles}
											disabled={
												advanceStage.isPending || generateBracket.isPending
											}
											onClick={onAdvanceAndGenerate}
										>
											{advanceStage.isPending || generateBracket.isPending
												? "Generando…"
												: "Aplicar y generar llave"}
										</Button>
									)}
								</form>
								{qualifiers.length > 0 ? (
									<div className="mt-3 flex flex-col gap-1">
										{qualifiers.map((q) => (
											<div
												key={`${q.position}-${q.team.id}`}
												className="flex items-center justify-between text-sm"
											>
												<span>
													{q.team.name}{" "}
													<span className="text-muted-foreground">
														({q.groupName} · pos. {q.position} ·{" "}
														{q.stats?.points ?? 0} pts)
													</span>
												</span>
												{q.qualified ? (
													<Badge variant="success">clasifica</Badge>
												) : (
													<Badge variant="outline">no</Badge>
												)}
											</div>
										))}
									</div>
								) : (
									<p className="mt-3 text-sm text-muted-foreground">
										{currentStage.stageType === "single_elimination" ||
										currentStage.stageType === "double_elimination"
											? "La previa aparece cuando se cierra una ronda de la llave."
											: "La previa aparece cuando hay equipos y partidos cargados."}
									</p>
								)}
							</>
						)}
						{canGenerateBracket && (
							<div className="mt-3">
								<p className="mb-2 text-sm text-muted-foreground">
									Genera la llave a partir de los clasificados de la etapa
									anterior (o de los inscritos de esta etapa).
								</p>
								<Button
									variant="outline"
									icon={Plus}
									disabled={generateBracket.isPending}
									onClick={() => onGenerateBracket(false)}
								>
									{generateBracket.isPending ? "Generando…" : "Generar llaves"}
								</Button>
							</div>
						)}
					</Card>
				) : (
					<EmptyState
						icon={Layers}
						title="Sin avance disponible"
						description="El avance aparece cuando hay una etapa siguiente y equipos suficientes: repartidos en grupos o inscriptos para la tabla general o la llave."
					/>
				))}

			{effectiveTab === "fixture" && (
				<StageFixture
					stageId={stageId}
					tournamentId={tournamentId}
					stageType={currentStage?.stageType}
					groups={groups}
					registrations={registrations}
					readOnly={!canManage}
				/>
			)}

			{editingGroup && (
				<GroupEditDialog
					group={editingGroup}
					onClose={() => setEditingGroup(null)}
				/>
			)}
			{showCreateTeam && (
				<CreateTeamDialog
					tournamentId={tournamentId ?? ""}
					clubs={
						(
							clubsData as {
								items: Array<{
									id: string;
									name: string;
									tournamentId: string;
								}>;
							}
						)?.items.filter((club) => club.tournamentId === tournamentId) ?? []
					}
					newTeamName={newTeamName}
					setNewTeamName={setNewTeamName}
					newTeamClubId={newTeamClubId}
					setNewTeamClubId={setNewTeamClubId}
					onClose={() => setShowCreateTeam(false)}
					onSubmit={onCreateTeam}
					isPending={createTeam.isPending}
				/>
			)}
			{showInviteDialog && (
				<InviteDialog
					invite={invite}
					onClose={() => setShowInviteDialog(false)}
					onCreate={onCreateInvitation}
					isPending={createInvitation.isPending}
				/>
			)}
		</div>
	);
}

function GroupEditDialog({
	group,
	onClose,
}: {
	group: { id: string; name: string };
	onClose: () => void;
}) {
	const updateGroup = useUpdateGroup(api);
	const [name, setName] = React.useState(group.name);

	const onSubmit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await updateGroup.mutateAsync({ groupId: group.id, body: { name } });
			toast.success("Grupo actualizado");
			onClose();
		} catch (err) {
			toast.error("No se pudo guardar el grupo", getApiErrorMessage(err));
		}
	};

	return (
		<EditDialog
			open
			onClose={onClose}
			title={`Editar grupo ${group.name}`}
			description="El nombre debe ser único dentro de la etapa."
			footer={
				<>
					<Button variant="ghost" size="sm" onClick={onClose}>
						Cancelar
					</Button>
					<Button
						size="sm"
						icon={Save}
						onClick={onSubmit}
						disabled={updateGroup.isPending}
					>
						Guardar
					</Button>
				</>
			}
		>
			<form onSubmit={onSubmit}>
				<Label>Nombre</Label>
				<Input
					value={name}
					onChange={(e) => setName(e.target.value)}
					required
				/>
			</form>
		</EditDialog>
	);
}

function CreateTeamDialog({
	tournamentId,
	clubs,
	newTeamName,
	setNewTeamName,
	newTeamClubId,
	setNewTeamClubId,
	onClose,
	onSubmit,
	isPending,
}: {
	tournamentId: string;
	clubs: Array<{ id: string; name: string }>;
	newTeamName: string;
	setNewTeamName: (v: string) => void;
	newTeamClubId: string;
	setNewTeamClubId: (v: string) => void;
	onClose: () => void;
	onSubmit: (e: React.SyntheticEvent) => void;
	isPending: boolean;
}) {
	const [showCreateClub, setShowCreateClub] = React.useState(false);
	const [newClubName, setNewClubName] = React.useState("");
	const createClubHook = useCreateClub(api);

	const onCreateClub = async () => {
		if (!newClubName.trim() || !tournamentId) return;
		try {
			const club = (await createClubHook.mutateAsync({
				tournamentId,
				name: newClubName.trim(),
			})) as {
				id: string;
			};
			setNewTeamClubId(club.id);
			setShowCreateClub(false);
			setNewClubName("");
			toast.success("Club creado");
		} catch (err) {
			toast.error("No se pudo crear el club", getApiErrorMessage(err));
		}
	};

	return (
		<EditDialog
			open
			onClose={onClose}
			title="Crear equipo"
			description="El equipo se inscribirá automáticamente en esta etapa."
			footer={
				<>
					<Button variant="ghost" size="sm" onClick={onClose}>
						Cancelar
					</Button>
					<Button size="sm" icon={Save} onClick={onSubmit} disabled={isPending}>
						Crear e inscribir
					</Button>
				</>
			}
		>
			<form onSubmit={onSubmit} className="space-y-3">
				<Field label="Nombre del equipo" htmlFor="new-team-name">
					<Input
						id="new-team-name"
						value={newTeamName}
						onChange={(e) => setNewTeamName(e.target.value)}
						placeholder="Ej: Tigres UANL"
						required
					/>
				</Field>
				{showCreateClub ? (
					<div className="space-y-2 rounded-xl border border-border p-3">
						<p className="text-sm font-semibold">Crear club nuevo</p>
						<Field label="Nombre del club" htmlFor="new-club-name">
							<Input
								id="new-club-name"
								value={newClubName}
								onChange={(e) => setNewClubName(e.target.value)}
								placeholder="Ej: Club Deportivo Tigres"
								required
							/>
						</Field>
						<div className="flex gap-2">
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => {
									setShowCreateClub(false);
									setNewClubName("");
								}}
							>
								Cancelar
							</Button>
							<Button
								type="button"
								size="sm"
								disabled={!newClubName.trim() || createClubHook.isPending}
								onClick={onCreateClub}
							>
								Crear club
							</Button>
						</div>
					</div>
				) : (
					<Field label="Club (opcional)" htmlFor="new-team-club">
						<div className="flex gap-2">
							<Select
								id="new-team-club"
								value={newTeamClubId}
								onChange={(e) => setNewTeamClubId(e.target.value)}
								className="flex-1"
							>
								<option value="">Sin club</option>
								{clubs.map((c) => (
									<option key={c.id} value={c.id}>
										{c.name}
									</option>
								))}
							</Select>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => setShowCreateClub(true)}
								className="shrink-0"
							>
								Crear club
							</Button>
						</div>
					</Field>
				)}
			</form>
		</EditDialog>
	);
}

function InviteDialog({
	invite,
	onClose,
	onCreate,
	isPending,
}: {
	invite: { link: string; maxUses: number; expiresAt: string } | null;
	onClose: () => void;
	onCreate: (options: { maxUses: number; expiresAt?: string }) => void;
	isPending: boolean;
}) {
	const [copied, setCopied] = React.useState(false);
	const [maxUses, setMaxUses] = React.useState("1");
	const [expiresAt, setExpiresAt] = React.useState("");

	const copyToClipboard = async () => {
		if (!invite) return;
		await navigator.clipboard.writeText(invite.link);
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	};

	return (
		<EditDialog
			open
			onClose={onClose}
			title="Invitar equipos"
			description="Comparte este link con los capitanes para que inscriban sus equipos."
			footer={
				<>
					<Button variant="ghost" size="sm" onClick={onClose}>
						Cerrar
					</Button>
					{!invite && (
						<Button
							size="sm"
							icon={Save}
							onClick={() =>
								onCreate({
									maxUses: Math.max(1, Number(maxUses) || 1),
									expiresAt: expiresAt || undefined,
								})
							}
							disabled={isPending}
						>
							{isPending ? "Creando…" : "Crear link"}
						</Button>
					)}
				</>
			}
		>
			{invite ? (
				<div className="space-y-4">
					<p className="m-0 text-sm text-muted-foreground">
						{invite.maxUses} {invite.maxUses === 1 ? "uso" : "usos"} · vence el{" "}
						{new Date(invite.expiresAt).toLocaleString("es-AR", {
							dateStyle: "medium",
							timeStyle: "short",
						})}
					</p>
					<div className="flex items-center gap-2">
						<Input
							value={invite.link}
							readOnly
							className="flex-1 font-mono text-xs"
						/>
						<Button
							variant="outline"
							size="sm"
							onClick={copyToClipboard}
							className="shrink-0"
						>
							{copied ? "Copiado" : "Copiar"}
						</Button>
					</div>
					<div className="flex justify-center">
						<div className="rounded-xl border border-border bg-white p-4">
							<QRCodeSVG
								value={invite.link}
								size={180}
								level="M"
								includeMargin
							/>
						</div>
					</div>
					<p className="text-center text-xs text-muted-foreground">
						Los capitanes podrán crear un equipo nuevo o inscribir uno existente
						con este link.
					</p>
				</div>
			) : (
				<div className="space-y-4">
					<Field
						label="Usos"
						htmlFor="invite-max-uses"
						hint="Cuántos equipos pueden inscribirse con este link."
					>
						<Input
							id="invite-max-uses"
							type="number"
							min={1}
							value={maxUses}
							onChange={(e) => setMaxUses(e.target.value)}
						/>
					</Field>
					<Field
						label="Vence"
						htmlFor="invite-expires"
						hint="Si lo dejás vacío, vence en 7 días."
					>
						<DateTimePicker
							id="invite-expires"
							value={expiresAt}
							onChange={setExpiresAt}
							placeholder="Vence"
						/>
					</Field>
					<p className="text-sm text-muted-foreground">
						Al crear el link, se generará un código QR que puedes compartir con
						los capitanes de equipo.
					</p>
				</div>
			)}
		</EditDialog>
	);
}

function RegistrationRow({
	registration,
	team,
	groupName,
	editionId,
}: {
	registration: { id: string; teamId: string; groupId: string | null };
	team: { id: string; name: string };
	groupName: string | null;
	editionId: string | null;
}) {
	const unregister = useUnregisterTeam(api);
	const confirm = useConfirm();
	const onRemove = async () => {
		const ok = await confirm({
			title: "Quitar inscripción",
			description: `Se quita a «${team.name}» de la etapa. No se puede deshacer.`,
			confirmLabel: "Quitar",
		});
		if (!ok) return;
		try {
			await unregister.mutateAsync(registration.id);
			toast.success("Inscripción quitada");
		} catch {
			toast.error("No se pudo quitar la inscripción");
		}
	};
	return (
		<div className="rounded-lg border border-border bg-accent/60 p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
			<span className="flex flex-wrap items-center gap-2">
				{team.name}
				{groupName ? (
					<Badge variant="secondary">{groupName}</Badge>
				) : (
					<Badge variant="outline">sin grupo</Badge>
				)}
			</span>
			<div className="flex items-center gap-2">
				<Link
					to="/admin/teams/$teamId"
					params={{ teamId: team.id }}
					search={editionId ? { editionId } : {}}
					className="no-underline"
				>
					<Button variant="outline" size="sm">
						Gestionar plantilla
					</Button>
				</Link>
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
