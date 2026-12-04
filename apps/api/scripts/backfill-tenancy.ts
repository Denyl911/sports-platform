/**
 * Backfill de tenencia por torneo (ADR 017), para una base con el esquema
 * anterior. Es un paso único antes de `db:push`: agrega las columnas
 * nullable, copia las filas que pertenecen a más de un torneo, remapea sus
 * referencias y recién entonces las deja NOT NULL.
 *
 * Reglas:
 * - Un equipo que participó en N torneos se copia por torneo (inscripciones,
 *   planteles, tablas y partidos se remapean a la copia del tenant correcto).
 * - Un jugador se copia por torneo según sus planteles y eventos.
 * - Una sede se copia por torneo según sus partidos.
 * - Un club se copia según los torneos de sus equipos.
 * - Una fila sin cadena a ningún torneo no se adivina: el script falla y
 *   lista los ids para corregirlos a mano. La excepción son los clubes sin
 *   equipo, que son opcionales: `BACKFILL_ORPHAN_CLUBS=assign:<uuid>` los
 *   asigna a ese torneo y `delete` los elimina; sin la variable, fallan.
 *
 * Uso:
 *   DATABASE_URL=... bun apps/api/scripts/backfill-tenancy.ts
 */
import { SQL } from "bun";

const sql = new SQL(process.env.DATABASE_URL ?? "");

function slugify(name: string): string {
	const base = name
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return base || "torneo";
}

async function main() {
	const errors: string[] = [];
	const orphanClubs = process.env.BACKFILL_ORPHAN_CLUBS ?? "";
	const orphanTournament = orphanClubs.startsWith("assign:")
		? orphanClubs.slice("assign:".length)
		: null;
	if (orphanTournament) {
		const [exists] =
			await sql`select id from tournaments where id = ${orphanTournament}`;
		if (!exists)
			throw new Error("BACKFILL_ORPHAN_CLUBS points to a missing tournament");
	}

	let teamCopies = 0;
	let playerCopies = 0;
	let venueCopies = 0;
	let clubCopies = 0;

	await sql.begin(async (tx) => {
		await tx`ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS slug varchar(120)`;
		await tx`ALTER TABLE clubs ADD COLUMN IF NOT EXISTS tournament_id uuid`;
		await tx`ALTER TABLE teams ADD COLUMN IF NOT EXISTS tournament_id uuid`;
		await tx`ALTER TABLE players ADD COLUMN IF NOT EXISTS tournament_id uuid`;
		await tx`ALTER TABLE venues ADD COLUMN IF NOT EXISTS tournament_id uuid`;

		// Los uniques globales frenan las copias por tenant; el push crea los
		// uniques por torneo después del backfill.
		await tx`ALTER TABLE clubs DROP CONSTRAINT IF EXISTS clubs_name_key`;
		await tx`ALTER TABLE players DROP CONSTRAINT IF EXISTS players_id_card_number_key`;

		// --- slugs de torneo ---
		const tournaments =
			await tx`select id, name from tournaments where slug is null`;
		const usedSlugs = new Set(
			(await tx`select slug from tournaments where slug is not null`).map(
				(row: Record<string, unknown>) => row.slug as string,
			),
		);
		for (const tournament of tournaments) {
			const base = slugify(tournament.name);
			let candidate = base;
			let suffix = 2;
			while (usedSlugs.has(candidate)) {
				candidate = `${base}-${suffix}`;
				suffix += 1;
			}
			usedSlugs.add(candidate);
			await tx`update tournaments set slug = ${candidate} where id = ${tournament.id}`;
		}

		// --- equipos ---
		const teamRefs = await tx`
			select r.team_id, e.tournament_id
			from stage_team_registrations r
			join tournament_stages s on s.id = r.stage_id
			join tournament_editions e on e.id = s.edition_id
			union
			select ro.team_id, e.tournament_id
			from tournament_rosters ro
			join tournament_editions e on e.id = ro.edition_id
			union
			select st.team_id, e.tournament_id
			from stage_standings st
			join stage_groups g on g.id = st.group_id
			join tournament_stages s on s.id = g.stage_id
			join tournament_editions e on e.id = s.edition_id
			union
			select m.home_team_id as team_id, e.tournament_id
			from matches m
			join tournament_stages s on s.id = m.stage_id
			join tournament_editions e on e.id = s.edition_id
			where m.home_team_id is not null
			union
			select m.away_team_id, e.tournament_id
			from matches m
			join tournament_stages s on s.id = m.stage_id
			join tournament_editions e on e.id = s.edition_id
			where m.away_team_id is not null
			union
			select m.winner_team_id, e.tournament_id
			from matches m
			join tournament_stages s on s.id = m.stage_id
			join tournament_editions e on e.id = s.edition_id
			where m.winner_team_id is not null
		`;
		const teamTenants = new Map<string, string[]>();
		for (const row of teamRefs) {
			const list = teamTenants.get(row.team_id) ?? [];
			if (!list.includes(row.tournament_id)) list.push(row.tournament_id);
			teamTenants.set(row.team_id, list);
		}
		const allTeams = await tx`select id, name from teams`;
		for (const team of allTeams) {
			const tenants = teamTenants.get(team.id) ?? [];
			if (tenants.length === 0) {
				errors.push(`team ${team.id} (${team.name}) has no tournament`);
				continue;
			}
			const [primary, ...extras] = tenants;
			await tx`update teams set tournament_id = ${primary} where id = ${team.id}`;
			for (const tenant of extras) {
				const [copy] = await tx`
					insert into teams (tournament_id, club_id, name, category)
					select ${tenant}, club_id, name, category from teams where id = ${team.id}
					returning id
				`;
				teamCopies += 1;
				await tx`
					update stage_team_registrations r
					set team_id = ${copy.id}
					from tournament_stages s
					join tournament_editions e on e.id = s.edition_id
					where r.stage_id = s.id
						and r.team_id = ${team.id}
						and e.tournament_id = ${tenant}
				`;
				await tx`
					update tournament_rosters ro
					set team_id = ${copy.id}
					from tournament_editions e
					where ro.edition_id = e.id
						and ro.team_id = ${team.id}
						and e.tournament_id = ${tenant}
				`;
				await tx`
					update stage_standings st
					set team_id = ${copy.id}
					from stage_groups g
					join tournament_stages s on s.id = g.stage_id
					join tournament_editions e on e.id = s.edition_id
					where st.group_id = g.id
						and st.team_id = ${team.id}
						and e.tournament_id = ${tenant}
				`;
				for (const column of [
					"home_team_id",
					"away_team_id",
					"winner_team_id",
				]) {
					await tx.unsafe(
						`update matches m set ${column} = $1
						 from tournament_stages s
						 join tournament_editions e on e.id = s.edition_id
						 where m.stage_id = s.id
						   and m.${column} = $2
						   and e.tournament_id = $3`,
						[copy.id, team.id, tenant],
					);
				}
			}
		}

		// --- clubes ---
		const clubRefs = await tx`
			select club_id, array_agg(distinct tournament_id) as tenants
			from teams
			where club_id is not null and tournament_id is not null
			group by club_id
		`;
		const clubTenants = new Map<string, string[]>(
			clubRefs.map((row: Record<string, unknown>) => [
				row.club_id as string,
				row.tenants as string[],
			]),
		);
		const allClubs = await tx`select id, name from clubs`;
		for (const club of allClubs) {
			const tenants = clubTenants.get(club.id) ?? [];
			if (tenants.length === 0) {
				if (orphanTournament) {
					await tx`update clubs set tournament_id = ${orphanTournament} where id = ${club.id}`;
					console.warn(
						`orphan club ${club.id} (${club.name}) assigned to ${orphanTournament}`,
					);
					continue;
				}
				if (orphanClubs === "delete") {
					await tx`delete from clubs where id = ${club.id}`;
					console.warn(`orphan club ${club.id} (${club.name}) deleted`);
					continue;
				}
				errors.push(`club ${club.id} (${club.name}) has no team`);
				continue;
			}
			const [primary, ...extras] = tenants;
			await tx`update clubs set tournament_id = ${primary} where id = ${club.id}`;
			for (const tenant of extras) {
				const [copy] = await tx`
					insert into clubs (tournament_id, name, logo_url, created_at)
					select ${tenant}, name, logo_url, created_at from clubs where id = ${club.id}
					returning id
				`;
				clubCopies += 1;
				await tx`
					update teams set club_id = ${copy.id}
					where club_id = ${club.id} and tournament_id = ${tenant}
				`;
			}
		}

		// --- jugadores ---
		const playerRefs = await tx`
			select ro.player_id, e.tournament_id
			from tournament_rosters ro
			join tournament_editions e on e.id = ro.edition_id
			union
			select me.player_id, e.tournament_id
			from match_events me
			join matches m on m.id = me.match_id
			join tournament_stages s on s.id = m.stage_id
			join tournament_editions e on e.id = s.edition_id
			union
			select me.assist_player_id as player_id, e.tournament_id
			from match_events me
			join matches m on m.id = me.match_id
			join tournament_stages s on s.id = m.stage_id
			join tournament_editions e on e.id = s.edition_id
			where me.assist_player_id is not null
		`;
		const playerTenants = new Map<string, string[]>();
		for (const row of playerRefs) {
			const list = playerTenants.get(row.player_id) ?? [];
			if (!list.includes(row.tournament_id)) list.push(row.tournament_id);
			playerTenants.set(row.player_id, list);
		}
		const allPlayers = await tx`select id, first_name, last_name from players`;
		for (const player of allPlayers) {
			const tenants = playerTenants.get(player.id) ?? [];
			if (tenants.length === 0) {
				errors.push(
					`player ${player.id} (${player.first_name} ${player.last_name}) has no tournament`,
				);
				continue;
			}
			const [primary, ...extras] = tenants;
			await tx`update players set tournament_id = ${primary} where id = ${player.id}`;
			for (const tenant of extras) {
				const [copy] = await tx`
					insert into players (tournament_id, first_name, last_name, birth_date, id_card_number)
					select ${tenant}, first_name, last_name, birth_date, id_card_number
					from players where id = ${player.id}
					returning id
				`;
				playerCopies += 1;
				await tx`
					update tournament_rosters ro
					set player_id = ${copy.id}
					from tournament_editions e
					where ro.edition_id = e.id
						and ro.player_id = ${player.id}
						and e.tournament_id = ${tenant}
				`;
				await tx`
					update match_events me
					set player_id = ${copy.id}
					from matches m
					join tournament_stages s on s.id = m.stage_id
					join tournament_editions e on e.id = s.edition_id
					where me.match_id = m.id
						and me.player_id = ${player.id}
						and e.tournament_id = ${tenant}
				`;
				await tx`
					update match_events me
					set assist_player_id = ${copy.id}
					from matches m
					join tournament_stages s on s.id = m.stage_id
					join tournament_editions e on e.id = s.edition_id
					where me.match_id = m.id
						and me.assist_player_id = ${player.id}
						and e.tournament_id = ${tenant}
				`;
			}
		}

		// --- sedes ---
		const venueRefs = await tx`
			select m.venue_id, e.tournament_id
			from matches m
			join tournament_stages s on s.id = m.stage_id
			join tournament_editions e on e.id = s.edition_id
			where m.venue_id is not null
		`;
		const venueTenants = new Map<string, string[]>();
		for (const row of venueRefs) {
			const list = venueTenants.get(row.venue_id) ?? [];
			if (!list.includes(row.tournament_id)) list.push(row.tournament_id);
			venueTenants.set(row.venue_id, list);
		}
		const allVenues = await tx`select id, name from venues`;
		for (const venue of allVenues) {
			const tenants = venueTenants.get(venue.id) ?? [];
			if (tenants.length === 0) {
				errors.push(`venue ${venue.id} (${venue.name}) has no match`);
				continue;
			}
			const [primary, ...extras] = tenants;
			await tx`update venues set tournament_id = ${primary} where id = ${venue.id}`;
			for (const tenant of extras) {
				const [copy] = await tx`
					insert into venues (tournament_id, name, address, field_count, latitude, longitude)
					select ${tenant}, name, address, field_count, latitude, longitude
					from venues where id = ${venue.id}
					returning id
				`;
				venueCopies += 1;
				await tx`
					update matches m
					set venue_id = ${copy.id}
					from tournament_stages s
					join tournament_editions e on e.id = s.edition_id
					where m.stage_id = s.id
						and m.venue_id = ${venue.id}
						and e.tournament_id = ${tenant}
				`;
			}
		}

		if (errors.length > 0) {
			throw new Error(
				`Backfill stops: rows without a tournament (fix them and retry):\n${errors.join("\n")}`,
			);
		}

		await tx`ALTER TABLE tournaments ALTER COLUMN slug SET NOT NULL`;
		await tx`ALTER TABLE clubs ALTER COLUMN tournament_id SET NOT NULL`;
		await tx`ALTER TABLE teams ALTER COLUMN tournament_id SET NOT NULL`;
		await tx`ALTER TABLE players ALTER COLUMN tournament_id SET NOT NULL`;
		await tx`ALTER TABLE venues ALTER COLUMN tournament_id SET NOT NULL`;
	});

	console.log(
		`✓ backfill ok — team copies ${teamCopies}, club copies ${clubCopies}, player copies ${playerCopies}, venue copies ${venueCopies}`,
	);
}

await main();
process.exit(0);
