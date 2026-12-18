import { db } from "@sports/db";
import { players, teams, tournamentRosters } from "@sports/db/tables";
import type {
	AddPlayerToRoster,
	UpdateTournamentRoster,
} from "@sports/schemas";
import { and, asc, count, eq } from "drizzle-orm";
import { DomainError } from "./errors";
import {
	canSeePlayerIdentity,
	findPlayerById,
	type PlayerViewer,
	redactIdentity,
} from "./player.service";
import { assertEditionExists } from "./scoped-ids.service";
import { findTeamById } from "./team.service";

export async function listRoster(
	editionId: string,
	teamId: string,
	viewer?: PlayerViewer,
) {
	const team = await assertTeamExists(teamId);
	const showIdentity = await canSeePlayerIdentity(viewer, team.tournamentId);

	const where = and(
		eq(tournamentRosters.editionId, editionId),
		eq(tournamentRosters.teamId, teamId),
	);
	const orderBy = [
		asc(tournamentRosters.jerseyNumber),
		asc(players.lastName),
	] as const;

	const [items, totalRows] = await Promise.all([
		db
			.select({ roster: tournamentRosters, player: players })
			.from(tournamentRosters)
			.innerJoin(players, eq(tournamentRosters.playerId, players.id))
			.where(where)
			.orderBy(...orderBy),
		db.select({ count: count() }).from(tournamentRosters).where(where),
	]);

	return {
		items: items.map((item) => ({
			...item,
			player: redactIdentity(item.player, showIdentity),
		})),
		total: totalRows[0]?.count ?? 0,
	};
}

/**
 * Planteles completos de una edición: cada entrada con su jugador y su
 * equipo, para que la vista pública agrupe por equipo sin leer el catálogo
 * global. Orden por nombre de equipo, dorsal y apellido.
 */
export async function listRostersByEdition(
	editionId: string,
	viewer?: PlayerViewer,
) {
	const edition = await assertEditionExists(editionId);
	const showIdentity = await canSeePlayerIdentity(viewer, edition.tournamentId);

	const where = eq(tournamentRosters.editionId, editionId);
	const orderBy = [
		asc(teams.name),
		asc(tournamentRosters.jerseyNumber),
		asc(players.lastName),
	] as const;

	const [items, totalRows] = await Promise.all([
		db
			.select({ roster: tournamentRosters, player: players, team: teams })
			.from(tournamentRosters)
			.innerJoin(players, eq(tournamentRosters.playerId, players.id))
			.innerJoin(teams, eq(tournamentRosters.teamId, teams.id))
			.where(where)
			.orderBy(...orderBy),
		db.select({ count: count() }).from(tournamentRosters).where(where),
	]);

	return {
		items: items.map((item) => ({
			...item,
			player: redactIdentity(item.player, showIdentity),
		})),
		total: totalRows[0]?.count ?? 0,
	};
}

export async function findRosterEntryById(id: string) {
	const [entry] = await db
		.select()
		.from(tournamentRosters)
		.where(eq(tournamentRosters.id, id))
		.limit(1);

	if (!entry) throw DomainError.notFound(`Roster entry '${id}' not found`);
	return entry;
}

export async function addPlayerToRoster(data: AddPlayerToRoster) {
	const edition = await assertEditionExists(data.editionId);
	const team = await findTeamById(data.teamId);
	const player = await findPlayerById(data.playerId);

	// Equipo y jugador del mismo torneo que la edición (ADR 017).
	if (team.tournamentId !== edition.tournamentId) {
		throw DomainError.badRequest(
			`El equipo '${data.teamId}' no pertenece al torneo de la edición '${data.editionId}'`,
		);
	}
	if (player.tournamentId !== edition.tournamentId) {
		throw DomainError.badRequest(
			`El jugador '${data.playerId}' no pertenece al torneo de la edición '${data.editionId}'`,
		);
	}

	// El jugador no puede repetirse en el mismo plantel
	const [duplicate] = await db
		.select({ id: tournamentRosters.id })
		.from(tournamentRosters)
		.where(
			and(
				eq(tournamentRosters.editionId, data.editionId),
				eq(tournamentRosters.teamId, data.teamId),
				eq(tournamentRosters.playerId, data.playerId),
			),
		)
		.limit(1);

	if (duplicate)
		throw DomainError.conflict(
			`Player '${player.id}' is already in the roster of team '${data.teamId}' for this edition`,
		);

	// Un solo capitán por plantel
	if (data.isCaptain) {
		await assertNoExistingCaptain(data.editionId, data.teamId);
	}

	// El dorsal no debe estar tomado por otro jugador del mismo plantel
	if (data.jerseyNumber !== undefined && data.jerseyNumber !== null) {
		const [takenNumber] = await db
			.select({ id: tournamentRosters.id })
			.from(tournamentRosters)
			.where(
				and(
					eq(tournamentRosters.editionId, data.editionId),
					eq(tournamentRosters.teamId, data.teamId),
					eq(tournamentRosters.jerseyNumber, data.jerseyNumber),
				),
			)
			.limit(1);

		if (takenNumber)
			throw DomainError.conflict(
				`Jersey number '${data.jerseyNumber}' is already taken in team '${data.teamId}' for this edition`,
			);
	}

	const [created] = await db.insert(tournamentRosters).values(data).returning();
	return created;
}

export async function updateRosterEntry(
	id: string,
	data: UpdateTournamentRoster,
) {
	const entry = await findRosterEntryById(id);

	if (data.isCaptain && !entry.isCaptain) {
		await assertNoExistingCaptain(entry.editionId, entry.teamId);
	}

	if (data.jerseyNumber !== undefined && data.jerseyNumber !== null) {
		const [takenNumber] = await db
			.select({ id: tournamentRosters.id })
			.from(tournamentRosters)
			.where(
				and(
					eq(tournamentRosters.editionId, entry.editionId),
					eq(tournamentRosters.teamId, entry.teamId),
					eq(tournamentRosters.jerseyNumber, data.jerseyNumber),
				),
			)
			.limit(1);

		if (takenNumber && takenNumber.id !== id)
			throw DomainError.conflict(
				`Jersey number '${data.jerseyNumber}' is already taken in this roster`,
			);
	}

	const [updated] = await db
		.update(tournamentRosters)
		.set(data)
		.where(eq(tournamentRosters.id, id))
		.returning();

	return updated;
}

export async function removePlayerFromRoster(id: string) {
	await findRosterEntryById(id);
	await db.delete(tournamentRosters).where(eq(tournamentRosters.id, id));
}

// ==========================================
// Helpers
// ==========================================

async function assertTeamExists(teamId: string) {
	const [team] = await db
		.select({ id: teams.id, tournamentId: teams.tournamentId })
		.from(teams)
		.where(eq(teams.id, teamId))
		.limit(1);

	if (!team) throw DomainError.badRequest(`Team '${teamId}' not found`);
	return team;
}

async function assertNoExistingCaptain(editionId: string, teamId: string) {
	const [existing] = await db
		.select({ id: tournamentRosters.id })
		.from(tournamentRosters)
		.where(
			and(
				eq(tournamentRosters.editionId, editionId),
				eq(tournamentRosters.teamId, teamId),
				eq(tournamentRosters.isCaptain, true),
			),
		)
		.limit(1);

	if (existing)
		throw DomainError.conflict(
			`Team already has a captain for this edition. Demote them before assigning another.`,
		);
}
