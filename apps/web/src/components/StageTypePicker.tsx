import { cn } from "@sports/ui";

export type StageType =
	| "round_robin"
	| "single_elimination"
	| "double_elimination"
	| "swiss"
	| "manual";

const OPTIONS: Array<{
	value: StageType;
	label: string;
	description: string;
}> = [
	{
		value: "round_robin",
		label: "Liguilla",
		description:
			"Todos contra todos; clasificación por puntos. Ideal para una fase regular.",
	},
	{
		value: "single_elimination",
		label: "Eliminación directa",
		description: "Un partido elimina al perdedor. Cuadro corto y decisivo.",
	},
	{
		value: "double_elimination",
		label: "Doble eliminación",
		description:
			"Se necesitan dos derrotas para quedar afuera. Más justo, más largo.",
	},
	{
		value: "swiss",
		label: "Suizo",
		description:
			"Los cruces salen de los resultados previos; todos juegan las mismas rondas.",
	},
	{
		value: "manual",
		label: "Manual",
		description: "Vos definís los cruces y el orden de los partidos.",
	},
];

/** Selector de tipo de etapa como tarjetas con explicación, no un select. */
export function StageTypePicker({
	value,
	onChange,
}: {
	value: StageType;
	onChange: (value: StageType) => void;
}) {
	return (
		<div
			role="radiogroup"
			aria-label="Tipo de etapa"
			className="grid gap-2 sm:grid-cols-2"
		>
			{OPTIONS.map((option) => {
				const selected = option.value === value;
				return (
					<label
						key={option.value}
						className={cn(
							"cursor-pointer rounded-xl border p-3 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
							selected
								? "border-primary bg-primary/10"
								: "border-border bg-card hover:border-primary/40 hover:bg-accent/40",
						)}
					>
						<input
							type="radio"
							name="stage-type"
							value={option.value}
							checked={selected}
							onChange={() => onChange(option.value)}
							className="sr-only"
						/>
						<span className="block text-sm font-bold text-foreground">
							{option.label}
						</span>
						<span className="mt-0.5 block text-xs text-muted-foreground">
							{option.description}
						</span>
					</label>
				);
			})}
		</div>
	);
}
