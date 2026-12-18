import { getApiErrorMessage, queryKeys, unwrap } from "@sports/api-client";
import {
	useCreateStage,
	useDeleteStage,
	useRegistrationForReview,
	useRegistrationsByEdition,
	useReorderStages,
	useReviewRegistration,
	useStagesByEdition,
	useUpdateStage,
} from "@sports/api-client/hooks";
import {
	Badge,
	Button,
	EditDialog,
	Field,
	Input,
	Label,
	Layers,
	Plus,
	Save,
	Skeleton,
	Swords,
	toast,
	Users,
} from "@sports/ui";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import {
	AdminBreadcrumbs,
	useTournamentName,
} from "../../../components/AdminBreadcrumbs";
import { AdminNextStep } from "../../../components/AdminNextStep";
import { AdminPageHeader } from "../../../components/AdminPageHeader";
import { type AdminTabItem, AdminTabs } from "../../../components/AdminTabs";
import { AdminPanel } from "../../../components/admin-ui";
import { SortableStageList } from "../../../components/SortableStageList";
import {
	type StageType,
	StageTypePicker,
} from "../../../components/StageTypePicker";
import { api } from "../../../lib/api";
import { CATEGORIES, EDITION_STATUS } from "../../../lib/categories";

export const Route = createFileRoute("/admin/editions/$editionId")({
	component: AdminEditionDetailPage,
});

type EditionTab = "stages" | "registrations";

const EDITION_TABS: ReadonlyArray<AdminTabItem<EditionTab>> = [
	{ id: "stages", label: "Etapas", icon: Layers },
	{ id: "registrations", label: "Inscripciones", icon: Users },
];

function readEditionTab(raw: unknown): EditionTab | undefined {
	return EDITION_TABS.find((tab) => tab.id === raw)?.id;
}

function AdminEditionDetailPage() {
	const { editionId } = Route.useParams();
	const search = Route.useSearch() as { tournamentId?: string; tab?: string };
	const tournamentId = search.tournamentId ?? null;
	const activeTab = readEditionTab(search.tab) ?? "stages";
	const { data: stagesData, isPending: stagesPending } = useStagesByEdition(
		api,
		editionId,
	);
	const createStage = useCreateStage(api);
	const navigate = useNavigate();
	const deleteStage = useDeleteStage(api);
	const reorderStages = useReorderStages(api, editionId);
	const stages =
		(
			stagesData as
				| {
						items: Array<{
							id: string;
							name: string;
							stageType: string;
							sequenceOrder: number;
						}>;
						total: number;
				  }
				| undefined
		)?.items ?? [];

	const [name, setName] = React.useState("");
	const [nameError, setNameError] = React.useState<string | null>(null);
	const [stageType, setStageType] = React.useState<StageType>("round_robin");
	const [editingStage, setEditingStage] = React.useState<
		(typeof stages)[number] | null
	>(null);
	const tournamentName = useTournamentName(tournamentId);
	const { data: editionData } = useQuery({
		queryKey: queryKeys.editions.detail(editionId),
		queryFn: () => unwrap(api.tournaments.editions({ editionId }).get()),
	});
	const edition = editionData as
		| {
				name: string;
				status: string;
				category: string;
				startDate?: string | null;
				endDate?: string | null;
		  }
		| undefined;
	const editionName = edition?.name ?? "Edición";
	const setTab = (tab: EditionTab) => {
		void navigate({
			to: "/admin/editions/$editionId",
			params: { editionId },
			search: { tournamentId: tournamentId ?? undefined, tab },
		});
	};

	const onCreate = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!name.trim()) {
			setNameError("Poné un nombre para la etapa.");
			return;
		}
		setNameError(null);
		try {
			const nextOrder =
				stages.reduce((max, stage) => Math.max(max, stage.sequenceOrder), 0) +
				1;
			const created = (await createStage.mutateAsync({
				editionId,
				body: { name, stageType, sequenceOrder: nextOrder },
			})) as { id?: string } | undefined;
			setName("");
			toast.success("Etapa creada", undefined, {
				label: "Abrir etapa",
				onClick: () => {
					if (created?.id) {
						navigate({
							to: "/admin/stages/$stageId",
							params: { stageId: created.id },
							search: {
								editionId,
								tournamentId: tournamentId ?? undefined,
							},
						});
					}
				},
			});
		} catch (err) {
			toast.error("No se pudo crear la etapa", getApiErrorMessage(err));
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
					{ label: editionName },
				]}
			/>
			<AdminPageHeader
				kicker="Edición"
				title={editionName}
				description="La temporada del torneo: etapas, fixture e inscripciones."
			/>
			{(edition?.status || edition?.category) && (
				<div className="flex flex-wrap gap-1.5">
					{edition?.status && (
						<Badge variant="secondary">
							{EDITION_STATUS[edition.status as keyof typeof EDITION_STATUS]
								?.label ?? edition.status}
						</Badge>
					)}
					{edition?.category && (
						<Badge variant="outline">
							{CATEGORIES[edition.category as keyof typeof CATEGORIES]?.label ??
								edition.category}
						</Badge>
					)}
				</div>
			)}
			<AdminTabs
				tabs={EDITION_TABS.map((tab) => ({
					...tab,
					count: tab.id === "stages" ? stages.length : undefined,
				}))}
				value={activeTab}
				onChange={setTab}
				ariaLabel="Secciones de la edición"
			/>
			{activeTab === "stages" && (
				<>
					{stages.length === 0 ? (
						<AdminNextStep
							icon={Layers}
							title="Creá la primera etapa"
							description="Elegí el formato (liguilla, eliminación, grupos)."
							action={
								<Button
									size="sm"
									icon={Plus}
									onClick={() => {
										document.getElementById("stage-name")?.focus();
										document
											.getElementById("stage-name")
											?.scrollIntoView({ behavior: "smooth", block: "center" });
									}}
								>
									Ir al formulario
								</Button>
							}
						/>
					) : (
						<AdminNextStep
							icon={Swords}
							title="Abrí una etapa"
							description={`«${stages[0]?.name}» ya tiene ${stages.length} etapa${stages.length === 1 ? "" : "s"}.`}
							action={
								<Link
									to="/admin/stages/$stageId"
									params={{ stageId: stages[0]!.id }}
									search={{
										editionId,
										tournamentId: tournamentId ?? undefined,
									}}
									className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline"
								>
									Abrir etapa
								</Link>
							}
						/>
					)}
					<AdminPanel
						title="Etapas"
						description="Una etapa agrupa los partidos de una forma de juego: liga, cuadro o fase de grupos."
					>
						<form
							onSubmit={onCreate}
							className="flex flex-wrap items-start gap-3"
						>
							<Field
								label="Nombre"
								htmlFor="stage-name"
								error={nameError}
								className="min-w-48 flex-1"
							>
								<Input
									id="stage-name"
									value={name}
									onChange={(e) => setName(e.target.value)}
									placeholder="Fase 1"
									required
								/>
							</Field>
							<StageTypePicker value={stageType} onChange={setStageType} />
							<Button
								type="submit"
								icon={Plus}
								className="sm:mt-6"
								disabled={createStage.isPending || !name.trim()}
							>
								{createStage.isPending ? "Creando…" : "Crear etapa"}
							</Button>
						</form>
						{stagesPending ? (
							<div className="mt-4">
								<Skeleton className="h-24 rounded-xl" />
								<Skeleton className="h-24 rounded-xl" />
							</div>
						) : (
							<SortableStageList
								stages={stages.map((s) => ({
									id: s.id,
									name: s.name,
									stageType: s.stageType as StageType,
									sequenceOrder: s.sequenceOrder,
								}))}
								onReorder={(ids: string[]) =>
									reorderStages
										.mutateAsync({ stageIds: ids })
										.then(() => undefined)
								}
								onEdit={setEditingStage}
								onDelete={(id: string) =>
									deleteStage.mutateAsync(id).then(() => undefined)
								}
								editionId={editionId}
								tournamentId={tournamentId ?? undefined}
							/>
						)}
					</AdminPanel>
				</>
			)}
			{activeTab === "registrations" && (
				<RegistrationsReview editionId={editionId} />
			)}
			{editingStage && (
				<StageEditDialog
					stage={editingStage}
					onClose={() => setEditingStage(null)}
				/>
			)}
		</div>
	);
}

function StageEditDialog({
	stage,
	onClose,
}: {
	stage: {
		id: string;
		name: string;
		stageType: string;
		sequenceOrder: number;
	};
	onClose: () => void;
}) {
	const updateStage = useUpdateStage(api);
	const [name, setName] = React.useState(stage.name);
	const [stageType, setStageType] = React.useState<StageType>(
		stage.stageType as StageType,
	);

	const onSubmit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		try {
			await updateStage.mutateAsync({
				stageId: stage.id,
				body: { name, stageType },
			});
			toast.success("Etapa guardada");
			onClose();
		} catch (err) {
			toast.error("No se pudo guardar la etapa", getApiErrorMessage(err));
		}
	};

	return (
		<EditDialog
			open
			onClose={onClose}
			title={`Editar etapa ${stage.name}`}
			description="El orden se cambia arrastrando las etapas en la lista."
			footer={
				<>
					<Button variant="ghost" size="sm" onClick={onClose}>
						Cancelar
					</Button>
					<Button
						size="sm"
						icon={Save}
						onClick={onSubmit}
						disabled={updateStage.isPending}
					>
						Guardar
					</Button>
				</>
			}
		>
			<form onSubmit={onSubmit} className="space-y-3">
				<div>
					<Label>Nombre</Label>
					<Input
						value={name}
						onChange={(e) => setName(e.target.value)}
						required
					/>
				</div>
				<div className="grid gap-3 sm:grid-cols-2">
					<StageTypePicker value={stageType} onChange={setStageType} />
				</div>
			</form>
		</EditDialog>
	);
}

const REGISTRATION_LABELS: Record<string, string> = {
	draft: "Borrador",
	submitted: "En revisión",
	changes_requested: "Cambios pedidos",
	validated: "Validada",
	rejected: "Rechazada",
};

interface ReviewQueueItem {
	registration: {
		id: string;
		status: string;
		reviewNote?: string | null;
	};
	team: { id: string; name: string };
}

function RegistrationsReview({ editionId }: { editionId: string }) {
	const { data, isPending } = useRegistrationsByEdition(api, editionId);
	const [selected, setSelected] = React.useState<string | null>(null);
	const items = (data as { items: ReviewQueueItem[] } | undefined)?.items ?? [];

	const pending = items.filter(
		(item) =>
			item.registration.status === "submitted" ||
			item.registration.status === "changes_requested",
	).length;

	return (
		<AdminPanel
			title="Inscripciones de la edición"
			description="El capitán completa el equipo y el plantel desde el link; acá se valida, se rechaza o se piden correcciones."
			action={
				pending > 0 ? (
					<Badge variant="secondary">{pending} pendientes</Badge>
				) : undefined
			}
		>
			{isPending ? (
				<Skeleton className="mt-3 h-20 rounded-xl" />
			) : items.length === 0 ? (
				<p className="mt-3 text-sm text-muted-foreground">
					Sin inscripciones todavía.
				</p>
			) : (
				<div className="mt-3 space-y-2">
					{items.map((item) => (
						<div
							key={item.registration.id}
							className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 p-3"
						>
							<div className="min-w-0">
								<span className="block truncate text-sm font-semibold text-foreground">
									{item.team.name}
								</span>
								{item.registration.reviewNote && (
									<span className="block truncate text-xs text-muted-foreground">
										{item.registration.reviewNote}
									</span>
								)}
							</div>
							<div className="flex items-center gap-2">
								<Badge
									variant={
										item.registration.status === "validated"
											? "default"
											: item.registration.status === "rejected"
												? "destructive"
												: "secondary"
									}
								>
									{REGISTRATION_LABELS[item.registration.status] ??
										item.registration.status}
								</Badge>
								<Button
									size="sm"
									variant="outline"
									onClick={() => setSelected(item.registration.id)}
								>
									Revisar
								</Button>
							</div>
						</div>
					))}
				</div>
			)}
			{selected && (
				<RegistrationReviewDialog
					registrationId={selected}
					onClose={() => setSelected(null)}
				/>
			)}
		</AdminPanel>
	);
}

function RegistrationReviewDialog({
	registrationId,
	onClose,
}: {
	registrationId: string;
	onClose: () => void;
}) {
	const { data, isPending } = useRegistrationForReview(api, registrationId);
	const review = useReviewRegistration(api);
	const [note, setNote] = React.useState("");
	const detail = data as
		| {
				registration: { status: string; reviewNote?: string | null };
				team: { name: string };
				edition: { name: string };
				stage: { name: string };
				players: Array<{
					id: string;
					firstName: string;
					lastName: string;
					jerseyNumber?: number | null;
					position?: string | null;
					isCaptain: boolean;
					idCardNumber?: string | null;
					photoUrl?: string;
				}>;
		  }
		| undefined;
	const status = detail?.registration.status;

	const run = async (action: "validate" | "reject" | "request_changes") => {
		if ((action === "reject" || action === "request_changes") && !note.trim()) {
			toast.error("Escribí una nota para esta acción");
			return;
		}
		try {
			await review.mutateAsync({
				id: registrationId,
				body: {
					action,
					...(note.trim() ? { note: note.trim() } : {}),
				},
			});
			toast.success(
				action === "validate"
					? "Inscripción validada"
					: action === "reject"
						? "Inscripción rechazada"
						: "Correcciones pedidas",
			);
			onClose();
		} catch (err) {
			toast.error("No se pudo revisar", getApiErrorMessage(err));
		}
	};

	return (
		<EditDialog
			open
			onClose={onClose}
			title={detail ? `Inscripción de ${detail.team.name}` : "Inscripción"}
			description={
				detail ? `${detail.edition.name} · ${detail.stage.name}` : "Cargando…"
			}
			footer={
				<>
					<Button variant="ghost" size="sm" onClick={onClose}>
						Cerrar
					</Button>
					{status === "submitted" && (
						<>
							<Button
								size="sm"
								variant="outline"
								onClick={() => run("request_changes")}
								disabled={review.isPending}
							>
								Pedir cambios
							</Button>
							<Button
								size="sm"
								variant="destructive"
								onClick={() => run("reject")}
								disabled={review.isPending}
							>
								Rechazar
							</Button>
						</>
					)}
					{status === "validated" && (
						<Button
							size="sm"
							variant="outline"
							onClick={() => run("request_changes")}
							disabled={review.isPending}
						>
							Reabrir
						</Button>
					)}
					{(status === "submitted" || status === "changes_requested") && (
						<Button
							size="sm"
							onClick={() => run("validate")}
							disabled={review.isPending}
						>
							Validar
						</Button>
					)}
				</>
			}
		>
			{isPending || !detail ? (
				<Skeleton className="h-40 rounded-xl" />
			) : (
				<div className="space-y-3">
					<div className="flex flex-wrap items-center gap-2">
						<Badge variant="secondary">
							{REGISTRATION_LABELS[status ?? ""] ?? status}
						</Badge>
						<span className="text-xs text-muted-foreground">
							{detail.players.length}{" "}
							{detail.players.length === 1 ? "jugador" : "jugadores"}
						</span>
					</div>
					{detail.registration.reviewNote && (
						<p className="m-0 rounded-xl bg-muted p-3 text-sm text-foreground">
							{detail.registration.reviewNote}
						</p>
					)}
					{detail.players.length === 0 ? (
						<p className="m-0 text-sm text-muted-foreground">
							El capitán no cargó jugadores.
						</p>
					) : (
						<ul className="m-0 space-y-1.5 p-0">
							{detail.players.map((player) => (
								<li
									key={player.id}
									className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-2 text-sm"
								>
									{player.photoUrl ? (
										<img
											src={player.photoUrl}
											alt=""
											className="size-8 rounded-full object-cover"
										/>
									) : null}
									<span className="font-semibold text-foreground">
										{player.firstName} {player.lastName}
									</span>
									{player.jerseyNumber != null && (
										<span className="text-muted-foreground">
											#{player.jerseyNumber}
										</span>
									)}
									{player.position && (
										<span className="text-muted-foreground">
											{player.position}
										</span>
									)}
									{player.isCaptain && <Badge>Capitán</Badge>}
									{player.idCardNumber && (
										<span className="ml-auto text-xs text-muted-foreground">
											DNI {player.idCardNumber}
										</span>
									)}
								</li>
							))}
						</ul>
					)}
					{status !== "validated" && status !== "rejected" && (
						<div>
							<Label>Nota para el capitán</Label>
							<textarea
								className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring mt-1"
								rows={3}
								value={note}
								onChange={(event) => setNote(event.target.value)}
								placeholder="Qué corregir o por qué se rechaza"
							/>
						</div>
					)}
				</div>
			)}
		</EditDialog>
	);
}
