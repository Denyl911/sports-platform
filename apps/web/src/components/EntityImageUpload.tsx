import { uploadToPresignedUrl } from "@sports/api-client";
import { usePresignedUpload } from "@sports/api-client/hooks";
import { DECORATIVE, LoaderCircle, Plus } from "@sports/ui";
import * as React from "react";
import { api } from "../lib/api";

export interface UploadedImage {
	mediaId: string;
	previewUrl: string;
}

/**
 * Input de imagen para equipos/jugadores: presigna con la sesión del admin,
 * sube a S3 y entrega el `mediaId`; quien lo usa decide cuándo asociarlo
 * (al crear la entidad o en su ficha).
 */
export function EntityImageUpload({
	label,
	value,
	onChange,
	alt,
}: {
	label: string;
	value?: string | null;
	onChange: (image: UploadedImage) => void | Promise<void>;
	alt?: string;
}) {
	const presign = usePresignedUpload(api);
	const [busy, setBusy] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);

	const onFile = async (file: File | undefined) => {
		if (!file) return;
		setBusy(true);
		setError(null);
		try {
			const presigned = await presign.mutateAsync({
				fileName: file.name,
				mimeType: file.type || "image/jpeg",
				mediaType: "image",
				fileSize: file.size,
			});
			await uploadToPresignedUrl(presigned.uploadUrl, file);
			await onChange({
				mediaId: presigned.mediaId,
				previewUrl: URL.createObjectURL(file),
			});
		} catch {
			setError("No se pudo subir la imagen.");
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="flex items-center gap-3">
			{value ? (
				<img
					src={value}
					alt={alt ?? label}
					className="size-14 rounded-xl border border-border object-cover"
				/>
			) : (
				<span className="grid size-14 place-items-center rounded-xl border border-dashed border-border text-muted-foreground">
					<Plus {...DECORATIVE} className="size-5" />
				</span>
			)}
			<div>
				<label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent">
					{busy ? (
						<LoaderCircle {...DECORATIVE} className="size-4 animate-spin" />
					) : null}
					{busy ? "Subiendo…" : value ? "Cambiar" : label}
					<input
						type="file"
						accept="image/*"
						className="hidden"
						disabled={busy}
						onChange={(event) => {
							void onFile(event.target.files?.[0]);
							event.target.value = "";
						}}
					/>
				</label>
				{error && (
					<p className="m-0 mt-1 text-xs text-destructive" role="alert">
						{error}
					</p>
				)}
			</div>
		</div>
	);
}
