import { getApiErrorMessage } from "@sports/api-client";
import {
	useCreateEdition,
	useCreateStage,
	useCreateTournament,
} from "@sports/api-client/hooks";
import {
	Alert,
	Button,
	Check,
	cn,
	DatePicker,
	DateTimePicker,
	DECORATIVE,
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

	const stepIndex = STEPS.findIndex((entry) => entry.id === step);

	// Los rangos inválidos se explican bajo el campo; nunca apagan el botón
	// sin decir por qué.
	const dateRangeError =
		startDate && endDate && startDate > endDate
			? "La fecha de fin no puede ser anterior al inicio."
			: null;
	const registrationRangeError =
		regOpens && regCloses && regOpens > regCloses
			? "La inscripción no puede cerrar antes de abrir."
			: null;

	const canContinue =
		step === "sport"
			? !!sportId
			: step === "tournament"
				? !!tournamentName.trim()
				: step === "edition"
					? !!editionName.trim() && !dateRangeError && !registrationRangeError
					: !!stageName.trim();

	const goNext = () => {
		setError(null);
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
		<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
			<div className="min-w-0 space-y-6">
				<Stepper stepIndex={stepIndex} />

				<div className="space-y-4">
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
						<>
							<div className="grid gap-4 sm:grid-cols-2">
								<Field
									label="Nombre de la edición"
									htmlFor="wizard-edition-name"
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
							<div className="grid gap-4 sm:grid-cols-2">
								<Field label="Inicio" htmlFor="wizard-edition-start">
									<DatePicker
										id="wizard-edition-start"
										value={startDate}
										onChange={setStartDate}
										placeholder="Inicio"
									/>
								</Field>
								<Field
									label="Fin"
									htmlFor="wizard-edition-end"
									error={dateRangeError}
								>
									<DatePicker
										id="wizard-edition-end"
										value={endDate}
										onChange={setEndDate}
										placeholder="Fin"
									/>
								</Field>
							</div>
							<div className="grid gap-4 sm:grid-cols-2">
								<Field label="Inscripción desde" htmlFor="wizard-reg-opens">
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
									error={registrationRangeError}
								>
									<DateTimePicker
										id="wizard-reg-closes"
										value={regCloses}
										onChange={setRegCloses}
										placeholder="Cierre"
									/>
								</Field>
							</div>
						</>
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
								<p className="mb-2 text-sm font-medium text-foreground">
									Formato
								</p>
								<StageTypePicker value={stageType} onChange={setStageType} />
							</div>
						</div>
					)}
				</div>

				{error && (
					<Alert variant="destructive" className="text-sm">
						{error}
					</Alert>
				)}

				<div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-border/60 bg-background pt-4 pb-3">
					<Button variant="ghost" onClick={onClose} disabled={pending}>
						Cancelar
					</Button>
					{stepIndex > 0 && (
						<Button variant="outline" onClick={goBack} disabled={pending}>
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
				</div>
			</div>

			<aside className="lg:sticky lg:top-24">
				<div className="rounded-xl border border-border bg-card p-4">
					<p className="m-0 text-xs font-medium text-muted-foreground">
						La cadena
					</p>
					<dl className="mt-3 space-y-3">
						<ChainRow label="Torneo" value={tournamentName.trim()} />
						<ChainRow label="Edición" value={editionName.trim()} />
						<ChainRow label="Etapa" value={stageName.trim()} />
					</dl>
					<p className="mt-4 border-t border-border/60 pt-3 text-xs text-muted-foreground">
						Al crear la etapa, seguís con la inscripción de equipos y el
						fixture.
					</p>
				</div>
			</aside>
		</div>
	);
}

function Stepper({ stepIndex }: { stepIndex: number }) {
	return (
		<ol
			aria-label="Pasos del alta"
			className="flex flex-wrap items-center gap-x-3 gap-y-2"
		>
			{STEPS.map((entry, index) => {
				const done = index < stepIndex;
				const current = index === stepIndex;
				return (
					<li
						key={entry.id}
						aria-current={current ? "step" : undefined}
						className="flex items-center gap-3"
					>
						<span className="flex items-center gap-2">
							<span
								className={cn(
									"grid size-6 place-items-center rounded-full border text-xs font-medium tabular-nums",
									current
										? "border-primary bg-primary text-primary-foreground"
										: done
											? "border-border bg-accent text-foreground"
											: "border-border text-muted-foreground",
								)}
							>
								{done ? (
									<Check {...DECORATIVE} className="size-3.5" />
								) : (
									index + 1
								)}
							</span>
							<span
								className={cn(
									"text-sm",
									current
										? "font-medium text-foreground"
										: "text-muted-foreground",
								)}
							>
								{entry.label}
							</span>
						</span>
						{index < STEPS.length - 1 && (
							<span
								aria-hidden
								className="hidden h-px w-6 bg-border sm:block"
							/>
						)}
					</li>
				);
			})}
		</ol>
	);
}

function ChainRow({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<dt className="text-xs text-muted-foreground">{label}</dt>
			<dd className="m-0 truncate text-sm font-medium text-foreground">
				{value || "—"}
			</dd>
		</div>
	);
}
