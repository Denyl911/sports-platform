import { beforeEach, describe, expect, it } from "bun:test";
import { treaty } from "@elysia/eden";
import { db } from "@sports/db";
import { entityMedia, mediaAssets } from "@sports/db/tables";
import { and, eq } from "drizzle-orm";
import { app } from "../src/app";
import { authHeaders } from "./helpers/auth";
import {
	resetDb,
	seedMember,
	seedTeam,
	seedTournament,
	seedUser,
} from "./helpers/db";

const api = treaty(app);

async function seedAsset() {
	const [asset] = await db
		.insert(mediaAssets)
		.values({
			key: `images/${crypto.randomUUID()}.png`,
			originalName: "logo.png",
			mimeType: "image/png",
			sizeBytes: 1024,
			mediaType: "image",
		})
		.returning();
	if (!asset) throw new Error("no asset");
	return asset;
}

describe("media - el torneo de la entidad manda", () => {
	beforeEach(resetDb);

	it("un organizer de otro torneo no adjunta ni borra media", async () => {
		const tournamentA = await seedTournament();
		const tournamentB = await seedTournament();
		const organizerA = await seedUser({ role: "viewer_staff" });
		const organizerB = await seedUser({ role: "viewer_staff" });
		await seedMember(tournamentA.id, organizerA.id, "organizer");
		await seedMember(tournamentB.id, organizerB.id, "organizer");
		const teamB = await seedTeam(undefined, tournamentB.id);
		const asset = await seedAsset();

		const denied = await api.media.attach.post(
			{ entityType: "team", entityId: teamB.id, mediaId: asset.id } as never,
			{ headers: await authHeaders(organizerA) },
		);
		expect(denied.status).toBe(403);

		const ok = await api.media.attach.post(
			{ entityType: "team", entityId: teamB.id, mediaId: asset.id } as never,
			{ headers: await authHeaders(organizerB) },
		);
		expect(ok.status).toBe(200);

		const [row] = await db
			.select({ id: entityMedia.id })
			.from(entityMedia)
			.where(
				and(
					eq(entityMedia.entityType, "team"),
					eq(entityMedia.entityId, teamB.id),
				),
			)
			.limit(1);
		if (!row) throw new Error("no entity media");

		const foreignDelete = await api.media["entity-media"]({
			id: row.id,
		}).delete(undefined, { headers: await authHeaders(organizerA) });
		expect(foreignDelete.status).toBe(403);
	});

	it("presign exige rol global y el mime debe coincidir con la media", async () => {
		const viewer = await seedUser({ role: "viewer_staff" });
		const denied = await api.media["presigned-url"].post(
			{
				fileName: "x.png",
				mimeType: "image/png",
				mediaType: "image",
				fileSize: 10,
			} as never,
			{ headers: await authHeaders(viewer) },
		);
		expect(denied.status).toBe(403);

		const organizer = await seedUser({ role: "organizer" });
		const mismatch = await api.media["presigned-url"].post(
			{
				fileName: "x.png",
				mimeType: "video/mp4",
				mediaType: "image",
				fileSize: 10,
			} as never,
			{ headers: await authHeaders(organizer) },
		);
		expect(mismatch.status).toBe(400);
	});
});
