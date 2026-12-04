import { db } from "@sports/db";
import {
	matchEvents,
	matches,
	players,
	teams,
	tournamentEditions,
	tournamentMembers,
	tournamentRosters,
	tournaments,
} from "@sports/db/tables";
import type {
	InsertPlayer,
	PlayerSearchQuery,
	UpdatePlayer,
} from "@sports/schemas";
import { and, asc, count, desc, eq, ilike, inArray, ne, or } from "drizzle-orm";
import type { Json } from "drizzle-orm/utils";
import { DomainError } from "./errors";

// Roles globales que ven la identidad de cualquier jugador. El organizer
// ya no es global: lo es solo en su torneo (ADR 013 enmendado).
const GLOBAL_IDENTITY_ROLES: Record<string, true> = {
	admin: true,
	super_admin: true,
};

export type PlayerViewer = { id: string; role: string } | null | undefined;

/** Identidad completa si el viewer es admin global u organizer del torneo. */
export async function canSeePlayerIdentity(
	viewer: PlayerViewer,
	tournamentId: string,
): Promise<boolean> {
	if (!viewer) return false;
	if (GLOBAL_IDENTITY_ROLES[viewer.role]) return true;
	const [membership] = await db
		.select({ role: tournamentMembers.role })
		.from(tournamentMembers)
		.where(
			and(
				eq(tournamentMembers.tournamentId, tournamentId),
				eq(tournamentMembers.userId, viewer.id),
			),
		)
		.limit(1);
	return membership?.role === "organizer";
}

type PlayerRow = typeof players.$inferSelect;
type RedactedPlayer = Omit<PlayerRow, "idCardNumber" | "birthDate">;

export function redactIdentity(
	player: PlayerRow,
	showIdentity: boolean,
): PlayerRow | RedactedPlayer {
	if (showIdentity) return player;
	const { idCardNumber: _card, birthDate: _birth, ...rest } = player;
	return rest;
}

export async function listPlayers(
	filter: PlayerSearchQuery,
	tournamentId: string,
	viewer?: PlayerViewer,
) {
	const showIdentity = await canSeePlayerIdentity(viewer, tournamentId);
	// La búsqueda pisa apellido o nombre (antes sólo apellido); el orden
	// natural es apellido+nombre y el id desempata las páginas.
	const search = filter.search
		? or(
				ilike(players.lastName, `%${filter.search}%`),
				ilike(players.firstName, `%${filter.search}%`),
			)
		: undefined;
	const where = and(eq(players.tournamentId, tournamentId), search);

	let itemsQuery = db
		.select()
		.from(players)
		.where(where)
		.$dynamic()
		.orderBy(asc(players.lastName), asc(players.firstName), asc(players.id));
	if (filter.limit !== undefined) itemsQuery = itemsQuery.limit(filter.limit);
	if (filter.offset !== undefined)
		itemsQuery = itemsQuery.offset(filter.offset);

	const [items, totalRows] = await Promise.all([
		itemsQuery,
		db.select({ count: count() }).from(players).where(where),
	]);

	return {
		items: items.map((player) => redactIdentity(player, showIdentity)),
		total: totalRows[0]?.count ?? 0,
	};
}

export async function findPlayerById(id: string, viewer?: PlayerViewer) {
	const [player] = await db
		.select()
		.from(players)
		.where(eq(players.id, id))
		.limit(1);

	if (!player) throw DomainError.notFound(`Player '${id}' not found`);
	const showIdentity = await canSeePlayerIdentity(viewer, player.tournamentId);
	return redactIdentity(player, showIdentity);
}

/**
 * Planteles del jugador: cada entrada con su equipo y su edición, para que
 * la ficha pública cuente su historia sin leer el catálogo global. La fila
 * del jugador no viaja en la respuesta: la identidad sensible queda fuera
 * por construcción (ADR 013). Orden: edición más reciente, equipo y dorsal.
 */
export async function listPlayerRosters(playerId: string) {
	await findPlayerById(playerId);

	const where = eq(tournamentRosters.playerId, playerId);
	const [items, totalRows] = await Promise.all([
		db
			.select({
				roster: tournamentRosters,
				team: { id: teams.id, name: teams.name },
				edition: {
					id: tournamentEditions.id,
					name: tournamentEditions.name,
				},
			})
			.from(tournamentRosters)
			.innerJoin(teams, eq(tournamentRosters.teamId, teams.id))
			.innerJoin(
				tournamentEditions,
				eq(tournamentRosters.editionId, tournamentEditions.id),
			)
			.where(where)
			.orderBy(
				desc(tournamentEditions.startDate),
				asc(teams.name),
				asc(tournamentRosters.jerseyNumber),
				asc(tournamentRosters.id),
			),
		db.select({ count: count() }).from(tournamentRosters).where(where),
	]);

	return { items, total: totalRows[0]?.count ?? 0 };
}

/**
 * Partidos del jugador con sus eventos: el join matchEvents→matches decide
 * qué partidos aparecen (el jugador como autor o como asistencia) y trae
 * solo sus eventos. Una consulta relacional + el conteo del envelope:
 * 2 round trips (ADR 008). El deporte viaja por la cadena etapa→edición→
 * torneo para que la vista nombre los eventos con el catálogo del deporte.
 */
export async function listPlayerMatches(
	playerId: string,
	filter: { limit?: number; offset?: number },
) {
	const [items, totalRows] = await Promise.all([
		db.query.matches.findMany({
			where: {
				events: { OR: [{ playerId }, { assistPlayerId: playerId }] },
			},
			with: {
				events: {
					where: { OR: [{ playerId }, { assistPlayerId: playerId }] },
					orderBy: { periodNumber: "asc", minuteOrSecond: "asc" },
				},
				homeTeam: { columns: { id: true, name: true } },
				awayTeam: { columns: { id: true, name: true } },
				venue: { columns: { id: true, name: true } },
				stage: {
					columns: { id: true },
					with: {
						edition: {
							columns: { id: true },
							with: { tournament: { columns: { sportId: true } } },
						},
					},
				},
			},
			orderBy: (match, { desc, asc }) => [
				desc(match.scheduledAt),
				asc(match.id),
			],
			limit: filter.limit ?? 20,
			offset: filter.offset ?? 0,
		}),
		db
			.select({ count: count() })
			.from(matches)
			.where(
				inArray(
					matches.id,
					db
						.select({ id: matchEvents.matchId })
						.from(matchEvents)
						.where(
							or(
								eq(matchEvents.playerId, playerId),
								eq(matchEvents.assistPlayerId, playerId),
							),
						),
				),
			),
	]);

	return {
		items: items.map(({ stage, ...match }) => ({
			...match,
			// El query builder relacional tipa jsonb como unknown; el contrato
			// derivado de la tabla dice Json — misma forma en el cable.
			metadata: match.metadata as Json,
			events: match.events.map((event) => ({
				...event,
				metadata: event.metadata as Json,
			})),
			sportId: stage?.edition?.tournament?.sportId ?? "",
		})),
		total: totalRows[0]?.count ?? 0,
	};
}

async function assertTournamentExists(tournamentId: string) {
	const [tournament] = await db
		.select({ id: tournaments.id })
		.from(tournaments)
		.where(eq(tournaments.id, tournamentId))
		.limit(1);
	if (!tournament) throw DomainError.notFound("Tournament not found");
}

export async function createPlayer(data: InsertPlayer) {
	await assertTournamentExists(data.tournamentId);
	if (data.idCardNumber) {
		const [existing] = await db
			.select({ id: players.id })
			.from(players)
			.where(
				and(
					eq(players.tournamentId, data.tournamentId),
					eq(players.idCardNumber, data.idCardNumber),
				),
			)
			.limit(1);

		if (existing)
			throw DomainError.conflict(
				`Player with ID card '${data.idCardNumber}' already exists`,
			);
	}

	const [created] = await db.insert(players).values(data).returning();
	return created;
}

export async function updatePlayer(id: string, data: UpdatePlayer) {
	const player = await findPlayerById(id);

	if (data.idCardNumber) {
		const [duplicate] = await db
			.select({ id: players.id })
			.from(players)
			.where(
				and(
					eq(players.tournamentId, player.tournamentId),
					eq(players.idCardNumber, data.idCardNumber),
					ne(players.id, id),
				),
			)
			.limit(1);

		if (duplicate)
			throw DomainError.conflict(
				`Player with ID card '${data.idCardNumber}' already exists`,
			);
	}

	const [updated] = await db
		.update(players)
		.set(data)
		.where(eq(players.id, id))
		.returning();

	return updated;
}

export async function deletePlayer(id: string) {
	await findPlayerById(id);
	await db.delete(players).where(eq(players.id, id));
}
