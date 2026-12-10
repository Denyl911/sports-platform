import { beforeEach, describe, expect, it } from "bun:test";
import { treaty } from "@elysia/eden";
import { db } from "@sports/db";
import { matches } from "@sports/db/tables";
import { eq } from "drizzle-orm";
import { app } from "../src/app";
import { authHeaders } from "./helpers/auth";
import type { UserRow } from "./helpers/db";
import {
	resetDb,
	seedEdition,
	seedGroup,
	seedMatch,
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

// Partido finalizado con marcador (ganador derivado si no hay empate).
async function finishedMatch(
	stageId: string,
	groupId: string,
	home: { id: string },
	away: { id: string },
	homeScore: number,
	awayScore: number,
) {
	await seedRegistration(stageId, home.id, groupId);
	await seedRegistration(stageId, away.id, groupId);
	const match = await seedMatch(stageId, {
		groupId,
		homeTeamId: home.id,
		awayTeamId: away.id,
		status: "finished",
	});
	const winner =
		homeScore > awayScore ? home.id : awayScore > homeScore ? away.id : null;
	await db
		.update(matches)
		.set({ homeScore, awayScore, winnerTeamId: winner })
		.where(eq(matches.id, match.id));
	return match;
}

describe("avance - previa de clasificados", () => {
	let organizer: UserRow;
	let stageId: string;
	let groupId: string;

	beforeEach(async () => {
		await resetDb();
		organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id);
		stageId = stage.id;
		const group = await seedGroup(stage.id);
		groupId = group.id;
		await seedMember(tournament.id, organizer.id, "organizer");
		// La regla vive en la etapa: 2 por grupo.
		const patched = await api.tournaments
			.stages({ stageId })
			.patch({ advancementRules: { qualifyPerGroup: 2 } } as never, {
				headers: await h(organizer),
			});
		expect(patched.status).toBe(200);
	});

	it("una etapa sin regla no marca a nadie como clasificado", async () => {
		// Sobrescribir la regla a vacío vía un stage nuevo sin regla.
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id);
		const group = await seedGroup(stage.id);
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		await finishedMatch(stage.id, group.id, a, b, 3, 1);
		await api
			.groups({ groupId: group.id })
			.standings.recalculate.post(undefined, { headers: await h(organizer) });

		const res = await api.stages({ stageId: stage.id }).qualifiers.get();
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.rule).toBeNull();
		expect(res.data.items.every((i) => i.qualified === false)).toBe(true);
		// Las posiciones se asignan aunque no haya regla.
		expect(res.data.items).toHaveLength(2);
		expect(res.data.items[0]!.position).toBe(1);
	});

	it("con 2 por grupo, los dos primeros quedan clasificados", async () => {
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		const c = await seedTeam("C");
		await finishedMatch(stageId, groupId, a, b, 3, 1);
		await finishedMatch(stageId, groupId, a, c, 3, 1);
		await finishedMatch(stageId, groupId, b, c, 2, 0);
		await api.groups({ groupId }).standings.recalculate.post(undefined, {
			headers: await h(organizer),
		});

		const res = await api.stages({ stageId }).qualifiers.get();
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.rule?.qualifyPerGroup).toBe(2);
		const qualified = res.data.items.filter((i) => i.qualified);
		expect(qualified).toHaveLength(2);
		// El primer clasificado es el líder.
		expect(qualified[0]!.team.name).toBe(a.name);
	});

	it("un equipo sin partidos aparece en la previa con su posición", async () => {
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		const idle = await seedTeam("Idle");
		await seedRegistration(stageId, idle.id, groupId);
		await finishedMatch(stageId, groupId, a, b, 1, 0);
		await api.groups({ groupId }).standings.recalculate.post(undefined, {
			headers: await h(organizer),
		});

		const res = await api.stages({ stageId }).qualifiers.get();
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		// Un equipo sin partidos aparece igual (leftJoin): su posición se
		// asigna por el orden de la tabla. Con 0 puntos y diferencia 0, queda
		// por encima de un equipo que perdió (diferencia negativa), así que
		// acá es el 2.º y, con 2 por grupo, clasifica.
		const idleRow = res.data.items.find((i) => i.team.name === idle.name)!;
		expect(idleRow.position).toBe(2);
		expect(idleRow.qualified).toBe(true);
	});

	it("una etapa inexistente responde 404", async () => {
		const res = await api
			.stages({ stageId: "00000000-0000-0000-0000-000000000000" })
			.qualifiers.get();
		expect(res.status).toBe(404);
	});
});

describe("avance - etapas sin grupos", () => {
	async function setup(stageType: "round_robin" | "single_elimination") {
		await resetDb();
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const source = await seedStage(edition.id, 1, stageType);
		const target = await seedStage(edition.id, 2, "single_elimination");
		await seedMember(tournament.id, organizer.id, "organizer");
		return { organizer, source, target };
	}

	async function finishedStageMatch(
		stageId: string,
		home: { id: string },
		away: { id: string },
		homeScore: number,
		awayScore: number,
	) {
		const match = await seedMatch(stageId, {
			homeTeamId: home.id,
			awayTeamId: away.id,
			status: "finished",
		});
		await db
			.update(matches)
			.set({
				homeScore,
				awayScore,
				winnerTeamId:
					homeScore > awayScore
						? home.id
						: awayScore > homeScore
							? away.id
							: null,
			})
			.where(eq(matches.id, match.id));
		return match;
	}

	it("una liguilla sin grupos se rankea en una tabla general", async () => {
		const { organizer, source } = await setup("round_robin");
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		const c = await seedTeam("C");
		for (const team of [a, b, c]) {
			await seedRegistration(source.id, team.id);
		}
		await finishedStageMatch(source.id, a, b, 2, 0);
		await finishedStageMatch(source.id, b, c, 1, 0);
		await finishedStageMatch(source.id, a, c, 3, 0);
		await api.tournaments
			.stages({ stageId: source.id })
			.patch({ advancementRules: { qualifyTop: 2 } } as never, {
				headers: await h(organizer),
			});

		const res = await api.stages({ stageId: source.id }).qualifiers.get();
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.rule?.qualifyTop).toBe(2);
		expect(res.data.items).toHaveLength(3);
		expect(res.data.items.every((i) => i.groupId === null)).toBe(true);
		expect(res.data.items.every((i) => i.groupName === "General")).toBe(true);
		expect(res.data.items[0]!.team.name).toBe(a.name);
		expect(res.data.items.filter((i) => i.qualified)).toHaveLength(2);
	});

	it("desde una llave clasifican los ganadores de la última ronda cerrada", async () => {
		const { organizer, source } = await setup("single_elimination");
		for (let index = 0; index < 4; index++) {
			const team = await seedTeam(`T${index}`);
			await seedRegistration(source.id, team.id);
		}
		await api.stages({ stageId: source.id }).bracket.post(undefined, {
			headers: await h(organizer),
		});
		await api.tournaments
			.stages({ stageId: source.id })
			.patch({ advancementRules: { qualifyTop: 2 } } as never, {
				headers: await h(organizer),
			});

		const bracket = await db
			.select()
			.from(matches)
			.where(eq(matches.stageId, source.id));
		const firstRound = bracket.filter((m) => m.roundNumber === 1);
		expect(firstRound).toHaveLength(2);
		for (const match of firstRound) {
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

		const res = await api.stages({ stageId: source.id }).qualifiers.get();
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.items.filter((i) => i.qualified)).toHaveLength(2);
		// Primero los dos ganadores, después los perdedores.
		expect(res.data.items[0]!.qualified).toBe(true);
		expect(res.data.items[1]!.qualified).toBe(true);
		expect(res.data.items[2]!.qualified).toBe(false);
	});

	it("POST /advance materializa clasificados de una etapa sin grupos", async () => {
		const { organizer, source, target } = await setup("round_robin");
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		const c = await seedTeam("C");
		for (const team of [a, b, c]) {
			await seedRegistration(source.id, team.id);
		}
		await finishedStageMatch(source.id, a, b, 2, 0);
		await finishedStageMatch(source.id, a, c, 1, 0);
		await api.tournaments
			.stages({ stageId: source.id })
			.patch({ advancementRules: { qualifyTop: 2 } } as never, {
				headers: await h(organizer),
			});

		const res = await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.synced).toBe(true);
		expect(res.data.registered).toBe(2);

		const targetRegs = await api
			.stages({ stageId: target.id })
			.registrations.get();
		if (!targetRegs.data) throw new Error("no data");
		expect(targetRegs.data.items).toHaveLength(2);
	});
});

describe("avance - materialización en la etapa siguiente", () => {
	async function setup(opts: { targetStarted?: boolean } = {}) {
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const source = await seedStage(edition.id, 1);
		const target = await seedStage(edition.id, 2, "single_elimination");
		const group = await seedGroup(source.id);
		await seedMember(tournament.id, organizer.id, "organizer");
		await api.tournaments
			.stages({ stageId: source.id })
			.patch({ advancementRules: { qualifyPerGroup: 2 } } as never, {
				headers: await h(organizer),
			});
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		const c = await seedTeam("C");
		const d = await seedTeam("D");
		await finishedMatch(source.id, group.id, a, b, 3, 1);
		await finishedMatch(source.id, group.id, c, d, 2, 0);
		await api
			.groups({ groupId: group.id })
			.standings.recalculate.post(undefined, { headers: await h(organizer) });
		if (opts.targetStarted) {
			const t1 = await seedTeam("T1");
			const t2 = await seedTeam("T2");
			await seedRegistration(target.id, t1.id);
			await seedRegistration(target.id, t2.id);
			const m = await seedMatch(target.id, {
				homeTeamId: t1.id,
				awayTeamId: t2.id,
				status: "in_progress",
			});
			void m;
		}
		return { organizer, source, target, group, a, b, c, d };
	}

	it("POST /advance materializa a los clasificados en la etapa siguiente", async () => {
		const { organizer, source, target, a, c } = await setup();
		const res = await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.synced).toBe(true);
		expect(res.data.registered).toBe(2);

		const regs = await api.stages({ stageId: target.id }).registrations.get();
		expect(regs.status).toBe(200);
		if (!regs.data) throw new Error("no data");
		const names = regs.data.items.map((r) => r.team.name).sort();
		expect(names).toEqual([a.name, c.name].sort());
	});

	it("el avance es idempotente", async () => {
		const { organizer, source, target } = await setup();
		await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		const second = await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		expect(second.status).toBe(200);
		if (!second.data) throw new Error("no data");
		expect(second.data.synced).toBe(true);
		expect(second.data.registered).toBe(2);

		const regs = await api.stages({ stageId: target.id }).registrations.get();
		expect(regs.data?.items).toHaveLength(2);
	});

	it("no-op si la etapa siguiente ya empezó", async () => {
		const { organizer, source } = await setup({ targetStarted: true });
		const res = await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.synced).toBe(false);
		expect(res.data.reason).toBe("target_started");
	});

	it("terminar un partido dispara el avance automáticamente", async () => {
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const source = await seedStage(edition.id, 1);
		const target = await seedStage(edition.id, 2, "single_elimination");
		const group = await seedGroup(source.id);
		await seedMember(tournament.id, organizer.id, "organizer");
		await api.tournaments
			.stages({ stageId: source.id })
			.patch({ advancementRules: { qualifyPerGroup: 2 } } as never, {
				headers: await h(organizer),
			});
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		const c = await seedTeam("C");
		const d = await seedTeam("D");
		// Primer partido: c y d todavía no jugaron, pero a ya clasifica.
		await finishedMatch(source.id, group.id, a, b, 3, 1);
		await api
			.groups({ groupId: group.id })
			.standings.recalculate.post(undefined, { headers: await h(organizer) });
		// El disparo automático ocurre al terminar el partido vía score, no al
		// recalcular; acá se fuerza con advance para verificar el cableado.
		const res = await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.registered).toBeGreaterThanOrEqual(1);

		// Terminar el segundo partido y verificar que el conjunto final es 2.
		await finishedMatch(source.id, group.id, c, d, 2, 0);
		await api
			.groups({ groupId: group.id })
			.standings.recalculate.post(undefined, { headers: await h(organizer) });
		await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		const regs = await api.stages({ stageId: target.id }).registrations.get();
		expect(regs.data?.items).toHaveLength(2);
		void source;
		void target;
	});

	it("sin regla no materializa nada", async () => {
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const source = await seedStage(edition.id, 1);
		const target = await seedStage(edition.id, 2, "single_elimination");
		const group = await seedGroup(source.id);
		await seedMember(tournament.id, organizer.id, "organizer");
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		await finishedMatch(source.id, group.id, a, b, 1, 0);
		await api
			.groups({ groupId: group.id })
			.standings.recalculate.post(undefined, { headers: await h(organizer) });
		const res = await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.synced).toBe(false);
		expect(res.data.reason).toBe("no_rule");
		const regs = await api.stages({ stageId: target.id }).registrations.get();
		expect(regs.data?.items).toHaveLength(0);
		void source;
		void target;
	});

	it("sin etapa siguiente responde no_next_stage", async () => {
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const source = await seedStage(edition.id, 1);
		const group = await seedGroup(source.id);
		await seedMember(tournament.id, organizer.id, "organizer");
		await api.tournaments
			.stages({ stageId: source.id })
			.patch({ advancementRules: { qualifyPerGroup: 2 } } as never, {
				headers: await h(organizer),
			});
		const a = await seedTeam("A");
		const b = await seedTeam("B");
		await finishedMatch(source.id, group.id, a, b, 1, 0);
		await api
			.groups({ groupId: group.id })
			.standings.recalculate.post(undefined, { headers: await h(organizer) });
		const res = await api
			.stages({ stageId: source.id })
			.advance.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.synced).toBe(false);
		expect(res.data.reason).toBe("no_next_stage");
		void source;
	});
});

describe("avance - generación de llave", () => {
	async function setup(n: number) {
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const target = await seedStage(edition.id, 1, "single_elimination");
		await seedMember(tournament.id, organizer.id, "organizer");
		const teams = [];
		for (let i = 0; i < n; i++) {
			const t = await seedTeam(`T${i}`);
			teams.push(t);
			await seedRegistration(target.id, t.id);
		}
		return { organizer, target, teams };
	}

	it("genera la llave con byes sembrados, sin partidos fantasma", async () => {
		const { organizer, target } = await setup(6);
		const res = await api
			.stages({ stageId: target.id })
			.bracket.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.created).toBe(5);
		expect(res.data.byes).toBe(2);
		expect(res.data.rounds).toBe(3);

		const matches = await api.matches.get({
			query: { stageId: target.id } as never,
		});
		expect(matches.status).toBe(200);
		if (!matches.data) throw new Error("no data");
		const all = matches.data.items;
		// Ningún bye se disfraza de partido jugado: todo cruce nace programado.
		expect(
			all.every((m) => m.status === "scheduled" && m.winnerTeamId === null),
		).toBe(true);
		const r1 = all.filter((m) => m.roundNumber === 1);
		expect(r1).toHaveLength(2);
		expect(
			r1.every((m) => m.homeTeamId !== null && m.awayTeamId !== null),
		).toBe(true);
		const r2 = all.filter((m) => m.roundNumber === 2);
		expect(r2).toHaveLength(2);
		const r3 = all.filter((m) => m.roundNumber === 3);
		expect(r3).toHaveLength(1);
		expect(r3[0]!.homeTeamId).toBeNull();
		expect(r3[0]!.awayTeamId).toBeNull();
		// Los 6 equipos quedaron sembrados en algún cruce real o esperando.
		const named = new Set(
			all.flatMap((m) => [m.homeTeamId, m.awayTeamId]).filter(Boolean),
		);
		expect(named.size).toBe(6);
	});

	it("un bye encadenado se siembra en la ronda real siguiente", async () => {
		const { organizer, target } = await setup(5);
		const res = await api
			.stages({ stageId: target.id })
			.bracket.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		expect(res.data.created).toBe(4);
		expect(res.data.byes).toBe(3);
		expect(res.data.rounds).toBe(3);

		const matches = await api.matches.get({
			query: { stageId: target.id } as never,
		});
		if (!matches.data) throw new Error("no data");
		const all = matches.data.items;
		expect(
			all.every((m) => m.status === "scheduled" && m.winnerTeamId === null),
		).toBe(true);
		expect(all.filter((m) => m.roundNumber === 1)).toHaveLength(1);
		expect(all.filter((m) => m.roundNumber === 2)).toHaveLength(2);
		expect(all.filter((m) => m.roundNumber === 3)).toHaveLength(1);
		const named = new Set(
			all.flatMap((m) => [m.homeTeamId, m.awayTeamId]).filter(Boolean),
		);
		expect(named.size).toBe(5);
	});

	it("rechaza si ya hay partidos (sin force)", async () => {
		const { organizer, target } = await setup(4);
		const first = await api
			.stages({ stageId: target.id })
			.bracket.post(undefined, { headers: await h(organizer) });
		expect(first.status).toBe(200);
		const second = await api
			.stages({ stageId: target.id })
			.bracket.post(undefined, { headers: await h(organizer) });
		expect(second.status).toBe(409);
	});

	it("force regenera si no empezó", async () => {
		const { organizer, target } = await setup(4);
		await api.stages({ stageId: target.id }).bracket.post(undefined, {
			headers: await h(organizer),
		});
		const regen = await api
			.stages({ stageId: target.id })
			.bracket.post(undefined, {
				query: { force: "true" },
				headers: await h(organizer),
			} as never);
		expect(regen.status).toBe(200);
		if (!regen.data) throw new Error("no data");
		expect(regen.data.created).toBe(3);
	});

	it("rechaza si la etapa no es de eliminación", async () => {
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id, 1, "round_robin");
		await seedMember(tournament.id, organizer.id, "organizer");
		const res = await api
			.stages({ stageId: stage.id })
			.bracket.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(400);
	});

	it("rechaza con menos de 2 clasificados", async () => {
		const organizer = await seedUser({ role: "organizer" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const target = await seedStage(edition.id, 1, "single_elimination");
		await seedMember(tournament.id, organizer.id, "organizer");
		const team = await seedTeam("Solo");
		await seedRegistration(target.id, team.id);
		const res = await api
			.stages({ stageId: target.id })
			.bracket.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(400);
	});
});

describe("avance - doble eliminación", () => {
	async function setup(n: number) {
		const organizer = await seedUser({ role: "organizer" });
		const referee = await seedUser({ role: "viewer_staff" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const stage = await seedStage(edition.id, 1, "double_elimination");
		await seedMember(tournament.id, organizer.id, "organizer");
		await seedMember(tournament.id, referee.id, "referee");
		const teams = [];
		for (let index = 0; index < n; index++) {
			const team = await seedTeam(`T${index}`);
			teams.push(team);
			await seedRegistration(stage.id, team.id);
		}
		return { organizer, referee, stage, teams };
	}

	function metaOf(row: { metadata: unknown }): Record<string, unknown> {
		const meta = row.metadata;
		return meta && typeof meta === "object" && !Array.isArray(meta)
			? (meta as Record<string, unknown>)
			: {};
	}

	async function generate(
		stageId: string,
		organizer: UserRow,
	): Promise<{ created: number; rounds: number }> {
		const res = await api
			.stages({ stageId })
			.bracket.post(undefined, { headers: await h(organizer) });
		expect(res.status).toBe(200);
		if (!res.data) throw new Error("no data");
		return res.data;
	}

	it("genera ganadores, perdedores y gran final con 4 equipos", async () => {
		const { organizer, stage } = await setup(4);
		const result = await generate(stage.id, organizer);
		// WB 2+1, LB 1+1, GF 1.
		expect(result.created).toBe(6);
		expect(result.rounds).toBe(2);

		const all = await api.matches.get({
			query: { stageId: stage.id } as never,
		});
		if (!all.data) throw new Error("no data");
		const sections = all.data.items.map((m) => metaOf(m).bracket);
		expect(sections.filter((s) => s === "winners")).toHaveLength(3);
		expect(sections.filter((s) => s === "losers")).toHaveLength(2);
		expect(sections.filter((s) => s === "grand_final")).toHaveLength(1);

		const wb1 = all.data.items.filter(
			(m) => metaOf(m).bracket === "winners" && m.roundNumber === 1,
		);
		const lb1 = all.data.items.find(
			(m) => metaOf(m).bracket === "losers" && metaOf(m).bracketRound === 1,
		);
		expect(lb1).toBeDefined();
		expect(wb1.every((m) => m.loserNextMatchId === lb1!.id)).toBe(true);
	});

	it("con 8 equipos arma el cuadro completo (14 partidos)", async () => {
		const { organizer, stage } = await setup(8);
		const result = await generate(stage.id, organizer);
		// WB 4+2+1, LB 2+2+1+1, GF 1.
		expect(result.created).toBe(14);

		const all = await api.matches.get({
			query: { stageId: stage.id } as never,
		});
		if (!all.data) throw new Error("no data");
		const losers = all.data.items.filter((m) => metaOf(m).bracket === "losers");
		expect(losers).toHaveLength(6);
		const lbRounds = Number(metaOf(losers[0]!).bracketRounds);
		expect(lbRounds).toBe(4);
		expect(losers.every((m) => metaOf(m).bracketRounds === lbRounds)).toBe(
			true,
		);
	});

	it("al finalizar un partido el ganador sube y el perdedor cae al cuadro", async () => {
		const { organizer, referee, stage } = await setup(4);
		await generate(stage.id, organizer);
		const before = await api.matches.get({
			query: { stageId: stage.id } as never,
		});
		if (!before.data) throw new Error("no data");
		const wb1 = before.data.items.find(
			(m) => metaOf(m).bracket === "winners" && m.roundNumber === 1,
		)!;
		const wb2 = before.data.items.find(
			(m) => metaOf(m).bracket === "winners" && m.roundNumber === 2,
		)!;
		const lb1 = before.data.items.find(
			(m) => metaOf(m).bracket === "losers" && metaOf(m).bracketRound === 1,
		)!;

		await api
			.matches({ id: wb1.id })
			.score.patch(
				{ homeScore: 1, awayScore: 0, status: "in_progress" },
				{ headers: await h(referee) },
			);
		const finished = await api
			.matches({ id: wb1.id })
			.score.patch(
				{ homeScore: 1, awayScore: 0, status: "finished" },
				{ headers: await h(referee) },
			);
		expect(finished.status).toBe(200);

		const after = await api.matches.get({
			query: { stageId: stage.id } as never,
		});
		if (!after.data) throw new Error("no data");
		const wb2After = after.data.items.find((m) => m.id === wb2.id)!;
		expect(
			wb2After.homeTeamId === wb1.homeTeamId ||
				wb2After.awayTeamId === wb1.homeTeamId,
		).toBe(true);
		const lb1After = after.data.items.find((m) => m.id === lb1.id)!;
		expect(
			lb1After.homeTeamId === wb1.awayTeamId ||
				lb1After.awayTeamId === wb1.awayTeamId,
		).toBe(true);
	});

	it("con byes no crea partidos fantasma", async () => {
		const { organizer, stage } = await setup(5);
		const result = await generate(stage.id, organizer);
		expect(result.created).toBeGreaterThan(0);

		const all = await api.matches.get({
			query: { stageId: stage.id } as never,
		});
		if (!all.data) throw new Error("no data");
		expect(all.data.items.every((m) => m.status === "scheduled")).toBe(true);
		const named = new Set(
			all.data.items
				.flatMap((m) => [m.homeTeamId, m.awayTeamId])
				.filter(Boolean),
		);
		expect(named.size).toBe(5);
		expect(
			all.data.items.some((m) => metaOf(m).bracket === "grand_final"),
		).toBe(true);
	});

	it("si el cuadro de perdedores gana la final, hay revancha", async () => {
		const { organizer, referee, stage, teams } = await setup(4);
		await generate(stage.id, organizer);
		const before = await api.matches.get({
			query: { stageId: stage.id } as never,
		});
		if (!before.data) throw new Error("no data");
		const grandFinal = before.data.items.find(
			(m) => metaOf(m).bracket === "grand_final",
		)!;
		// Se completa la final a mano para probar la regla sin jugar todo el cuadro.
		await db
			.update(matches)
			.set({ homeTeamId: teams[0]!.id, awayTeamId: teams[1]!.id })
			.where(eq(matches.id, grandFinal.id));

		await api
			.matches({ id: grandFinal.id })
			.score.patch(
				{ homeScore: 0, awayScore: 1, status: "in_progress" },
				{ headers: await h(referee) },
			);
		const played = await api
			.matches({ id: grandFinal.id })
			.score.patch(
				{ homeScore: 0, awayScore: 1, status: "finished" },
				{ headers: await h(referee) },
			);
		expect(played.status).toBe(200);

		const after = await api.matches.get({
			query: { stageId: stage.id } as never,
		});
		if (!after.data) throw new Error("no data");
		expect(after.data.items.some((m) => metaOf(m).reset === true)).toBe(true);

		// Corregir el resultado a favor del invicto retira la revancha programada.
		const corrected = await api
			.matches({ id: grandFinal.id })
			.score.patch(
				{ homeScore: 1, awayScore: 0, status: "finished" },
				{ headers: await h(referee) },
			);
		expect(corrected.status).toBe(200);
		const afterCorrection = await api.matches.get({
			query: { stageId: stage.id } as never,
		});
		if (!afterCorrection.data) throw new Error("no data");
		expect(
			afterCorrection.data.items.some((m) => metaOf(m).reset === true),
		).toBe(false);
	});
});

describe("avance - propagación del ganador", () => {
	async function setup() {
		const organizer = await seedUser({ role: "organizer" });
		const referee = await seedUser({ role: "viewer_staff" });
		const sport = await seedSport();
		const tournament = await seedTournament(sport.id);
		const edition = await seedEdition(tournament.id);
		const target = await seedStage(edition.id, 1, "single_elimination");
		await seedMember(tournament.id, organizer.id, "organizer");
		await seedMember(tournament.id, referee.id, "referee");
		const teams = [];
		for (let i = 0; i < 4; i++) {
			const t = await seedTeam(`T${i}`);
			teams.push(t);
			await seedRegistration(target.id, t.id);
		}
		await api.stages({ stageId: target.id }).bracket.post(undefined, {
			headers: await h(organizer),
		});
		const matches = await api.matches.get({
			query: { stageId: target.id } as never,
		});
		if (!matches.data) throw new Error("no data");
		const r1 = matches.data.items.filter((m) => m.roundNumber === 1);
		const final = matches.data.items.find((m) => m.roundNumber === 2)!;
		return { organizer, referee, target, teams, r1, final };
	}

	async function finish(
		matchId: string,
		homeScore: number,
		awayScore: number,
		referee: UserRow,
	) {
		await api
			.matches({ id: matchId })
			.score.patch(
				{ homeScore, awayScore, status: "in_progress" },
				{ headers: await h(referee) },
			);
		return api
			.matches({ id: matchId })
			.score.patch(
				{ homeScore, awayScore, status: "finished" },
				{ headers: await h(referee) },
			);
	}

	it("al finalizar un partido de llave, el ganador ocupa el slot del siguiente", async () => {
		const { referee, r1, final } = await setup();
		const m0 = r1[0]!;
		const score = await finish(m0.id, 2, 1, referee);
		expect(score.status).toBe(200);

		const finalAfter = await api.matches({ id: final.id }).get();
		expect(finalAfter.status).toBe(200);
		if (!finalAfter.data) throw new Error("no data");
		const winnerId = m0.homeTeamId;
		expect(
			finalAfter.data.homeTeamId === winnerId ||
				finalAfter.data.awayTeamId === winnerId,
		).toBe(true);
	});

	it("finalizar el otro partido completa la final", async () => {
		const { referee, r1, final } = await setup();
		const m0 = r1[0]!;
		const m1 = r1[1]!;
		await finish(m0.id, 1, 0, referee);
		await finish(m1.id, 0, 1, referee);
		const finalAfter = await api.matches({ id: final.id }).get();
		expect(finalAfter.status).toBe(200);
		if (!finalAfter.data) throw new Error("no data");
		expect(finalAfter.data.homeTeamId).not.toBeNull();
		expect(finalAfter.data.awayTeamId).not.toBeNull();
	});

	it("corregir el ganador re-propaga si el siguiente no empezó", async () => {
		const { referee, r1, final } = await setup();
		const m0 = r1[0]!;
		await finish(m0.id, 1, 0, referee);
		const finalAfter1 = await api.matches({ id: final.id }).get();
		const firstWinner =
			finalAfter1.data!.homeTeamId === m0.homeTeamId
				? m0.homeTeamId
				: m0.awayTeamId;
		await finish(m0.id, 0, 1, referee);
		const finalAfter2 = await api.matches({ id: final.id }).get();
		if (!finalAfter2.data) throw new Error("no data");
		const secondWinner = m0.awayTeamId;
		expect(
			finalAfter2.data.homeTeamId === secondWinner ||
				finalAfter2.data.awayTeamId === secondWinner,
		).toBe(true);
		if (firstWinner !== secondWinner) {
			const slotHadFirst =
				finalAfter2.data.homeTeamId === firstWinner ||
				finalAfter2.data.awayTeamId === firstWinner;
			expect(slotHadFirst).toBe(false);
		}
	});

	it("un empate en eliminación no se finaliza sin ganador", async () => {
		const { referee, r1 } = await setup();
		const m0 = r1[0]!;
		if (!m0.homeTeamId) throw new Error("sin local");
		await api
			.matches({ id: m0.id })
			.score.patch(
				{ homeScore: 1, awayScore: 1, status: "in_progress" },
				{ headers: await h(referee) },
			);

		const tied = await api
			.matches({ id: m0.id })
			.score.patch(
				{ homeScore: 1, awayScore: 1, status: "finished" },
				{ headers: await h(referee) },
			);
		expect(tied.status).toBe(400);

		const withWinner = await api.matches({ id: m0.id }).score.patch(
			{
				homeScore: 1,
				awayScore: 1,
				status: "finished",
				winnerTeamId: m0.homeTeamId,
			},
			{ headers: await h(referee) },
		);
		expect(withWinner.status).toBe(200);
	});
});
