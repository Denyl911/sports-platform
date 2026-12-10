import { cn } from "@sports/ui";
import type * as React from "react";

/**
 * Cabecera única de una pantalla del admin: kicker, título, descripción y
 * acciones. Evita que cada página invente su ritmo y deja el título donde el
 * breadcrumb ya dice la cadena.
 */
export function AdminPageHeader({
	kicker,
	title,
	description,
	actions,
	className,
}: {
	kicker?: React.ReactNode;
	title: React.ReactNode;
	description?: React.ReactNode;
	actions?: React.ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"flex flex-wrap items-end justify-between gap-4",
				className,
			)}
		>
			<div className="min-w-0">
				{kicker && (
					<p className="m-0 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
						{kicker}
					</p>
				)}
				<h1 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
					{title}
				</h1>
				{description && (
					<p className="mt-1 max-w-2xl text-sm text-muted-foreground">
						{description}
					</p>
				)}
			</div>
			{actions && (
				<div className="flex flex-wrap items-center gap-2">{actions}</div>
			)}
		</div>
	);
}
