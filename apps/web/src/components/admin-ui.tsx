import { cn } from "@sports/ui";
import type * as React from "react";

/**
 * Primitivas del admin (Fase C): un panel con header/body, un formulario con
 * grilla y una fila de acciones. Evitan que cada pantalla invente padding y
 * que las cards de edición queden apretadas.
 */
export function AdminPanel({
	title,
	description,
	action,
	children,
	className,
	bodyClassName,
}: {
	title?: React.ReactNode;
	description?: React.ReactNode;
	action?: React.ReactNode;
	children: React.ReactNode;
	className?: string;
	bodyClassName?: string;
}) {
	const hasHeader = title || description || action;
	return (
		<section
			className={cn(
				"rounded-2xl border border-border bg-card p-5 sm:p-6",
				className,
			)}
		>
			{hasHeader && (
				<div className="mb-4 flex flex-wrap items-start justify-between gap-3">
					<div className="min-w-0">
						{title && (
							<h3 className="m-0 text-base font-bold tracking-tight text-foreground">
								{title}
							</h3>
						)}
						{description && (
							<p className="mt-1 max-w-2xl text-sm text-muted-foreground">
								{description}
							</p>
						)}
					</div>
					{action}
				</div>
			)}
			<div className={bodyClassName}>{children}</div>
		</section>
	);
}

export function AdminForm({
	onSubmit,
	children,
	className,
}: {
	onSubmit: (event: React.SyntheticEvent) => void;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<form onSubmit={onSubmit} className={cn("grid gap-4", className)}>
			{children}
		</form>
	);
}

export function AdminFormGrid({
	children,
	className,
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("grid gap-4 sm:grid-cols-2", className)}>{children}</div>
	);
}

export function AdminFormActions({
	children,
	className,
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-4",
				className,
			)}
		>
			{children}
		</div>
	);
}
