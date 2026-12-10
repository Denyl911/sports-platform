/**
 * La fase que importa hoy: qué edición y qué etapa abrir por defecto.
 *
 * Es una heurística determinística sobre lo que las páginas ya traen
 * (ediciones, etapas de la edición activa y partidos recientes), no un
 * concepto nuevo del dominio. Se prueba por su efecto: el link profundo
 * lleva a la etapa que está jugando o a la que juega después.
 */

export interface PhaseEdition {
	id: string;
	name: string;
	status: string;
	startDate?: string | null;
	endDate?: string | null;
	tournamentId?: string;
}

export interface PhaseStage {
	id: string;
	name: string;
	stageType: string;
	sequenceOrder: number;
}

export interface PhaseMatch {
	stageId: string;
	status: string;
	scheduledAt?: string | null;
}

function startTime(edition: PhaseEdition): number {
	if (!edition.startDate) return 0;
	const time = new Date(edition.startDate).getTime();
	return Number.isNaN(time) ? 0 : time;
}

/**
 * La edición activa: la que está en curso, si no la que inscribe, si no la
 * más reciente. La lista del API no garantiza un orden editorial.
 */
export function pickActiveEdition<T extends PhaseEdition>(
	editions: T[],
): T | null {
	if (editions.length === 0) return null;
	const inProgress = editions.find(
		(edition) => edition.status === "in_progress",
	);
	if (inProgress) return inProgress;
	const registering = editions.find(
		(edition) => edition.status === "registration",
	);
	if (registering) return registering;
	return [...editions].sort(
		(a, b) => startTime(b) - startTime(a) || b.id.localeCompare(a.id),
	)[0]!;
}

/**
 * La etapa activa dentro de una edición: la que tiene un partido en juego,
 * si no la del próximo partido, si no la última con resultados, si no la
 * primera. `matches` puede mezclar estados: se miran todos.
 */
export function pickActiveStage<T extends PhaseStage>(
	stages: T[],
	matches: PhaseMatch[],
): T | null {
	if (stages.length === 0) return null;
	const ordered = [...stages].sort((a, b) => a.sequenceOrder - b.sequenceOrder);

	const liveStageIds = new Set(
		matches
			.filter((match) => match.status === "in_progress")
			.map((match) => match.stageId),
	);
	const live = ordered.find((stage) => liveStageIds.has(stage.id));
	if (live) return live;

	const next = matches
		.filter((match) => match.status === "scheduled" && match.scheduledAt)
		.sort(
			(a, b) =>
				new Date(a.scheduledAt ?? 0).getTime() -
				new Date(b.scheduledAt ?? 0).getTime(),
		)[0];
	if (next) {
		const stage = ordered.find((entry) => entry.id === next.stageId);
		if (stage) return stage;
	}

	const finishedStageIds = new Set(
		matches
			.filter(
				(match) => match.status === "finished" || match.status === "walkover",
			)
			.map((match) => match.stageId),
	);
	const withResults = [...ordered]
		.reverse()
		.find((stage) => finishedStageIds.has(stage.id));
	if (withResults) return withResults;

	return ordered[0]!;
}

export function resolveActivePhase(input: {
	editions: PhaseEdition[];
	stages: PhaseStage[];
	matches: PhaseMatch[];
}): { edition: PhaseEdition | null; stage: PhaseStage | null } {
	const edition = pickActiveEdition(input.editions);
	return {
		edition,
		stage: edition ? pickActiveStage(input.stages, input.matches) : null,
	};
}
