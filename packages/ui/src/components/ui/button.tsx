import * as React from "react";
import { cn } from "../../lib/utils";
import { DECORATIVE, type LucideIcon } from "./icon";

export interface ButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	variant?:
		| "default"
		| "secondary"
		| "ghost"
		| "destructive"
		| "outline"
		| "link";
	size?: "default" | "sm" | "lg" | "icon" | "icon-sm";
	/**
	 * El verbo, en icono (`@sports/ui`). Con `children` acompaña a la palabra;
	 * sin `children` va solo, y entonces el botón lleva su `aria-label`: el
	 * icono es decorativo (ver `icon.ts`).
	 */
	icon?: LucideIcon;
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
	default:
		"border-[color-mix(in_oklab,var(--primary)_34%,var(--border))] bg-[color-mix(in_oklab,var(--primary)_22%,var(--card))] text-foreground hover:bg-[color-mix(in_oklab,var(--primary)_30%,var(--card))] hover:-translate-y-0.5",
	secondary:
		"border-border bg-[color-mix(in_oklab,var(--card)_74%,transparent)] text-muted-foreground hover:bg-card",
	destructive:
		"border-[rgba(196,71,71,0.28)] bg-[rgba(196,71,71,0.1)] text-[#9f3030] hover:bg-[rgba(196,71,71,0.18)]",
	outline: "border-border bg-transparent text-foreground hover:bg-muted",
	ghost:
		"border-transparent bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
	link: "border-transparent bg-transparent text-primary underline-offset-4 hover:underline",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
	default: "h-10 px-4 py-2 text-sm",
	sm: "h-8 rounded-md px-3 text-xs",
	lg: "h-11 rounded-xl px-8 text-base",
	icon: "h-10 w-10 p-0",
	"icon-sm": "h-8 w-8 p-0 rounded-md",
};

/** El icono crece con el botón, no al revés. */
const sizeIconClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
	default: "size-4",
	sm: "size-3.5",
	lg: "size-5",
	icon: "size-4",
	"icon-sm": "size-3.5",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
	(
		{
			className,
			variant = "default",
			size = "default",
			icon: Icon,
			children,
			...props
		},
		ref,
	) => {
		return (
			<button
				ref={ref}
				className={cn(
					"inline-flex items-center justify-center gap-2 rounded-[0.85rem] border text-sm font-bold leading-none transition-[background-color,border-color,color,transform,box-shadow] duration-180 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-0 disabled:pointer-events-none disabled:opacity-55",
					variantClasses[variant],
					sizeClasses[size],
					"active:translate-y-0",
					className,
				)}
				{...props}
			>
				{Icon && (
					<Icon
						{...DECORATIVE}
						className={cn("shrink-0", sizeIconClasses[size])}
					/>
				)}
				{children}
			</button>
		);
	},
);
Button.displayName = "Button";
