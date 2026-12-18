import { Button, Input, Label, LogIn, toast } from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { AuthShell } from "../../components/AuthShell";
import { useAuth } from "../../lib/auth";

export const Route = createFileRoute("/auth/login")({
	head: () => ({
		meta: [{ title: "Iniciar sesión — Sports Platform" }],
	}),
	component: LoginPage,
});

function LoginPage() {
	const { login, isAuthenticated } = useAuth();
	const navigate = useNavigate();
	const [email, setEmail] = React.useState("");
	const [password, setPassword] = React.useState("");
	const [pending, setPending] = React.useState(false);
	// Tras un login fresco el aterrizaje lo decide onSubmit (según rol); el
	// efecto solo redirige a quien ya llegaba autenticado a esta página.
	const freshLogin = React.useRef(false);

	React.useEffect(() => {
		if (isAuthenticated && !freshLogin.current) navigate({ to: "/" });
	}, [isAuthenticated, navigate]);

	async function onSubmit(e: React.SyntheticEvent) {
		e.preventDefault();
		setPending(true);
		try {
			freshLogin.current = true;
			const user = await login(email, password);
			toast.success("Sesión iniciada");
			// Sin rol de admin el aterrizaje es la home: un espectador no
			// tiene nada que hacer en /admin.
			const admin =
				user.role === "admin" ||
				user.role === "organizer" ||
				user.role === "super_admin";
			navigate({ to: admin ? "/admin" : "/" });
		} catch (err: unknown) {
			toast.error(
				"No se pudo iniciar sesión",
				err instanceof Error ? err.message : undefined,
			);
		} finally {
			setPending(false);
		}
	}

	return (
		<AuthShell
			title="Iniciar sesión"
			description="Ingresá con el email y la contraseña de tu cuenta."
			footer={
				<p className="text-sm text-muted-foreground">
					¿No tenés cuenta?{" "}
					<Link to="/auth/register" className="font-medium text-foreground">
						Registrate
					</Link>
				</p>
			}
		>
			<form onSubmit={onSubmit} className="space-y-4">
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
						autoComplete="current-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						required
						placeholder="Tu contraseña"
					/>
				</div>
				<Button
					type="submit"
					icon={LogIn}
					disabled={pending}
					className="w-full"
				>
					{pending ? "Entrando…" : "Entrar"}
				</Button>
			</form>
		</AuthShell>
	);
}
