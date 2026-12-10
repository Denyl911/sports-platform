import type { BracketMatch } from "@sports/ui";

/**
 * Utilidades de presentación de una llave. La ronda real viaja en
 * `metadata.bracketRound/bracketRounds` porque con byes puede faltar una
 * ronda entera de partidos; el máximo `roundNumber` presente no alcanza para
 * deducir si una ronda es la final.
 */

export interface BracketItem {
	id: string;
	roundNumber?: number | null;
	matchNumber?: number | null;
	homeTeam?: { id?: string; name: string } | null;
	awayTeam?: { id?: string; name: string } | null;
	homeScore?: number | null;
	awayScore?: number | null;
	status: string;
	winnerTeamId?: string | null;
	nextMatchId?: string | null;
	metadata?: unknown;
}

export type BracketSectionId = "winners" | "losers" | "grand_final";

const SECTION_LABELS: Record<BracketSectionId, string> = {
	winners: "Cuadro de ganadores",
	losers: "Cuadro de perdedores",
	grand_final: "Gran final",
};

const SECTION_ORDER: BracketSectionId[] = ["winners", "losers", "grand_final"];

function metadataOf(item: { metadata?: unknown }): Record<string, unknown> {
	return item.metadata &&
		typeof item.metadata === "object" &&
		!Array.isArray(item.metadata)
		? (item.metadata as Record<string, unknown>)
		: {};
}

export function bracketSectionOf(item: {
	metadata?: unknown;
}): BracketSectionId {
	const meta = metadataOf(item);
	if (meta.bracket === "losers") return "losers";
	if (meta.bracket === "grand_final") return "grand_final";
	return "winners";
}

export function bracketMaxRound(
	items: Array<{ roundNumber?: number | null; metadata?: unknown }>,
): number {
	for (const item of items) {
		const value = metadataOf(item).bracketRounds;
		if (typeof value === "number" && value > 0) return value;
	}
	return Math.max(0, ...items.map((item) => item.roundNumber ?? 1));
}

function roundName(roundNumber: number, maxRound: number): string {
	const distance = maxRound - roundNumber;
	if (distance <= 0) return "Final";
	if (distance === 1) return "Semifinal";
	if (distance === 2) return "Cuartos de final";
	if (distance === 3) return "Octavos de final";
	if (distance === 4) return "Ronda de 32";
	return `Ronda ${roundNumber}`;
}

export function bracketRoundLabel(
	item: BracketItem,
	fallbackMaxRound: number,
): string {
	const meta = metadataOf(item);
	const round =
		typeof meta.bracketRound === "number"
			? meta.bracketRound
			: (item.roundNumber ?? 1);
	const max =
		typeof meta.bracketRounds === "number"
			? meta.bracketRounds
			: fallbackMaxRound;
	const section = bracketSectionOf(item);
	if (section === "grand_final") {
		return meta.reset === true ? "Gran final · revancha" : "Gran final";
	}
	const label = roundName(round, max);
	return section === "losers" ? `Perdedores · ${label}` : label;
}

export interface BracketSection {
	id: BracketSectionId;
	label: string;
	matches: BracketMatch[];
}

/**
 * Agrupa los partidos en las tres secciones de una doble eliminación (o una
 * sola en la directa) y les pone la etiqueta de ronda correcta. La sección se
 * muestra solo cuando hay más de una: en una llave simple sobra el título.
 */
export function groupBracketSections(items: BracketItem[]): BracketSection[] {
	const maxRound = bracketMaxRound(items);
	const grouped = new Map<BracketSectionId, BracketMatch[]>();
	for (const item of items) {
		const section = bracketSectionOf(item);
		const list = grouped.get(section) ?? [];
		list.push({
			id: item.id,
			roundLabel: bracketRoundLabel(item, maxRound),
			homeTeam: item.homeTeam,
			awayTeam: item.awayTeam,
			homeScore: item.homeScore,
			awayScore: item.awayScore,
			status: item.status,
			winnerTeamId: item.winnerTeamId,
			nextMatchId: item.nextMatchId,
			metadata: item.metadata,
		});
		grouped.set(section, list);
	}

	const sections = SECTION_ORDER.filter((id) => grouped.has(id)).map((id) => ({
		id,
		matches: grouped.get(id)!,
	}));
	const multiple = sections.length > 1;
	return sections.map((section) => ({
		...section,
		label: multiple ? SECTION_LABELS[section.id] : "",
	}));
}
