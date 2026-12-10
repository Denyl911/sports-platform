import { getApiErrorMessage } from "@sports/api-client";
import {
	useCreateEdition,
	useCreateStage,
	useCreateTournament,
} from "@sports/api-client/hooks";
import {
	Badge,
	Button,
	DatePicker,
	DateTimePicker,
	EditDialog,
	Field,
	Input,
	Save,
	toast,
} from "@sports/ui";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { api } from "../lib/api";
import CategoryField from "./CategoryField";
import { SportPicker } from "./SportPicker";
import { type StageType, StageTypePicker } from "./StageTypePicker";

const STEPS = [
	{ id: "sport", label: "Deporte" },
	{ id: "tournament", label: "Torneo" },
	{ id: "edition", label: "Edición" },
	{ id: "stage", label: "Primera etapa" },
] as const;

type WizardStep = (typeof STEPS)[number]["id"];

/**
 * Alta guiada de una competencia: deporte → torneo → edición → primera etapa.
 *
 * Es el camino que antes obligaba a saltar entre tres páginas. Si un paso
 * posterior falla, lo ya creado se conserva en `created` y el reintento no
 * duplica el torneo ni la edición.
 */
export function CreateTournamentWizard({ onClose }: { onClose: () => void }) {
	const navigate = useNavigate();
	const createTournament = useCreateTournament(api);
	const createEdition = useCreateEdition(api);
	const createStage = useCreateStage(api);

	const [step, setStep] = React.useState<WizardStep>("sport");
	const [sportId, setSportId] = React.useState("");
	const [tournamentName, setTournamentName] = React.useState("");
	const [editionName, setEditionName] = React.useState(
		String(new Date().getFullYear()),
	);
	const [category, setCategory] = React.useState("open");
	const [startDate, setStartDate] = React.useState("");
	const [endDate, setEndDate] = React.useState("");
	const [regOpens, setRegOpens] = React.useState("");
	const [regCloses, setRegCloses] = React.useState("");
	const [stageName, setStageName] = React.useState("Fase 1");
	const [stageType, setStageType] = React.useState<StageType>("round_robin");
	const [error, setError] = React.useState<string | null>(null);
	const [created, setCreated] = React.useState<{
		tournamentId?: string;
		editionId?: string;
	}>({});

	const pending =
		createTournament.isPending ||
		createEdition.isPending ||
		createStage.isPending;

	// Cerrar con Escape o con la X durante la creación dejaría entidades a
	// medias sin aviso: el cierre espera a que termine la escritura.
	const handleClose = React.useCallback(() => {
		if (!pending) onClose();
	}, [pending, onClose]);

	const stepIndex = STEPS.findIndex((entry) => entry.id === step);

	const canContinue =
		step === "sport"
			? !!sportId
			: step === "tournament"
				? !!tournamentName.trim()
				: step === "edition"
					? !!editionName.trim() &&
						(!startDate || !endDate || startDate <= endDate) &&
						(!regOpens || !regCloses || regOpens <= regCloses)
					: !!stageName.trim();

	const goNext = () => {
		setError(null);
		if (step === "edition") {
			if (startDate && endDate && startDate > endDate) {
				setError("La fecha de fin no puede ser anterior al inicio.");
				return;
			}
			if (regOpens && regCloses && regOpens > regCloses) {
				setError("La inscripción no puede cerrar antes de abrir.");
				return;
			}
		}
		const next = STEPS[stepIndex + 1];
		if (next) setStep(next.id);
	};

	const goBack = () => {
		setError(null);
		const previous = STEPS[stepIndex - 1];
		if (previous) setStep(previous.id);
	};

	const onCreate = async () => {
		setError(null);
		let tournamentId = created.tournamentId;
		let editionId = created.editionId;
		try {
			if (!tournamentId) {
				const tournament = (await createTournament.mutateAsync({
					name: tournamentName.trim(),
					sportId,
				})) as { id: string };
				tournamentId = tournament.id;
				setCreated((current) => ({ ...current, tournamentId }));
			}
			if (!editionId) {
				const edition = (await createEdition.mutateAsync({
					tournamentId,
					body: {
						name: editionName.trim(),
						category,
						status: "draft",
						...(startDate ? { startDate } : {}),
						...(endDate ? { endDate } : {}),
						registrationOpensAt: regOpens ? new Date(regOpens) : null,
						registrationClosesAt: regCloses ? new Date(regCloses) : null,
					},
				})) as { id: string };
				editionId = edition.id;
				setCreated((current) => ({ ...current, editionId }));
			}
			const stage = (await createStage.mutateAsync({
				editionId,
				body: {
					name: stageName.trim(),
					stageType,
					sequenceOrder: 1,
				},
			})) as { id: string };
			toast.success("Torneo creado", "Seguí con la inscripción de equipos.");
			onClose();
			void navigate({
				to: "/admin/stages/$stageId",
				params: { stageId: stage.id },
				search: { editionId, tournamentId },
			});
		} catch (err) {
			const kept = editionId
				? "La edición ya quedó creada; reintentar no la duplica."
				: tournamentId
					? "El torneo ya quedó creado; reintentar no lo duplica."
					: "";
			setError([getApiErrorMessage(err), kept].filter(Boolean).join(" "));
		}
	};

	return (
		<EditDialog
			open
			wide
			onClose={handleClose}
			title="Crear torneo"
			description="Deporte, torneo, edición y primera etapa en un solo paso. Después inscribís equipos."
			error={error}
			footer={
				<>
					<Button variant="ghost" onClick={handleClose} disabled={pending}>
						Cancelar
					</Button>
					{stepIndex > 0 && (
						<Button variant="secondary" onClick={goBack} disabled={pending}>
							Atrás
						</Button>
					)}
					{step === "stage" ? (
						<Button
							icon={Save}
							onClick={onCreate}
							disabled={pending || !canContinue}
						>
							{pending ? "Creando…" : "Crear torneo"}
						</Button>
					) : (
						<Button onClick={goNext} disabled={!canContinue}>
							Siguiente
						</Button>
					)}
				</>
			}
		>
			<div className="mb-4 flex flex-wrap gap-1.5">
				{STEPS.map((entry, index) => (
					<Badge
						key={entry.id}
						variant={
							entry.id === step
								? "default"
								: index < stepIndex
									? "success"
									: "outline"
						}
					>
						{index + 1}. {entry.label}
					</Badge>
				))}
			</div>

			{step === "sport" && (
				<SportPicker value={sportId} onChange={setSportId} />
			)}

			{step === "tournament" && (
				<Field
					label="Nombre del torneo"
					htmlFor="wizard-tournament-name"
					hint="El nombre que ven los participantes en la landing y el fixture."
				>
					<Input
						id="wizard-tournament-name"
						value={tournamentName}
						onChange={(event) => setTournamentName(event.target.value)}
						placeholder="Copa Apertura"
						required
					/>
				</Field>
			)}

			{step === "edition" && (
				<div className="space-y-4">
					<div className="flex flex-wrap items-start gap-3">
						<Field
							label="Nombre de la edición"
							htmlFor="wizard-edition-name"
							className="min-w-48 flex-1"
						>
							<Input
								id="wizard-edition-name"
								value={editionName}
								onChange={(event) => setEditionName(event.target.value)}
								placeholder="2026"
								required
							/>
						</Field>
						<Field label="Categoría" htmlFor="wizard-edition-category">
							<CategoryField
								id="wizard-edition-category"
								value={category}
								onChange={setCategory}
							/>
						</Field>
					</div>
					<div className="flex flex-wrap items-start gap-3">
						<Field
							label="Inicio"
							htmlFor="wizard-edition-start"
							className="w-44"
						>
							<DatePicker
								id="wizard-edition-start"
								value={startDate}
								onChange={setStartDate}
								placeholder="Inicio"
							/>
						</Field>
						<Field label="Fin" htmlFor="wizard-edition-end" className="w-44">
							<DatePicker
								id="wizard-edition-end"
								value={endDate}
								onChange={setEndDate}
								placeholder="Fin"
							/>
						</Field>
					</div>
					<div className="flex flex-wrap items-start gap-3">
						<Field
							label="Inscripción desde"
							htmlFor="wizard-reg-opens"
							className="w-52"
						>
							<DateTimePicker
								id="wizard-reg-opens"
								value={regOpens}
								onChange={setRegOpens}
								placeholder="Apertura"
							/>
						</Field>
						<Field
							label="Inscripción hasta"
							htmlFor="wizard-reg-closes"
							className="w-52"
						>
							<DateTimePicker
								id="wizard-reg-closes"
								value={regCloses}
								onChange={setRegCloses}
								placeholder="Cierre"
							/>
						</Field>
					</div>
				</div>
			)}

			{step === "stage" && (
				<div className="space-y-4">
					<Field
						label="Nombre de la etapa"
						htmlFor="wizard-stage-name"
						hint="Ej: Fase 1, Zona regular, Playoffs."
					>
						<Input
							id="wizard-stage-name"
							value={stageName}
							onChange={(event) => setStageName(event.target.value)}
							required
						/>
					</Field>
					<div>
						<p className="mb-2 text-sm font-semibold text-foreground">
							Formato
						</p>
						<StageTypePicker value={stageType} onChange={setStageType} />
					</div>
					<div className="rounded-xl border border-border bg-accent/50 p-3 text-sm">
						<p className="m-0 font-semibold text-foreground">
							{tournamentName.trim() || "Torneo"} ·{" "}
							{editionName.trim() || "Edición"}
						</p>
						<p className="m-0 mt-1 text-xs text-muted-foreground">
							Se crea la etapa «{stageName.trim() || "Fase 1"}» y se abre para
							inscribir equipos.
						</p>
					</div>
				</div>
			)}
		</EditDialog>
	);
}
