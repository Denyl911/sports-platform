import {
	Button,
	DECORATIVE,
	Info,
	Input,
	Label,
	LogIn,
	toast,
} from "@sports/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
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
		<div className="flex min-h-[calc(100dvh-9rem)] items-center justify-center px-4 py-12">
			<form
				onSubmit={onSubmit}
				className="w-full max-w-sm space-y-4 rounded-lg border border-border bg-card p-6 shadow-sm"
			>
				<h1 className="text-2xl font-semibold tracking-tight text-foreground">
					Iniciar sesión
				</h1>
				<p className="flex items-start gap-1.5 text-sm text-muted-foreground">
					<Info {...DECORATIVE} className="mt-0.5 size-4 shrink-0" />
					<span>Ingresá con el email y la contraseña de tu cuenta.</span>
				</p>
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
				<p className="text-center text-sm text-muted-foreground">
					¿No tenés cuenta?{" "}
					<Link to="/auth/register" className="font-medium text-foreground">
						Registrate
					</Link>
				</p>
			</form>
		</div>
	);
}
