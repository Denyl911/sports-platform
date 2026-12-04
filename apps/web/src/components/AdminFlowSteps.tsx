import { Badge, Check, cn, DECORATIVE, Stepper } from "@sports/ui";
import { Link } from "@tanstack/react-router";

/**
 * La cadena de una competencia, a la vista: torneo → edición → etapa →
 * inscripciones → grupos → partidos. Cada página de la cadena dice en qué
 * paso está y cuál viene después, que es lo que faltaba para crear el primer
 * torneo sin adivinar. Los nombres son el vocabulario de CONTEXT.md, no
 * sinónimos.
 *
 * El paso actual lo deriva cada página de su estado (la etapa: sin equipos
 * inscritos → inscripciones; sin grupos → grupos; con grupos → partidos).
 * Cada badge es un enlace a la sección donde vive ese dato, con el contexto
 * (editionId/tournamentId/tab) viajando en la URL. El control es el bit
 * Stepper; sin contenido por paso, es solo la cadena de indicadores.
 */
export type AdminFlowStep =
	| "tournament"
	| "edition"
	| "stage"
	| "registration"
	| "group"
	| "match";

const STEPS: Array<{ id: AdminFlowStep; label: string; hint: string }> = [
	{ id: "tournament", label: "Torneo", hint: "La competición y su deporte." },
	{
		id: "edition",
		label: "Edición",
		hint: "La temporada concreta: fechas y categoría.",
	},
	{
		id: "stage",
		label: "Etapa",
		hint: "Liguilla, cuadro de eliminación o fase de grupos.",
	},
	{
		id: "registration",
		label: "Inscripciones",
		hint: "Los equipos que compiten en la etapa.",
	},
	{ id: "group", label: "Grupos", hint: "La tabla y los cruces del grupo." },
	{ id: "match", label: "Partidos", hint: "El fixture y los resultados." },
];

type FlowContext = {
	tournamentId?: string | null;
	editionId?: string | null;
	stageId?: string | null;
};

type StepTarget =
	| { kind: "disabled" }
	| { kind: "tournaments" }
	| { kind: "tournament"; tournamentId: string }
	| { kind: "edition"; editionId: string; tournamentId?: string }
	| {
			kind: "stage";
			stageId: string;
			editionId?: string;
			tournamentId?: string;
			tab?: string;
	  };

/**
 * Cada paso apunta a la ruta donde vive su dato, con `params` y `search`
 * separados: la query no viaja dentro de `to` (TanStack la descarta).
 * Cuando falta el id de un nivel, cae al último nivel conocido.
 */
function targetFor(step: AdminFlowStep, ctx: FlowContext): StepTarget {
	const tournament: StepTarget = ctx.tournamentId
		? { kind: "tournament", tournamentId: ctx.tournamentId }
		: { kind: "tournaments" };
	if (step === "tournament") return tournament;

	// Sin el id del nivel, el paso no se puede resolver: se muestra
	// deshabilitado en vez de mandar al usuario a la misma página.
	if (step === "edition") {
		return ctx.editionId
			? {
					kind: "edition",
					editionId: ctx.editionId,
					tournamentId: ctx.tournamentId ?? undefined,
				}
			: { kind: "disabled" };
	}

	if (!ctx.stageId) return { kind: "disabled" };
	const stage: StepTarget = {
		kind: "stage",
		stageId: ctx.stageId,
		editionId: ctx.editionId ?? undefined,
		tournamentId: ctx.tournamentId ?? undefined,
	};
	if (step === "stage") return stage;

	const tab =
		step === "registration" ? "teams" : step === "group" ? "groups" : "fixture";
	return { ...(stage as { kind: "stage"; stageId: string }), tab };
}

function StepLink({
	target,
	className,
	title,
	ariaCurrent,
	children,
}: {
	target: StepTarget;
	className?: string;
	title: string;
	ariaCurrent?: "step";
	children: React.ReactNode;
}) {
	const common = { title, "aria-current": ariaCurrent, className };
	switch (target.kind) {
		case "disabled":
			return (
				<span
					title="Primero completá el paso anterior"
					aria-disabled="true"
					className={`${className ?? ""} cursor-not-allowed opacity-50`}
				>
					{children}
				</span>
			);
		case "tournaments":
			return (
				<Link to="/admin/tournaments" {...common}>
					{children}
				</Link>
			);
		case "tournament":
			return (
				<Link
					to="/admin/tournaments/$tournamentId"
					params={{ tournamentId: target.tournamentId }}
					{...common}
				>
					{children}
				</Link>
			);
		case "edition":
			return (
				<Link
					to="/admin/editions/$editionId"
					params={{ editionId: target.editionId }}
					search={{ tournamentId: target.tournamentId }}
					{...common}
				>
					{children}
				</Link>
			);
		case "stage":
			return (
				<Link
					to="/admin/stages/$stageId"
					params={{ stageId: target.stageId }}
					search={{
						editionId: target.editionId,
						tournamentId: target.tournamentId,
						tab: target.tab,
					}}
					{...common}
				>
					{children}
				</Link>
			);
	}
}

export function AdminFlowSteps({
	current,
	className,
	tournamentId,
	editionId,
	stageId,
}: FlowContext & {
	current: AdminFlowStep;
	className?: string;
}) {
	const currentIndex = STEPS.findIndex((step) => step.id === current);
	const ctx: FlowContext = { tournamentId, editionId, stageId };
	return (
		<Stepper
			step={currentIndex + 1}
			frame={false}
			showFooter={false}
			width="100%"
			radius={12}
			role="navigation"
			aria-label="Pasos de la competencia"
			className={cn("overflow-x-auto", className)}
			renderStepIndicator={({ step }) => {
				const entry = STEPS[step - 1];
				if (!entry) return null;
				const done = step - 1 < currentIndex;
				const active = step - 1 === currentIndex;
				return (
					<StepLink
						target={targetFor(entry.id, ctx)}
						title={entry.hint}
						ariaCurrent={active ? "step" : undefined}
						className="flex min-w-0 flex-1 items-center justify-center gap-1.5 no-underline"
					>
						<Badge variant={done ? "success" : active ? "default" : "outline"}>
							<span aria-hidden="true">
								{done ? <Check {...DECORATIVE} className="size-3.5" /> : step}
							</span>
							{entry.label}
						</Badge>
					</StepLink>
				);
			}}
		>
			{STEPS.map((entry) => (
				<Stepper.Step key={entry.id} />
			))}
		</Stepper>
	);
}
