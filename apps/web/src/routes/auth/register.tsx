import {
	Button,
	DECORATIVE,
	Info,
	Input,
	Label,
	Select,
	toast,
	UserPlus,
} from "@sports/ui";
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
		<div className="demo-center">
			<form
				onSubmit={onSubmit}
				className="demo-panel w-full max-w-md space-y-4"
			>
				<h1 className="demo-title text-2xl">Registro</h1>
				<p className="demo-muted flex items-start gap-1.5 text-sm">
					<Info {...DECORATIVE} className="mt-0.5 size-4 shrink-0" />
					<span>
						Crea tu cuenta. Solo <code>viewer_staff</code> /{" "}
						<code>organizer</code> vía <code>POST /auth/register</code>; el
						resto se normaliza a <code>viewer_staff</code>.
					</span>
				</p>
				<div className="space-y-2">
					<Label htmlFor="fullName">Nombre completo</Label>
					<Input
						id="fullName"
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
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						required
						placeholder="Min 8 caracteres"
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor="role">Rol inicial</Label>
					<Select
						id="role"
						value={role}
						onChange={(e) =>
							setRole(e.target.value as "viewer_staff" | "organizer")
						}
					>
						<option value="viewer_staff">viewer_staff</option>
						<option value="organizer">organizer</option>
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
					¿Ya tienes cuenta?{" "}
					<Link to="/auth/login" className="font-bold">
						Inicia sesión
					</Link>
				</p>
			</form>
		</div>
	);
}
