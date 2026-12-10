/**
 * Los formatos de etapa y su nombre visible. Vive en `lib/` (no en un
 * componente) para que la landing, la edición, la etapa y el admin digan lo
 * mismo sin arrastrar dependencias de UI.
 */
export type StageType =
	| "round_robin"
	| "single_elimination"
	| "double_elimination"
	| "swiss"
	| "manual";

export const StageTypeLabels: Record<StageType, string> = {
	round_robin: "Liguilla",
	single_elimination: "Eliminación directa",
	double_elimination: "Doble eliminación",
	swiss: "Suizo",
	manual: "Manual",
};

export function stageTypeLabel(type: string | null | undefined): string {
	if (!type) return "Etapa";
	return StageTypeLabels[type as StageType] ?? type;
}

/** La llave es la vista principal de una etapa de eliminación. */
export function isKnockoutStage(type: string | null | undefined): boolean {
	return type === "single_elimination" || type === "double_elimination";
}
