import { DECORATIVE, type LucideIcon } from "@sports/ui";
import type { ReactNode } from "react";

/**
 * Cabecera de sección del sitio público y del panel: un solo ritmo para el
 * icono, el título y la acción. Evita que cada página invente su propio
 * interlineado o su propio "ver todos".
 */
export function SectionHeader({
	icon: Icon,
	title,
	subtitle,
	action,
}: {
	icon: LucideIcon;
	title: string;
	subtitle?: string;
	action?: ReactNode;
}) {
	return (
		<div className="mb-5 flex flex-wrap items-end justify-between gap-3">
			<div>
				<h2 className="m-0 flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
					<Icon
						{...DECORATIVE}
						className="size-4 shrink-0 text-muted-foreground"
					/>
					{title}
				</h2>
				{subtitle ? (
					<p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
				) : null}
			</div>
			{action}
		</div>
	);
}
