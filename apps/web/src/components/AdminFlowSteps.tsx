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

/**
 * Cada paso apunta a la página donde vive su dato. Cuando el contexto no
 * llega (la página no pasa los ids), cae a la página conocida más cercana de
 * la cadena: el badge siempre navega a algún lugar real.
 */
function hrefFor(step: AdminFlowStep, ctx: FlowContext): string {
	const tournamentHref = ctx.tournamentId
		? `/admin/tournaments/${ctx.tournamentId}`
		: "/admin/tournaments";
	const editionHref = ctx.editionId
		? `/admin/editions/${ctx.editionId}?tournamentId=${ctx.tournamentId ?? ""}`
		: tournamentHref;
	const stageHref = ctx.stageId
		? `/admin/stages/${ctx.stageId}?editionId=${ctx.editionId ?? ""}&tournamentId=${ctx.tournamentId ?? ""}`
		: editionHref;
	switch (step) {
		case "tournament":
			return tournamentHref;
		case "edition":
			return editionHref;
		case "stage":
			return stageHref;
		case "registration":
			return ctx.stageId ? `${stageHref}&tab=teams` : editionHref;
		case "group":
			return ctx.stageId ? `${stageHref}&tab=groups` : editionHref;
		case "match":
			return ctx.stageId ? `${stageHref}&tab=fixture` : editionHref;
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
					<Link
						to={hrefFor(entry.id, ctx)}
						title={entry.hint}
						aria-current={active ? "step" : undefined}
						className="flex min-w-0 flex-1 items-center justify-center gap-1.5 no-underline"
					>
						<Badge
							variant={done ? "success" : active ? "default" : "outline"}
						>
							<span aria-hidden="true">
								{done ? <Check {...DECORATIVE} className="size-3.5" /> : step}
							</span>
							{entry.label}
						</Badge>
					</Link>
				);
			}}
		>
			{STEPS.map((entry) => (
				<Stepper.Step key={entry.id} />
			))}
		</Stepper>
	);
}
