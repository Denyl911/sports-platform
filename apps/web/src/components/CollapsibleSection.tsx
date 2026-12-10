import { ChevronDown, cn, DECORATIVE } from "@sports/ui";
import * as React from "react";

/**
 * Sección de referencia que no compite con lo relevante: equipos, sedes,
 * plantel. El contenido puede ser una función del estado abierto para que
 * las consultas se disparen recién al abrir.
 */
export function CollapsibleSection({
	title,
	description,
	defaultOpen = false,
	className,
	children,
}: {
	title: string;
	description?: string;
	defaultOpen?: boolean;
	className?: string;
	children: React.ReactNode | ((open: boolean) => React.ReactNode);
}) {
	const [open, setOpen] = React.useState(defaultOpen);

	return (
		<details
			open={open}
			onToggle={(event) => setOpen(event.currentTarget.open)}
			className={cn(
				"group rounded-2xl border border-border bg-card",
				className,
			)}
		>
			<summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
				<span className="min-w-0">
					<span className="block text-sm font-bold text-foreground">
						{title}
					</span>
					{description && (
						<span className="mt-0.5 block text-xs text-muted-foreground">
							{description}
						</span>
					)}
				</span>
				<ChevronDown
					{...DECORATIVE}
					className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
				/>
			</summary>
			<div className="border-t border-border px-5 py-4">
				{typeof children === "function" ? children(open) : children}
			</div>
		</details>
	);
}
