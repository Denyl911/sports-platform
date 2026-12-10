/**
 * Etiquetas de una llave. La ronda real viaja en `metadata.bracketRounds`
 * porque con byes puede faltar una ronda entera de partidos; el máximo
 * `roundNumber` presente no alcanza para deducir si una ronda es la final.
 */
export function bracketMaxRound(
	items: Array<{ roundNumber?: number | null; metadata?: unknown }>,
): number {
	for (const item of items) {
		const meta = item.metadata;
		if (meta && typeof meta === "object" && !Array.isArray(meta)) {
			const value = (meta as Record<string, unknown>).bracketRounds;
			if (typeof value === "number" && value > 0) return value;
		}
	}
	return Math.max(0, ...items.map((item) => item.roundNumber ?? 1));
}

export function bracketRoundLabel(
	roundNumber: number,
	maxRound: number,
): string {
	const distance = maxRound - roundNumber;
	if (distance <= 0) return "Final";
	if (distance === 1) return "Semifinal";
	if (distance === 2) return "Cuartos de final";
	if (distance === 3) return "Octavos de final";
	if (distance === 4) return "Ronda de 32";
	return `Ronda ${roundNumber}`;
}
