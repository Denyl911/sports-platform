import {
	ChevronDown,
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

/** Bloque de cuenta del sidebar del admin (desktop). */
export function AdminAccountCard() {
	const { user, logout } = useAuth();
	if (!user) return null;

	return (
		<div className="mt-3 border-t border-border/60 pt-3">
			<div className="flex items-center gap-2 px-2 pb-2">
				<span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
					{initials(user.fullName)}
				</span>
				<span className="min-w-0">
					<span className="block truncate text-sm font-semibold text-foreground">
						{user.fullName}
					</span>
					<span className="block truncate text-xs text-muted-foreground">
						{GLOBAL_ROLE_LABELS[user.role]}
					</span>
				</span>
			</div>
			<Link
				to="/profile"
				className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
			>
				<CircleUserRound {...DECORATIVE} className="size-4" />
				Mi perfil
			</Link>
			<button
				type="button"
				onClick={logout}
				className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
			>
				<LogOut {...DECORATIVE} className="size-4" />
				Cerrar sesión
			</button>
		</div>
	);
}

/** Menú de cuenta del topbar del admin (móvil). */
export function AdminAccountMenu() {
	const { user, logout } = useAuth();
	if (!user) return null;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label="Cuenta"
				className="h-9 gap-1.5 rounded-full border border-border/70 bg-card pr-2 pl-1.5 hover:bg-accent"
			>
				<span className="grid size-6 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
					{initials(user.fullName)}
				</span>
				<ChevronDown
					{...DECORATIVE}
					className="size-3.5 text-muted-foreground"
				/>
			</DropdownMenuTrigger>
			<DropdownMenuContent>
				<DropdownMenuLabel className="truncate">
					{user.fullName}
					{user ? ` · ${GLOBAL_ROLE_LABELS[user.role]}` : ""}
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem render={<Link to="/profile" />}>
					<CircleUserRound {...DECORATIVE} className="size-4" />
					Mi perfil
				</DropdownMenuItem>
				<DropdownMenuItem onClick={logout}>
					<LogOut {...DECORATIVE} className="size-4" />
					Cerrar sesión
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
