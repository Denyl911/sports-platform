import { Popover } from "@base-ui/react/popover";
import * as React from "react";
import { cn } from "../../lib/utils";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { CalendarDays, DECORATIVE, X } from "./icon";

function parseDate(value: string | undefined): Date | undefined {
	if (!value) return undefined;
	const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
	if (!match) return undefined;
	const date = new Date(
		Number(match[1]),
		Number(match[2]) - 1,
		Number(match[3]),
		12,
		0,
		0,
	);
	return Number.isNaN(date.getTime()) ? undefined : date;
}

function toDateValue(date: Date): string {
	const month = `${date.getMonth() + 1}`.padStart(2, "0");
	const day = `${date.getDate()}`.padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
}

function parseDateTime(value: string | undefined): {
	date?: Date;
	time: string;
} {
	if (!value) return { time: "" };
	const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value);
	if (!match) return { time: "" };
	const date = parseDate(match[1] ?? "");
	const time = match[2] && match[3] ? `${match[2]}:${match[3]}` : "00:00";
	return { date, time };
}

function formatDate(date: Date | undefined): string {
	return date ? date.toLocaleDateString("es-AR", { dateStyle: "medium" }) : "";
}

function formatDateTime(date: Date | undefined, time: string): string {
	if (!date) return "";
	const [hours, minutes] = time.split(":").map(Number);
	const withTime = new Date(date);
	withTime.setHours(hours ?? 0, minutes ?? 0, 0, 0);
	return withTime.toLocaleString("es-AR", {
		dateStyle: "medium",
		timeStyle: "short",
	});
}

/**
 * Selector de fecha con el Calendar de shadcn (popover), sin el control
 * nativo del navegador. `value` viaja como `YYYY-MM-DD`.
 */
export function DatePicker({
	id,
	value,
	onChange,
	placeholder = "Elegir fecha",
	disabled,
	className,
	clearable = true,
	ariaLabel,
}: {
	id?: string;
	value?: string | null;
	onChange: (value: string) => void;
	placeholder?: string;
	disabled?: boolean;
	className?: string;
	clearable?: boolean;
	ariaLabel?: string;
}) {
	const [open, setOpen] = React.useState(false);
	const selected = parseDate(value ?? undefined);
	const label = formatDate(selected);

	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger
				id={id}
				disabled={disabled}
				aria-label={ariaLabel}
				className={cn(
					"flex h-9 w-full items-center gap-2 rounded-xl border border-border bg-card px-3 text-left text-sm text-foreground outline-none transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
					className,
				)}
			>
				<CalendarDays
					{...DECORATIVE}
					className="size-4 shrink-0 text-muted-foreground"
				/>
				<span className={cn("truncate", !label && "text-muted-foreground")}>
					{label || placeholder}
				</span>
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner sideOffset={6} align="start" className="z-50">
					<Popover.Popup className="rounded-2xl border border-border bg-popover p-0 text-popover-foreground shadow-2xl outline-none">
						<Calendar
							mode="single"
							captionLayout="dropdown"
							startMonth={new Date(new Date().getFullYear() - 5, 0)}
							endMonth={new Date(new Date().getFullYear() + 10, 11)}
							selected={selected}
							onSelect={(date) => {
								if (date) {
									onChange(toDateValue(date));
									setOpen(false);
								}
							}}
						/>
						{clearable && value ? (
							<div className="border-t border-border p-2 text-right">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									icon={X}
									onClick={() => {
										onChange("");
										setOpen(false);
									}}
								>
									Limpiar
								</Button>
							</div>
						) : null}
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

/**
 * Fecha + hora (patrón date-and-time picker de shadcn): calendar en popover y
 * un input de hora. `value` viaja como `YYYY-MM-DDTHH:mm` local.
 */
export function DateTimePicker({
	id,
	value,
	onChange,
	placeholder = "Elegir fecha y hora",
	disabled,
	className,
	ariaLabel,
}: {
	id?: string;
	value?: string | null;
	onChange: (value: string) => void;
	placeholder?: string;
	disabled?: boolean;
	className?: string;
	ariaLabel?: string;
}) {
	const [open, setOpen] = React.useState(false);
	const parsed = parseDateTime(value ?? undefined);
	const label = formatDateTime(parsed.date, parsed.time || "00:00");

	const updateTime = (time: string) => {
		if (!parsed.date) return;
		onChange(`${toDateValue(parsed.date)}T${time}`);
	};

	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger
				id={id}
				disabled={disabled}
				aria-label={ariaLabel}
				className={cn(
					"flex h-9 w-full items-center gap-2 rounded-xl border border-border bg-card px-3 text-left text-sm text-foreground outline-none transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
					className,
				)}
			>
				<CalendarDays
					{...DECORATIVE}
					className="size-4 shrink-0 text-muted-foreground"
				/>
				<span className={cn("truncate", !label && "text-muted-foreground")}>
					{label || placeholder}
				</span>
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner sideOffset={6} align="start" className="z-50">
					<Popover.Popup className="rounded-2xl border border-border bg-popover p-0 text-popover-foreground shadow-2xl outline-none">
						<Calendar
							mode="single"
							captionLayout="dropdown"
							startMonth={new Date(new Date().getFullYear() - 5, 0)}
							endMonth={new Date(new Date().getFullYear() + 10, 11)}
							selected={parsed.date}
							onSelect={(date) => {
								if (date) {
									onChange(`${toDateValue(date)}T${parsed.time || "00:00"}`);
								}
							}}
						/>
						<div className="flex items-center gap-2 border-t border-border p-3">
							<label
								htmlFor={id ? `${id}-time` : undefined}
								className="text-xs font-semibold text-muted-foreground"
							>
								Hora
							</label>
							<input
								id={id ? `${id}-time` : undefined}
								type="time"
								value={parsed.time || "00:00"}
								onChange={(event) => updateTime(event.target.value)}
								disabled={!parsed.date}
								className="h-8 w-28 rounded-lg border border-border bg-card px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
							/>
							<div className="ml-auto flex gap-1.5">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => {
										onChange("");
										setOpen(false);
									}}
								>
									Limpiar
								</Button>
								<Button type="button" size="sm" onClick={() => setOpen(false)}>
									Listo
								</Button>
							</div>
						</div>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}
