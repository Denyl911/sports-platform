import { getApiErrorMessage } from "@sports/api-client";
import { useChangePassword } from "@sports/api-client/hooks";
import {
	Badge,
	Button,
	Card,
	CircleUserRound,
	DECORATIVE,
	Field,
	Input,
	Save,
	Skeleton,
	toast,
} from "@sports/ui";
import { Navigate } from "@tanstack/react-router";
import * as React from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { GLOBAL_ROLE_LABELS } from "../lib/roles";

/**
 * Mi cuenta: identidad, rol y cambio de contraseña. La comparte el sitio
 * público (/profile, para cualquier autenticado) y el panel (/admin/profile,
 * con sidebar), así que no hay dos versiones de la misma pantalla.
 */
export function ProfileView() {
	const { user, isAuthenticated, isLoading } = useAuth();

	if (isLoading) return <Skeleton className="h-40 rounded-xl" />;
	if (!isAuthenticated || !user) return <Navigate to="/auth/login" />;

	return (
		<div className="max-w-2xl space-y-6">
			<h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight sm:text-3xl">
				<CircleUserRound
					{...DECORATIVE}
					className="size-5 text-muted-foreground"
				/>
				Mi cuenta
			</h1>
			<Card className="p-4">
				<div className="font-medium">{user.fullName}</div>
				<div className="mt-1 text-sm text-muted-foreground">{user.email}</div>
				<div className="mt-2">
					<Badge variant="secondary">{GLOBAL_ROLE_LABELS[user.role]}</Badge>
				</div>
			</Card>
			<ChangePasswordForm />
		</div>
	);
}

function ChangePasswordForm() {
	const changePassword = useChangePassword(api);
	const [currentPassword, setCurrentPassword] = React.useState("");
	const [newPassword, setNewPassword] = React.useState("");
	const [confirm, setConfirm] = React.useState("");
	const [errors, setErrors] = React.useState<Record<string, string | null>>({});

	const onSubmit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		setErrors({});
		if (newPassword !== confirm) {
			setErrors({
				confirm: "La nueva contraseña y su confirmación no coinciden.",
			});
			return;
		}
		if (newPassword.length < 8) {
			setErrors({
				newPassword: "La nueva contraseña debe tener al menos 8 caracteres.",
			});
			return;
		}
		try {
			await changePassword.mutateAsync({ currentPassword, newPassword });
			setCurrentPassword("");
			setNewPassword("");
			setConfirm("");
			toast.success("Contraseña actualizada");
		} catch (err) {
			const message = getApiErrorMessage(err);
			setErrors({ currentPassword: message });
			toast.error("No se pudo cambiar la contraseña", message);
		}
	};

	return (
		<Card className="p-4">
			<h3 className="text-base font-medium">Cambiar contraseña</h3>
			<form onSubmit={onSubmit} className="mt-3 space-y-3">
				<Field
					label="Contraseña actual"
					htmlFor="profile-current-password"
					error={errors.currentPassword}
				>
					<Input
						id="profile-current-password"
						type="password"
						value={currentPassword}
						onChange={(e) => setCurrentPassword(e.target.value)}
						required
						autoComplete="current-password"
					/>
				</Field>
				<Field
					label="Nueva contraseña"
					htmlFor="profile-new-password"
					error={errors.newPassword}
				>
					<Input
						id="profile-new-password"
						type="password"
						value={newPassword}
						onChange={(e) => setNewPassword(e.target.value)}
						required
						minLength={8}
						autoComplete="new-password"
					/>
				</Field>
				<Field
					label="Confirmar nueva contraseña"
					htmlFor="profile-confirm-password"
					error={errors.confirm}
				>
					<Input
						id="profile-confirm-password"
						type="password"
						value={confirm}
						onChange={(e) => setConfirm(e.target.value)}
						required
						autoComplete="new-password"
					/>
				</Field>
				<Button type="submit" icon={Save} disabled={changePassword.isPending}>
					Guardar
				</Button>
			</form>
		</Card>
	);
}
