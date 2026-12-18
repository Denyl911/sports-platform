import { Menu } from "@base-ui/react/menu";
import type * as React from "react";
import { cn } from "../../lib/utils";

/**
 * Menú flotante sobre Base UI (ADR 014): un solo vocabulario para los menús
 * del producto. El disparador, el posicionamiento y el cierre por teclado
 * vienen de la primitiva; aquí solo viven el estilo y los tokens.
 */
export function DropdownMenu(props: React.ComponentProps<typeof Menu.Root>) {
	return <Menu.Root {...props} />;
}

export function DropdownMenuTrigger({
	className,
	...props
}: React.ComponentProps<typeof Menu.Trigger>) {
	return (
		<Menu.Trigger
			className={cn(
				"inline-flex cursor-pointer items-center gap-1.5 rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[popup-open]:bg-accent",
				className,
			)}
			{...props}
		/>
	);
}

export function DropdownMenuContent({
	className,
	align = "end",
	side,
	sideOffset = 8,
	...props
}: React.ComponentProps<typeof Menu.Popup> & {
	align?: "start" | "center" | "end";
	/** Lado por el que abre; el footer del sidebar abre hacia arriba. */
	side?: "top" | "bottom" | "left" | "right";
	sideOffset?: number;
}) {
	return (
		<Menu.Portal>
			<Menu.Positioner
				align={align}
				side={side}
				sideOffset={sideOffset}
				className="z-50"
			>
				<Menu.Popup
					className={cn(
						"min-w-52 rounded-md border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none transition-[transform,opacity] duration-150 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0",
						className,
					)}
					{...props}
				/>
			</Menu.Positioner>
		</Menu.Portal>
	);
}

export function DropdownMenuItem({
	className,
	...props
}: React.ComponentProps<typeof Menu.Item>) {
	return (
		<Menu.Item
			className={cn(
				"flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-popover-foreground outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground",
				className,
			)}
			{...props}
		/>
	);
}

export function DropdownMenuSeparator({
	className,
	...props
}: React.ComponentProps<"div">) {
	return <div className={cn("my-1 h-px bg-border", className)} {...props} />;
}

export function DropdownMenuLabel({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			className={cn(
				"px-3 py-1.5 text-xs font-semibold text-muted-foreground",
				className,
			)}
			{...props}
		/>
	);
}
