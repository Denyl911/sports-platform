import { beforeEach, describe, expect, it } from "bun:test";
import { treaty } from "@elysia/eden";
import { db } from "@sports/db";
import { matchEvents } from "@sports/db/tables";
import { app } from "../src/app";
import {
	resetDb,
	seedEdition,
	seedMatch,
	seedPlayer,
	seedRoster,
	seedStage,
	seedTeam,
	seedTournament,
} from "./helpers/db";

const api = treaty(app);

describe("jugadores - planteles y partidos con eventos", () => {
	beforeEach(async () => {
		await resetDb();
	});

	it("el plantel del jugador viaja con equipo y edición con nombre, sin su fila", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);
		const team = await seedTeam();
		const player = await seedPlayer();
		await seedRoster(edition.id, team.id, player.id, { jerseyNumber: 9 });

		const res = await api.players({ id: player.id }).rosters.get();
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.total).toBe(1);
		const item = res.data.items[0];
		expect(item.team.name).toBe(team.name);
		expect(item.edition.name).toBe(edition.name);
		expect(item.roster.jerseyNumber).toBe(9);
		expect(item).not.toHaveProperty("player");
	});

	it("solo aparecen los partidos donde el jugador registró eventos", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id);
		const home = await seedTeam();
		const away = await seedTeam();
		const withEvents = await seedMatch(stage.id, {
			homeTeamId: home.id,
			awayTeamId: away.id,
		});
		await seedMatch(stage.id, { homeTeamId: home.id, awayTeamId: away.id });
		const author = await seedPlayer();
		const bystander = await seedPlayer();
		await db.insert(matchEvents).values({
			matchId: withEvents.id,
			teamId: home.id,
			playerId: author.id,
			periodNumber: 1,
			minuteOrSecond: 10,
			eventType: "goal",
			eventValue: 1,
		});

		const res = await api.players({ id: author.id }).matches.get();
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.total).toBe(1);
		expect(res.data.items[0].id).toBe(withEvents.id);
		expect(res.data.items[0].events).toHaveLength(1);
		expect(res.data.items[0].sportId).toBe(tournament.sportId);

		const empty = await api.players({ id: bystander.id }).matches.get();
		expect(empty.status).toBe(200);
		if (!empty.data) throw new Error("no data");
		expect(empty.data.total).toBe(0);
		expect(empty.data.items).toEqual([]);
	});
});
