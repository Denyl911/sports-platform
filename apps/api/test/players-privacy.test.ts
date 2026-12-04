import { beforeEach, describe, expect, it } from "bun:test";
import { treaty } from "@elysia/eden";
import { app } from "../src/app";
import { authHeaders } from "./helpers/auth";
import {
	resetDb,
	seedEdition,
	seedMember,
	seedPlayer,
	seedRoster,
	seedTeam,
	seedTournament,
	seedUser,
} from "./helpers/db";

const api = treaty(app);

describe("jugadores - identidad sensible por rol", () => {
	beforeEach(async () => {
		await resetDb();
	});

	it("la lectura pública no trae cédula ni nacimiento", async () => {
		const player = await seedPlayer({
			idCardNumber: "71234567",
			birthDate: "2001-05-04",
		});

		const list = await api
			.tournaments({ tournamentId: player.tournamentId })
			.players.get({ query: {} });
		expect(list.status).toBe(200);
		if (!list.data) throw new Error("no data");
		expect(list.data.items[0]).not.toHaveProperty("idCardNumber");
		expect(list.data.items[0]).not.toHaveProperty("birthDate");

		const detail = await api.players({ id: player.id }).get();
		expect(detail.status).toBe(200);
		if (!detail.data) throw new Error("no data");
		expect(detail.data).not.toHaveProperty("idCardNumber");
		expect(detail.data).not.toHaveProperty("birthDate");
		expect(detail.data.firstName).toBe(player.firstName);
	});

	it("el staff ve la identidad completa del jugador", async () => {
		const player = await seedPlayer({
			idCardNumber: "71234567",
			birthDate: "2001-05-04",
		});
		const admin = await seedUser({ role: "admin" });

		const detail = await api
			.players({ id: player.id })
			.get({ headers: await authHeaders(admin) });
		expect(detail.status).toBe(200);
		if (!detail.data) throw new Error("no data");
		expect(detail.data.idCardNumber).toBe("71234567");
		if (!detail.data.birthDate) throw new Error("no birthDate");
		expect(new Date(detail.data.birthDate).toISOString()).toStartWith(
			"2001-05-04",
		);
	});

	it("el organizer del torneo ve la identidad; el de otro torneo no", async () => {
		const tournament = await seedTournament();
		const player = await seedPlayer({
			idCardNumber: "7654321",
			tournamentId: tournament.id,
		});
		const organizer = await seedUser({ role: "organizer" });
		await seedMember(tournament.id, organizer.id, "organizer");

		const own = await api
			.players({ id: player.id })
			.get({ headers: await authHeaders(organizer) });
		expect(own.status).toBe(200);
		if (!own.data) throw new Error("no data");
		expect(own.data.idCardNumber).toBe("7654321");

		const otherTournament = await seedTournament();
		const foreignOrganizer = await seedUser({ role: "organizer" });
		await seedMember(otherTournament.id, foreignOrganizer.id, "organizer");
		const foreign = await api
			.players({ id: player.id })
			.get({ headers: await authHeaders(foreignOrganizer) });
		expect(foreign.status).toBe(200);
		if (!foreign.data) throw new Error("no data");
		expect(foreign.data).not.toHaveProperty("idCardNumber");
	});

	it("un árbitro recibe la ficha redactada", async () => {
		const player = await seedPlayer({ idCardNumber: "71234567" });
		const referee = await seedUser({ role: "referee" });

		const detail = await api
			.players({ id: player.id })
			.get({ headers: await authHeaders(referee) });
		expect(detail.status).toBe(200);
		if (!detail.data) throw new Error("no data");
		expect(detail.data).not.toHaveProperty("idCardNumber");
		expect(detail.data).not.toHaveProperty("birthDate");
	});

	it("el plantel público tampoco trae la identidad del jugador", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);
		const team = await seedTeam();
		const player = await seedPlayer({ idCardNumber: "71234567" });
		await seedRoster(edition.id, team.id, player.id);

		const byEdition = await api.tournaments
			.editions({ editionId: edition.id })
			.rosters.get();
		expect(byEdition.status).toBe(200);
		if (!byEdition.data) throw new Error("no data");
		expect(byEdition.data.items[0].player).not.toHaveProperty("idCardNumber");
		expect(byEdition.data.items[0].player).not.toHaveProperty("birthDate");

		const byTeam = await api
			.editions({ editionId: edition.id })
			.teams({ teamId: team.id })
			.roster.get();
		expect(byTeam.status).toBe(200);
		if (!byTeam.data) throw new Error("no data");
		expect(byTeam.data.items[0].player).not.toHaveProperty("idCardNumber");
	});
});
