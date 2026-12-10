#!/usr/bin/env bun
/**
 * The queries-per-request axis, as a test: every row pins how many round
 * trips one call of that route takes. A budget that grows is a pull request
 * conversation (the axis row in AGENTS.md), never a silent N+1.
 *
 * The ledger is gathered by @sports/db's logger behind `DRIZZLE_COUNT=1`;
 * seeding happens before the ledger window, so every count below is the
 * route's own call. Budgets were measured by running this suite at the
 * commit that added each row; a change moves a budget the honest way:
 * measure, change the row with the new number, say why in the PR's axis
 * table.
 */

import { beforeEach, describe, expect, it } from "bun:test";
import { treaty } from "@elysia/eden";
import { db, queryLedger } from "@sports/db";
import { clubs, matchEvents, matchPeriods } from "@sports/db/tables";
import { app } from "../src/app";
import {
	resetDb,
	seedEdition,
	seedGroup,
	seedMatch,
	seedPlayer,
	seedRegistration,
	seedRoster,
	seedStage,
	seedTeam,
	seedTournament,
	seedVenue,
} from "./helpers/db";

process.env.DRIZZLE_COUNT = "1";

const api = treaty(app);

type Row = {
	label: string;
	budget: number;
	call: () => Promise<unknown>;
};

function countQueries(
	label: string,
	budget: number,
	promise: () => Promise<unknown>,
) {
	return async () => {
		queryLedger.length = 0;
		await promise();
		const spent = queryLedger.length;
		const log = queryLedger
			.slice(0, 6)
			.map((e) => `    - ${e.query.slice(0, 120)}`)
			.join("\n");
		expect(
			spent,
			`${label}: ${spent} queries against a budget of ${budget}\n${log}\n  a new round trip needs the budget row and the axis table in the PR; it does not ride on this test's failure`,
		).toBeLessThanOrEqual(budget);
	};
}

describe("query budgets", () => {
	beforeEach(resetDb);

	it("the public list endpoints stay at their declared round trips", async () => {
		const tenant = await seedTournament();
		const rows: Row[] = [
			{
				label: "GET /matches (empty, no filters)",
				budget: 2,
				call: () => api.matches.get({ query: {} }),
			},
			{
				label: "GET /matches (full world, no filters)",
				budget: 2,
				call: async () => {
					const tournament = await seedTournament();
					const edition = await seedEdition(tournament.id);
					const stage = await seedStage(edition.id);
					const home = await seedTeam();
					const away = await seedTeam();
					await seedRegistration(stage.id, home.id);
					await seedRegistration(stage.id, away.id);
					await seedMatch(stage.id, {
						homeTeamId: home.id,
						awayTeamId: away.id,
					});
					queryLedger.length = 0;
					return api.matches.get({ query: {} });
				},
			},
			{
				label: "GET /tournaments",
				budget: 2,
				call: () => api.tournaments.get(),
			},
			{ label: "GET /sports", budget: 2, call: () => api.sports.get() },
			{
				label: "GET /venues",
				budget: 2,
				call: () => api.tournaments({ tournamentId: tenant.id }).venues.get(),
			},
			{
				label: "GET /clubs",
				budget: 2,
				call: () => api.tournaments({ tournamentId: tenant.id }).clubs.get(),
			},
			{
				label: "GET /teams",
				budget: 2,
				call: () =>
					api.tournaments({ tournamentId: tenant.id }).teams.get({ query: {} }),
			},
			{
				label: "GET /players",
				budget: 2,
				call: () => api.tournaments({ tournamentId: tenant.id }).players.get(),
			},
		];

		for (const row of rows) {
			const measure = countQueries(row.label, row.budget, row.call);
			await measure();
		}
	});

	it("entity detail reads pin their first rows as each earns scrutiny", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id);
		const home = await seedTeam();
		const away = await seedTeam();
		const player = await seedPlayer();
		await seedRoster(edition.id, home.id, player.id);
		const match = await seedMatch(stage.id, {
			homeTeamId: home.id,
			awayTeamId: away.id,
		});
		await db.insert(matchEvents).values({
			matchId: match.id,
			teamId: home.id,
			playerId: player.id,
			periodNumber: 1,
			minuteOrSecond: 5,
			eventType: "goal",
			eventValue: 1,
		});
		const venue = await seedVenue();
		const [club] = await db
			.insert(clubs)
			.values({
				tournamentId: tournament.id,
				name: `Budget ${Date.now()}`,
			})
			.returning();

		// Medido en el commit que agregó las filas (queryLedger con la fila
		// poblada, no el 404): un round trip nuevo pide su conversación.
		const rows: Row[] = [
			{
				label: "GET /tournaments/:id",
				budget: 1,
				call: () => api.tournaments({ tournamentId: tournament.id }).get(),
			},
			{
				label: "GET /tournaments/editions/:id",
				budget: 1,
				call: () => api.tournaments.editions({ editionId: edition.id }).get(),
			},
			{
				label: "GET /tournaments/editions/:id/rosters",
				budget: 3,
				call: () =>
					api.tournaments.editions({ editionId: edition.id }).rosters.get(),
			},
			{
				label: "GET /editions/:id/teams/:teamId/roster",
				budget: 3,
				call: () =>
					api
						.editions({ editionId: edition.id })
						.teams({ teamId: home.id })
						.roster.get(),
			},
			{
				label: "GET /teams/:id",
				budget: 1,
				call: () => api.teams({ id: home.id }).get(),
			},
			{
				label: "GET /players/:id",
				budget: 1,
				call: () => api.players({ id: player.id }).get(),
			},
			{
				label: "GET /players/:id/rosters",
				budget: 3,
				call: () => api.players({ id: player.id }).rosters.get(),
			},
			{
				label: "GET /players/:id/matches",
				budget: 2,
				call: () => api.players({ id: player.id }).matches.get(),
			},
			{
				label: "GET /venues/:id",
				budget: 1,
				call: () => api.venues({ id: venue.id }).get(),
			},
			{
				label: "GET /clubs/:id",
				budget: 1,
				call: () => api.clubs({ id: club?.id ?? "" }).get(),
			},
			{
				label: "GET /sports/:id",
				budget: 1,
				call: () => api.sports({ id: tournament.sportId }).get(),
			},
		];

		for (const row of rows) {
			const measure = countQueries(row.label, row.budget, row.call);
			await measure();
		}
	});

	it("detail reads pin their first rows as each earns scrutiny", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id);
		const home = await seedTeam();
		const away = await seedTeam();
		await seedRegistration(stage.id, home.id);
		await seedRegistration(stage.id, away.id);
		const match = await seedMatch(stage.id, {
			homeTeamId: home.id,
			awayTeamId: away.id,
		});
		// Partido con su relato poblado: el caso realista de un detalle leído
		// en vivo (periodos + eventos), que es lo que la fila fija.
		await db.insert(matchPeriods).values({
			matchId: match.id,
			periodNumber: 1,
			periodType: "regular",
			homeScore: 1,
			awayScore: 0,
		});
		await db.insert(matchEvents).values({
			matchId: match.id,
			teamId: home.id,
			periodNumber: 1,
			minuteOrSecond: 12,
			eventType: "goal",
			eventValue: 1,
		});

		const rows: Row[] = [
			{
				label: "GET /matches/:id (detail with relations)",
				budget: 1,
				call: async () => {
					queryLedger.length = 0;
					return api.matches({ id: match.id }).get();
				},
			},
		];

		for (const row of rows) {
			const measure = countQueries(row.label, row.budget, row.call);
			await measure();
		}
	});

	it("GET /stages/:stageId/qualifiers stays at its budget", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id);
		const group = await seedGroup(stage.id);
		const home = await seedTeam();
		const away = await seedTeam();
		await seedRegistration(stage.id, home.id, group.id);
		await seedRegistration(stage.id, away.id, group.id);
		await seedMatch(stage.id, {
			groupId: group.id,
			homeTeamId: home.id,
			awayTeamId: away.id,
			status: "finished",
			homeScore: 1,
			awayScore: 0,
		});

		const measure = countQueries(
			"GET /stages/:stageId/qualifiers",
			2,
			async () => {
				queryLedger.length = 0;
				return api.stages({ stageId: stage.id }).qualifiers.get();
			},
		);
		await measure();
	});

	it("GET /stages/:stageId/qualifiers without groups stays at its budget", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id);
		const home = await seedTeam();
		const away = await seedTeam();
		await seedRegistration(stage.id, home.id);
		await seedRegistration(stage.id, away.id);
		await seedMatch(stage.id, {
			homeTeamId: home.id,
			awayTeamId: away.id,
			status: "finished",
			homeScore: 1,
			awayScore: 0,
		});

		const measure = countQueries(
			"GET /stages/:stageId/qualifiers (sin grupos)",
			2,
			async () => {
				queryLedger.length = 0;
				return api.stages({ stageId: stage.id }).qualifiers.get();
			},
		);
		await measure();
	});

	it("GET /stages/:stageId/fixture stays at its budget", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id);
		const home = await seedTeam();
		const away = await seedTeam();
		await seedRegistration(stage.id, home.id);
		await seedRegistration(stage.id, away.id);
		await seedMatch(stage.id, {
			homeTeamId: home.id,
			awayTeamId: away.id,
		});

		const measure = countQueries(
			"GET /stages/:stageId/fixture",
			2,
			async () => {
				queryLedger.length = 0;
				return api.stages({ stageId: stage.id }).fixture.get();
			},
		);
		await measure();
	});
});
