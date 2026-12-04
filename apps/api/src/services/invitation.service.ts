import { db } from "@sports/db";
import {
	stageInvitationTokens,
	tournamentEditions,
	tournamentStages,
	tournaments,
} from "@sports/db/tables";
import type {
	CreateInvitation,
	InvitationInfo,
	InvitationResponse,
	RegisterWithInvitation,
} from "@sports/schemas";
import { asc, eq } from "drizzle-orm";
import { DomainError } from "./errors";
import {
	createRegistrationWithInvitation,
	submitRegistration,
} from "./tournament-registration.service";

// ==========================================
// Invitaciones de inscripción
// ==========================================

function generateToken(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	return btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

export async function createInvitation(
	stageId: string,
	createdBy: string,
	data: CreateInvitation,
): Promise<InvitationResponse> {
	const [stage] = await db
		.select({ id: tournamentStages.id })
		.from(tournamentStages)
		.where(eq(tournamentStages.id, stageId))
		.limit(1);

	if (!stage) throw DomainError.notFound(`Stage '${stageId}' not found`);

	const token = generateToken();
	const expiresAt = data.expiresAt
		? new Date(data.expiresAt)
		: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 días por defecto

	const [created] = await db
		.insert(stageInvitationTokens)
		.values({
			stageId,
			token,
			createdBy,
			expiresAt,
			maxUses: data.maxUses ?? 1,
		})
		.returning();

	return {
		id: created.id,
		stageId: created.stageId,
		token: created.token,
		expiresAt: created.expiresAt.toISOString(),
		maxUses: created.maxUses ?? 1,
		usesCount: created.usesCount,
		isActive: created.isActive,
		createdAt: created.createdAt.toISOString(),
	};
}

export async function findInvitationByToken(
	token: string,
): Promise<InvitationResponse | null> {
	const [invitation] = await db
		.select()
		.from(stageInvitationTokens)
		.where(eq(stageInvitationTokens.token, token))
		.limit(1);

	if (!invitation) return null;

	return {
		id: invitation.id,
		stageId: invitation.stageId,
		token: invitation.token,
		expiresAt: invitation.expiresAt.toISOString(),
		maxUses: invitation.maxUses ?? 1,
		usesCount: invitation.usesCount,
		isActive: invitation.isActive,
		createdAt: invitation.createdAt.toISOString(),
	};
}

export async function getInvitationInfo(
	token: string,
): Promise<InvitationInfo> {
	const [result] = await db
		.select({
			stageId: tournamentStages.id,
			stageName: tournamentStages.name,
			editionName: tournamentEditions.name,
			tournamentName: tournaments.name,
			tournamentId: tournaments.id,
			editionId: tournamentEditions.id,
		})
		.from(stageInvitationTokens)
		.innerJoin(
			tournamentStages,
			eq(stageInvitationTokens.stageId, tournamentStages.id),
		)
		.innerJoin(
			tournamentEditions,
			eq(tournamentStages.editionId, tournamentEditions.id),
		)
		.innerJoin(tournaments, eq(tournamentEditions.tournamentId, tournaments.id))
		.where(eq(stageInvitationTokens.token, token))
		.limit(1);

	if (!result) throw DomainError.notFound("Invitation not found");
	return result as InvitationInfo;
}

export async function registerTeamWithInvitation(
	token: string,
	data: RegisterWithInvitation,
): Promise<{ success: true }> {
	const created = await createRegistrationWithInvitation(token, data);
	await submitRegistration(created.registration.id, created.editToken);
	return { success: true };
}

export async function listInvitationsByStage(stageId: string) {
	const items = await db
		.select()
		.from(stageInvitationTokens)
		.where(eq(stageInvitationTokens.stageId, stageId))
		.orderBy(asc(stageInvitationTokens.createdAt));

	return { items, total: items.length };
}

export async function deactivateInvitation(token: string) {
	const result = await db
		.update(stageInvitationTokens)
		.set({ isActive: false })
		.where(eq(stageInvitationTokens.token, token))
		.returning({ id: stageInvitationTokens.id });

	if (!result.length) throw DomainError.notFound("Invitation not found");
	return { success: true };
}
