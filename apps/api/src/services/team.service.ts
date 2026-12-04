import { db } from "@sports/db";
import { clubs, teams, tournaments } from "@sports/db/tables";
import type {
	Club,
	ClubFilterQuery,
	InsertClub,
	InsertTeam,
	TeamFilterQuery,
	UpdateClub,
	UpdateTeam,
} from "@sports/schemas";
import { and, asc, count, desc, eq, ne } from "drizzle-orm";
import { DomainError } from "./errors";

// ==========================================
// Clubes
// ==========================================

export async function listClubs(filter: ClubFilterQuery, tournamentId: string) {
	const where = eq(clubs.tournamentId, tournamentId);
	// El orden natural es el nombre; `order` lo invierte y el id desempata.
	let itemsQuery = db
		.select()
		.from(clubs)
		.where(where)
		.$dynamic()
		.orderBy(
			filter.order === "desc" ? desc(clubs.name) : asc(clubs.name),
			asc(clubs.id),
		);
	if (filter.limit !== undefined) itemsQuery = itemsQuery.limit(filter.limit);
	if (filter.offset !== undefined)
		itemsQuery = itemsQuery.offset(filter.offset);

	const [items, totalRows] = await Promise.all([
		itemsQuery,
		db.select({ count: count() }).from(clubs).where(where),
	]);

	return { items, total: totalRows[0]?.count ?? 0 };
}

export async function findClubById(id: string): Promise<Club> {
	const [club] = await db.select().from(clubs).where(eq(clubs.id, id)).limit(1);

	if (!club) throw DomainError.notFound(`Club '${id}' not found`);
	return club;
}

async function assertTournamentExists(tournamentId: string) {
	const [tournament] = await db
		.select({ id: tournaments.id })
		.from(tournaments)
		.where(eq(tournaments.id, tournamentId))
		.limit(1);
	if (!tournament) throw DomainError.notFound("Tournament not found");
}

async function assertClubInTournament(clubId: string, tournamentId: string) {
	const [club] = await db
		.select({ id: clubs.id })
		.from(clubs)
		.where(and(eq(clubs.id, clubId), eq(clubs.tournamentId, tournamentId)))
		.limit(1);
	if (!club) throw DomainError.badRequest("Club does not belong to tournament");
}

export async function createClub(data: InsertClub) {
	await assertTournamentExists(data.tournamentId);
	const [existing] = await db
		.select({ id: clubs.id })
		.from(clubs)
		.where(
			and(eq(clubs.tournamentId, data.tournamentId), eq(clubs.name, data.name)),
		)
		.limit(1);

	if (existing)
		throw DomainError.conflict(`Club '${data.name}' already exists`);

	const [created] = await db.insert(clubs).values(data).returning();
	return created;
}

export async function updateClub(id: string, data: UpdateClub) {
	const club = await findClubById(id);

	if (data.name) {
		const [duplicate] = await db
			.select({ id: clubs.id })
			.from(clubs)
			.where(
				and(
					eq(clubs.tournamentId, club.tournamentId),
					eq(clubs.name, data.name),
					ne(clubs.id, id),
				),
			)
			.limit(1);
		if (duplicate)
			throw DomainError.conflict(`Club '${data.name}' already exists`);
	}

	const [updated] = await db
		.update(clubs)
		.set(data)
		.where(eq(clubs.id, id))
		.returning();

	return updated;
}

export async function deleteClub(id: string) {
	await findClubById(id);
	await db.delete(clubs).where(eq(clubs.id, id));
}

// ==========================================
// Equipos
// ==========================================

export async function listTeams(filter: TeamFilterQuery, tournamentId: string) {
	const conditions = [eq(teams.tournamentId, tournamentId)];
	if (filter.clubId) conditions.push(eq(teams.clubId, filter.clubId));
	const where = and(...conditions);

	// El orden natural es el nombre; `order` lo invierte y el id desempata.
	let itemsQuery = db
		.select()
		.from(teams)
		.where(where)
		.$dynamic()
		.orderBy(
			filter.order === "desc" ? desc(teams.name) : asc(teams.name),
			asc(teams.id),
		);
	if (filter.limit !== undefined) itemsQuery = itemsQuery.limit(filter.limit);
	if (filter.offset !== undefined)
		itemsQuery = itemsQuery.offset(filter.offset);

	const [items, totalRows] = await Promise.all([
		itemsQuery,
		db.select({ count: count() }).from(teams).where(where),
	]);

	return { items, total: totalRows[0]?.count ?? 0 };
}

export async function findTeamById(id: string) {
	const [team] = await db.select().from(teams).where(eq(teams.id, id)).limit(1);

	if (!team) throw DomainError.notFound(`Team '${id}' not found`);
	return team;
}

export async function createTeam(data: InsertTeam) {
	await assertTournamentExists(data.tournamentId);
	if (data.clubId) {
		await assertClubInTournament(data.clubId, data.tournamentId);
	}

	const [created] = await db.insert(teams).values(data).returning();
	return created;
}

export async function updateTeam(id: string, data: UpdateTeam) {
	const team = await findTeamById(id);

	if (data.clubId !== null && data.clubId) {
		await assertClubInTournament(data.clubId, team.tournamentId);
	}

	const [updated] = await db
		.update(teams)
		.set(data)
		.where(eq(teams.id, id))
		.returning();

	return updated;
}

export async function deleteTeam(id: string) {
	await findTeamById(id);
	await db.delete(teams).where(eq(teams.id, id));
}
