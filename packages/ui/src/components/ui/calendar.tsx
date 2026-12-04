import * as React from "react";
import {
	type DayButton,
	DayPicker,
	getDefaultClassNames,
	type Locale,
} from "react-day-picker";
import { es } from "react-day-picker/locale";
import { cn } from "../../lib/utils";
import { ChevronDown, ChevronLeft, ChevronRight, DECORATIVE } from "./icon";

/**
 * Calendario de shadcn (variante Base UI) sobre react-day-picker, adaptado a
 * los tokens del repo. Es la base de DatePicker/DateTimePicker: no hay
 * `<input type="date">` nativo en el admin.
 */
function Calendar({
	className,
	classNames,
	showOutsideDays = true,
	captionLayout = "label",
	locale,
	formatters,
	components,
	...props
}: React.ComponentProps<typeof DayPicker> & {
	locale?: Partial<Locale>;
}) {
	const defaultClassNames = getDefaultClassNames();
	const effectiveLocale = locale ?? es;

	return (
		<DayPicker
			showOutsideDays={showOutsideDays}
			className={cn(
				"w-fit p-3 [--cell-size:2.25rem] [--cell-radius:0.6rem]",
				className,
			)}
			captionLayout={captionLayout}
			locale={effectiveLocale}
			weekStartsOn={1}
			formatters={{
				formatMonthDropdown: (date) =>
					date.toLocaleString(effectiveLocale.code, { month: "short" }),
				...formatters,
			}}
			classNames={{
				root: cn("w-fit", defaultClassNames.root),
				months: cn(
					"relative flex flex-col gap-4 md:flex-row",
					defaultClassNames.months,
				),
				month: cn("flex w-full flex-col gap-4", defaultClassNames.month),
				nav: cn(
					"absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
					defaultClassNames.nav,
				),
				button_previous: cn(
					"grid size-(--cell-size) place-items-center rounded-(--cell-radius) text-muted-foreground hover:bg-accent hover:text-foreground select-none aria-disabled:opacity-50",
					defaultClassNames.button_previous,
				),
				button_next: cn(
					"grid size-(--cell-size) place-items-center rounded-(--cell-radius) text-muted-foreground hover:bg-accent hover:text-foreground select-none aria-disabled:opacity-50",
					defaultClassNames.button_next,
				),
				month_caption: cn(
					"flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
					defaultClassNames.month_caption,
				),
				dropdowns: cn(
					"flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium",
					defaultClassNames.dropdowns,
				),
				dropdown_root: cn(
					"relative rounded-(--cell-radius)",
					defaultClassNames.dropdown_root,
				),
				dropdown: cn(
					"absolute inset-0 bg-popover opacity-0",
					defaultClassNames.dropdown,
				),
				caption_label: cn(
					"text-sm font-medium select-none",
					defaultClassNames.caption_label,
				),
				month_grid: cn("w-full border-collapse", defaultClassNames.month_grid),
				weekdays: cn("flex", defaultClassNames.weekdays),
				weekday: cn(
					"flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-muted-foreground select-none",
					defaultClassNames.weekday,
				),
				week: cn("mt-2 flex w-full", defaultClassNames.week),
				day: cn(
					"group/day relative aspect-square h-full w-full rounded-(--cell-radius) p-0 text-center select-none",
					defaultClassNames.day,
				),
				today: cn(
					"rounded-(--cell-radius) bg-muted text-foreground",
					defaultClassNames.today,
				),
				outside: cn(
					"text-muted-foreground aria-selected:text-muted-foreground",
					defaultClassNames.outside,
				),
				disabled: cn(
					"text-muted-foreground opacity-50",
					defaultClassNames.disabled,
				),
				hidden: cn("invisible", defaultClassNames.hidden),
				...classNames,
			}}
			components={{
				Chevron: ({ className, orientation, ...props }) => {
					if (orientation === "left") {
						return (
							<ChevronLeft
								{...DECORATIVE}
								className={cn("size-4", className)}
								{...props}
							/>
						);
					}
					if (orientation === "right") {
						return (
							<ChevronRight
								{...DECORATIVE}
								className={cn("size-4", className)}
								{...props}
							/>
						);
					}
					return (
						<ChevronDown
							{...DECORATIVE}
							className={cn("size-4", className)}
							{...props}
						/>
					);
				},
				DayButton: ({ ...props }) => (
					<CalendarDayButton locale={effectiveLocale} {...props} />
				),
				...components,
			}}
			{...props}
		/>
	);
}

function CalendarDayButton({
	className,
	day,
	modifiers,
	locale,
	...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
	const ref = React.useRef<HTMLButtonElement>(null);
	React.useEffect(() => {
		if (modifiers.focused) ref.current?.focus();
	}, [modifiers.focused]);

	return (
		<button
			ref={ref}
			type="button"
			data-day={day.date.toLocaleDateString(locale?.code)}
			data-selected-single={
				modifiers.selected &&
				!modifiers.range_start &&
				!modifiers.range_end &&
				!modifiers.range_middle
			}
			data-range-start={modifiers.range_start}
			data-range-end={modifiers.range_end}
			data-range-middle={modifiers.range_middle}
			className={cn(
				"relative isolate z-10 flex size-(--cell-size) items-center justify-center rounded-(--cell-radius) text-sm font-normal hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground",
				className,
			)}
			{...props}
		/>
	);
}

export { Calendar, CalendarDayButton };
