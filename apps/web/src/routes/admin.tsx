import { DECORATIVE, ExternalLink, Gauge, Trophy } from "@sports/ui";
import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { AdminAccountCard, AdminAccountMenu } from "../components/AdminAccount";
import { AdminMobileNav, AdminSidebar } from "../components/admin-nav";
import {
	ActiveStageSelect,
	ActiveTournamentSelect,
	AdminTournamentProvider,
} from "../components/admin-tournament";
import { RoleGuard } from "../components/RoleGuard";
import ThemeToggle from "../components/ThemeToggle";

export const Route = createFileRoute("/admin")({
	head: () => ({
		meta: [{ title: "Admin — Sports Platform" }],
	}),
	component: AdminLayout,
});

/**
 * Shell del admin: sidebar propia a viewport completo y contenido fluido.
 * Este árbol no pasa por el layout público, así que aquí no existen el
 * header flotante, el footer ni la cinta de marcadores.
 */
function AdminLayout() {
	return (
		<RoleGuard
			roles={["admin", "organizer", "super_admin", "referee", "statistician"]}
		>
			<AdminTournamentProvider>
				<div className="flex min-h-dvh bg-background">
					<aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border/60 bg-card/40 px-3 py-4 lg:flex">
						<Link
							to="/admin"
							className="mb-4 flex items-center gap-2.5 rounded-lg px-2 py-1.5 no-underline"
						>
							<span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
								<Trophy {...DECORATIVE} className="size-4" />
							</span>
							<span className="min-w-0">
								<span className="block truncate text-sm font-semibold tracking-tight text-foreground">
									Panel
								</span>
								<span className="block truncate text-xs text-muted-foreground">
									Sports Platform
								</span>
							</span>
						</Link>
						<div className="mb-3 space-y-2 px-1">
							<ActiveTournamentSelect className="w-full" />
							<ActiveStageSelect className="w-full" />
						</div>
						<div className="min-h-0 flex-1 overflow-y-auto pr-1">
							<AdminSidebar />
						</div>
						<div className="mt-3 border-t border-border/60 pt-3">
							<Link
								to="/"
								className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
							>
								<ExternalLink {...DECORATIVE} className="size-4" />
								Ver sitio
							</Link>
							<AdminAccountCard />
						</div>
					</aside>

					<div className="flex min-w-0 flex-1 flex-col">
						<header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/85 px-4 backdrop-blur-md sm:px-6">
							<Link
								to="/admin"
								className="flex items-center gap-2 no-underline lg:hidden"
								aria-label="Panel de administración"
							>
								<span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
									<Gauge {...DECORATIVE} className="size-4" />
								</span>
								<span className="text-sm font-semibold tracking-tight text-foreground">
									Panel
								</span>
							</Link>
							<ActiveTournamentSelect className="max-w-40 lg:hidden" />
							<ActiveStageSelect className="max-w-40 lg:hidden" />
							<p className="hidden text-sm font-semibold text-muted-foreground lg:block">
								Administración
							</p>
							<div className="ml-auto flex items-center gap-1.5">
								<div className="lg:hidden">
									<AdminAccountMenu />
								</div>
								<Link
									to="/"
									className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
								>
									<span className="hidden sm:inline">Ver sitio</span>
									<ExternalLink {...DECORATIVE} className="size-4" />
								</Link>
								<ThemeToggle />
							</div>
						</header>

						<main
							id="main"
							className="flex-1 scroll-mt-24 px-4 py-6 sm:px-6 lg:px-8"
						>
							<AdminMobileNav />
							<Outlet />
						</main>
					</div>
				</div>
			</AdminTournamentProvider>
		</RoleGuard>
	);
}
