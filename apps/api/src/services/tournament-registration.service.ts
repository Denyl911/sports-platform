import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "@sports/db";
import {
	clubs,
	stageInvitationTokens,
	stageTeamRegistrations,
	teams,
	tournamentEditions,
	tournamentRegistrations,
	tournamentStages,
	tournaments,
} from "@sports/db/tables";
import type {
	RegisterWithInvitation,
	RegistrationDetail,
} from "@sports/schemas";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { DomainError } from "./errors";

type RegistrationRow = typeof tournamentRegistrations.$inferSelect;
export type RegistrationStatus = RegistrationRow["status"];

const EDITABLE: Record<RegistrationStatus, boolean> = {
	draft: true,
	changes_requested: true,
	submitted: false,
	validated: false,
	rejected: false,
};

type ReviewAction = "validate" | "reject" | "request_changes";

const REVIEW_TRANSITIONS: Record<
	ReviewAction,
	{ from: RegistrationStatus[]; to: RegistrationStatus }
> = {
	validate: { from: ["submitted", "changes_requested"], to: "validated" },
	reject: { from: ["submitted", "changes_requested"], to: "rejected" },
	request_changes: {
		from: ["submitted", "changes_requested", "validated"],
		to: "changes_requested",
	},
};

interface StageContext {
	stageId: string;
	stageName: string;
	editionId: string;
	editionName: string;
	registrationOpensAt: Date | null;
	registrationClosesAt: Date | null;
	tournamentId: string;
	tournamentName: string;
	tournamentSlug: string;
}

function hashToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

function editTokenMatches(stored: string | null, token: string): boolean {
	if (!stored) return false;
	const expected = Buffer.from(stored, "utf8");
	const actual = Buffer.from(hashToken(token), "utf8");
	return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function generateEditToken(): string {
	return randomBytes(32).toString("base64url");
}

function assertPeriodOpen(
	edition: Pick<StageContext, "registrationOpensAt" | "registrationClosesAt">,
) {
	const now = new Date();
	if (edition.registrationOpensAt && now < edition.registrationOpensAt) {
		throw DomainError.forbidden("La inscripción todavía no está abierta.");
	}
	if (edition.registrationClosesAt && now > edition.registrationClosesAt) {
		throw DomainError.forbidden("El periodo de inscripción cerró.");
	}
}

function periodOpen(
	edition: Pick<StageContext, "registrationOpensAt" | "registrationClosesAt">,
): boolean {
	const now = new Date();
	if (edition.registrationOpensAt && now < edition.registrationOpensAt) {
		return false;
	}
	if (edition.registrationClosesAt && now > edition.registrationClosesAt) {
		return false;
	}
	return true;
}

async function stageContext(stageId: string): Promise<StageContext> {
	const [row] = await db
		.select({
			stageId: tournamentStages.id,
			stageName: tournamentStages.name,
			editionId: tournamentEditions.id,
			editionName: tournamentEditions.name,
			registrationOpensAt: tournamentEditions.registrationOpensAt,
			registrationClosesAt: tournamentEditions.registrationClosesAt,
			tournamentId: tournaments.id,
			tournamentName: tournaments.name,
			tournamentSlug: tournaments.slug,
		})
		.from(tournamentStages)
		.innerJoin(
			tournamentEditions,
			eq(tournamentStages.editionId, tournamentEditions.id),
		)
		.innerJoin(tournaments, eq(tournamentEditions.tournamentId, tournaments.id))
		.where(eq(tournamentStages.id, stageId))
		.limit(1);

	if (!row) throw DomainError.notFound("Stage not found");
	return row;
}

async function findInvitation(token: string) {
	const [invitation] = await db
		.select()
		.from(stageInvitationTokens)
		.where(eq(stageInvitationTokens.token, token))
		.limit(1);

	if (!invitation) throw DomainError.notFound("Invitation not found");
	if (!invitation.isActive)
		throw DomainError.forbidden("La invitación ya no está activa.");
	if (new Date() > invitation.expiresAt)
		throw DomainError.forbidden("La invitación expiró.");
	if (
		invitation.maxUses !== null &&
		invitation.usesCount >= invitation.maxUses
	) {
		throw DomainError.forbidden("La invitación agotó sus usos.");
	}
	return invitation;
}

async function findRegistration(id: string): Promise<RegistrationRow> {
	const [registration] = await db
		.select()
		.from(tournamentRegistrations)
		.where(eq(tournamentRegistrations.id, id))
		.limit(1);

	if (!registration) {
		throw DomainError.notFound(`Registration '${id}' not found`);
	}
	return registration;
}

function assertEditToken(registration: RegistrationRow, token: string) {
	if (!editTokenMatches(registration.editTokenHash, token)) {
		throw DomainError.forbidden("Token de edición inválido.");
	}
}

function assertEditable(registration: RegistrationRow) {
	if (!EDITABLE[registration.status]) {
		throw DomainError.forbidden(
			"La inscripción ya no se puede editar en este estado.",
		);
	}
}

async function teamOf(teamId: string, tournamentId: string) {
	const [team] = await db
		.select({ id: teams.id, name: teams.name, clubId: teams.clubId })
		.from(teams)
		.where(and(eq(teams.id, teamId), eq(teams.tournamentId, tournamentId)))
		.limit(1);
	if (!team) throw DomainError.notFound("Team not found");
	return team;
}

async function assertClubInTenant(
	clubId: string | null | undefined,
	tournamentId: string,
) {
	if (!clubId) return;
	const [club] = await db
		.select({ id: clubs.id })
		.from(clubs)
		.where(and(eq(clubs.id, clubId), eq(clubs.tournamentId, tournamentId)))
		.limit(1);
	if (!club) throw DomainError.badRequest("El club no es del torneo.");
}

/**
 * Crea la inscripción como borrador desde un link de invitación. No inscribe
 * en la etapa: eso pasa al validar (ADR 018). Devuelve el token de edición
 * una sola vez.
 */
export async function createRegistrationWithInvitation(
	invitationToken: string,
	data: RegisterWithInvitation,
) {
	const invitation = await findInvitation(invitationToken);
	const context = await stageContext(invitation.stageId);
	assertPeriodOpen(context);

	const editToken = generateEditToken();
	const editTokenHash = hashToken(editToken);

	const result = await db.transaction(async (tx) => {
		let teamId = data.teamId;

		if (data.newTeam) {
			await assertClubInTenant(data.newTeam.clubId, context.tournamentId);
			const [created] = await tx
				.insert(teams)
				.values({
					tournamentId: context.tournamentId,
					name: data.newTeam.name,
					clubId: data.newTeam.clubId ?? null,
				})
				.returning({ id: teams.id });
			teamId = created.id;
		} else if (!teamId) {
			throw DomainError.badRequest("Falta el equipo o los datos del nuevo.");
		}

		const [team] = await tx
			.select({ id: teams.id })
			.from(teams)
			.where(
				and(eq(teams.id, teamId), eq(teams.tournamentId, context.tournamentId)),
			)
			.limit(1);
		if (!team) throw DomainError.badRequest("El equipo no es del torneo.");

		const [existing] = await tx
			.select({ id: tournamentRegistrations.id })
			.from(tournamentRegistrations)
			.where(
				and(
					eq(tournamentRegistrations.editionId, context.editionId),
					eq(tournamentRegistrations.teamId, teamId),
				),
			)
			.limit(1);
		if (existing) {
			throw DomainError.conflict(
				"El equipo ya tiene una inscripción en esta edición.",
			);
		}

		const [registration] = await tx
			.insert(tournamentRegistrations)
			.values({
				tournamentId: context.tournamentId,
				editionId: context.editionId,
				stageId: context.stageId,
				teamId,
				status: "draft",
				editTokenHash,
			})
			.returning();

		await tx
			.update(stageInvitationTokens)
			.set({ usesCount: sql`${stageInvitationTokens.usesCount} + 1` })
			.where(eq(stageInvitationTokens.id, invitation.id));

		return { registration, teamId };
	});

	const team = await teamOf(result.teamId, context.tournamentId);
	return { registration: result.registration, team, editToken };
}

/** Ficha de la inscripción para el capitán (token) o el organizador. */
export async function getRegistrationDetail(
	id: string,
	token: string | null,
	organizer = false,
): Promise<RegistrationDetail> {
	const registration = await findRegistration(id);
	if (!organizer) {
		if (!token) throw DomainError.forbidden("Falta el token de edición.");
		assertEditToken(registration, token);
	}

	const [team] = await db
		.select({ id: teams.id, name: teams.name, clubId: teams.clubId })
		.from(teams)
		.where(eq(teams.id, registration.teamId))
		.limit(1);
	const context = await stageContext(registration.stageId);
	const isOpen = periodOpen(context);

	return {
		registration,
		team: team ?? { id: registration.teamId, name: "", clubId: null },
		edition: {
			id: context.editionId,
			name: context.editionName,
			registrationOpensAt: context.registrationOpensAt,
			registrationClosesAt: context.registrationClosesAt,
		},
		stage: { id: context.stageId, name: context.stageName },
		tournament: {
			id: context.tournamentId,
			name: context.tournamentName,
			slug: context.tournamentSlug,
		},
		editAllowed: EDITABLE[registration.status] && isOpen,
		submitAllowed:
			(registration.status === "draft" ||
				registration.status === "changes_requested") &&
			isOpen,
	};
}

/** El capitán corrige el equipo mientras el periodo siga abierto. */
export async function updateRegistration(
	id: string,
	token: string,
	data: { teamName?: string; clubId?: string | null },
) {
	const registration = await findRegistration(id);
	assertEditToken(registration, token);
	assertEditable(registration);
	const context = await stageContext(registration.stageId);
	assertPeriodOpen(context);

	if (data.teamName !== undefined || data.clubId !== undefined) {
		await assertClubInTenant(data.clubId, context.tournamentId);
		await db
			.update(teams)
			.set({
				...(data.teamName !== undefined ? { name: data.teamName.trim() } : {}),
				...(data.clubId !== undefined ? { clubId: data.clubId } : {}),
			})
			.where(eq(teams.id, registration.teamId));
	}

	await db
		.update(tournamentRegistrations)
		.set({ updatedAt: new Date() })
		.where(eq(tournamentRegistrations.id, id));

	return getRegistrationDetail(id, token);
}

/** El capitán envía la inscripción a revisión. */
export async function submitRegistration(id: string, token: string) {
	const registration = await findRegistration(id);
	assertEditToken(registration, token);
	assertEditable(registration);
	const context = await stageContext(registration.stageId);
	assertPeriodOpen(context);

	const [updated] = await db
		.update(tournamentRegistrations)
		.set({ status: "submitted", submittedAt: new Date() })
		.where(eq(tournamentRegistrations.id, id))
		.returning();
	return updated;
}

/** El organizador valida, rechaza o pide correcciones. */
export async function reviewRegistration(
	id: string,
	reviewerId: string,
	action: ReviewAction,
	note?: string | null,
) {
	const registration = await findRegistration(id);
	const transition = REVIEW_TRANSITIONS[action];
	if (!transition.from.includes(registration.status)) {
		throw DomainError.conflict(
			`La inscripción en estado '${registration.status}' no admite '${action}'.`,
		);
	}
	if ((action === "reject" || action === "request_changes") && !note?.trim()) {
		throw DomainError.badRequest("La nota es obligatoria para esta acción.");
	}

	if (action === "validate") {
		const result = await db.transaction(async (tx) => {
			await tx
				.insert(stageTeamRegistrations)
				.values({
					stageId: registration.stageId,
					teamId: registration.teamId,
				})
				.onConflictDoNothing();
			const [updated] = await tx
				.update(tournamentRegistrations)
				.set({
					status: "validated",
					reviewedBy: reviewerId,
					reviewedAt: new Date(),
					reviewNote: note?.trim() || null,
				})
				.where(eq(tournamentRegistrations.id, id))
				.returning();
			return updated;
		});
		return result;
	}

	const [updated] = await db
		.update(tournamentRegistrations)
		.set({
			status: transition.to,
			reviewedBy: reviewerId,
			reviewedAt: new Date(),
			reviewNote: note?.trim() || null,
		})
		.where(eq(tournamentRegistrations.id, id))
		.returning();
	return updated;
}

/** Cola de revisión de una edición (organizador). */
export async function listRegistrationsByEdition(editionId: string) {
	const [items, totalRows] = await Promise.all([
		db
			.select({
				registration: tournamentRegistrations,
				team: { id: teams.id, name: teams.name, clubId: teams.clubId },
			})
			.from(tournamentRegistrations)
			.innerJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
			.where(eq(tournamentRegistrations.editionId, editionId))
			.orderBy(asc(tournamentRegistrations.createdAt)),
		db
			.select({ count: count() })
			.from(tournamentRegistrations)
			.where(eq(tournamentRegistrations.editionId, editionId)),
	]);
	return { items, total: totalRows[0]?.count ?? 0 };
}
