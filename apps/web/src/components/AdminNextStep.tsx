import { DECORATIVE, type LucideIcon } from "@sports/ui";
import type { ReactNode } from "react";

/**
 * El próximo paso del workspace, siempre visible: un solo CTA con la acción
 * que desbloquea la cadena (Fase B del plan de admin). El acento vive en el
 * icono; la card queda neutra como el resto del cromo.
 */
export function AdminNextStep({
	icon: Icon,
	title,
	description,
	action,
}: {
	icon: LucideIcon;
	title: string;
	description: string;
	action: ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-5 py-4">
			<Icon {...DECORATIVE} className="size-5 shrink-0 text-primary" />
			<div className="min-w-0 flex-1">
				<p className="m-0 text-xs font-medium text-muted-foreground">
					Próximo paso
				</p>
				<p className="m-0 text-sm font-medium text-foreground">{title}</p>
				<p className="m-0 text-sm text-muted-foreground">{description}</p>
			</div>
			<div className="flex w-full items-center justify-end gap-2 sm:w-auto">
				{action}
			</div>
		</div>
	);
}
