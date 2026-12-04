import { db } from "@sports/db";
import { tournaments, venues } from "@sports/db/tables";
import type {
	InsertVenue,
	UpdateVenue,
	VenueFilterQuery,
} from "@sports/schemas";
import { and, asc, count, desc, eq, ilike } from "drizzle-orm";
import { DomainError } from "./errors";

export async function listVenues(
	filter: VenueFilterQuery,
	tournamentId: string,
) {
	// search recorta el nombre (ilike, sin case); `order` invierte el orden
	// natural y el id desempata las páginas.
	const where = and(
		eq(venues.tournamentId, tournamentId),
		filter.search ? ilike(venues.name, `%${filter.search}%`) : undefined,
	);
	let itemsQuery = db
		.select()
		.from(venues)
		.where(where)
		.$dynamic()
		.orderBy(
			filter.order === "desc" ? desc(venues.name) : asc(venues.name),
			asc(venues.id),
		);
	if (filter.limit !== undefined) itemsQuery = itemsQuery.limit(filter.limit);
	if (filter.offset !== undefined)
		itemsQuery = itemsQuery.offset(filter.offset);

	const [items, totalRows] = await Promise.all([
		itemsQuery,
		db.select({ count: count() }).from(venues).where(where),
	]);

	return { items, total: totalRows[0]?.count ?? 0 };
}

export async function findVenueById(id: string) {
	const [venue] = await db
		.select()
		.from(venues)
		.where(eq(venues.id, id))
		.limit(1);

	if (!venue) throw DomainError.notFound(`Venue '${id}' not found`);
	return venue;
}

async function assertTournamentExists(tournamentId: string) {
	const [tournament] = await db
		.select({ id: tournaments.id })
		.from(tournaments)
		.where(eq(tournaments.id, tournamentId))
		.limit(1);
	if (!tournament) throw DomainError.notFound("Tournament not found");
}

export async function createVenue(data: InsertVenue) {
	await assertTournamentExists(data.tournamentId);
	const [created] = await db.insert(venues).values(data).returning();
	return created;
}

export async function updateVenue(id: string, data: UpdateVenue) {
	await findVenueById(id);

	const [updated] = await db
		.update(venues)
		.set(data)
		.where(eq(venues.id, id))
		.returning();

	return updated;
}

export async function deleteVenue(id: string) {
	await findVenueById(id);
	await db.delete(venues).where(eq(venues.id, id));
}
