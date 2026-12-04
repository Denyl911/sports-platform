import { db } from "@sports/db";
import {
	clubs,
	matches,
	players,
	stageGroups,
	stageStandings,
	stageTeamRegistrations,
	teams,
	tournamentEditions,
	tournamentMembers,
	tournamentRegistrations,
	tournamentStages,
	tournaments,
	venues,
} from "@sports/db/tables";
import { eq } from "drizzle-orm";
import { DomainError } from "./errors";

// Resuelve el torneo al que pertenece un partido (para guards RBAC)
export async function getMatchTournamentId(matchId: string): Promise<string> {
	const [row] = await db
		.select({ tournamentId: tournaments.id })
		.from(matches)
		.innerJoin(tournamentStages, eq(matches.stageId, tournamentStages.id))
		.innerJoin(
			tournamentEditions,
			eq(tournamentStages.editionId, tournamentEditions.id),
		)
		.innerJoin(tournaments, eq(tournamentEditions.tournamentId, tournaments.id))
		.where(eq(matches.id, matchId))
		.limit(1);

	if (!row) throw DomainError.notFound(`Match '${matchId}' not found`);
	return row.tournamentId;
}

export async function getEditionTournamentId(
	editionId: string,
): Promise<string> {
	const [row] = await db
		.select({ tournamentId: tournamentEditions.tournamentId })
		.from(tournamentEditions)
		.where(eq(tournamentEditions.id, editionId))
		.limit(1);

	if (!row) throw DomainError.notFound(`Edition '${editionId}' not found`);
	return row.tournamentId;
}

export async function getStageTournamentId(stageId: string): Promise<string> {
	const [row] = await db
		.select({ tournamentId: tournamentEditions.tournamentId })
		.from(tournamentStages)
		.innerJoin(
			tournamentEditions,
			eq(tournamentStages.editionId, tournamentEditions.id),
		)
		.where(eq(tournamentStages.id, stageId))
		.limit(1);

	if (!row) throw DomainError.notFound(`Stage '${stageId}' not found`);
	return row.tournamentId;
}

export async function getGroupTournamentId(groupId: string): Promise<string> {
	const [row] = await db
		.select({ tournamentId: tournamentEditions.tournamentId })
		.from(stageGroups)
		.innerJoin(tournamentStages, eq(stageGroups.stageId, tournamentStages.id))
		.innerJoin(
			tournamentEditions,
			eq(tournamentStages.editionId, tournamentEditions.id),
		)
		.where(eq(stageGroups.id, groupId))
		.limit(1);

	if (!row) throw DomainError.notFound(`Group '${groupId}' not found`);
	return row.tournamentId;
}

// Resuelve el torneo desde una inscripción (stage_team_registrations)
export async function getRegistrationTournamentId(
	registrationId: string,
): Promise<string> {
	const [row] = await db
		.select({ stageId: stageTeamRegistrations.stageId })
		.from(stageTeamRegistrations)
		.where(eq(stageTeamRegistrations.id, registrationId))
		.limit(1);

	if (!row)
		throw DomainError.notFound(`Registration '${registrationId}' not found`);
	return getStageTournamentId(row.stageId);
}

// Resuelve el torneo desde una inscripción con ciclo de revisión (ADR 018)
export async function getTournamentRegistrationTournamentId(
	registrationId: string,
): Promise<string> {
	const [row] = await db
		.select({ tournamentId: tournamentRegistrations.tournamentId })
		.from(tournamentRegistrations)
		.where(eq(tournamentRegistrations.id, registrationId))
		.limit(1);

	if (!row)
		throw DomainError.notFound(
			`Tournament registration '${registrationId}' not found`,
		);
	return row.tournamentId;
}

// Resuelve el torneo desde una membresía (tournament_members)
export async function getMembershipTournamentId(
	memberId: string,
): Promise<string> {
	const [row] = await db
		.select({ tournamentId: tournamentMembers.tournamentId })
		.from(tournamentMembers)
		.where(eq(tournamentMembers.id, memberId))
		.limit(1);

	if (!row)
		throw DomainError.notFound(`Tournament member '${memberId}' not found`);
	return row.tournamentId;
}

// Resuelve el torneo desde una fila de posiciones
export async function getStandingRowTournamentId(
	rowId: string,
): Promise<string> {
	const [row] = await db
		.select({ groupId: stageStandings.groupId })
		.from(stageStandings)
		.where(eq(stageStandings.id, rowId))
		.limit(1);

	if (!row) throw DomainError.notFound(`Standing row '${rowId}' not found`);
	return getGroupTournamentId(row.groupId);
}

export async function getTeamTournamentId(teamId: string): Promise<string> {
	const [row] = await db
		.select({ tournamentId: teams.tournamentId })
		.from(teams)
		.where(eq(teams.id, teamId))
		.limit(1);
	if (!row) throw DomainError.notFound(`Team '${teamId}' not found`);
	return row.tournamentId;
}

export async function getClubTournamentId(clubId: string): Promise<string> {
	const [row] = await db
		.select({ tournamentId: clubs.tournamentId })
		.from(clubs)
		.where(eq(clubs.id, clubId))
		.limit(1);
	if (!row) throw DomainError.notFound(`Club '${clubId}' not found`);
	return row.tournamentId;
}

export async function getPlayerTournamentId(playerId: string): Promise<string> {
	const [row] = await db
		.select({ tournamentId: players.tournamentId })
		.from(players)
		.where(eq(players.id, playerId))
		.limit(1);
	if (!row) throw DomainError.notFound(`Player '${playerId}' not found`);
	return row.tournamentId;
}

export async function getVenueTournamentId(venueId: string): Promise<string> {
	const [row] = await db
		.select({ tournamentId: venues.tournamentId })
		.from(venues)
		.where(eq(venues.id, venueId))
		.limit(1);
	if (!row) throw DomainError.notFound(`Venue '${venueId}' not found`);
	return row.tournamentId;
}
