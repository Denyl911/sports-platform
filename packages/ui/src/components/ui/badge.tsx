import type * as React from "react";
import { cn } from "../../lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
	variant?: "default" | "secondary" | "outline" | "destructive" | "success";
}

const variantMap: Record<NonNullable<BadgeProps["variant"]>, string> = {
	default:
		"border-[var(--chip-line)] bg-[var(--chip-bg)] text-(--sea-ink-soft)",
	secondary:
		"border-[var(--line)] bg-[var(--surface-strong)] text-(--sea-ink-soft)",
	destructive:
		"border-[color-mix(in_oklab,var(--destructive)_30%,transparent)] bg-[color-mix(in_oklab,var(--destructive)_10%,transparent)] text-destructive",
	success:
		"border-[color-mix(in_oklab,var(--chart-2)_25%,transparent)] bg-[color-mix(in_oklab,var(--chart-2)_12%,transparent)] text-chart-2",
	outline: "border-[var(--line)] bg-transparent text-[var(--sea-ink)]",
};

export function Badge({
	className,
	variant = "default",
	...props
}: BadgeProps) {
	return (
		<div
			className={cn(
				"inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold leading-none",
				variantMap[variant],
				className,
			)}
			{...props}
		/>
	);
}

// Pill alias (legacy .demo-pill)
export const Pill = Badge;
