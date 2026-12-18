import { beforeEach, describe, expect, it } from "bun:test";
import { db } from "@sports/db";
import { tournamentEditions } from "@sports/db/tables";
import { eq } from "drizzle-orm";
import { app } from "../src/app";
import { authHeaders } from "./helpers/auth";
import {
	resetDb,
	seedEdition,
	seedInvitation,
	seedMember,
	seedStage,
	seedTeam,
	seedTournament,
	seedUser,
} from "./helpers/db";

async function call(
	method: string,
	path: string,
	options: { body?: unknown; headers?: Record<string, string> } = {},
) {
	const response = await app.handle(
		new Request(`http://localhost${path}`, {
			method,
			headers: {
				...(options.body ? { "content-type": "application/json" } : {}),
				...(options.headers ?? {}),
			},
			body: options.body ? JSON.stringify(options.body) : undefined,
		}),
	);
	return { status: response.status, body: await response.json() };
}

async function setup() {
	const tournament = await seedTournament();
	const edition = await seedEdition(tournament.id, {
		registrationOpensAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
		registrationClosesAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
	});
	const stage = await seedStage(edition.id);
	const organizer = await seedUser({ role: "organizer" });
	await seedMember(tournament.id, organizer.id, "organizer");
	const admin = await seedUser({ role: "admin" });
	const invitation = await seedInvitation(stage.id, {
		createdBy: admin.id,
		maxUses: 5,
	});
	return { tournament, edition, stage, organizer, admin, invitation };
}

function stageRegistrations(stageId: string) {
	return call("GET", `/stages/${stageId}/registrations`);
}

describe("inscripción con ciclo de revisión (ADR 018)", () => {
	beforeEach(resetDb);

	it("el capitán crea un borrador, corrige, envía; el organizador valida y materializa", async () => {
		const { stage, organizer, invitation } = await setup();

		const created = await call(
			"POST",
			`/invitations/${invitation.token}/tournament-registrations`,
			{ body: { newTeam: { name: "Halcones" } } },
		);
		expect(created.status).toBe(200);
		const registrationId = created.body.registration.id as string;
		const editToken = created.body.editToken as string;
		expect(created.body.registration.status).toBe("draft");
		expect(editToken.length).toBeGreaterThan(20);

		// Todavía no hay inscripción de etapa.
		const before = await stageRegistrations(stage.id);
		expect(before.body.total).toBe(0);

		const patched = await call(
			"PATCH",
			`/tournament-registrations/${registrationId}`,
			{
				body: { teamName: "Halcones FC" },
				headers: { "x-registration-token": editToken },
			},
		);
		expect(patched.status).toBe(200);
		expect(patched.body.team.name).toBe("Halcones FC");

		const wrongToken = await call(
			"PATCH",
			`/tournament-registrations/${registrationId}`,
			{
				body: { teamName: "Nope" },
				headers: { "x-registration-token": "wrong" },
			},
		);
		expect(wrongToken.status).toBe(403);

		const submitted = await call(
			"POST",
			`/tournament-registrations/${registrationId}/submit`,
			{ headers: { "x-registration-token": editToken } },
		);
		expect(submitted.status).toBe(200);
		expect(submitted.body.status).toBe("submitted");

		const patchSubmitted = await call(
			"PATCH",
			`/tournament-registrations/${registrationId}`,
			{
				body: { teamName: "Editado" },
				headers: { "x-registration-token": editToken },
			},
		);
		expect(patchSubmitted.status).toBe(403);

		const outsider = await seedUser({ role: "organizer" });
		const denied = await call(
			"POST",
			`/tournament-registrations/${registrationId}/review`,
			{
				body: { action: "validate" },
				headers: await authHeaders(outsider),
			},
		);
		expect(denied.status).toBe(403);

		const validated = await call(
			"POST",
			`/tournament-registrations/${registrationId}/review`,
			{ body: { action: "validate" }, headers: await authHeaders(organizer) },
		);
		expect(validated.status).toBe(200);
		expect(validated.body.status).toBe("validated");

		const after = await stageRegistrations(stage.id);
		expect(after.body.total).toBe(1);

		const patchValidated = await call(
			"PATCH",
			`/tournament-registrations/${registrationId}`,
			{
				body: { teamName: "Tarde" },
				headers: { "x-registration-token": editToken },
			},
		);
		expect(patchValidated.status).toBe(403);
	});

	it("el endpoint legado de invitación crea una inscripción enviada, sin inscribir la etapa", async () => {
		const { edition, stage, organizer, invitation } = await setup();

		const legacy = await call(
			"POST",
			`/invitations/${invitation.token}/register`,
			{
				body: { newTeam: { name: "Legado" } },
			},
		);
		expect(legacy.status).toBe(200);
		expect(legacy.body.success).toBe(true);

		const stageRegs = await stageRegistrations(stage.id);
		expect(stageRegs.body.total).toBe(0);

		const queue = await call(
			"GET",
			`/tournaments/editions/${edition.id}/tournament-registrations`,
			{ headers: await authHeaders(organizer) },
		);
		expect(queue.status).toBe(200);
		expect(queue.body.items[0].registration.status).toBe("submitted");
	});

	it("el plantel se carga con foto y se materializa al validar", async () => {
		const { edition, stage, organizer, invitation } = await setup();
		const created = await call(
			"POST",
			`/invitations/${invitation.token}/tournament-registrations`,
			{ body: { newTeam: { name: "Plantel FC" } } },
		);
		const registrationId = created.body.registration.id as string;
		const teamId = created.body.registration.teamId as string;
		const editToken = created.body.editToken as string;
		const headers = { "x-registration-token": editToken };

		const player = await call(
			"POST",
			`/tournament-registrations/${registrationId}/players`,
			{
				body: {
					firstName: "Ana",
					lastName: "Paz",
					idCardNumber: "ANA-1",
					jerseyNumber: 9,
					position: "Arquera",
					isCaptain: true,
				},
				headers,
			},
		);
		expect(player.status).toBe(200);

		const secondCaptain = await call(
			"POST",
			`/tournament-registrations/${registrationId}/players`,
			{
				body: {
					firstName: "Luz",
					lastName: "Sol",
					isCaptain: true,
				},
				headers,
			},
		);
		expect(secondCaptain.status).toBe(409);

		const presigned = await call(
			"POST",
			`/tournament-registrations/${registrationId}/media/presigned-url`,
			{
				body: {
					fileName: "ana.jpg",
					mimeType: "image/jpeg",
					mediaType: "image",
					fileSize: 1024,
				},
				headers,
			},
		);
		expect(presigned.status).toBe(200);
		expect(presigned.body.mediaId).toBeString();

		const withPhoto = await call(
			"PATCH",
			`/tournament-registrations/${registrationId}/players/${player.body.id}`,
			{ body: { photoMediaId: presigned.body.mediaId }, headers },
		);
		expect(withPhoto.status).toBe(200);

		await call("POST", `/tournament-registrations/${registrationId}/submit`, {
			headers,
		});
		const addAfterSubmit = await call(
			"POST",
			`/tournament-registrations/${registrationId}/players`,
			{ body: { firstName: "Tarde", lastName: "Nunca" }, headers },
		);
		expect(addAfterSubmit.status).toBe(403);

		const validated = await call(
			"POST",
			`/tournament-registrations/${registrationId}/review`,
			{ body: { action: "validate" }, headers: await authHeaders(organizer) },
		);
		expect(validated.status).toBe(200);

		const roster = await call(
			"GET",
			`/editions/${edition.id}/teams/${teamId}/roster`,
		);
		expect(roster.status).toBe(200);
		expect(roster.body.total).toBe(1);
		expect(roster.body.items[0].player.firstName).toBe("Ana");
		expect(roster.body.items[0].roster.jerseyNumber).toBe(9);
	});

	it("pedir correcciones abre la edición; rechazar exige nota", async () => {
		const { organizer, invitation } = await setup();
		const created = await call(
			"POST",
			`/invitations/${invitation.token}/tournament-registrations`,
			{ body: { newTeam: { name: "Titanes" } } },
		);
		const registrationId = created.body.registration.id as string;
		const editToken = created.body.editToken as string;
		await call("POST", `/tournament-registrations/${registrationId}/submit`, {
			headers: { "x-registration-token": editToken },
		});

		const missingNote = await call(
			"POST",
			`/tournament-registrations/${registrationId}/review`,
			{
				body: { action: "reject" },
				headers: await authHeaders(organizer),
			},
		);
		expect(missingNote.status).toBe(400);

		const changes = await call(
			"POST",
			`/tournament-registrations/${registrationId}/review`,
			{
				body: { action: "request_changes", note: "Falta el escudo" },
				headers: await authHeaders(organizer),
			},
		);
		expect(changes.status).toBe(200);
		expect(changes.body.status).toBe("changes_requested");

		const editAgain = await call(
			"PATCH",
			`/tournament-registrations/${registrationId}`,
			{
				body: { teamName: "Titanes del Norte" },
				headers: { "x-registration-token": editToken },
			},
		);
		expect(editAgain.status).toBe(200);

		const resubmitted = await call(
			"POST",
			`/tournament-registrations/${registrationId}/submit`,
			{ headers: { "x-registration-token": editToken } },
		);
		expect(resubmitted.body.status).toBe("submitted");
	});

	it("la ventana de la edición y los usos de la invitación bloquean el alta", async () => {
		const { edition, stage, admin, invitation } = await setup();

		// Fuera de la ventana, el capitán no puede crear otra inscripción.
		await db
			.update(tournamentEditions)
			.set({
				registrationOpensAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
				registrationClosesAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
			})
			.where(eq(tournamentEditions.id, edition.id));

		const closed = await call(
			"POST",
			`/invitations/${invitation.token}/tournament-registrations`,
			{ body: { newTeam: { name: "Tarde" } } },
		);
		expect(closed.status).toBe(403);

		const otherStage = stage.id;
		const expired = await seedInvitation(otherStage, {
			createdBy: admin.id,
			expiresAt: new Date(Date.now() - 60_000),
		});
		const expiredRes = await call(
			"POST",
			`/invitations/${expired.token}/tournament-registrations`,
			{ body: { newTeam: { name: "Expirado" } } },
		);
		expect(expiredRes.status).toBe(403);

		const unused = await seedInvitation(otherStage, {
			createdBy: admin.id,
			maxUses: 0,
		});
		const exhausted = await call(
			"POST",
			`/invitations/${unused.token}/tournament-registrations`,
			{ body: { newTeam: { name: "Sin usos" } } },
		);
		expect(exhausted.status).toBe(403);
	});

	it("dos altas simultáneas no gastan dos veces el último uso", async () => {
		const { stage, admin } = await setup();
		const invitation = await seedInvitation(stage.id, {
			createdBy: admin.id,
			maxUses: 1,
		});

		const results = await Promise.all([
			call(
				"POST",
				`/invitations/${invitation.token}/tournament-registrations`,
				{
					body: { newTeam: { name: "Uno" } },
				},
			),
			call(
				"POST",
				`/invitations/${invitation.token}/tournament-registrations`,
				{
					body: { newTeam: { name: "Dos" } },
				},
			),
		]);
		expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
	});

	it("un equipo no se inscribe dos veces en la edición y la cola no se mezcla entre torneos", async () => {
		const { tournament, organizer, invitation } = await setup();
		const team = await seedTeam(undefined, tournament.id);

		const first = await call(
			"POST",
			`/invitations/${invitation.token}/tournament-registrations`,
			{ body: { teamId: team.id } },
		);
		expect(first.status).toBe(200);

		const duplicate = await call(
			"POST",
			`/invitations/${invitation.token}/tournament-registrations`,
			{ body: { teamId: team.id } },
		);
		expect(duplicate.status).toBe(409);

		const other = await seedTournament();
		const outsider = await seedUser({ role: "organizer" });
		await seedMember(other.id, outsider.id, "organizer");
		const otherEdition = await seedEdition(other.id);
		const deniedQueue = await call(
			"GET",
			`/tournaments/editions/${otherEdition.id}/tournament-registrations`,
			{ headers: await authHeaders(organizer) },
		);
		expect(deniedQueue.status).toBe(403);
	});
});
