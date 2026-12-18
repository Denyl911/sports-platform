import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "@sports/db";
import {
	clubs,
	entityMedia,
	mediaAssets,
	players,
	stageInvitationTokens,
	stageTeamRegistrations,
	teams,
	tournamentEditions,
	tournamentRegistrationPlayers,
	tournamentRegistrations,
	tournamentRosters,
	tournamentStages,
	tournaments,
} from "@sports/db/tables";
import type {
	RegisterWithInvitation,
	RegistrationDetail,
	RegistrationPlayerCreate,
} from "@sports/schemas";
import { and, asc, count, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { DomainError } from "./errors";
import { createPresignedUploadUrl, mediaPublicUrl } from "./media.service";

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

		// Reclamo atómico del uso: el chequeo de findInvitation es de afuera y
		// dos altas simultáneas lo pasarían juntas. Si el reclamo no toca fila,
		// la transacción entera (incluido el equipo nuevo) se revierte.
		const [claimed] = await tx
			.update(stageInvitationTokens)
			.set({ usesCount: sql`${stageInvitationTokens.usesCount} + 1` })
			.where(
				and(
					eq(stageInvitationTokens.id, invitation.id),
					eq(stageInvitationTokens.isActive, true),
					gt(stageInvitationTokens.expiresAt, new Date()),
					or(
						isNull(stageInvitationTokens.maxUses),
						lt(stageInvitationTokens.usesCount, stageInvitationTokens.maxUses),
					),
				),
			)
			.returning({ id: stageInvitationTokens.id });
		if (!claimed) {
			throw DomainError.forbidden("La invitación ya no está disponible.");
		}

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
	const playerRows = await db
		.select({
			player: tournamentRegistrationPlayers,
			photoKey: mediaAssets.key,
		})
		.from(tournamentRegistrationPlayers)
		.leftJoin(
			mediaAssets,
			eq(tournamentRegistrationPlayers.photoMediaId, mediaAssets.id),
		)
		.where(eq(tournamentRegistrationPlayers.registrationId, id))
		.orderBy(
			asc(tournamentRegistrationPlayers.lastName),
			asc(tournamentRegistrationPlayers.firstName),
		);

	return {
		registration,
		players: playerRows.map(({ player, photoKey }) => ({
			...player,
			photoUrl: photoKey ? mediaPublicUrl(photoKey) : undefined,
		})),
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
			await materializePlayers(tx, registration);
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

async function assertCaptainCanEdit(registration: RegistrationRow) {
	assertEditable(registration);
	const context = await stageContext(registration.stageId);
	assertPeriodOpen(context);
	return context;
}

/** El capitán agrega un jugador mientras la inscripción sea editable. */
export async function addRegistrationPlayer(
	id: string,
	token: string,
	data: RegistrationPlayerCreate,
) {
	const registration = await findRegistration(id);
	assertEditToken(registration, token);
	await assertCaptainCanEdit(registration);

	const [created] = await db
		.insert(tournamentRegistrationPlayers)
		.values({
			registrationId: id,
			firstName: data.firstName.trim(),
			lastName: data.lastName.trim(),
			birthDate: data.birthDate ?? null,
			idCardNumber: data.idCardNumber ?? null,
			jerseyNumber: data.jerseyNumber ?? null,
			position: data.position ?? null,
			isCaptain: data.isCaptain ?? false,
			photoMediaId: data.photoMediaId ?? null,
		})
		.returning();
	return created;
}

async function assertPhotoBelongsToRegistration(
	photoMediaId: string | null | undefined,
	registrationId: string,
) {
	if (!photoMediaId) return;
	const [asset] = await db
		.select({ id: mediaAssets.id })
		.from(mediaAssets)
		.where(
			and(
				eq(mediaAssets.id, photoMediaId),
				eq(mediaAssets.registrationId, registrationId),
			),
		)
		.limit(1);
	if (!asset)
		throw DomainError.badRequest("La foto no es de esta inscripción.");
}

/** El capitán corrige un jugador. */
export async function updateRegistrationPlayer(
	id: string,
	playerRowId: string,
	token: string,
	data: Partial<RegistrationPlayerCreate>,
) {
	const registration = await findRegistration(id);
	assertEditToken(registration, token);
	await assertCaptainCanEdit(registration);

	const [current] = await db
		.select()
		.from(tournamentRegistrationPlayers)
		.where(
			and(
				eq(tournamentRegistrationPlayers.id, playerRowId),
				eq(tournamentRegistrationPlayers.registrationId, id),
			),
		)
		.limit(1);
	if (!current) throw DomainError.notFound("Player not found in registration");
	await assertPhotoBelongsToRegistration(data.photoMediaId, id);

	const [updated] = await db
		.update(tournamentRegistrationPlayers)
		.set({
			...(data.firstName !== undefined
				? { firstName: data.firstName.trim() }
				: {}),
			...(data.lastName !== undefined
				? { lastName: data.lastName.trim() }
				: {}),
			...(data.birthDate !== undefined ? { birthDate: data.birthDate } : {}),
			...(data.idCardNumber !== undefined
				? { idCardNumber: data.idCardNumber }
				: {}),
			...(data.jerseyNumber !== undefined
				? { jerseyNumber: data.jerseyNumber }
				: {}),
			...(data.position !== undefined ? { position: data.position } : {}),
			...(data.isCaptain !== undefined ? { isCaptain: data.isCaptain } : {}),
			...(data.photoMediaId !== undefined
				? { photoMediaId: data.photoMediaId }
				: {}),
		})
		.where(eq(tournamentRegistrationPlayers.id, playerRowId))
		.returning();

	// Si ya fue materializado en una validación anterior, se refleja.
	if (current.playerId) {
		await db
			.update(players)
			.set({
				firstName: updated.firstName,
				lastName: updated.lastName,
				birthDate: updated.birthDate,
				idCardNumber: updated.idCardNumber,
			})
			.where(eq(players.id, current.playerId));
	}
	if (current.rosterId) {
		await db
			.update(tournamentRosters)
			.set({
				jerseyNumber: updated.jerseyNumber,
				position: updated.position,
				isCaptain: updated.isCaptain,
			})
			.where(eq(tournamentRosters.id, current.rosterId));
	}
	return updated;
}

/** El capitán quita un jugador; la fila materializada sale del plantel. */
export async function deleteRegistrationPlayer(
	id: string,
	playerRowId: string,
	token: string,
) {
	const registration = await findRegistration(id);
	assertEditToken(registration, token);
	await assertCaptainCanEdit(registration);

	const [current] = await db
		.select()
		.from(tournamentRegistrationPlayers)
		.where(
			and(
				eq(tournamentRegistrationPlayers.id, playerRowId),
				eq(tournamentRegistrationPlayers.registrationId, id),
			),
		)
		.limit(1);
	if (!current) throw DomainError.notFound("Player not found in registration");

	if (current.rosterId) {
		await db
			.delete(tournamentRosters)
			.where(eq(tournamentRosters.id, current.rosterId));
	}
	await db
		.delete(tournamentRegistrationPlayers)
		.where(eq(tournamentRegistrationPlayers.id, playerRowId));
	return { success: true as const };
}

/** URL prefirmada autorizada por el token de edición; el asset queda ligado. */
export async function createRegistrationMediaUpload(
	id: string,
	token: string,
	data: {
		fileName: string;
		mimeType: string;
		mediaType: "image" | "video";
		fileSize: number;
	},
) {
	const registration = await findRegistration(id);
	assertEditToken(registration, token);
	await assertCaptainCanEdit(registration);
	return createPresignedUploadUrl(data, null, id);
}

/** Materializa los jugadores de la inscripción al validar. */
async function materializePlayers(
	tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
	registration: RegistrationRow,
) {
	const rows = await tx
		.select()
		.from(tournamentRegistrationPlayers)
		.where(eq(tournamentRegistrationPlayers.registrationId, registration.id));

	for (const row of rows) {
		let playerId = row.playerId;
		if (playerId) {
			await tx
				.update(players)
				.set({
					firstName: row.firstName,
					lastName: row.lastName,
					birthDate: row.birthDate,
					idCardNumber: row.idCardNumber,
				})
				.where(eq(players.id, playerId));
		} else {
			const [created] = await tx
				.insert(players)
				.values({
					tournamentId: registration.tournamentId,
					firstName: row.firstName,
					lastName: row.lastName,
					birthDate: row.birthDate,
					idCardNumber: row.idCardNumber,
				})
				.returning({ id: players.id });
			playerId = created.id;
		}

		let rosterId = row.rosterId;
		if (rosterId) {
			await tx
				.update(tournamentRosters)
				.set({
					jerseyNumber: row.jerseyNumber,
					position: row.position,
					isCaptain: row.isCaptain,
				})
				.where(eq(tournamentRosters.id, rosterId));
		} else {
			const [existing] = await tx
				.select({ id: tournamentRosters.id })
				.from(tournamentRosters)
				.where(
					and(
						eq(tournamentRosters.editionId, registration.editionId),
						eq(tournamentRosters.teamId, registration.teamId),
						eq(tournamentRosters.playerId, playerId),
					),
				)
				.limit(1);
			if (existing) {
				rosterId = existing.id;
				await tx
					.update(tournamentRosters)
					.set({
						jerseyNumber: row.jerseyNumber,
						position: row.position,
						isCaptain: row.isCaptain,
					})
					.where(eq(tournamentRosters.id, rosterId));
			} else {
				const [created] = await tx
					.insert(tournamentRosters)
					.values({
						editionId: registration.editionId,
						teamId: registration.teamId,
						playerId,
						jerseyNumber: row.jerseyNumber,
						position: row.position,
						isCaptain: row.isCaptain,
					})
					.returning({ id: tournamentRosters.id });
				rosterId = created.id;
			}
		}

		await tx
			.update(tournamentRegistrationPlayers)
			.set({ playerId, rosterId })
			.where(eq(tournamentRegistrationPlayers.id, row.id));

		if (row.photoMediaId) {
			const [attached] = await tx
				.select({ id: entityMedia.id })
				.from(entityMedia)
				.where(
					and(
						eq(entityMedia.entityType, "player"),
						eq(entityMedia.entityId, playerId),
						eq(entityMedia.mediaId, row.photoMediaId),
					),
				)
				.limit(1);
			if (!attached) {
				await tx.insert(entityMedia).values({
					entityType: "player",
					entityId: playerId,
					mediaId: row.photoMediaId,
					isFeatured: true,
				});
			}
		}
	}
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
