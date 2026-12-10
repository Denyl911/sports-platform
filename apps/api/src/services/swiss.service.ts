import { db } from "@sports/db";
import {
	matches,
	sports,
	stageTeamRegistrations,
	teams,
	tournamentEditions,
	tournamentStages,
	tournaments,
} from "@sports/db/tables";
import { asc, eq } from "drizzle-orm";
import { DomainError } from "./errors";

type SwissRecord = {
	points: number;
	scoreFor: number;
	scoreAgainst: number;
	played: number;
	won: number;
	drawn: number;
	lost: number;
};

const EMPTY_RECORD: SwissRecord = {
	points: 0,
	scoreFor: 0,
	scoreAgainst: 0,
	played: 0,
	won: 0,
	drawn: 0,
	lost: 0,
};

function pairKey(a: string, b: string): string {
	return [a, b].sort().join(":");
}

/**
 * Genera la siguiente ronda de un suizo: empareja por récord (puntos,
 * diferencia, a favor) evitando revanchas, y alterna la localía.
 *
 * Solo avanza cuando la ronda anterior terminó: emparejar con partidos
 * abiertos produciría cruces contra un récord que todavía va a cambiar.
 * Exige un número par de equipos; un equipo libre no suma (no se inventa un
 * partido de bye).
 */
export async function generateSwissRound(stageId: string) {
	const [stage] = await db
		.select({
			stageType: tournamentStages.stageType,
			scoringRules: sports.scoringRules,
			hasDraws: sports.hasDraws,
		})
		.from(tournamentStages)
		.innerJoin(
			tournamentEditions,
			eq(tournamentStages.editionId, tournamentEditions.id),
		)
		.innerJoin(tournaments, eq(tournamentEditions.tournamentId, tournaments.id))
		.innerJoin(sports, eq(tournaments.sportId, sports.id))
		.where(eq(tournamentStages.id, stageId))
		.limit(1);
	if (!stage) throw DomainError.notFound(`Stage '${stageId}' not found`);
	if (stage.stageType !== "swiss") {
		throw DomainError.badRequest(
			"La generación por rondas solo aplica a etapas suizas",
		);
	}

	const [registrations, stageMatches] = await Promise.all([
		db
			.select({
				teamId: stageTeamRegistrations.teamId,
				teamName: teams.name,
				seed: stageTeamRegistrations.seedNumber,
			})
			.from(stageTeamRegistrations)
			.innerJoin(teams, eq(stageTeamRegistrations.teamId, teams.id))
			.where(eq(stageTeamRegistrations.stageId, stageId))
			.orderBy(asc(stageTeamRegistrations.seedNumber), asc(teams.name)),
		db
			.select({
				roundNumber: matches.roundNumber,
				homeTeamId: matches.homeTeamId,
				awayTeamId: matches.awayTeamId,
				homeScore: matches.homeScore,
				awayScore: matches.awayScore,
				winnerTeamId: matches.winnerTeamId,
				status: matches.status,
			})
			.from(matches)
			.where(eq(matches.stageId, stageId))
			.orderBy(asc(matches.roundNumber), asc(matches.matchNumber)),
	]);

	if (registrations.length < 2) {
		throw DomainError.badRequest(
			"La etapa necesita al menos 2 equipos inscriptos para armar el suizo",
		);
	}
	if (registrations.length % 2 !== 0) {
		throw DomainError.badRequest(
			"El suizo necesita un número par de equipos inscriptos",
		);
	}

	const currentRound = Math.max(
		0,
		...stageMatches.map((match) => match.roundNumber),
	);
	const open = stageMatches.filter((match) =>
		["scheduled", "in_progress", "paused"].includes(match.status),
	);
	if (open.length > 0) {
		throw DomainError.conflict(
			`Terminá la ronda ${currentRound} antes de emparejar la siguiente`,
		);
	}
	const round = currentRound + 1;

	const rules = {
		win: stage.scoringRules?.win ?? 3,
		draw: stage.scoringRules?.draw ?? 1,
		loss: stage.scoringRules?.loss ?? 0,
	};
	const records = new Map<string, SwissRecord>(
		registrations.map((row) => [row.teamId, { ...EMPTY_RECORD }]),
	);
	const played = new Set<string>();

	for (const match of stageMatches) {
		if (!match.homeTeamId || !match.awayTeamId) continue;
		played.add(pairKey(match.homeTeamId, match.awayTeamId));
		if (match.status !== "finished" && match.status !== "walkover") continue;

		const home = records.get(match.homeTeamId) ?? { ...EMPTY_RECORD };
		const away = records.get(match.awayTeamId) ?? { ...EMPTY_RECORD };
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
		} else if (stage.hasDraws) {
			home.drawn++;
			away.drawn++;
			home.points += rules.draw;
			away.points += rules.draw;
		}
		records.set(match.homeTeamId, home);
		records.set(match.awayTeamId, away);
	}

	const recordOf = (teamId: string): SwissRecord =>
		records.get(teamId) ?? EMPTY_RECORD;
	const ranked = [...registrations].sort((a, b) => {
		const ra = recordOf(a.teamId);
		const rb = recordOf(b.teamId);
		return (
			rb.points - ra.points ||
			rb.scoreFor - rb.scoreAgainst - (ra.scoreFor - ra.scoreAgainst) ||
			rb.scoreFor - ra.scoreFor ||
			(a.seed ?? 0) - (b.seed ?? 0) ||
			a.teamName.localeCompare(b.teamName)
		);
	});

	const remaining = [...ranked];
	const warnings: string[] = [];
	const pairs: Array<{
		homeTeamId: string;
		awayTeamId: string;
		roundNumber: number;
		matchNumber: number;
	}> = [];

	while (remaining.length >= 2) {
		const first = remaining.shift()!;
		let opponentIndex = remaining.findIndex(
			(candidate) => !played.has(pairKey(first.teamId, candidate.teamId)),
		);
		if (opponentIndex === -1) {
			opponentIndex = 0;
			warnings.push(
				`«${first.teamName}» repite rival: no quedaba cruce sin revancha.`,
			);
		}
		const second = remaining.splice(opponentIndex, 1)[0]!;
		played.add(pairKey(first.teamId, second.teamId));
		const matchNumber = pairs.length + 1;
		// Localía alternada: el mejor sembrado abre de local en los impares.
		const firstIsHome = matchNumber % 2 === 1;
		pairs.push({
			homeTeamId: firstIsHome ? first.teamId : second.teamId,
			awayTeamId: firstIsHome ? second.teamId : first.teamId,
			roundNumber: round,
			matchNumber,
		});
	}

	const recommendedRounds = Math.ceil(Math.log2(registrations.length));
	if (round > recommendedRounds) {
		warnings.push(
			`El suizo recomienda ${recommendedRounds} rondas para ${registrations.length} equipos; esta es la ${round}.`,
		);
	}

	await db.transaction(async (tx) => {
		await tx.insert(matches).values(
			pairs.map((pair) => ({
				stageId,
				...pair,
				status: "scheduled" as const,
				homeScore: 0,
				awayScore: 0,
				metadata: { swissRound: round },
			})),
		);
	});

	return { round, matches: pairs.length, warnings };
}
