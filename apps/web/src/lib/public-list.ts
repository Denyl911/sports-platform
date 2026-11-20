/**
 * Search params de listas públicas: el idiom del repo es cast + normalizador
 * en un solo lugar (sin `validateSearch` en la route — docs/decided.md explica
 * el tax que cobra a cada Link de la app).
 */
export function normalizePage(value: unknown): number | undefined {
	const page = Number(value);
	return Number.isInteger(page) && page > 1 ? page : undefined;
}

/** Filtro de texto libre de una lista pública: string no vacío o nada.
 * Un filtro inválido en la URL se ignora, no rompe (mismo idiom que
 * `readSearch` de /matches). */
export function normalizeFilterText(value: unknown): string | undefined {
	return typeof value === "string" && value ? value : undefined;
}
