import { Link } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";

interface FooterLink {
	to: string;
	label: string;
	hash?: string;
}

/**
 * Pie del sitio SaaS: producto, competencia y cuenta. Sin iconos (regla del
 * barril de iconos) y sin links a páginas que no existen todavía.
 */
export default function SiteFooter() {
	const { isAuthenticated, hasRole } = useAuth();
	const canAdmin = hasRole("admin", "organizer", "super_admin");
	const accountLinks: FooterLink[] = isAuthenticated
		? [
				...(canAdmin
					? [{ to: "/admin", label: "Panel de administración" }]
					: []),
				{ to: "/profile", label: "Mi cuenta" },
			]
		: [
				{ to: "/auth/register", label: "Crear cuenta" },
				{ to: "/auth/login", label: "Ingresar" },
			];

	return (
		<footer className="mt-auto border-t border-border/60 bg-card/40">
			<div className="page-wrap mx-auto grid gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))]">
				<div>
					<Link
						to="/"
						className="text-sm font-bold tracking-tight text-foreground no-underline"
					>
						Sports Platform
					</Link>
					<p className="mt-2 max-w-xs text-sm text-muted-foreground">
						Organizá y seguí torneos multideporte: fixture, llaves,
						inscripciones y marcador en vivo.
					</p>
				</div>
				<FooterColumn
					title="Producto"
					links={[
						{ to: "/", label: "Inicio" },
						{ to: "/", label: "Funciones", hash: "producto" },
						{ to: "/", label: "Precios", hash: "precios" },
						{ to: "/about", label: "Acerca de" },
					]}
				/>
				<FooterColumn
					title="Competencia"
					links={[
						{ to: "/tournaments", label: "Torneos" },
						{ to: "/matches", label: "Partidos" },
						{ to: "/sports", label: "Deportes" },
					]}
				/>
				<FooterColumn title="Cuenta" links={accountLinks} />
			</div>
			<div className="border-t border-border/60 px-4 py-4 text-center text-xs text-muted-foreground">
				© 2026 Sports Platform · Hecho para clubes, ligas y organizadores.
			</div>
		</footer>
	);
}

function FooterColumn({
	title,
	links,
}: {
	title: string;
	links: FooterLink[];
}) {
	return (
		<div>
			<p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
				{title}
			</p>
			<ul className="m-0 mt-2 list-none space-y-1.5 p-0">
				{links.map((link) => (
					<li key={`${link.to}-${link.hash ?? ""}`}>
						<Link
							to={link.to}
							hash={link.hash}
							className="text-sm text-muted-foreground no-underline transition-colors hover:text-foreground"
						>
							{link.label}
						</Link>
					</li>
				))}
			</ul>
		</div>
	);
}
