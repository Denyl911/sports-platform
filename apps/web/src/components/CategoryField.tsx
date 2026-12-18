import { cn, Input } from "@sports/ui";
import * as React from "react";
import { CATEGORIES } from "../lib/categories";

type CategoryFieldProps = {
	id: string;
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
};

/**
 * Categoría con chips: el valor libre se escribe, los chips son atajos del
 * catálogo. Un solo control de texto (sin datalist: los chips ya listan todo).
 */
export default function CategoryField({
	id,
	value,
	onChange,
	placeholder = "Ej: 2015, Sub-16…",
}: CategoryFieldProps) {
	const [display, setDisplay] = React.useState(() => {
		if (value && CATEGORIES[value as keyof typeof CATEGORIES]) {
			return CATEGORIES[value as keyof typeof CATEGORIES].label;
		}
		return value;
	});

	React.useEffect(() => {
		if (value && CATEGORIES[value as keyof typeof CATEGORIES]) {
			setDisplay(CATEGORIES[value as keyof typeof CATEGORIES].label);
		} else {
			setDisplay(value);
		}
	}, [value]);

	const handleInputChange = (newValue: string) => {
		setDisplay(newValue);
		onChange(newValue);
	};

	const handleChipClick = (val: keyof typeof CATEGORIES) => {
		onChange(val);
		setDisplay(CATEGORIES[val].label);
	};

	return (
		<div className="flex flex-col">
			<Input
				id={id}
				value={display}
				onChange={(e) => handleInputChange(e.target.value)}
				placeholder={placeholder}
			/>
			<div className="mt-1.5 flex flex-wrap gap-1">
				{(
					Object.entries(CATEGORIES) as [
						keyof typeof CATEGORIES,
						(typeof CATEGORIES)[keyof typeof CATEGORIES],
					][]
				).map(([val, { label: l, description }]) => (
					<button
						key={val}
						type="button"
						title={description}
						aria-pressed={value === val}
						onClick={() => handleChipClick(val)}
						className={cn(
							"rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
							value === val
								? "border-primary bg-primary text-primary-foreground"
								: "border-border bg-accent text-foreground hover:border-foreground/30",
						)}
					>
						{l}
					</button>
				))}
			</div>
		</div>
	);
}
