import { Button, Input, Label, Select, toast, UserPlus } from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { useAuth } from "../../lib/auth";

export const Route = createFileRoute("/auth/register")({
	head: () => ({
		meta: [{ title: "Crear cuenta — Sports Platform" }],
	}),
	component: RegisterPage,
});

function RegisterPage() {
	const { register, isAuthenticated } = useAuth();
	const navigate = useNavigate();
	const [email, setEmail] = React.useState("");
	const [password, setPassword] = React.useState("");
	const [fullName, setFullName] = React.useState("");
	const [role, setRole] = React.useState<"viewer_staff" | "organizer">(
		"viewer_staff",
	);
	const [pending, setPending] = React.useState(false);

	React.useEffect(() => {
		if (isAuthenticated) navigate({ to: "/" });
	}, [isAuthenticated, navigate]);

	async function onSubmit(e: React.SyntheticEvent) {
		e.preventDefault();
		setPending(true);
		try {
			await register({ email, password, fullName, role });
			// register ya hace auto-login
			toast.success("Cuenta creada");
			navigate({ to: "/" });
		} catch (err: unknown) {
			toast.error(
				"No se pudo crear la cuenta",
				err instanceof Error ? err.message : undefined,
			);
		} finally {
			setPending(false);
		}
	}

	return (
		<div className="flex min-h-[calc(100dvh-9rem)] items-center justify-center px-4 py-12">
			<form
				onSubmit={onSubmit}
				className="w-full max-w-sm space-y-4 rounded-lg border border-border bg-card p-6 shadow-sm"
			>
				<h1 className="text-2xl font-semibold tracking-tight text-foreground">
					Crear cuenta
				</h1>
				<p className="text-sm text-muted-foreground">
					Creá tu cuenta para organizar torneos o seguir los que te interesan.
				</p>
				<div className="space-y-2">
					<Label htmlFor="fullName">Nombre completo</Label>
					<Input
						id="fullName"
						name="fullName"
						autoComplete="name"
						value={fullName}
						onChange={(e) => setFullName(e.target.value)}
						required
						placeholder="Juan Pérez"
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor="email">Email</Label>
					<Input
						id="email"
						type="email"
						name="email"
						autoComplete="email"
						spellCheck={false}
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						required
						placeholder="you@example.com"
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor="password">Contraseña</Label>
					<Input
						id="password"
						type="password"
						name="password"
						autoComplete="new-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						required
						placeholder="Min 8 caracteres"
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor="role">¿Qué querés hacer?</Label>
					<Select
						id="role"
						value={role}
						onChange={(e) =>
							setRole(e.target.value as "viewer_staff" | "organizer")
						}
					>
						<option value="viewer_staff">Seguir torneos</option>
						<option value="organizer">Organizar torneos</option>
					</Select>
				</div>
				<Button
					type="submit"
					icon={UserPlus}
					disabled={pending}
					className="w-full"
				>
					{pending ? "Registrando…" : "Crear cuenta"}
				</Button>
				<p className="text-center text-sm text-muted-foreground">
					¿Ya tenés cuenta?{" "}
					<Link to="/auth/login" className="font-medium text-foreground">
						Iniciá sesión
					</Link>
				</p>
			</form>
		</div>
	);
}
