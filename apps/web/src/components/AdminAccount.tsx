import {
	ChevronDown,
	ChevronUp,
	CircleUserRound,
	DECORATIVE,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
	LogOut,
} from "@sports/ui";
import { Link } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { GLOBAL_ROLE_LABELS } from "../lib/roles";

function initials(name: string | undefined) {
	if (!name) return "?";
	return name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}

/** Lo que hay dentro del menú de cuenta, igual en sidebar y en topbar. */
function AccountMenuItems() {
	const { user, logout } = useAuth();
	if (!user) return null;
	return (
		<>
			<DropdownMenuLabel className="truncate">
				{user.fullName} · {GLOBAL_ROLE_LABELS[user.role]}
			</DropdownMenuLabel>
			<DropdownMenuSeparator />
			<DropdownMenuItem render={<Link to="/admin/profile" />}>
				<CircleUserRound {...DECORATIVE} className="size-4" />
				Mi perfil
			</DropdownMenuItem>
			<DropdownMenuItem onClick={logout}>
				<LogOut {...DECORATIVE} className="size-4" />
				Cerrar sesión
			</DropdownMenuItem>
		</>
	);
}

/**
 * Cuenta del sidebar del admin (desktop): una sola fila que abre el menú,
 * como el NavUser de los blocks de shadcn. Perfil y salida dejan de ocupar
 * dos filas fijas del pie.
 */
export function AdminAccountCard() {
	const { user } = useAuth();
	if (!user) return null;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger className="mt-1 flex w-full items-center gap-2 rounded-md p-2 text-left hover:bg-accent">
				<span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
					{initials(user.fullName)}
				</span>
				<span className="min-w-0 flex-1">
					<span className="block truncate text-sm font-medium text-foreground">
						{user.fullName}
					</span>
					<span className="block truncate text-xs text-muted-foreground">
						{GLOBAL_ROLE_LABELS[user.role]}
					</span>
				</span>
				<ChevronUp
					{...DECORATIVE}
					className="size-4 shrink-0 text-muted-foreground"
				/>
			</DropdownMenuTrigger>
			<DropdownMenuContent side="top" align="start" className="w-56">
				<AccountMenuItems />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** Menú de cuenta del topbar del admin (móvil). */
export function AdminAccountMenu() {
	const { user } = useAuth();
	if (!user) return null;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label="Cuenta"
				className="h-9 gap-1.5 rounded-md border border-border/70 bg-card pr-2 pl-1.5 hover:bg-accent"
			>
				<span className="grid size-6 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
					{initials(user.fullName)}
				</span>
				<ChevronDown
					{...DECORATIVE}
					className="size-3.5 text-muted-foreground"
				/>
			</DropdownMenuTrigger>
			<DropdownMenuContent>
				<AccountMenuItems />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
