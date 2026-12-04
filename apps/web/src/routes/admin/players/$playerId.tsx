import { getApiErrorMessage, queryKeys, unwrap } from "@sports/api-client";
import {
	useAttachMedia,
	useEntityMedia,
	useUpdatePlayer,
} from "@sports/api-client/hooks";
import {
	Button,
	Card,
	CardHeader,
	CardTitle,
	Input,
	Label,
	Save,
	Skeleton,
	toast,
} from "@sports/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as React from "react";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { EntityImageUpload } from "../../../components/EntityImageUpload";
import { api } from "../../../lib/api";

export const Route = createFileRoute("/admin/players/$playerId")({
	component: AdminPlayerDetailPage,
});

function AdminPlayerDetailPage() {
	const { playerId } = Route.useParams();
	const { data, isPending } = useQuery({
		queryKey: queryKeys.players.detail(playerId),
		queryFn: () => unwrap(api.players({ id: playerId }).get()),
	});
	const player = data as
		| {
				id: string;
				firstName: string;
				lastName: string;
				idCardNumber?: string | null;
				birthDate?: string | null;
		  }
		| undefined;
	const update = useUpdatePlayer(api);
	const attach = useAttachMedia(api);
	const mediaQc = useQueryClient();
	const { data: mediaData } = useEntityMedia(api, "player", playerId);
	const [photoPreview, setPhotoPreview] = React.useState<string | null>(null);
	const featuredPhoto =
		(
			mediaData as
				| {
						items: Array<{
							isFeatured: boolean;
							media: { publicUrl: string };
						}>;
				  }
				| undefined
		)?.items.find((item) => item.isFeatured)?.media.publicUrl ??
		(
			mediaData as
				| { items: Array<{ media: { publicUrl: string } }> }
				| undefined
		)?.items[0]?.media.publicUrl;
	const [firstName, setFirstName] = React.useState("");
	const [lastName, setLastName] = React.useState("");
	const [idCardNumber, setIdCardNumber] = React.useState("");
	React.useEffect(() => {
		if (player) {
			setFirstName(player.firstName);
			setLastName(player.lastName);
			setIdCardNumber(player.idCardNumber ?? "");
		}
	}, [player]);
	if (isPending)
		return (
			<div className="space-y-6">
				<Skeleton className="h-48 rounded-xl" />
			</div>
		);
	if (!player) return <Skeleton className="h-64 rounded-xl" />;
	const onUpdate = async (e: React.FormEvent) => {
		e.preventDefault();
		try {
			await update.mutateAsync({
				id: playerId,
				body: {
					firstName,
					lastName,
					idCardNumber: idCardNumber || null,
				},
			});
			toast.success("Cambios guardados");
		} catch (err) {
			toast.error("No se pudo guardar el jugador", getApiErrorMessage(err));
		}
	};
	return (
		<div className="space-y-6">
			<AdminBreadcrumbs
				pieces={[
					{ label: "Admin", to: "/admin" },
					{ label: "Jugadores", to: "/admin/players" },
					{ label: `${player.firstName} ${player.lastName}` },
				]}
			/>
			<Card className="p-4">
				<CardHeader className="p-0 pb-2">
					<CardTitle>Editar jugador</CardTitle>
				</CardHeader>
				<div className="mb-4">
					<EntityImageUpload
						label="Foto"
						value={photoPreview ?? featuredPhoto}
						alt={`Foto de ${player.firstName} ${player.lastName}`}
						onChange={async (image) => {
							await attach.mutateAsync({
								entityType: "player",
								entityId: playerId,
								mediaId: image.mediaId,
								isFeatured: true,
							});
							setPhotoPreview(image.previewUrl);
							void mediaQc.invalidateQueries({
								queryKey: ["entity-media", "player", playerId],
							});
						}}
					/>
				</div>
				<form onSubmit={onUpdate} className="space-y-3">
					<div>
						<Label>Nombre</Label>
						<Input
							value={firstName}
							onChange={(e) => setFirstName(e.target.value)}
							required
						/>
					</div>
					<div>
						<Label>Apellido</Label>
						<Input
							value={lastName}
							onChange={(e) => setLastName(e.target.value)}
							required
						/>
					</div>
					<div>
						<Label>DNI</Label>
						<Input
							value={idCardNumber}
							onChange={(e) => setIdCardNumber(e.target.value)}
						/>
					</div>
					<Button type="submit" icon={Save} disabled={update.isPending}>
						Guardar
					</Button>
				</form>
			</Card>
		</div>
	);
}
