import { queryKeys, unwrap } from "@sports/api-client";
import {
	ChevronDown,
	CircleUserRound,
	cn,
	DECORATIVE,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
	Dumbbell,
	Gauge,
	Heart,
	House,
	Info,
	Layers,
	LogIn,
	LogOut,
	type LucideIcon,
	Medal,
	Menu,
	Sheet,
	Sparkles,
	Swords,
	Trophy,
	UserPlus,
} from "@sports/ui";
import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import * as React from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useFavorite } from "../lib/favorites";
import { GLOBAL_ROLE_LABELS } from "../lib/roles";
import ThemeToggle from "./ThemeToggle";

interface NavItem {
	to: string;
	label: string;
	icon: LucideIcon;
	/** Ancla dentro de la landing SaaS. */
	hash?: string;
}

type AdminRole = "admin" | "organizer" | "super_admin";

const ADMIN_ROLES: AdminRole[] = ["admin", "organizer", "super_admin"];

/**
 * Nav pública: producto y precios son anclas de la landing; torneos y
 * partidos son el producto real en sus propias rutas.
 */
const PRIMARY_NAV: NavItem[] = [
	{ to: "/", label: "Producto", icon: Sparkles, hash: "producto" },
	{ to: "/", label: "Precios", icon: Medal, hash: "precios" },
	{ to: "/tournaments", label: "Torneos", icon: Trophy },
	{ to: "/matches", label: "Partidos", icon: Swords },
];

/** El catálogo restante y About viven debajo de “Más” y en el menú móvil. */
const SECONDARY_NAV: NavItem[] = [
	{ to: "/sports", label: "Deportes", icon: Dumbbell },
	{ to: "/about", label: "Acerca de", icon: Info },
];

function pathOf(to: string): string {
	return to.split("?")[0] ?? to;
}

function isActive(
	pathname: string,
	hash: string,
	to: string,
	itemHash?: string,
) {
	const path = pathOf(to);
	if (itemHash) {
		// La landing sin ancla se lee como “Producto”: es su primera sección.
		return (
			pathname === "/" &&
			(hash === `#${itemHash}` || (itemHash === "producto" && !hash))
		);
	}
	if (path === "/") return pathname === "/" && !hash;
	return pathname === path || pathname.startsWith(`${path}/`);
}

function initials(name: string | undefined) {
	if (!name) return "?";
	return name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}

function NavPill({
	to,
	label,
	active,
	search,
	hash,
}: {
	to: string;
	label: string;
	active: boolean;
	search?: Record<string, unknown>;
	hash?: string;
}) {
	return (
		<Link
			to={to}
			hash={hash}
			search={search}
			className={cn(
				"relative inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors",
				active
					? "text-foreground"
					: "text-muted-foreground hover:text-foreground",
			)}
		>
			{active && <span className="absolute inset-0 rounded-full bg-accent" />}
			<span className="relative z-10">{label}</span>
		</Link>
	);
}

function MoreMenu({ pathname }: { pathname: string }) {
	const active = SECONDARY_NAV.some((item) =>
		isActive(pathname, "", item.to, item.hash),
	);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				className={cn(
					"h-10 rounded-full px-3.5 text-sm font-semibold",
					active ? "text-foreground" : "text-muted-foreground",
				)}
			>
				Más
				<ChevronDown {...DECORATIVE} className="size-3.5" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="center">
				{SECONDARY_NAV.map((item) => (
					<DropdownMenuItem key={item.to} render={<Link to={item.to} />}>
						<item.icon {...DECORATIVE} className="size-4 shrink-0" />
						{item.label}
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export default function Header() {
	const { user, isAuthenticated, logout, hasRole } = useAuth();
	const [menuOpen, setMenuOpen] = React.useState(false);
	const [scrolled, setScrolled] = React.useState(false);
	const favorite = useFavorite();
	const pathname = useRouterState({
		select: (state) => state.location.pathname,
	});
	const hash = useRouterState({
		select: (state) => state.location.hash ?? "",
	});
	const searchStr = useRouterState({
		select: (state) => state.location.searchStr ?? "",
	});

	// Dentro de un torneo, el header deja de vender el SaaS y pasa a ser el del
	// micrositio: nombre del torneo + sus secciones. El id viaja en la URL de las
	// páginas encadenadas (search param o /tournaments/:id); en /t/:slug el
	// torneo se resuelve por su slug.
	const tournamentIdFromUrl =
		new URLSearchParams(searchStr).get("tournamentId") ?? undefined;
	const tournamentIdFromPath = /^\/tournaments\/([^/]+)/.exec(pathname)?.[1];
	const tournamentId = tournamentIdFromUrl ?? tournamentIdFromPath;
	const slugFromPath = /^\/t\/([^/]+)/.exec(pathname)?.[1];
	const competitionPath =
		Boolean(slugFromPath) ||
		Boolean(tournamentId) ||
		pathname.startsWith("/editions/") ||
		pathname.startsWith("/stages/") ||
		pathname.startsWith("/standings/");

	const { data: contextTournamentData } = useQuery({
		queryKey: slugFromPath
			? queryKeys.tournaments.list({ slug: slugFromPath })
			: queryKeys.tournaments.detail(tournamentId ?? ""),
		queryFn: () =>
			slugFromPath
				? unwrap(api.tournaments.get({ query: { slug: slugFromPath } }))
				: unwrap(api.tournaments({ tournamentId: tournamentId ?? "" }).get()),
		enabled: competitionPath && Boolean(slugFromPath || tournamentId),
		staleTime: 5 * 60_000,
	});
	// El nombre sale de una query: el servidor la resuelve y el primer render
	// del cliente no, así que se muestra recién al montar para que la
	// hidratación coincida. El link se arma con la URL, sin esperar datos.
	const [mounted, setMounted] = React.useState(false);
	React.useEffect(() => setMounted(true), []);
	const contextTournament = !mounted
		? null
		: ((slugFromPath
				? (
						contextTournamentData as
							| { items?: Array<{ id: string; name: string; slug: string }> }
							| undefined
					)?.items?.[0]
				: (contextTournamentData as
						| { id: string; name: string; slug: string }
						| undefined)) ?? null);

	const competitionHubTo = slugFromPath
		? `/t/${slugFromPath}`
		: tournamentId
			? `/tournaments/${tournamentId}`
			: "/tournaments";
	// En /t/:slug el id no está en la URL: sale de la query del torneo ya
	// resuelta, para que "Partidos" no pierda el contexto de la competencia.
	const contextTournamentId = contextTournament?.id ?? tournamentId;
	const competitionMatchesTo = contextTournamentId
		? `/matches?tournamentId=${contextTournamentId}`
		: "/matches";
	const navItems: NavItem[] = competitionPath
		? [
				{ to: competitionHubTo, label: "Torneo", icon: Trophy },
				{ to: competitionMatchesTo, label: "Partidos", icon: Swords },
			]
		: PRIMARY_NAV;

	React.useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 8);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	return (
		<header className="sticky top-0 z-50 px-3 pb-2 pt-3 sm:px-5 sm:pt-4">
			<nav
				aria-label="Principal"
				className={cn(
					"mx-auto flex w-full max-w-[1360px] items-center gap-1.5 rounded-full border px-2 py-1.5 pl-2.5 transition-[background-color,border-color,box-shadow] duration-300",
					scrolled
						? "border-border/80 bg-card/90 shadow-lg"
						: "border-border/50 bg-card/65 shadow-sm",
					"backdrop-blur-xl",
				)}
			>
				<Link
					to="/"
					className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full pr-2 no-underline"
					aria-label="Sports Platform — inicio"
				>
					<span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
						<Trophy {...DECORATIVE} className="size-4" />
					</span>
					{!competitionPath && (
						<span className="hidden text-sm font-semibold tracking-tight text-foreground sm:block">
							Sports Platform
						</span>
					)}
				</Link>
				{competitionPath && (
					<>
						<span aria-hidden className="text-muted-foreground/40">
							/
						</span>
						<Link
							to={competitionHubTo}
							className="inline-flex h-10 min-w-0 items-center rounded-full px-2 text-sm font-bold text-foreground no-underline transition-colors hover:bg-accent"
						>
							<span className="max-w-40 truncate sm:max-w-56">
								{contextTournament?.name ?? "Competición"}
							</span>
						</Link>
					</>
				)}

				<div className="mx-auto hidden items-center gap-0.5 md:flex">
					{navItems.map((item) => (
						<NavPill
							key={`${item.to}-${item.hash ?? ""}`}
							to={item.to}
							hash={item.hash}
							label={item.label}
							active={isActive(pathname, hash, item.to, item.hash)}
						/>
					))}
					{!competitionPath && <MoreMenu pathname={pathname} />}
					{!competitionPath && favorite && (
						<NavPill
							to={favorite.slug ? `/t/${favorite.slug}` : "/matches"}
							search={favorite.slug ? undefined : { tournamentId: favorite.id }}
							label="Mi torneo"
							active={isActive(
								pathname,
								hash,
								favorite.slug ? `/t/${favorite.slug}` : "/matches",
							)}
						/>
					)}
				</div>

				<div className="ml-auto flex items-center gap-1.5">
					{isAdmin(hasRole) && (
						<Link
							to="/admin"
							title="Panel de administración"
							className="hidden h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground md:inline-flex"
						>
							<Gauge {...DECORATIVE} className="size-4" />
							<span className="hidden lg:inline">Admin</span>
						</Link>
					)}
					<ThemeToggle />

					{isAuthenticated ? (
						<DropdownMenu>
							<DropdownMenuTrigger className="h-9 gap-1.5 rounded-full border border-border/70 bg-card pr-2.5 pl-1.5 hover:bg-accent">
								<span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
									{initials(user?.fullName)}
								</span>
								<ChevronDown
									{...DECORATIVE}
									className="size-3.5 text-muted-foreground"
								/>
								<span className="sr-only">Cuenta</span>
							</DropdownMenuTrigger>
							<DropdownMenuContent>
								<DropdownMenuLabel className="truncate">
									{user?.fullName}
									{user ? ` · ${GLOBAL_ROLE_LABELS[user.role]}` : ""}
								</DropdownMenuLabel>
								<DropdownMenuSeparator />
								<DropdownMenuItem render={<Link to="/profile" />}>
									<CircleUserRound {...DECORATIVE} className="size-4" />
									Mi cuenta
								</DropdownMenuItem>
								{isAdmin(hasRole) && (
									<DropdownMenuItem render={<Link to="/admin" />}>
										<Gauge {...DECORATIVE} className="size-4" />
										Panel admin
									</DropdownMenuItem>
								)}
								<DropdownMenuSeparator />
								<DropdownMenuItem onClick={logout}>
									<LogOut {...DECORATIVE} className="size-4" />
									Salir
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					) : competitionPath ? (
						<Link
							to="/auth/login"
							className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
						>
							<LogIn {...DECORATIVE} className="size-4" />
							Entrar
						</Link>
					) : (
						<>
							<Link
								to="/auth/login"
								className="hidden h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground sm:inline-flex"
							>
								<LogIn {...DECORATIVE} className="size-4" />
								Entrar
							</Link>
							<Link
								to="/auth/register"
								className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground no-underline transition-colors hover:bg-primary/90"
							>
								<UserPlus {...DECORATIVE} className="size-4" />
								<span className="hidden sm:inline">Crear cuenta</span>
								<span className="sm:hidden">Cuenta</span>
							</Link>
						</>
					)}

					<button
						type="button"
						aria-label="Abrir menú"
						aria-expanded={menuOpen}
						onClick={() => setMenuOpen(true)}
						className="inline-flex size-9 items-center justify-center rounded-full border border-border/70 bg-card text-foreground transition-colors hover:bg-accent md:hidden"
					>
						<Menu {...DECORATIVE} className="size-4" />
					</button>
				</div>
			</nav>

			<Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Menú">
				{competitionPath ? (
					<>
						<SheetSection title="Competencia">
							<SheetLink
								to={competitionHubTo}
								label="Torneo"
								icon={Trophy}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to={competitionMatchesTo}
								label="Partidos"
								icon={Swords}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to="/tournaments"
								label="Todos los torneos"
								icon={Layers}
								onNavigate={() => setMenuOpen(false)}
							/>
						</SheetSection>
						<SheetSection title="Sitio">
							<SheetLink
								to="/"
								label="Inicio del sitio"
								icon={House}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to="/about"
								label="Acerca de"
								icon={Info}
								onNavigate={() => setMenuOpen(false)}
							/>
						</SheetSection>
					</>
				) : (
					<>
						<SheetSection title="Producto">
							<SheetLink
								to="/"
								label="Inicio"
								icon={House}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to="/"
								hash="producto"
								label="Producto"
								icon={Sparkles}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to="/"
								hash="precios"
								label="Precios"
								icon={Medal}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to="/about"
								label="Acerca de"
								icon={Info}
								onNavigate={() => setMenuOpen(false)}
							/>
						</SheetSection>
						<SheetSection title="Competencia">
							<SheetLink
								to="/tournaments"
								label="Torneos"
								icon={Trophy}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to="/matches"
								label="Partidos"
								icon={Swords}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to="/sports"
								label="Deportes"
								icon={Dumbbell}
								onNavigate={() => setMenuOpen(false)}
							/>
							{favorite && (
								<SheetLink
									to={favorite.slug ? `/t/${favorite.slug}` : "/matches"}
									search={
										favorite.slug ? undefined : { tournamentId: favorite.id }
									}
									label={`Mi torneo · ${favorite.name}`}
									icon={Heart}
									onNavigate={() => setMenuOpen(false)}
								/>
							)}
						</SheetSection>
					</>
				)}
				<SheetSection title="Cuenta">
					{isAdmin(hasRole) && (
						<SheetLink
							to="/admin"
							label="Panel admin"
							icon={Gauge}
							onNavigate={() => setMenuOpen(false)}
						/>
					)}
					{isAuthenticated ? (
						<>
							<SheetLink
								to="/profile"
								label={user?.fullName ?? "Mi cuenta"}
								icon={CircleUserRound}
								onNavigate={() => setMenuOpen(false)}
							/>
							<button
								type="button"
								onClick={() => {
									setMenuOpen(false);
									logout();
								}}
								className="flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							>
								<LogOut {...DECORATIVE} className="size-4 shrink-0" />
								Salir
							</button>
						</>
					) : (
						<>
							<SheetLink
								to="/auth/login"
								label="Iniciar sesión"
								icon={LogIn}
								onNavigate={() => setMenuOpen(false)}
							/>
							<SheetLink
								to="/auth/register"
								label="Crear cuenta"
								icon={UserPlus}
								onNavigate={() => setMenuOpen(false)}
							/>
						</>
					)}
				</SheetSection>
			</Sheet>
		</header>
	);
}

function isAdmin(hasRole: (...roles: AdminRole[]) => boolean) {
	return hasRole(...ADMIN_ROLES);
}

function SheetSection({
	title,
	children,
}: {
	title: string;
	children: React.ReactNode;
}) {
	return (
		<div className="mb-5">
			<div className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">
				{title}
			</div>
			{children}
		</div>
	);
}
function SheetLink({
	to,
	hash,
	search,
	label,
	icon: Icon,
	onNavigate,
}: {
	to: string;
	hash?: string;
	search?: Record<string, unknown>;
	label: string;
	icon?: LucideIcon;
	onNavigate: () => void;
}) {
	return (
		<Link
			to={to}
			hash={hash}
			search={search}
			onClick={onNavigate}
			className="flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
			activeProps={{
				className:
					"flex items-center gap-2.5 rounded-md px-3 py-2.5 bg-accent text-sm font-medium text-foreground no-underline",
			}}
		>
			{Icon && <Icon {...DECORATIVE} className="size-4 shrink-0" />}
			{label}
		</Link>
	);
}
