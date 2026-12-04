import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { cn } from "../../lib/utils";
import { Check, ChevronDown, DECORATIVE } from "./icon";

export interface ComboboxOption {
	value: string;
	label: string;
	disabled?: boolean;
}

/**
 * Select searchable (patrón combobox de shadcn sobre Base UI): el input
 * filtra por etiqueta y el popup se posiciona solo. Reemplaza al `<select>`
 * en listas largas como deportes, torneos o clubes.
 */
export function SearchableSelect({
	id,
	value,
	onChange,
	options,
	placeholder = "Buscar…",
	ariaLabel,
	emptyText = "Sin resultados",
	className,
}: {
	id?: string;
	value: string;
	onChange: (value: string) => void;
	options: ComboboxOption[];
	placeholder?: string;
	ariaLabel?: string;
	emptyText?: string;
	className?: string;
}) {
	const byValue = new Map(options.map((option) => [option.value, option]));

	return (
		<BaseCombobox.Root
			items={options.map((option) => option.value)}
			value={value || null}
			onValueChange={(next) => onChange(typeof next === "string" ? next : "")}
			itemToStringLabel={(item) => byValue.get(item)?.label ?? item}
		>
			<BaseCombobox.InputGroup
				className={cn(
					"flex h-9 w-full items-center gap-1 rounded-xl border border-border bg-card pr-1 pl-3 text-sm text-foreground focus-within:ring-2 focus-within:ring-ring",
					className,
				)}
			>
				<BaseCombobox.Input
					id={id}
					aria-label={ariaLabel}
					placeholder={placeholder}
					className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
				/>
				<BaseCombobox.Trigger
					aria-label="Abrir opciones"
					className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
				>
					<ChevronDown {...DECORATIVE} className="size-4" />
				</BaseCombobox.Trigger>
			</BaseCombobox.InputGroup>
			<BaseCombobox.Portal>
				<BaseCombobox.Positioner sideOffset={6} className="z-50">
					<BaseCombobox.Popup className="max-h-72 min-w-[var(--anchor-width)] overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl outline-none">
						<BaseCombobox.Empty className="px-3 py-2 text-sm text-muted-foreground">
							{emptyText}
						</BaseCombobox.Empty>
						<BaseCombobox.List>
							{(item: string) => {
								const option = byValue.get(item);
								return (
									<BaseCombobox.Item
										key={item}
										value={item}
										disabled={option?.disabled}
										className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-accent data-[disabled]:opacity-50"
									>
										<span className="truncate">{option?.label ?? item}</span>
										<BaseCombobox.ItemIndicator>
											<Check {...DECORATIVE} className="size-4" />
										</BaseCombobox.ItemIndicator>
									</BaseCombobox.Item>
								);
							}}
						</BaseCombobox.List>
					</BaseCombobox.Popup>
				</BaseCombobox.Positioner>
			</BaseCombobox.Portal>
		</BaseCombobox.Root>
	);
}
