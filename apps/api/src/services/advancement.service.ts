import { db } from "@sports/db";
import type { AdvancementRules } from "@sports/db/tables";
import {
	matches,
	sports,
	stageGroups,
	stageStandings,
	stageTeamRegistrations,
	teams,
	tournamentEditions,
	tournamentStages,
	tournaments,
} from "@sports/db/tables";
import type { AdvancementRulesInput, StageQualifiers } from "@sports/schemas";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { DomainError } from "./errors";
import {
	findNextStage,
	findPreviousStage,
	findStageById,
} from "./stage.service";

// ==========================================
// Avance entre etapas
// ==========================================

type StageMatchRow = {
	roundNumber: number;
	matchNumber: number | null;
	homeTeamId: string | null;
	awayTeamId: string | null;
	homeScore: number;
	awayScore: number;
	winnerTeamId: string | null;
	status: string;
};

type TeamStats = {
	played: number;
	won: number;
	drawn: number;
	lost: number;
	points: number;
	scoreFor: number;
	scoreAgainst: number;
};

/**
 * Previa de clasificados: la posición de cada equipo en la etapa, ordenada
 * como su tabla, con la regla de avance aplicada.
 *
 * - Etapa con grupos: una tabla por grupo (posiciones de `stageStandings`).
 * - Etapa sin grupos: una tabla general calculada de los partidos con los
 *   puntos del deporte; desde una llave, clasifican los ganadores de la
 *   última ronda cerrada (un cruce, un ganador).
 *
 * Todo viaja en dos consultas: la cadena y las inscripciones en la primera,
 * los partidos (solo cuando hacen falta) en la segunda.
 */
export async function listStageQualifiers(
	stageId: string,
): Promise<StageQualifiers> {
	const rows = await db
		.select({
			stage: {
				id: tournamentStages.id,
				stageType: tournamentStages.stageType,
				advancementRules: tournamentStages.advancementRules,
			},
			hasDraws: sports.hasDraws,
			scoringRules: sports.scoringRules,
			groupCount: sql<number>`(
				select count(*)::int from ${stageGroups}
				where ${stageGroups.stageId} = ${tournamentStages.id}
			)`,
			teamId: teams.id,
			teamName: teams.name,
			groupId: stageGroups.id,
			groupName: stageGroups.name,
			points: stageStandings.points,
			scoreDifference: stageStandings.scoreDifference,
			scoreFor: stageStandings.scoreFor,
			scoreAgainst: stageStandings.scoreAgainst,
			played: stageStandings.played,
			won: stageStandings.won,
			drawn: stageStandings.drawn,
			lost: stageStandings.lost,
		})
		.from(tournamentStages)
		.innerJoin(
			tournamentEditions,
			eq(tournamentStages.editionId, tournamentEditions.id),
		)
		.innerJoin(tournaments, eq(tournamentEditions.tournamentId, tournaments.id))
		.innerJoin(sports, eq(tournaments.sportId, sports.id))
		.leftJoin(
			stageTeamRegistrations,
			eq(stageTeamRegistrations.stageId, tournamentStages.id),
		)
		.leftJoin(stageGroups, eq(stageTeamRegistrations.groupId, stageGroups.id))
		.leftJoin(teams, eq(stageTeamRegistrations.teamId, teams.id))
		.leftJoin(
			stageStandings,
			and(
				eq(stageStandings.groupId, stageTeamRegistrations.groupId),
				eq(stageStandings.teamId, stageTeamRegistrations.teamId),
			),
		)
		.where(eq(tournamentStages.id, stageId))
		.orderBy(
			asc(stageGroups.name),
			desc(sql`coalesce(${stageStandings.points}, 0)`),
			desc(sql`coalesce(${stageStandings.scoreDifference}, 0)`),
			desc(sql`coalesce(${stageStandings.scoreFor}, 0)`),
			asc(teams.id),
		);

	const head = rows[0];
	if (!head) throw DomainError.notFound(`Stage '${stageId}' not found`);

	const stage = head.stage;
	const rule = normalizeAdvancementRules(
		stage.advancementRules as AdvancementRules,
	);
	const registered = rows.filter(
		(row): row is typeof row & { teamId: string; teamName: string } =>
			row.teamId !== null && row.teamName !== null,
	);
	const hasGroups = Number(head.groupCount ?? 0) > 0;

	if (hasGroups) {
		const positions = new Map<string, number>();
		const items: StageQualifiers["items"] = [];
		for (const row of registered) {
			if (!row.groupId) continue;
			const position = (positions.get(row.groupId) ?? 0) + 1;
			positions.set(row.groupId, position);
			items.push({
				groupId: row.groupId,
				groupName: row.groupName ?? "Grupo",
				position,
				qualified:
					rule?.qualifyPerGroup != null && position <= rule.qualifyPerGroup,
				team: { id: row.teamId, name: row.teamName },
				stats: {
					played: row.played ?? 0,
					won: row.won ?? 0,
					drawn: row.drawn ?? 0,
					lost: row.lost ?? 0,
					points: row.points ?? 0,
					scoreFor: row.scoreFor ?? 0,
					scoreAgainst: row.scoreAgainst ?? 0,
				},
			});
		}
		return { rule, items };
	}

	const stageMatches = await db
		.select({
			roundNumber: matches.roundNumber,
			matchNumber: matches.matchNumber,
			homeTeamId: matches.homeTeamId,
			awayTeamId: matches.awayTeamId,
			homeScore: matches.homeScore,
			awayScore: matches.awayScore,
			winnerTeamId: matches.winnerTeamId,
			status: matches.status,
		})
		.from(matches)
		.where(eq(matches.stageId, stageId))
		.orderBy(
			asc(matches.roundNumber),
			asc(matches.matchNumber),
			asc(matches.id),
		);

	const teamNames = new Map(
		registered.map((row) => [row.teamId, row.teamName] as const),
	);

	const stats = buildTeamStats(
		stageMatches,
		teamNames,
		head.scoringRules ?? {},
		head.hasDraws,
	);

	if (
		stage.stageType === "single_elimination" ||
		stage.stageType === "double_elimination"
	) {
		return {
			rule,
			items: eliminationQualifiers(stageMatches, teamNames, rule, stats),
		};
	}

	return {
		rule,
		items: tableQualifiers(stats, teamNames, rule),
	};
}

/** Ganadores de la última ronda completa; los perdedores se listan después. */
function eliminationQualifiers(
	stageMatches: StageMatchRow[],
	teamNames: Map<string, string>,
	rule: AdvancementRulesInput | null,
	stats: Map<string, TeamStats>,
): StageQualifiers["items"] {
	const byRound = new Map<number, StageMatchRow[]>();
	for (const match of stageMatches) {
		const list = byRound.get(match.roundNumber) ?? [];
		list.push(match);
		byRound.set(match.roundNumber, list);
	}
	const closedRound = [...byRound.keys()]
		.sort((a, b) => b - a)
		.find((round) =>
			(byRound.get(round) ?? []).every((match) =>
				["finished", "walkover", "cancelled"].includes(match.status),
			),
		);
	if (closedRound == null) return [];

	const winners: string[] = [];
	const losers: string[] = [];
	for (const match of byRound.get(closedRound) ?? []) {
		if (!match.homeTeamId || !match.awayTeamId) continue;
		const winner =
			match.winnerTeamId ??
			(match.homeScore > match.awayScore
				? match.homeTeamId
				: match.awayScore > match.homeScore
					? match.awayTeamId
					: null);
		if (!winner) continue;
		winners.push(winner);
		losers.push(
			winner === match.homeTeamId ? match.awayTeamId : match.homeTeamId,
		);
	}

	const seen = new Set<string>();
	const ordered = [...winners, ...losers].filter((teamId) => {
		if (seen.has(teamId)) return false;
		seen.add(teamId);
		return true;
	});
	const winnerSet = new Set(winners);
	const cap = rule?.qualifyTop ?? rule?.qualifyPerGroup ?? null;

	return ordered.map((teamId, index) => ({
		groupId: null,
		groupName: "General",
		position: index + 1,
		qualified:
			rule != null &&
			winnerSet.has(teamId) &&
			(cap == null || index + 1 <= cap),
		team: { id: teamId, name: teamNames.get(teamId) ?? teamId },
		stats: statsOf(stats.get(teamId)),
	}));
}

const EMPTY_TEAM_STATS: TeamStats = {
	played: 0,
	won: 0,
	drawn: 0,
	lost: 0,
	points: 0,
	scoreFor: 0,
	scoreAgainst: 0,
};

/** Fila de tabla para el contrato; ceros si el equipo no tiene fila. */
function statsOf(row: TeamStats | undefined) {
	const value = row ?? EMPTY_TEAM_STATS;
	return {
		played: value.played,
		won: value.won,
		drawn: value.drawn,
		lost: value.lost,
		points: value.points,
		scoreFor: value.scoreFor,
		scoreAgainst: value.scoreAgainst,
	};
}

/** Acumula la tabla de una etapa sin grupos a partir de sus partidos. */
function buildTeamStats(
	stageMatches: StageMatchRow[],
	teamNames: Map<string, string>,
	scoringRules: Record<string, number>,
	hasDraws: boolean,
): Map<string, TeamStats> {
	const rules = {
		win: scoringRules.win ?? 3,
		draw: scoringRules.draw ?? 1,
		loss: scoringRules.loss ?? 0,
	};
	const stats = new Map<string, TeamStats>(
		[...teamNames.keys()].map((teamId) => [teamId, { ...EMPTY_TEAM_STATS }]),
	);
	const ensure = (teamId: string): TeamStats => {
		let row = stats.get(teamId);
		if (!row) {
			row = { ...EMPTY_TEAM_STATS };
			stats.set(teamId, row);
		}
		return row;
	};

	for (const match of stageMatches) {
		if (match.status !== "finished" && match.status !== "walkover") continue;
		if (!match.homeTeamId || !match.awayTeamId) continue;
		const home = ensure(match.homeTeamId);
		const away = ensure(match.awayTeamId);
		home.played++;
		away.played++;
		home.scoreFor += match.homeScore;
		home.scoreAgainst += match.awayScore;
		away.scoreFor += match.awayScore;
		away.scoreAgainst += match.homeScore;

		if (match.winnerTeamId === match.homeTeamId) {
			home.won++;
			away.lost++;
			home.points += rules.win;
			away.points += rules.loss;
		} else if (match.winnerTeamId === match.awayTeamId) {
			away.won++;
			home.lost++;
			away.points += rules.win;
			home.points += rules.loss;
		} else if (hasDraws) {
			home.drawn++;
			away.drawn++;
			home.points += rules.draw;
			away.points += rules.draw;
		}
	}

	return stats;
}

/** Tabla general de una etapa sin grupos, ordenada con sus desempates. */
function tableQualifiers(
	stats: Map<string, TeamStats>,
	teamNames: Map<string, string>,
	rule: AdvancementRulesInput | null,
): StageQualifiers["items"] {
	const ranked = [...stats.entries()].sort(([idA, a], [idB, b]) => {
		if (b.points !== a.points) return b.points - a.points;
		const diffA = a.scoreFor - a.scoreAgainst;
		const diffB = b.scoreFor - b.scoreAgainst;
		if (diffB !== diffA) return diffB - diffA;
		if (b.scoreFor !== a.scoreFor) return b.scoreFor - a.scoreFor;
		return idA.localeCompare(idB);
	});

	return ranked.map(([teamId, row], index) => ({
		groupId: null,
		groupName: "General",
		position: index + 1,
		qualified: rule?.qualifyTop != null && index + 1 <= rule.qualifyTop,
		team: { id: teamId, name: teamNames.get(teamId) ?? teamId },
		stats: statsOf(row),
	}));
}

export function normalizeAdvancementRules(
	raw: AdvancementRules,
): AdvancementRulesInput | null {
	const perGroup =
		typeof raw?.qualifyPerGroup === "number" && raw.qualifyPerGroup >= 1
			? raw.qualifyPerGroup
			: null;
	const top =
		typeof raw?.qualifyTop === "number" && raw.qualifyTop >= 1
			? raw.qualifyTop
			: null;
	if (perGroup == null && top == null) return null;
	return {
		...(perGroup != null ? { qualifyPerGroup: perGroup } : {}),
		...(top != null ? { qualifyTop: top } : {}),
		...(raw.seeding ? { seeding: raw.seeding } : {}),
	};
}

// ==========================================
// Materialización de los clasificados en la etapa siguiente
// ==========================================

export interface SyncAdvancementResult {
	synced: boolean;
	reason: string | null;
	registered: number;
}

export async function syncAdvancement(
	sourceStageId: string,
): Promise<SyncAdvancementResult> {
	const source = await findStageById(sourceStageId);
	const rule = normalizeAdvancementRules(
		source.advancementRules as AdvancementRules,
	);
	if (!rule) return { synced: false, reason: "no_rule", registered: 0 };

	const next = await findNextStage(source.editionId, source.sequenceOrder);
	if (!next) return { synced: false, reason: "no_next_stage", registered: 0 };

	const started = await db
		.select({ id: matches.id })
		.from(matches)
		.where(
			and(
				eq(matches.stageId, next.id),
				inArray(matches.status, [
					"in_progress",
					"paused",
					"finished",
					"walkover",
					"cancelled",
				]),
			),
		)
		.limit(1);
	if (started.length > 0) {
		return { synced: false, reason: "target_started", registered: 0 };
	}

	const { items } = await listStageQualifiers(sourceStageId);
	const qualified = items.filter((q) => q.qualified);

	await db.transaction(async (tx) => {
		const current = await tx
			.select({
				id: stageTeamRegistrations.id,
				teamId: stageTeamRegistrations.teamId,
			})
			.from(stageTeamRegistrations)
			.where(eq(stageTeamRegistrations.stageId, next.id));

		const currentByTeam = new Map(current.map((r) => [r.teamId, r.id]));
		const qualifiedIds = new Set(qualified.map((q) => q.team.id));

		let seed = 1;
		for (const q of qualified) {
			const existingId = currentByTeam.get(q.team.id);
			if (existingId) {
				await tx
					.update(stageTeamRegistrations)
					.set({ seedNumber: seed })
					.where(eq(stageTeamRegistrations.id, existingId));
			} else {
				await tx.insert(stageTeamRegistrations).values({
					stageId: next.id,
					teamId: q.team.id,
					seedNumber: seed,
				});
			}
			seed++;
		}

		for (const r of current) {
			if (!qualifiedIds.has(r.teamId)) {
				await tx
					.delete(stageTeamRegistrations)
					.where(eq(stageTeamRegistrations.id, r.id));
			}
		}
	});

	return { synced: true, reason: null, registered: qualified.length };
}

// ==========================================
// Generación de la llave de eliminación directa
// ==========================================

export interface GenerateBracketResult {
	created: number;
	rounds: number;
	byes: number;
}

export async function advanceBracketWinner(matchId: string): Promise<void> {
	const [match] = await db
		.select()
		.from(matches)
		.where(eq(matches.id, matchId))
		.limit(1);
	if (!match) return;
	if (match.status !== "finished" && match.status !== "walkover") return;
	if (!match.winnerTeamId) return;

	if (match.nextMatchId && match.nextMatchSlot) {
		const [next] = await db
			.select({ id: matches.id, status: matches.status })
			.from(matches)
			.where(eq(matches.id, match.nextMatchId))
			.limit(1);
		if (next) {
			if (next.status !== "scheduled") {
				throw DomainError.conflict(
					"El partido siguiente ya empezó; no se puede propagar el ganador automáticamente",
				);
			}
			await db
				.update(matches)
				.set(
					match.nextMatchSlot === "home"
						? { homeTeamId: match.winnerTeamId }
						: { awayTeamId: match.winnerTeamId },
				)
				.where(eq(matches.id, next.id));
		}
	}

	// Doble eliminación: el perdedor cae al cuadro de perdedores.
	if (match.loserNextMatchId && match.loserNextMatchSlot) {
		const loserId =
			match.winnerTeamId === match.homeTeamId
				? match.awayTeamId
				: match.homeTeamId;
		if (!loserId) return;
		const [next] = await db
			.select({ id: matches.id, status: matches.status })
			.from(matches)
			.where(eq(matches.id, match.loserNextMatchId))
			.limit(1);
		if (!next) return;
		if (next.status !== "scheduled") {
			throw DomainError.conflict(
				"El partido de perdedores siguiente ya empezó; no se puede propagar automáticamente",
			);
		}
		await db
			.update(matches)
			.set(
				match.loserNextMatchSlot === "home"
					? { homeTeamId: loserId }
					: { awayTeamId: loserId },
			)
			.where(eq(matches.id, next.id));
	}

	await maybeCreateGrandFinalReset(match);
}

function metadataOf(metadata: unknown): Record<string, unknown> {
	return metadata && typeof metadata === "object" && !Array.isArray(metadata)
		? (metadata as Record<string, unknown>)
		: {};
}

/**
 * Gran final de doble eliminación: si gana el equipo que venía del cuadro de
 * perdedores, ambos tienen una derrota y se juega la revancha. Si el ganador
 * es el invicto, una revancha programada deja de existir.
 */
async function maybeCreateGrandFinalReset(
	match: typeof matches.$inferSelect,
): Promise<void> {
	const meta = metadataOf(match.metadata);
	if (meta.bracket !== "grand_final" || meta.reset === true) return;

	const resetExists = sql`${matches.metadata}->>'reset' = 'true'`;
	if (match.winnerTeamId !== match.awayTeamId) {
		await db
			.delete(matches)
			.where(
				and(
					eq(matches.stageId, match.stageId),
					resetExists,
					eq(matches.status, "scheduled"),
					eq(matches.homeScore, 0),
					eq(matches.awayScore, 0),
				),
			);
		return;
	}

	const [existing] = await db
		.select({ id: matches.id })
		.from(matches)
		.where(and(eq(matches.stageId, match.stageId), resetExists))
		.limit(1);
	if (existing) return;

	await db.insert(matches).values({
		stageId: match.stageId,
		roundNumber: (match.roundNumber ?? 0) + 1,
		matchNumber: 1,
		homeTeamId: match.homeTeamId,
		awayTeamId: match.awayTeamId,
		status: "scheduled",
		winnerTeamId: null,
		homeScore: 0,
		awayScore: 0,
		metadata: {
			bracket: "grand_final",
			bracketRound: 2,
			bracketRounds: 2,
			reset: true,
		},
	});
}

function nextPow2(n: number): number {
	let s = 1;
	while (s < n) s *= 2;
	return s;
}

export async function generateBracket(
	stageId: string,
	force: boolean,
): Promise<GenerateBracketResult> {
	const stage = await findStageById(stageId);
	if (
		stage.stageType !== "single_elimination" &&
		stage.stageType !== "double_elimination"
	) {
		throw DomainError.badRequest(
			"La llave solo se genera para etapas de eliminación directa o doble eliminación",
		);
	}

	let entrants: { teamId: string; seed: number }[] = [];
	const source = await findPreviousStage(stage.editionId, stage.sequenceOrder);
	if (source) {
		const rule = normalizeAdvancementRules(
			source.advancementRules as AdvancementRules,
		);
		if (rule) {
			const { items } = await listStageQualifiers(source.id);
			const qualified = items.filter((q) => q.qualified);
			// `cross` (default) conserva el orden por grupo: A1, A2, B1, B2…
			// contra el sembrado estándar da A1 vs B2. `linear` ordena por
			// posición entre grupos: A1, B1, A2, B2… para A1 vs B1.
			const ordered =
				rule.seeding === "linear"
					? [...qualified].sort(
							(a, b) =>
								a.position - b.position ||
								a.groupName.localeCompare(b.groupName),
						)
					: qualified;
			entrants = ordered.map((q, i) => ({
				teamId: q.team.id,
				seed: i + 1,
			}));
		}
	}
	if (entrants.length === 0) {
		const regs = await db
			.select({
				teamId: stageTeamRegistrations.teamId,
				seedNumber: stageTeamRegistrations.seedNumber,
			})
			.from(stageTeamRegistrations)
			.where(eq(stageTeamRegistrations.stageId, stageId))
			.orderBy(
				asc(stageTeamRegistrations.seedNumber),
				asc(stageTeamRegistrations.teamId),
			);
		entrants = regs.map((r, i) => ({
			teamId: r.teamId,
			seed: r.seedNumber ?? i + 1,
		}));
	}
	if (entrants.length < 2) {
		throw DomainError.badRequest(
			"Se necesitan al menos 2 clasificados para generar la llave",
		);
	}
	if (stage.stageType === "double_elimination" && entrants.length < 3) {
		throw DomainError.badRequest(
			"La doble eliminación necesita al menos 3 equipos",
		);
	}

	const existing = await db
		.select({ id: matches.id, status: matches.status })
		.from(matches)
		.where(eq(matches.stageId, stageId));
	if (existing.length > 0) {
		if (existing.some((m) => m.status !== "scheduled")) {
			throw DomainError.conflict("La llave ya empezó; no se puede regenerar");
		}
		if (!force) {
			throw DomainError.conflict(
				"La etapa ya tiene partidos; usa force para regenerar",
			);
		}
	}

	entrants.sort((a, b) => a.seed - b.seed);

	const S = nextPow2(entrants.length);
	const byes = S - entrants.length;
	const rounds = Math.log2(S);

	function seedPositions(size: number): number[] {
		if (size === 1) return [0];
		const prev = seedPositions(size / 2);
		const result: number[] = [];
		for (const p of prev) {
			result.push(p);
			result.push(size - 1 - p);
		}
		return result;
	}
	const positions = seedPositions(S);
	const leaves: (string | null)[] = Array(S).fill(null);
	for (let i = 0; i < entrants.length; i++) {
		leaves[positions[i]] = entrants[i].teamId;
	}

	// La llave se arma completa en memoria (ids incluidos) para insertarla en
	// una sola transacción: un fallo a mitad no deja rondas huérfanas.
	const bracket =
		stage.stageType === "double_elimination"
			? buildDoubleEliminationRows({ stageId, leaves, S, rounds })
			: buildSingleEliminationRows({ stageId, leaves, S, rounds });
	const rows = bracket.rows;

	// El enlace se escribe al final: un hijo puede aterrizar en un ancestro
	// que no es su padre inmediato (byes en el medio).
	const rowById = new Map(rows.map((row) => [row.id, row]));
	for (const link of bracket.links) {
		const child = rowById.get(link.sourceId);
		if (!child) continue;
		if (link.sourceKind === "winner") {
			child.nextMatchId = link.targetId;
			child.nextMatchSlot = link.slot;
		} else {
			child.loserNextMatchId = link.targetId;
			child.loserNextMatchSlot = link.slot;
		}
	}

	// Los padres se insertan antes que sus hijos (la final primero): el FK
	// self-referencial nunca apunta a una fila que todavía no existe.
	const insertRows = [...rows].sort(
		(a, b) => (b.roundNumber ?? 0) - (a.roundNumber ?? 0),
	);

	await db.transaction(async (tx) => {
		if (existing.length > 0) {
			await tx.delete(matches).where(eq(matches.stageId, stageId));
		}
		if (insertRows.length > 0) {
			await tx.insert(matches).values(insertRows);
		}
	});

	const created = rows.length;
	return { created, rounds, byes };
}

// ==========================================
// Construcción de llaves (directa y doble eliminación)
// ==========================================

type BracketOutcome =
	| { kind: "empty" }
	| { kind: "team"; teamId: string }
	| { kind: "winner"; matchId: string }
	| { kind: "loser"; matchId: string };

type BracketRow = typeof matches.$inferInsert;

type BracketLink = {
	sourceId: string;
	sourceKind: "winner" | "loser";
	targetId: string;
	slot: "home" | "away";
};

type BracketBuild = { rows: BracketRow[]; links: BracketLink[] };

const EMPTY: BracketOutcome = { kind: "empty" };

function filled(outcome: BracketOutcome): boolean {
	return outcome.kind !== "empty";
}

function teamOutcome(teamId: string | null): BracketOutcome {
	return teamId ? { kind: "team", teamId } : EMPTY;
}

function bracketMeta(bracket: string, round: number, rounds: number) {
	return { bracket, bracketRound: round, bracketRounds: rounds };
}

/** Enlaza un ganador o perdedor pendiente con el partido que lo recibe. */
function linkFrom(
	outcome: BracketOutcome,
	targetId: string,
	slot: "home" | "away",
	links: BracketLink[],
) {
	if (outcome.kind === "winner" || outcome.kind === "loser") {
		links.push({
			sourceId: outcome.matchId,
			sourceKind: outcome.kind,
			targetId,
			slot,
		});
	}
}

/**
 * Cuadro de ganadores: la eliminación directa de siempre, pero devolviendo
 * además el ganador pendiente de cada cruce y el perdedor que cae al cuadro
 * de perdedores (`losers`, por `ronda:índice`).
 */
function resolveWinnersBracket(input: {
	stageId: string;
	leaves: Array<string | null>;
	S: number;
	rounds: number;
}): BracketBuild & {
	outcomes: BracketOutcome[][];
	losers: Map<string, BracketOutcome>;
} {
	const { stageId, leaves, S, rounds } = input;
	const rows: BracketRow[] = [];
	const links: BracketLink[] = [];
	const outcomes: BracketOutcome[][] = Array.from(
		{ length: rounds + 1 },
		() => [],
	);
	const losers = new Map<string, BracketOutcome>();

	for (let r = 1; r <= rounds; r++) {
		const count = S / 2 ** r;
		for (let j = 0; j < count; j++) {
			const home =
				r === 1
					? teamOutcome(leaves[2 * j] ?? null)
					: (outcomes[r - 1]?.[2 * j] ?? EMPTY);
			const away =
				r === 1
					? teamOutcome(leaves[2 * j + 1] ?? null)
					: (outcomes[r - 1]?.[2 * j + 1] ?? EMPTY);
			const key = `${r}:${j}`;
			const present = [home, away].filter(filled);
			if (present.length === 0) {
				outcomes[r]![j] = EMPTY;
				losers.set(key, EMPTY);
				continue;
			}
			if (present.length === 1) {
				outcomes[r]![j] = present[0]!;
				losers.set(key, EMPTY);
				continue;
			}

			const id = crypto.randomUUID();
			rows.push({
				id,
				stageId,
				roundNumber: r,
				matchNumber: j + 1,
				homeTeamId: home.kind === "team" ? home.teamId : null,
				awayTeamId: away.kind === "team" ? away.teamId : null,
				status: "scheduled",
				winnerTeamId: null,
				homeScore: 0,
				awayScore: 0,
				nextMatchId: null,
				nextMatchSlot: null,
				loserNextMatchId: null,
				loserNextMatchSlot: null,
				metadata: bracketMeta("winners", r, rounds),
			});
			outcomes[r]![j] = { kind: "winner", matchId: id };
			losers.set(key, { kind: "loser", matchId: id });
			linkFrom(home, id, "home", links);
			linkFrom(away, id, "away", links);
		}
	}

	return { rows, links, outcomes, losers };
}

function buildSingleEliminationRows(input: {
	stageId: string;
	leaves: Array<string | null>;
	S: number;
	rounds: number;
}): BracketBuild {
	const { rows, links } = resolveWinnersBracket(input);
	return { rows, links };
}

type LosersRound =
	| { kind: "initial"; count: number }
	| { kind: "major"; count: number; wbRound: number }
	| { kind: "minor"; count: number };

/**
 * Estructura estándar del cuadro de perdedores:
 * una ronda inicial que junta a los perdedores de la ronda 1 del cuadro de
 * ganadores y, por cada ronda siguiente `w`, una ronda mayor (ganadores del
 * cuadro de perdedores contra perdedores de la ronda `w`) y una menor que
 * empareja a los ganadores (salvo después de la última).
 */
function losersPlan(S: number, rounds: number): LosersRound[] {
	if (rounds < 2) return [];
	const plan: LosersRound[] = [{ kind: "initial", count: S / 4 }];
	for (let w = 2; w <= rounds; w++) {
		const major = S / 2 ** w;
		plan.push({ kind: "major", count: major, wbRound: w });
		if (w < rounds) plan.push({ kind: "minor", count: major / 2 });
	}
	return plan;
}

function buildDoubleEliminationRows(input: {
	stageId: string;
	leaves: Array<string | null>;
	S: number;
	rounds: number;
}): BracketBuild {
	const { stageId, S, rounds } = input;
	const winners = resolveWinnersBracket(input);
	const plan = losersPlan(S, rounds);
	const rows: BracketRow[] = [...winners.rows];
	const links: BracketLink[] = [...winners.links];
	const outcomes: BracketOutcome[][] = plan.map(() => []);

	for (let index = 0; index < plan.length; index++) {
		const round = plan[index]!;
		for (let j = 0; j < round.count; j++) {
			let home: BracketOutcome;
			let away: BracketOutcome;
			if (round.kind === "initial") {
				home = winners.losers.get(`1:${2 * j}`) ?? EMPTY;
				away = winners.losers.get(`1:${2 * j + 1}`) ?? EMPTY;
			} else if (round.kind === "major") {
				home = outcomes[index - 1]?.[j] ?? EMPTY;
				away = winners.losers.get(`${round.wbRound}:${j}`) ?? EMPTY;
			} else {
				home = outcomes[index - 1]?.[2 * j] ?? EMPTY;
				away = outcomes[index - 1]?.[2 * j + 1] ?? EMPTY;
			}

			const present = [home, away].filter(filled);
			if (present.length === 0) {
				outcomes[index]![j] = EMPTY;
				continue;
			}
			if (present.length === 1) {
				outcomes[index]![j] = present[0]!;
				continue;
			}

			const id = crypto.randomUUID();
			rows.push({
				id,
				stageId,
				roundNumber: rounds + index + 1,
				matchNumber: j + 1,
				homeTeamId: home.kind === "team" ? home.teamId : null,
				awayTeamId: away.kind === "team" ? away.teamId : null,
				status: "scheduled",
				winnerTeamId: null,
				homeScore: 0,
				awayScore: 0,
				nextMatchId: null,
				nextMatchSlot: null,
				loserNextMatchId: null,
				loserNextMatchSlot: null,
				metadata: bracketMeta("losers", index + 1, plan.length),
			});
			outcomes[index]![j] = { kind: "winner", matchId: id };
			linkFrom(home, id, "home", links);
			linkFrom(away, id, "away", links);
		}
	}

	const wbChampion = winners.outcomes[rounds]?.[0] ?? EMPTY;
	const lbChampion = outcomes[plan.length - 1]?.[0] ?? EMPTY;
	if (filled(wbChampion) && filled(lbChampion)) {
		const id = crypto.randomUUID();
		rows.push({
			id,
			stageId,
			roundNumber: rounds + plan.length + 1,
			matchNumber: 1,
			homeTeamId: wbChampion.kind === "team" ? wbChampion.teamId : null,
			awayTeamId: lbChampion.kind === "team" ? lbChampion.teamId : null,
			status: "scheduled",
			winnerTeamId: null,
			homeScore: 0,
			awayScore: 0,
			nextMatchId: null,
			nextMatchSlot: null,
			loserNextMatchId: null,
			loserNextMatchSlot: null,
			metadata: bracketMeta("grand_final", 1, 1),
		});
		linkFrom(wbChampion, id, "home", links);
		linkFrom(lbChampion, id, "away", links);
	}

	return { rows, links };
}
