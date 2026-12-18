import { db } from "@sports/db";
import { entityMedia, mediaAssets } from "@sports/db/tables";
import type {
	AttachMediaToEntity,
	MediaAssetResponse,
	PresignedUrlRequest,
} from "@sports/schemas";
import { S3Client } from "bun";
import { and, asc, eq, sql } from "drizzle-orm";
import { DomainError } from "./errors";

// ==========================================
// Configuración S3 (RustFS en Podman para dev)
// ==========================================

const S3_ENDPOINT = process.env.S3_ENDPOINT ?? "http://localhost:9000";
const S3_REGION = process.env.S3_REGION ?? "us-east-1";
const S3_BUCKET = process.env.S3_BUCKET ?? "sports-platform-dev";

const S3_PUBLIC_URL =
	process.env.S3_PUBLIC_URL ?? `${S3_ENDPOINT}/${S3_BUCKET}`;
const PRESIGNED_URL_EXPIRY = 300; // 5 minutos

export function mediaPublicUrl(key: string): string {
	return `${S3_PUBLIC_URL}/${key}`;
}

// ==========================================
// Cliente S3 (bindings nativos de Bun)
// ==========================================

/**
 * Bun habla S3 sin SDK: firma las URLs en local (sin petición de red) y sube,
 * lee, lista y borra objetos contra cualquier servicio compatible. Las
 * credenciales salen de S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY (o de AWS_*);
 * aquí se aceptan además los nombres cortos del compose para dev.
 */
const s3AccessKeyId = process.env.S3_ACCESS_KEY_ID ?? process.env.S3_ACCESS_KEY;
const s3SecretAccessKey =
	process.env.S3_SECRET_ACCESS_KEY ?? process.env.S3_SECRET_KEY;
// En producción no hay credenciales de juguete: las del compose solo valen
// en desarrollo, y un deploy que las herede queda con el bucket conocido.
if (
	process.env.NODE_ENV === "production" &&
	(!s3AccessKeyId || !s3SecretAccessKey)
) {
	throw new Error(
		"S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY are required in production. Refusing to start with development credentials.",
	);
}

const s3 = new S3Client({
	accessKeyId: s3AccessKeyId ?? "minioadmin",
	secretAccessKey: s3SecretAccessKey ?? "minioadmin",
	endpoint: S3_ENDPOINT,
	region: S3_REGION,
	bucket: S3_BUCKET,
});

// ==========================================
// Claves y URLs
// ==========================================

function generateMediaKey(fileName: string, mediaType: string): string {
	// La extensión viene del nombre del archivo: se filtra a alfanuméricos para
	// que el nombre del cliente no elija el sufijo de la clave (ni rutas).
	const rawExt = fileName.split(".").pop() ?? "";
	const ext = rawExt
		.toLowerCase()
		.replace(/[^a-z0-9]/g, "")
		.slice(0, 5);
	const timestamp = Date.now();
	const random = crypto.randomUUID();
	return `${mediaType}s/${timestamp}-${random}${ext ? `.${ext}` : ""}`;
}

// ==========================================
// Servicio de media
// ==========================================

export async function createPresignedUploadUrl(
	data: PresignedUrlRequest,
	userId: string | null,
	registrationId?: string,
) {
	// El mime declarado debe corresponder al tipo de media que se registra.
	if (data.mediaType === "image" && !data.mimeType.startsWith("image/")) {
		throw DomainError.badRequest(
			"El tipo de archivo no corresponde a una imagen.",
		);
	}
	if (data.mediaType === "video" && !data.mimeType.startsWith("video/")) {
		throw DomainError.badRequest(
			"El tipo de archivo no corresponde a un video.",
		);
	}
	// shortcut: tamaño y mime reales del objeto no se verifican tras la subida
	// (el cliente los declara); verificar con un HEAD a S3 al adjuntar lo cierra.
	const key = generateMediaKey(data.fileName, data.mediaType);
	const uploadUrl = s3.presign(key, {
		method: "PUT",
		expiresIn: PRESIGNED_URL_EXPIRY,
	});
	const publicUrl = `${S3_PUBLIC_URL}/${key}`;

	// Registrar el asset en la DB
	const mediaTypeValue = data.mediaType;
	const [asset] = await db
		.insert(mediaAssets)
		.values({
			key,
			originalName: data.fileName,
			mimeType: data.mimeType,
			sizeBytes: data.fileSize,
			mediaType: sql`${mediaTypeValue}`,
			uploadedBy: userId,
			registrationId: registrationId ?? null,
		})
		.returning({ id: mediaAssets.id });

	return {
		mediaId: asset.id,
		uploadUrl,
		mediaKey: key,
		publicUrl,
		expiresIn: PRESIGNED_URL_EXPIRY,
	} as const;
}

export async function getMediaAsset(id: string): Promise<MediaAssetResponse> {
	const [asset] = await db
		.select()
		.from(mediaAssets)
		.where(eq(mediaAssets.id, id))
		.limit(1);

	if (!asset) throw DomainError.notFound(`Media asset '${id}' not found`);

	return {
		id: asset.id,
		key: asset.key,
		originalName: asset.originalName,
		mimeType: asset.mimeType,
		sizeBytes: asset.sizeBytes,
		mediaType: asset.mediaType as "image" | "video",
		publicUrl: `${S3_PUBLIC_URL}/${asset.key}`,
		createdAt: asset.createdAt.toISOString(),
	};
}

export async function attachMediaToEntity(data: AttachMediaToEntity) {
	// Verificar que el asset existe
	const [asset] = await db
		.select({ id: mediaAssets.id })
		.from(mediaAssets)
		.where(eq(mediaAssets.id, data.mediaId))
		.limit(1);
	if (!asset)
		throw DomainError.notFound(`Media asset '${data.mediaId}' not found`);

	const [created] = await db
		.insert(entityMedia)
		.values({
			entityType: data.entityType,
			entityId: data.entityId,
			mediaId: data.mediaId,
			isFeatured: data.isFeatured ?? false,
			displayOrder: data.displayOrder ?? 0,
		})
		.returning();

	return created;
}

export async function listEntityMedia(entityType: string, entityId: string) {
	const items = await db
		.select({
			id: entityMedia.id,
			entityType: entityMedia.entityType,
			entityId: entityMedia.entityId,
			isFeatured: entityMedia.isFeatured,
			displayOrder: entityMedia.displayOrder,
			media: {
				id: mediaAssets.id,
				key: mediaAssets.key,
				originalName: mediaAssets.originalName,
				mimeType: mediaAssets.mimeType,
				sizeBytes: mediaAssets.sizeBytes,
				mediaType: sql`${mediaAssets.mediaType}`.as("media_type"),
				publicUrl: sql`${S3_PUBLIC_URL}/${mediaAssets.key}`.as("public_url"),
				createdAt: sql`${mediaAssets.createdAt}`.as("created_at"),
			},
		})
		.from(entityMedia)
		.innerJoin(mediaAssets, eq(entityMedia.mediaId, mediaAssets.id))
		.where(
			and(
				eq(entityMedia.entityType, entityType),
				eq(entityMedia.entityId, entityId),
			),
		)
		.orderBy(asc(entityMedia.displayOrder), asc(entityMedia.createdAt));

	return items;
}

export async function removeMediaFromEntity(id: string) {
	const [existing] = await db
		.select({ id: entityMedia.id })
		.from(entityMedia)
		.where(eq(entityMedia.id, id))
		.limit(1);
	if (!existing) throw DomainError.notFound(`Entity media '${id}' not found`);

	await db.delete(entityMedia).where(eq(entityMedia.id, id));
	return { success: true };
}

export async function updateEntityMedia(
	id: string,
	data: { isFeatured?: boolean; displayOrder?: number },
) {
	const [existing] = await db
		.select({ id: entityMedia.id })
		.from(entityMedia)
		.where(eq(entityMedia.id, id))
		.limit(1);
	if (!existing) throw DomainError.notFound(`Entity media '${id}' not found`);

	const [updated] = await db
		.update(entityMedia)
		.set(data)
		.where(eq(entityMedia.id, id))
		.returning();

	return updated;
}
