import { Popover } from "@base-ui/react/popover";
import * as React from "react";
import { cn } from "../../lib/utils";
import { Clock, DECORATIVE } from "./icon";

const HOURS = Array.from({ length: 24 }, (_, index) =>
	`${index}`.padStart(2, "0"),
);

function minutesFor(step: number): string[] {
	const minutes: string[] = [];
	for (let minute = 0; minute < 60; minute += step) {
		minutes.push(`${minute}`.padStart(2, "0"));
	}
	return minutes;
}

/**
 * Selector de hora propio (sin `<input type="time">`): popover con columnas
 * scrolleables de horas y minutos, foco por teclado y scroll a la selección.
 * El valor viaja como `HH:mm`.
 */
export function TimePicker({
	id,
	value,
	onChange,
	disabled,
	className,
	minuteStep = 5,
	ariaLabel = "Elegir hora",
}: {
	id?: string;
	value: string;
	onChange: (value: string) => void;
	disabled?: boolean;
	className?: string;
	minuteStep?: number;
	ariaLabel?: string;
}) {
	const [open, setOpen] = React.useState(false);
	const hourRef = React.useRef<HTMLDivElement>(null);
	const minuteRef = React.useRef<HTMLDivElement>(null);
	const [rawHour, rawMinute] = value.split(":");
	const hour = rawHour || "00";
	const minute = rawMinute || "00";
	const minutes = minutesFor(minuteStep);
	if (!minutes.includes(minute)) minutes.push(minute);
	minutes.sort();

	React.useEffect(() => {
		if (!open) return;
		const scroll = (container: HTMLDivElement | null) => {
			const selected = container?.querySelector<HTMLElement>(
				'[data-selected="true"]',
			);
			selected?.scrollIntoView({ block: "nearest" });
		};
		scroll(hourRef.current);
		scroll(minuteRef.current);
	}, [open]);

	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger
				id={id}
				disabled={disabled}
				aria-label={ariaLabel}
				className={cn(
					"flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2 text-sm font-semibold text-foreground tabular-nums outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
					className,
				)}
			>
				<Clock {...DECORATIVE} className="size-3.5 text-muted-foreground" />
				{hour}:{minute}
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner sideOffset={6} align="end" className="z-50">
					<Popover.Popup className="rounded-2xl border border-border bg-popover p-2 text-popover-foreground shadow-2xl outline-none">
						<div className="flex gap-2">
							<div>
								<p className="m-0 px-2 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
									Hora
								</p>
								<div
									ref={hourRef}
									className="flex h-48 w-14 flex-col gap-0.5 overflow-y-auto overscroll-contain pr-1"
								>
									{HOURS.map((item) => (
										<button
											key={item}
											type="button"
											data-selected={item === hour}
											onClick={() => onChange(`${item}:${minute}`)}
											className="shrink-0 rounded-lg px-2 py-1.5 text-sm tabular-nums hover:bg-accent data-[selected=true]:bg-primary data-[selected=true]:font-bold data-[selected=true]:text-primary-foreground"
										>
											{item}
										</button>
									))}
								</div>
							</div>
							<div>
								<p className="m-0 px-2 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
									Minutos
								</p>
								<div
									ref={minuteRef}
									className="flex h-48 w-14 flex-col gap-0.5 overflow-y-auto overscroll-contain pr-1"
								>
									{minutes.map((item) => (
										<button
											key={item}
											type="button"
											data-selected={item === minute}
											onClick={() => onChange(`${hour}:${item}`)}
											className="shrink-0 rounded-lg px-2 py-1.5 text-sm tabular-nums hover:bg-accent data-[selected=true]:bg-primary data-[selected=true]:font-bold data-[selected=true]:text-primary-foreground"
										>
											{item}
										</button>
									))}
								</div>
							</div>
						</div>
						<div className="mt-1 border-t border-border pt-1 text-right">
							<button
								type="button"
								onClick={() => setOpen(false)}
								className="rounded-lg px-3 py-1.5 text-xs font-bold text-primary hover:bg-accent"
							>
								Listo
							</button>
						</div>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}
