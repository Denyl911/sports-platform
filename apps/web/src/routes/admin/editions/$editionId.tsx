import { getApiErrorMessage } from "@sports/api-client";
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
	JellyRadio,
	Label,
	Layers,
	Plus,
	Save,
	Skeleton,
	Swords,
	toast,
} from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import {
	AdminBreadcrumbs,
	useEditionName,
	useTournamentName,
} from "../../../components/AdminBreadcrumbs";
import { AdminFlowSteps } from "../../../components/AdminFlowSteps";
import { AdminNextStep } from "../../../components/AdminNextStep";
import { AdminPanel } from "../../../components/admin-ui";
import {
	SortableStageList,
	StageTypeLabels,
} from "../../../components/SortableStageList";
import { api } from "../../../lib/api";

export const Route = createFileRoute("/admin/editions/$editionId")({
	component: AdminEditionDetailPage,
});

type StageType =
	| "round_robin"
	| "single_elimination"
	| "double_elimination"
	| "swiss"
	| "manual";

/** El enum de la API, con la palabra del dominio para elegirlo. */
const STAGE_TYPES: Array<[StageType, string]> = [
	["round_robin", "Liguilla (todos contra todos)"],
	["single_elimination", "Eliminación directa"],
	["double_elimination", "Doble eliminación"],
	["swiss", "Suizo"],
	["manual", "Manual"],
];

const STAGE_TYPE_DESCRIPTIONS: Record<StageType, string> = {
	round_robin:
		"Cada equipo juega contra todos los demás una o más veces. Clasificación por puntos.",
	single_elimination:
		"Un solo partido elimina al perdedor. El ganador avanza a la siguiente ronda.",
	double_elimination:
		"Un equipo necesita perder dos veces para ser eliminado. Más justo pero más largo.",
	swiss:
		"Los emparejanientos se hacen según resultados previos. Todos juegan todas las rondas.",
	manual:
		"El orden de los partidos lo define el organizador. Sin estructura automática.",
};

function AdminEditionDetailPage() {
	const { editionId } = Route.useParams();
	const search = Route.useSearch() as { tournamentId?: string };
	const tournamentId = search.tournamentId ?? null;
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
	const editionName = useEditionName(tournamentId, editionId);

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
			<AdminFlowSteps
				current="stage"
				tournamentId={tournamentId}
				editionId={editionId}
			/>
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
							search={{ editionId, tournamentId: tournamentId ?? undefined }}
							className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline"
						>
							Abrir etapa
						</Link>
					}
				/>
			)}
			<AdminPanel
				title={`Etapas de la edición ${editionName}`}
				description="Una etapa agrupa los partidos de una forma de juego: liga, cuadro o fase de grupos."
			>
				<form onSubmit={onCreate} className="flex flex-wrap items-start gap-3">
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
					<Field label="Tipo" htmlFor="stage-type" className="w-full sm:w-auto">
						<JellyRadio
							id="stage-type"
							items={STAGE_TYPES.map(([value, label]) => ({
								value,
								label,
							}))}
							value={stageType}
							onChange={(value) => setStageType(value as StageType)}
							size="sm"
							ariaLabel="Tipo de etapa"
						/>
					</Field>
					<Button
						type="submit"
						icon={Plus}
						className="sm:mt-6"
						disabled={createStage.isPending || !name.trim()}
					>
						{createStage.isPending ? "Creando…" : "Crear etapa"}
					</Button>
				</form>
				<div className="mt-4 rounded-xl border border-border bg-accent p-3">
					<h4 className="text-sm font-bold text-foreground">Tipos de fase</h4>
					<div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
						{(
							Object.entries(StageTypeLabels) as Array<
								[keyof typeof StageTypeLabels, string]
							>
						).map(([key, label]) => (
							<div key={key} className="rounded-lg bg-card p-2.5">
								<span className="text-xs font-bold text-foreground">
									{label}
								</span>
								<p className="mt-0.5 text-xs text-muted-foreground">
									{STAGE_TYPE_DESCRIPTIONS[key]}
								</p>
							</div>
						))}
					</div>
				</div>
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
							reorderStages.mutateAsync({ stageIds: ids }).then(() => undefined)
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
			<RegistrationsReview editionId={editionId} />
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
					<div>
						<span className="mb-1.5 block text-xs font-semibold text-muted-foreground">
							Tipo
						</span>
						<JellyRadio
							items={STAGE_TYPES.map(([value, label]) => ({
								value,
								label,
							}))}
							value={stageType}
							onChange={(value) => setStageType(value as StageType)}
							size="sm"
							ariaLabel="Tipo de etapa"
						/>
					</div>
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
								className="demo-textarea mt-1"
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
