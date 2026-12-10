import { beforeEach, describe, expect, it } from "bun:test";
import { treaty } from "@elysia/eden";
import { db } from "@sports/db";
import { matches, tournamentStages } from "@sports/db/tables";
import { eq } from "drizzle-orm";
import { app } from "../src/app";
import { authHeaders } from "./helpers/auth";
import type { UserRow } from "./helpers/db";
import {
	resetDb,
	seedEdition,
	seedMember,
	seedRegistration,
	seedSport,
	seedStage,
	seedTeam,
	seedTournament,
	seedUser,
} from "./helpers/db";

const api = treaty(app);

function h(user: UserRow) {
	return authHeaders(user);
}

describe("suizo - generación de rondas", () => {
	async function setup(n: number) {
		await resetDb();
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id, 1, "swiss");
		await seedMember(tournament.id, organizer.id, "organizer");
		const teams = [];
		for (let index = 0; index < n; index++) {
			const team = await seedTeam(`T${index}`);
			teams.push(team);
			await seedRegistration(stage.id, team.id);
		}
		return { organizer, stage, teams, edition };
	}

	async function generate(stageId: string, organizer: UserRow) {
		return api
			.stages({ stageId })
			.swiss.round.post(undefined, { headers: await h(organizer) });
	}

	async function fixtureOf(stageId: string) {
		const res = await api.stages({ stageId }).fixture.get();
		if (!res.data) throw new Error("no fixture");
		return res.data.items;
	}

	it("la primera ronda empareja a todos una vez", async () => {
		const { organizer, stage } = await setup(4);
		const res = await generate(stage.id, organizer);
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.round).toBe(1);
		expect(res.data.matches).toBe(2);

		const items = await fixtureOf(stage.id);
		expect(items).toHaveLength(2);
		const names = items.flatMap((m) => [m.homeTeamId, m.awayTeamId]);
		expect(new Set(names).size).toBe(4);
	});

	it("la ronda siguiente empareja por récord y no repite cruces", async () => {
		const { organizer, stage } = await setup(4);
		await generate(stage.id, organizer);
		const first = await fixtureOf(stage.id);
		const pairs = new Set(
			first.map((m) => [m.homeTeamId, m.awayTeamId].sort().join(":")),
		);
		for (const match of first) {
			await db
				.update(matches)
				.set({
					status: "finished",
					homeScore: 2,
					awayScore: 0,
					winnerTeamId: match.homeTeamId,
				})
				.where(eq(matches.id, match.id));
		}

		const res = await generate(stage.id, organizer);
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.round).toBe(2);
		expect(res.data.matches).toBe(2);

		const second = await fixtureOf(stage.id);
		const secondPairs = second
			.filter((m) => m.roundNumber === 2)
			.map((m) => [m.homeTeamId, m.awayTeamId].sort().join(":"));
		expect(secondPairs).toHaveLength(2);
		for (const pair of secondPairs) expect(pairs.has(pair)).toBe(false);
	});

	it("no empareja la siguiente ronda mientras la actual sigue abierta", async () => {
		const { organizer, stage } = await setup(4);
		await generate(stage.id, organizer);
		const res = await generate(stage.id, organizer);
		expect(res.status).toBe(409);
	});

	it("exige un número par de equipos", async () => {
		const { organizer, stage } = await setup(3);
		const res = await generate(stage.id, organizer);
		expect(res.status).toBe(400);
	});

	it("una etapa que no es suiza lo rechaza", async () => {
		const { organizer, stage } = await setup(4);
		await db
			.update(tournamentStages)
			.set({ stageType: "round_robin" })
			.where(eq(tournamentStages.id, stage.id));
		const res = await generate(stage.id, organizer);
		expect(res.status).toBe(400);
	});

	it("la tabla general del suizo alimenta el avance por qualifyTop", async () => {
		const { organizer, stage, edition } = await setup(4);
		const target = await seedStage(edition.id, 2, "single_elimination");

		await generate(stage.id, organizer);
		for (const match of await fixtureOf(stage.id)) {
			await db
				.update(matches)
				.set({
					status: "finished",
					homeScore: 2,
					awayScore: 0,
					winnerTeamId: match.homeTeamId,
				})
				.where(eq(matches.id, match.id));
		}
		await generate(stage.id, organizer);
		for (const match of (await fixtureOf(stage.id)).filter(
			(m) => m.roundNumber === 2,
		)) {
			await db
				.update(matches)
				.set({
					status: "finished",
					homeScore: 1,
					awayScore: 0,
					winnerTeamId: match.homeTeamId,
				})
				.where(eq(matches.id, match.id));
		}

		await api.tournaments
			.stages({ stageId: stage.id })
			.patch({ advancementRules: { qualifyTop: 2 } } as never, {
				headers: await h(organizer),
			});

		const qualifiers = await api.stages({ stageId: stage.id }).qualifiers.get();
		expect(qualifiers.status).toBe(200);
		if (!qualifiers.data) throw new Error("no data");
		expect(qualifiers.data.items).toHaveLength(4);
		expect(qualifiers.data.items.every((q) => q.groupName === "General")).toBe(
			true,
		);
		expect(qualifiers.data.items[0]!.stats?.points).toBeGreaterThan(0);

		const advance = await api
			.stages({ stageId: stage.id })
			.advance.post(undefined, { headers: await h(organizer) });
		expect(advance.status).toBe(200);
		if (!advance.data) throw new Error("no data");
		expect(advance.data.registered).toBe(2);

		const targetRegs = await api
			.stages({ stageId: target.id })
			.registrations.get();
		expect(targetRegs.status).toBe(200);
		if (!targetRegs.data) throw new Error("no data");
		expect(targetRegs.data.items).toHaveLength(2);
	});
});
