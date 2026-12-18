import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import * as React from "react";
import { cn } from "../../lib/utils";
import { Check, ChevronDown, DECORATIVE, LoaderCircle, X } from "./icon";

export interface ComboboxOption {
	value: string;
	label: string;
	/** Línea secundaria: el deporte con sus periodos, el club con su torneo… */
	description?: string;
	disabled?: boolean;
}

/**
 * Select searchable (patrón combobox de shadcn sobre Base UI): el input
 * filtra por etiqueta y el popup se posiciona solo. Reemplaza al `<select>`
 * en listas largas como deportes, torneos o clubes.
 *
 * `value: ""` significa "sin selección" salvo que `allowEmptyValue` lo declare
 * como una opción real (por ejemplo "Sin club"): mezclar ambos sentidos hacía
 * que esa opción nunca se pudiera mostrar elegida.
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
	allowEmptyValue = false,
	clearable = false,
	disabled = false,
	loading = false,
	required = false,
}: {
	id?: string;
	value: string;
	onChange: (value: string) => void;
	options: ComboboxOption[];
	placeholder?: string;
	ariaLabel?: string;
	emptyText?: string;
	className?: string;
	allowEmptyValue?: boolean;
	clearable?: boolean;
	disabled?: boolean;
	loading?: boolean;
	required?: boolean;
}) {
	const byValue = new Map(options.map((option) => [option.value, option]));
	const resolvedValue = value === "" && !allowEmptyValue ? null : value;
	const selectedLabel = byValue.get(value)?.label ?? "";
	const [open, setOpen] = React.useState(false);
	// El input es la query del combobox: al abrir se limpia para ver todas las
	// opciones y al cerrar vuelve a la etiqueta elegida. Sin esto, reabrir con
	// una selección filtraba la lista a esa única opción.
	const [inputValue, setInputValue] = React.useState(selectedLabel);
	React.useEffect(() => {
		if (!open) setInputValue(selectedLabel);
	}, [selectedLabel, open]);

	return (
		<BaseCombobox.Root
			items={options.map((option) => option.value)}
			value={resolvedValue}
			onValueChange={(next) => onChange(typeof next === "string" ? next : "")}
			itemToStringLabel={(item) => byValue.get(item)?.label ?? item}
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				setInputValue(next ? "" : selectedLabel);
			}}
			inputValue={inputValue}
			onInputValueChange={setInputValue}
			disabled={disabled}
			required={required}
		>
			<BaseCombobox.InputGroup
				className={cn(
					"flex h-9 w-full items-center gap-1 rounded-md border border-border bg-card pr-1 pl-3 text-sm text-foreground focus-within:ring-2 focus-within:ring-ring",
					disabled && "opacity-50",
					className,
				)}
			>
				<BaseCombobox.Input
					id={id}
					aria-label={ariaLabel}
					placeholder={placeholder}
					className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
				/>
				{clearable && value !== "" && !disabled && (
					<button
						type="button"
						aria-label="Limpiar selección"
						onMouseDown={(event) => event.preventDefault()}
						onClick={() => onChange("")}
						className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
					>
						<X {...DECORATIVE} className="size-3.5" />
					</button>
				)}
				<BaseCombobox.Trigger
					aria-label="Abrir opciones"
					disabled={disabled}
					className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none"
				>
					{loading ? (
						<LoaderCircle
							{...DECORATIVE}
							className="size-4 animate-spin"
							aria-label="Cargando"
						/>
					) : (
						<ChevronDown {...DECORATIVE} className="size-4" />
					)}
				</BaseCombobox.Trigger>
			</BaseCombobox.InputGroup>
			<BaseCombobox.Portal>
				<BaseCombobox.Positioner sideOffset={6} className="z-50">
					<BaseCombobox.Popup className="max-h-72 min-w-[var(--anchor-width)] overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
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
										<span className="min-w-0">
											<span className="block truncate">
												{option?.label ?? item}
											</span>
											{option?.description && (
												<span className="block truncate text-xs text-muted-foreground">
													{option.description}
												</span>
											)}
										</span>
										<BaseCombobox.ItemIndicator>
											<Check {...DECORATIVE} className="size-4 shrink-0" />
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
