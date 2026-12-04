import { ArrowRight, DECORATIVE, type LucideIcon } from "@sports/ui";
import type { ReactNode } from "react";

/**
 * El próximo paso del workspace, siempre visible: un solo CTA con la acción
 * que desbloquea la cadena (Fase B del plan de admin).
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
		<div className="flex flex-wrap items-center gap-4 rounded-2xl border border-primary/25 bg-primary/8 px-5 py-4">
			<span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
				<Icon {...DECORATIVE} className="size-5" />
			</span>
			<div className="min-w-0 flex-1">
				<p className="m-0 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
					Próximo paso
				</p>
				<p className="m-0 text-base font-bold text-foreground">{title}</p>
				<p className="m-0 text-sm text-muted-foreground">{description}</p>
			</div>
			<div className="flex items-center gap-2">
				{action}
				<ArrowRight {...DECORATIVE} className="size-4 text-muted-foreground" />
			</div>
		</div>
	);
}
