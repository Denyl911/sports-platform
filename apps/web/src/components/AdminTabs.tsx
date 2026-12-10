import { cn, type LucideIcon } from "@sports/ui";

export interface AdminTabItem<T extends string> {
	id: T;
	label: string;
	icon?: LucideIcon;
	count?: number;
}

/**
 * Tabs de una sección del admin, en el mismo idioma visual que las de la
 * etapa. El estado activo viaja en la URL (lo resuelve cada página), así que
 * un deep-link abre la sección pedida sin perder el contexto.
 */
export function AdminTabs<T extends string>({
	tabs,
	value,
	onChange,
	ariaLabel = "Secciones",
	className,
}: {
	tabs: ReadonlyArray<AdminTabItem<T>>;
	value: T;
	onChange: (tab: T) => void;
	ariaLabel?: string;
	className?: string;
}) {
	return (
		<div
			role="tablist"
			aria-label={ariaLabel}
			className={cn("-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1", className)}
		>
			{tabs.map((tab) => {
				const Icon = tab.icon;
				const active = tab.id === value;
				return (
					<button
						key={tab.id}
						type="button"
						role="tab"
						aria-selected={active}
						onClick={() => onChange(tab.id)}
						className={cn(
							"inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors",
							active
								? "border-primary/40 bg-primary/10 text-foreground"
								: "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
						)}
					>
						{Icon && <Icon className="size-4" aria-hidden />}
						{tab.label}
						{tab.count != null && (
							<span className="rounded-full bg-background/70 px-1.5 text-[11px] font-bold tabular-nums">
								{tab.count}
							</span>
						)}
					</button>
				);
			})}
		</div>
	);
}
