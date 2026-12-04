import {
	Building2,
	ChevronDown,
	ChevronRight,
	DECORATIVE,
	Dumbbell,
	Gauge,
	type LucideIcon,
	MapPin,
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
import { useActiveTournament } from "./admin-tournament";

/**
 * Nav admin en una sola fuente: la sidebar (≥sm) y las pills (<sm)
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
	/** Pestaña de la etapa a la que lleva el link, para marcar la activa. */
	tab?: string;
	search?: Record<string, unknown>;
}

export interface AdminNavGroup {
	title: string;
	items: AdminNavItem[];
}

/** La nav depende del torneo activo: catálogo dentro del torneo, global aparte. */
function buildAdminNav(
	activeTournamentId: string,
	stage?: { id: string; editionId: string } | null,
): AdminNavGroup[] {
	const groups: AdminNavGroup[] = [
		{
			title: "Competencia",
			items: [
				{ to: "/admin", label: "Dashboard", icon: Gauge, exact: true },
				{ to: "/admin/tournaments", label: "Torneos", icon: Trophy },
			],
		},
	];

	if (activeTournamentId) {
		groups.push({
			title: "Torneo activo",
			items: [
				{
					to: `/admin/tournaments/${activeTournamentId}`,
					label: "Ficha del torneo",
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
			title: "Etapa activa",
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
					label: "Avance",
					icon: Trophy,
					tab: "advance",
					search: { ...search, tab: "advance" },
				},
				{
					to: base,
					label: "Fixture y resultados",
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

const sidebarActive = "bg-accent font-semibold text-foreground";
const sidebarIdle =
	"rounded-xl px-3 py-2 text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground";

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

export function AdminSidebar() {
	const [collapsed, setCollapsed] = React.useState<string[]>([]);
	const matches = useMatches();
	const { hasRole } = useAuth();
	const canAdmin = hasRole("admin", "super_admin");
	const canOrganize = canAdmin || hasRole("organizer");
	const { activeTournamentId, activeStage } = useActiveTournament();
	const groups = buildAdminNav(activeTournamentId, activeStage);
	const searchStr = useRouterState({
		select: (state) => state.location.searchStr ?? "",
	});
	const currentTab =
		new URLSearchParams(searchStr).get("tab") ?? (activeStage ? "teams" : "");
	// El pathname del match llega con barra final ("/admin/venues/"): sin
	// normalizar, el `to` del nav nunca coincide y el grupo de la sección
	// activa no se reabre.
	const pathname = (matches.at(-1)?.pathname ?? "").replace(/\/+$/, "");
	const isActiveItem = (item: AdminNavItem) =>
		item.exact
			? pathname === item.to
			: pathname === item.to || pathname.startsWith(`${item.to}/`);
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
				const items = group.items.filter((item) =>
					canSeeItem(item.to, canAdmin, canOrganize),
				);
				if (items.length === 0) return null;
				const userCollapsed = collapsed.includes(group.title);
				// Un grupo con la sección activa reabre: el usuario no debe
				// buscar dónde está parado.
				const hasActive = items.some(isActiveItem);
				const isOpen = !userCollapsed || hasActive;
				return (
					<div key={group.title}>
						<button
							type="button"
							onClick={() => toggle(group.title)}
							aria-expanded={!userCollapsed}
							className="flex w-full items-center justify-between gap-2 rounded-lg px-3 pt-3 pb-1.5 text-[10px] font-bold tracking-widest text-muted-foreground uppercase transition-colors hover:text-foreground"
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
								{items.map((item, index) => {
									const itemActive = item.tab
										? pathname === item.to && currentTab === item.tab
										: isActiveItem(item);
									return (
										<Link
											key={`${item.to}-${item.tab ?? index}`}
											to={item.to}
											search={item.search}
											className={`${sidebarIdle} ${itemActive ? sidebarActive : ""} flex items-center gap-2 whitespace-nowrap`}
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

const pillActive = "border-border bg-accent text-foreground";

export function AdminMobileNav() {
	const { hasRole } = useAuth();
	const canAdmin = hasRole("admin", "super_admin");
	const canOrganize = canAdmin || hasRole("organizer");
	const { activeTournamentId, activeStage } = useActiveTournament();
	const groups = buildAdminNav(activeTournamentId, activeStage);
	return (
		<nav className="-mx-1 mb-5 flex snap-x gap-1.5 overflow-x-auto pb-1 text-xs sm:hidden">
			{groups.map((group) =>
				group.items
					.filter((item) => canSeeItem(item.to, canAdmin, canOrganize))
					.map((item) => (
						<Link
							key={`${item.to}-${item.tab ?? ""}`}
							to={item.to}
							search={item.search}
							className="inline-flex shrink-0 snap-start items-center gap-1.5 rounded-full border border-border/60 bg-card px-3 py-1.5 text-muted-foreground no-underline"
							activeProps={{
								className: `inline-flex shrink-0 snap-start items-center gap-1.5 rounded-full border px-3 py-1.5 no-underline ${pillActive}`,
							}}
						>
							<item.icon {...DECORATIVE} className="size-3.5" />
							{item.label}
						</Link>
					)),
			)}
		</nav>
	);
}
