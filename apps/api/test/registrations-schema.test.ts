import { beforeEach, describe, expect, it } from "bun:test";
import { db } from "@sports/db";
import { tournamentEditions, tournamentRegistrations } from "@sports/db/tables";
import { eq } from "drizzle-orm";
import {
	resetDb,
	seedEdition,
	seedStage,
	seedTeam,
	seedTournament,
} from "./helpers/db";

describe("schema - inscripción y ventana de la edición", () => {
	beforeEach(resetDb);

	it("la inscripción no cruza torneo, edición ni equipo", async () => {
		const tournamentA = await seedTournament();
		const editionA = await seedEdition(tournamentA.id);
		const stageA = await seedStage(editionA.id);
		const teamA = await seedTeam(undefined, tournamentA.id);

		const tournamentB = await seedTournament();
		const editionB = await seedEdition(tournamentB.id);
		const stageB = await seedStage(editionB.id);
		const teamB = await seedTeam(undefined, tournamentB.id);

		const valid = await db
			.insert(tournamentRegistrations)
			.values({
				tournamentId: tournamentA.id,
				editionId: editionA.id,
				stageId: stageA.id,
				teamId: teamA.id,
			})
			.returning({
				id: tournamentRegistrations.id,
				status: tournamentRegistrations.status,
			});
		expect(valid[0]?.status).toBe("draft");

		await expect(
			(async () => {
				await db.insert(tournamentRegistrations).values({
					tournamentId: tournamentA.id,
					editionId: editionA.id,
					stageId: stageA.id,
					teamId: teamA.id,
				});
			})(),
		).rejects.toThrow();

		await expect(
			(async () => {
				await db.insert(tournamentRegistrations).values({
					tournamentId: tournamentA.id,
					editionId: editionA.id,
					stageId: stageA.id,
					teamId: teamB.id,
				});
			})(),
		).rejects.toThrow();

		await expect(
			(async () => {
				await db.insert(tournamentRegistrations).values({
					tournamentId: tournamentA.id,
					editionId: editionA.id,
					stageId: stageB.id,
					teamId: teamA.id,
				});
			})(),
		).rejects.toThrow();
	});

	it("la ventana de inscripción no admite un cierre anterior a la apertura", async () => {
		const tournament = await seedTournament();
		const edition = await seedEdition(tournament.id);

		await expect(
			(async () => {
				await db
					.update(tournamentEditions)
					.set({
						registrationOpensAt: new Date("2026-06-02T00:00:00Z"),
						registrationClosesAt: new Date("2026-06-01T00:00:00Z"),
					})
					.where(eq(tournamentEditions.id, edition.id));
			})(),
		).rejects.toThrow();
	});
});
