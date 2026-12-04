import { Dialog } from "@base-ui/react/dialog";
import type * as React from "react";
import { cn } from "../../lib/utils";
import { Button } from "./button";
import { X } from "./icon";

/**
 * Panel lateral deslizante (drawer) sobre Base UI Dialog (ADR 014): foco
 * atrapado, Escape y candado de scroll vienen de la primitiva. El contrato
 * `open/onClose/title/side` no cambia para sus llamadores.
 */
export interface SheetProps {
	open: boolean;
	onClose: () => void;
	title?: string;
	children: React.ReactNode;
	side?: "left" | "right";
}

export function Sheet({
	open,
	onClose,
	title,
	children,
	side = "right",
}: SheetProps) {
	return (
		<Dialog.Root
			open={open}
			onOpenChange={(next) => {
				if (!next) onClose();
			}}
		>
			<Dialog.Portal>
				<Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
				<Dialog.Popup
					aria-label={title ? undefined : "Menú"}
					className={cn(
						"fixed inset-y-0 z-50 flex w-80 max-w-[88vw] flex-col overflow-y-auto overscroll-contain border-border bg-card p-5 text-card-foreground shadow-2xl outline-none transition-transform duration-300 ease-out",
						side === "right"
							? "right-0 border-l data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full"
							: "left-0 border-r data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full",
					)}
				>
					<div className="mb-5 flex items-center justify-between gap-3">
						{title ? (
							<Dialog.Title className="m-0 text-lg font-bold tracking-tight text-foreground">
								{title}
							</Dialog.Title>
						) : (
							<Dialog.Title className="sr-only">Menú</Dialog.Title>
						)}
						<Button
							type="button"
							variant="ghost"
							size="sm"
							icon={X}
							onClick={onClose}
							aria-label="Cerrar menú"
						/>
					</div>
					{children}
				</Dialog.Popup>
			</Dialog.Portal>
		</Dialog.Root>
	);
}
