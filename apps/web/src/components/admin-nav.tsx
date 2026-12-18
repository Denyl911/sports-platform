import {
	Building2,
	Button,
	ChevronDown,
	ChevronRight,
	DECORATIVE,
	Dumbbell,
	ExternalLink,
	Gauge,
	ListOrdered,
	type LucideIcon,
	MapPin,
	Menu,
	Sheet,
	Swords,
	Table2,
	Trophy,
	UserCog,
	UserRound,
	Users,
} from "@sports/ui";
import { Link, useMatches, useRouterState } from "@tanstack/react-router";
import * as React from "react";
import { useAuth } from "../lib/auth";
import {
	ActiveStageSelect,
	ActiveTournamentSelect,
	useActiveTournament,
} from "./admin-tournament";

/**
 * Nav admin en una sola fuente: la sidebar (≥lg) y el sheet móvil (<lg)
 * renderizan de aquí y por eso no pueden desalinearse de nuevo.
 * `exact` solo en Dashboard — /admin es prefijo de todo lo demás.
 * El icono es el del vocabulario de dominio (packages/ui icon.ts), uno por
 * término, y viaja con el item para que las dos navs digan lo mismo.
 */
export interface AdminNavItem {
	to: string;
	label: string;
	icon: LucideIcon;
	exact?: boolean;
	/** Sección de la etapa a la que lleva el link, para marcar la activa. */
	tab?: string;
	search?: Record<string, unknown>;
}

export interface AdminNavGroup {
	title: string;
	items: AdminNavItem[];
}

/** La nav depende del torneo activo y, dentro, de la etapa activa. */
function buildAdminNav(
	activeTournamentId: string,
	stage?: { id: string; editionId: string } | null,
): AdminNavGroup[] {
	const groups: AdminNavGroup[] = [
		{
			title: "Panel",
			items: [
				{ to: "/admin", label: "Dashboard", icon: Gauge, exact: true },
				{ to: "/admin/tournaments", label: "Torneos", icon: Trophy },
			],
		},
	];

	if (activeTournamentId) {
		groups.push({
			title: "Torneo",
			items: [
				{
					to: `/admin/tournaments/${activeTournamentId}`,
					label: "Ficha",
					icon: Trophy,
				},
				{ to: "/admin/teams", label: "Equipos", icon: Users },
				{ to: "/admin/players", label: "Jugadores", icon: UserRound },
				{ to: "/admin/venues", label: "Sedes", icon: MapPin },
				{ to: "/admin/clubs", label: "Clubes", icon: Building2 },
			],
		});
	}

	if (activeTournamentId && stage) {
		const base = `/admin/stages/${stage.id}`;
		const search = {
			editionId: stage.editionId,
			tournamentId: activeTournamentId,
		};
		groups.push({
			title: "Etapa",
			items: [
				{
					to: base,
					label: "Inscripciones",
					icon: Users,
					tab: "teams",
					search: { ...search, tab: "teams" },
				},
				{
					to: base,
					label: "Grupos",
					icon: Table2,
					tab: "groups",
					search: { ...search, tab: "groups" },
				},
				{
					to: base,
					label: "Posiciones",
					icon: ListOrdered,
					tab: "standings",
					search: { ...search, tab: "standings" },
				},
				{
					to: base,
					label: "Avance",
					icon: Trophy,
					tab: "advance",
					search: { ...search, tab: "advance" },
				},
				{
					to: base,
					label: "Fixture",
					icon: Swords,
					tab: "fixture",
					search: { ...search, tab: "fixture" },
				},
			],
		});
	}

	groups.push({
		title: "Global",
		items: [
			{ to: "/admin/sports", label: "Deportes", icon: Dumbbell },
			{ to: "/admin/users", label: "Usuarios", icon: UserCog },
		],
	});
	return groups;
}

const sidebarActive = "bg-accent font-medium text-foreground";
const sidebarIdle =
	"rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground";

const ADMIN_ONLY = new Set(["/admin/users", "/admin/venues", "/admin/sports"]);
const ORGANIZER_ONLY = new Set([
	"/admin/clubs",
	"/admin/teams",
	"/admin/players",
]);

/** Qué ve cada rol en el panel; el API es la última palabra, esto evita ofrecer un 403. */
function canSeeItem(
	to: string,
	canAdmin: boolean,
	canOrganize: boolean,
): boolean {
	if (ADMIN_ONLY.has(to)) return canAdmin;
	if (ORGANIZER_ONLY.has(to)) return canOrganize;
	return true;
}

const COLLAPSE_KEY = "admin.nav.collapsed";

/** Los grupos que están plegados hoy; el estado vive en localStorage. */
function readCollapsed(): string[] {
	try {
		const raw = window.localStorage.getItem(COLLAPSE_KEY);
		if (!raw) return [];
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed)
			? parsed.filter((t) => typeof t === "string")
			: [];
	} catch {
		return [];
	}
}

function useAdminNavGroups() {
	const { hasRole } = useAuth();
	const canAdmin = hasRole("admin", "super_admin");
	const canOrganize = canAdmin || hasRole("organizer");
	const { activeTournamentId, activeStage } = useActiveTournament();
	const groups = buildAdminNav(activeTournamentId, activeStage).map(
		(group) => ({
			...group,
			items: group.items.filter((item) =>
				canSeeItem(item.to, canAdmin, canOrganize),
			),
		}),
	);
	return groups.filter((group) => group.items.length > 0);
}

function useActivePath(): string {
	const matches = useMatches();
	// El pathname del match llega con barra final ("/admin/venues/"): sin
	// normalizar, el `to` del nav nunca coincide.
	return (matches.at(-1)?.pathname ?? "").replace(/\/+$/, "");
}

/** Tab pedida en la URL de la etapa activa (para marcar su link). */
function useActiveStageTab(): string {
	const search = useRouterState({
		select: (state) => state.location.searchStr ?? "",
	});
	return new URLSearchParams(search).get("tab") ?? "";
}

function isActiveItem(item: AdminNavItem, pathname: string): boolean {
	return item.exact
		? pathname === item.to
		: pathname === item.to || pathname.startsWith(`${item.to}/`);
}

export function AdminSidebar() {
	const [collapsed, setCollapsed] = React.useState<string[]>([]);
	const groups = useAdminNavGroups();
	const pathname = useActivePath();
	const currentTab = useActiveStageTab();

	React.useEffect(() => {
		setCollapsed(readCollapsed());
	}, []);

	const toggle = (title: string) => {
		setCollapsed((prev) => {
			const isCollapsed = prev.includes(title);
			const next = isCollapsed
				? prev.filter((t) => t !== title)
				: [...prev, title];
			try {
				window.localStorage.setItem(COLLAPSE_KEY, JSON.stringify(next));
			} catch {
				// Sin almacenamiento la sidebar sigue funcionando en la sesión.
			}
			return next;
		});
	};

	return (
		<nav className="flex flex-col gap-1 text-sm">
			{groups.map((group) => {
				const userCollapsed = collapsed.includes(group.title);
				// Un grupo con la sección activa reabre: el usuario no debe
				// buscar dónde está parado.
				const hasActive = group.items.some((item) =>
					isActiveItem(item, pathname),
				);
				const isOpen = !userCollapsed || hasActive;
				return (
					<div key={group.title}>
						<button
							type="button"
							onClick={() => toggle(group.title)}
							aria-expanded={!userCollapsed}
							className="flex w-full items-center justify-between gap-2 rounded-md px-3 pt-4 pb-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
						>
							{group.title}
							{userCollapsed ? (
								<ChevronRight {...DECORATIVE} className="size-3.5" />
							) : (
								<ChevronDown {...DECORATIVE} className="size-3.5" />
							)}
						</button>
						{isOpen && (
							<div className="flex flex-col gap-0.5">
								{group.items.map((item) => {
									const itemActive = item.tab
										? pathname === item.to && currentTab === item.tab
										: isActiveItem(item, pathname);
									return (
										<Link
											key={`${item.to}-${item.tab ?? ""}`}
											to={item.to}
											search={item.search}
											className={`${sidebarIdle} ${
												itemActive ? sidebarActive : ""
											} flex items-center gap-2 whitespace-nowrap`}
										>
											<item.icon {...DECORATIVE} className="size-4 shrink-0" />
											{item.label}
										</Link>
									);
								})}
							</div>
						)}
					</div>
				);
			})}
		</nav>
	);
}

export function AdminMobileNav() {
	const [open, setOpen] = React.useState(false);
	const groups = useAdminNavGroups();
	const pathname = useActivePath();
	const currentTab = useActiveStageTab();

	// Elegir torneo/etapa en el sheet navega: al cambiar la ruta, se cierra.
	// biome-ignore lint/correctness/useExhaustiveDependencies: se cierra al navegar
	React.useEffect(() => {
		setOpen(false);
	}, [pathname]);

	return (
		<div className="mb-5 lg:hidden">
			<Button
				variant="outline"
				size="sm"
				icon={Menu}
				onClick={() => setOpen(true)}
			>
				Navegación
			</Button>
			<Sheet
				open={open}
				onClose={() => setOpen(false)}
				title="Navegación"
				side="left"
			>
				<div className="space-y-2">
					<ActiveTournamentSelect className="w-full" />
					<ActiveStageSelect className="w-full" />
				</div>
				<nav className="mt-4 flex flex-col gap-4">
					{groups.map((group) => (
						<div key={group.title}>
							<div className="px-3 pb-2 text-xs font-medium text-muted-foreground">
								{group.title}
							</div>
							<div className="flex flex-col gap-0.5">
								{group.items.map((item) => {
									const itemActive = item.tab
										? pathname === item.to && currentTab === item.tab
										: isActiveItem(item, pathname);
									return (
										<Link
											key={`${item.to}-${item.tab ?? ""}`}
											to={item.to}
											search={item.search}
											onClick={() => setOpen(false)}
											className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium no-underline transition-colors ${
												itemActive
													? "bg-accent text-foreground"
													: "text-muted-foreground hover:bg-accent hover:text-foreground"
											}`}
										>
											<item.icon {...DECORATIVE} className="size-4 shrink-0" />
											{item.label}
										</Link>
									);
								})}
							</div>
						</div>
					))}
				</nav>
				<Link
					to="/"
					onClick={() => setOpen(false)}
					className="mt-4 flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
				>
					<ExternalLink {...DECORATIVE} className="size-4" />
					Ver sitio
				</Link>
			</Sheet>
		</div>
	);
}
