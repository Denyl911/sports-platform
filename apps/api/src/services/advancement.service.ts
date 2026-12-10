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

	if (
		stage.stageType === "single_elimination" ||
		stage.stageType === "double_elimination"
	) {
		return {
			rule,
			items: eliminationQualifiers(stageMatches, teamNames, rule),
		};
	}

	return {
		rule,
		items: tableQualifiers(
			stageMatches,
			teamNames,
			rule,
			head.scoringRules ?? {},
			head.hasDraws,
		),
	};
}

/** Ganadores de la última ronda completa; los perdedores se listan después. */
function eliminationQualifiers(
	stageMatches: StageMatchRow[],
	teamNames: Map<string, string>,
	rule: AdvancementRulesInput | null,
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
	}));
}

/** Tabla general de una etapa sin grupos, con los puntos del deporte. */
function tableQualifiers(
	stageMatches: StageMatchRow[],
	teamNames: Map<string, string>,
	rule: AdvancementRulesInput | null,
	scoringRules: Record<string, number>,
	hasDraws: boolean,
): StageQualifiers["items"] {
	const rules = {
		win: scoringRules.win ?? 3,
		draw: scoringRules.draw ?? 1,
		loss: scoringRules.loss ?? 0,
	};
	const stats = new Map<string, TeamStats>(
		[...teamNames.keys()].map((teamId) => [
			teamId,
			{
				won: 0,
				drawn: 0,
				lost: 0,
				points: 0,
				scoreFor: 0,
				scoreAgainst: 0,
			},
		]),
	);
	const ensure = (teamId: string): TeamStats => {
		let row = stats.get(teamId);
		if (!row) {
			row = {
				won: 0,
				drawn: 0,
				lost: 0,
				points: 0,
				scoreFor: 0,
				scoreAgainst: 0,
			};
			stats.set(teamId, row);
		}
		return row;
	};

	for (const match of stageMatches) {
		if (match.status !== "finished" && match.status !== "walkover") continue;
		if (!match.homeTeamId || !match.awayTeamId) continue;
		const home = ensure(match.homeTeamId);
		const away = ensure(match.awayTeamId);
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

	const ranked = [...stats.entries()].sort(([idA, a], [idB, b]) => {
		if (b.points !== a.points) return b.points - a.points;
		const diffA = a.scoreFor - a.scoreAgainst;
		const diffB = b.scoreFor - b.scoreAgainst;
		if (diffB !== diffA) return diffB - diffA;
		if (b.scoreFor !== a.scoreFor) return b.scoreFor - a.scoreFor;
		return idA.localeCompare(idB);
	});

	return ranked.map(([teamId], index) => ({
		groupId: null,
		groupName: "General",
		position: index + 1,
		qualified: rule?.qualifyTop != null && index + 1 <= rule.qualifyTop,
		team: { id: teamId, name: teamNames.get(teamId) ?? teamId },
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
	if (!match || !match.nextMatchId || !match.nextMatchSlot) return;
	if (match.status !== "finished" && match.status !== "walkover") return;
	if (!match.winnerTeamId) return;

	const [next] = await db
		.select()
		.from(matches)
		.where(eq(matches.id, match.nextMatchId))
		.limit(1);
	if (!next) return;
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
	if (stage.stageType !== "single_elimination") {
		throw DomainError.badRequest(
			"La llave solo se genera para etapas de eliminación directa",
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
	//
	// Un cruce con un solo participante no crea partido: el equipo (o el
	// ganador pendiente del cruce hijo) pasa directo a la ronda siguiente. Si
	// una rama entera queda vacía, el hijo se enlaza al primer ancestro real,
	// no a un partido fantasma.
	type Outcome =
		| { kind: "empty" }
		| { kind: "team"; teamId: string }
		| { kind: "match"; matchId: string };

	const outcomes: Outcome[][] = Array.from({ length: rounds + 1 }, () => []);
	const rows: Array<typeof matches.$inferInsert> = [];
	const links: Array<{
		childId: string;
		parentId: string;
		slot: "home" | "away";
	}> = [];

	for (let r = 1; r <= rounds; r++) {
		const numMatches = S / 2 ** r;
		for (let j = 0; j < numMatches; j++) {
			let home: Outcome;
			let away: Outcome;
			if (r === 1) {
				const left = leaves[2 * j];
				const right = leaves[2 * j + 1];
				home = left ? { kind: "team", teamId: left } : { kind: "empty" };
				away = right ? { kind: "team", teamId: right } : { kind: "empty" };
			} else {
				home = outcomes[r - 1]?.[2 * j] ?? { kind: "empty" };
				away = outcomes[r - 1]?.[2 * j + 1] ?? { kind: "empty" };
			}

			const filled = [home, away].filter((entry) => entry.kind !== "empty");
			if (filled.length === 0) {
				outcomes[r]![j] = { kind: "empty" };
				continue;
			}
			if (filled.length === 1) {
				outcomes[r]![j] = filled[0]!;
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
				// La ronda real no se deduce de los partidos presentes: con
				// byes puede faltar una ronda entera y la etiqueta de la llave
				// (Final, Semifinal…) tiene que seguir siendo la correcta.
				metadata: { bracketRound: r, bracketRounds: rounds },
			});
			outcomes[r]![j] = { kind: "match", matchId: id };
			if (home.kind === "match") {
				links.push({ childId: home.matchId, parentId: id, slot: "home" });
			}
			if (away.kind === "match") {
				links.push({ childId: away.matchId, parentId: id, slot: "away" });
			}
		}
	}

	// El enlace se escribe al final: un hijo puede aterrizar en un ancestro
	// que no es su padre inmediato (byes en el medio).
	const rowById = new Map(rows.map((row) => [row.id, row]));
	for (const link of links) {
		const child = rowById.get(link.childId);
		if (!child) continue;
		child.nextMatchId = link.parentId;
		child.nextMatchSlot = link.slot;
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
