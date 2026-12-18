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
		"border-primary bg-primary text-primary-foreground hover:bg-primary/90",
	secondary:
		"border-border bg-secondary text-secondary-foreground hover:bg-secondary/70",
	destructive:
		"border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20",
	outline: "border-border bg-transparent text-foreground hover:bg-muted",
	ghost:
		"border-transparent bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
	link: "border-transparent bg-transparent text-primary underline-offset-4 hover:underline",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
	default: "h-10 px-4 py-2 text-sm",
	sm: "h-8 rounded-sm px-3 text-xs",
	lg: "h-11 rounded-lg px-8 text-base",
	icon: "h-10 w-10 p-0",
	"icon-sm": "h-8 w-8 p-0 rounded-sm",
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
					"inline-flex items-center justify-center gap-2 rounded-md border text-sm font-medium leading-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-55",
					variantClasses[variant],
					sizeClasses[size],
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
