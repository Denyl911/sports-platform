import { useSports } from "@sports/api-client/hooks";
import {
	cn,
	DECORATIVE,
	Dumbbell,
	EmptyState,
	Input,
	Search,
	Skeleton,
	SportIcon,
} from "@sports/ui";
import * as React from "react";
import { api } from "../lib/api";

interface SportRow {
	id: string;
	name: string;
	hasDraws: boolean;
	periodName: string;
	regularPeriods: number;
	scoringRules: Record<string, number>;
	icon?: string | null;
}

function fold(text: string): string {
	return text
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

/**
 * Selector de deporte como tarjetas con detalle, no un select.
 *
 * El catálogo es corto (una decena) y cada deporte trae reglas que cambian el
 * torneo: periodos, empates y puntos de la tabla. Mostrarlas antes de crear
 * evita elegir “Fútbol” cuando se quería “Fútbol sala” o “Fútbol 7”.
 */
export function SportPicker({
	value,
	onChange,
	disabled = false,
	className,
}: {
	value: string;
	onChange: (value: string) => void;
	disabled?: boolean;
	className?: string;
}) {
	const { data, isPending } = useSports(api);
	const sports = (data as { items: SportRow[] } | undefined)?.items ?? [];
	const [query, setQuery] = React.useState("");
	const radioName = React.useId();

	// Mismo arranque que el select anterior: el primer deporte queda elegido
	// para que el detalle y el botón de crear tengan algo con lo que trabajar.
	React.useEffect(() => {
		const first = sports[0];
		if (!value && first) onChange(first.id);
	}, [sports, value, onChange]);

	const filtered = React.useMemo(() => {
		const q = fold(query.trim());
		if (!q) return sports;
		return sports.filter((sport) =>
			fold(`${sport.name} ${sport.id}`).includes(q),
		);
	}, [sports, query]);

	if (isPending) {
		return (
			<div className={cn("grid gap-2 sm:grid-cols-2", className)}>
				{["s1", "s2", "s3", "s4", "s5", "s6"].map((key) => (
					<Skeleton key={key} className="h-20 rounded-xl" />
				))}
			</div>
		);
	}

	if (sports.length === 0) {
		return (
			<EmptyState
				icon={Dumbbell}
				title="No hay deportes en el catálogo"
				description="Cargalos desde Deportes o con bun run db:seed:sports antes de crear un torneo."
				className={className}
			/>
		);
	}

	return (
		<div className={cn("space-y-3", className)}>
			<div className="relative">
				<Search
					{...DECORATIVE}
					className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					// Buscar no envía el formulario del torneo que envuelve al picker.
					onKeyDown={(event) => {
						if (event.key === "Enter") event.preventDefault();
					}}
					placeholder="Buscar deporte"
					aria-label="Buscar deporte"
					className="pl-9"
					disabled={disabled}
				/>
			</div>

			<div
				role="radiogroup"
				aria-label="Deporte del torneo"
				className="grid gap-2 sm:grid-cols-2"
			>
				{filtered.map((sport) => {
					const active = sport.id === value;
					const rules = sport.scoringRules ?? {};
					return (
						<label
							key={sport.id}
							className={cn(
								"flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
								active
									? "border-primary bg-accent"
									: "border-border bg-card hover:border-primary/40 hover:bg-accent/40",
								disabled && "cursor-not-allowed opacity-50",
							)}
						>
							<input
								type="radio"
								name={radioName}
								value={sport.id}
								checked={active}
								onChange={() => onChange(sport.id)}
								disabled={disabled}
								className="sr-only"
							/>
							<SportIcon
								sportId={sport.id}
								className="size-8 shrink-0 text-base"
							/>
							<span className="min-w-0">
								<span className="block truncate text-sm font-medium text-foreground">
									{sport.name}
								</span>
								<span className="block text-xs text-muted-foreground">
									Periodos: {sport.regularPeriods} · {sport.periodName} ·{" "}
									{sport.hasDraws ? "con empates" : "sin empates"}
								</span>
								<span className="mt-1 block font-mono text-[11px] text-muted-foreground tabular-nums">
									V {rules.win ?? "—"} · E {rules.draw ?? "—"} · D{" "}
									{rules.loss ?? "—"}
								</span>
							</span>
						</label>
					);
				})}
			</div>

			{filtered.length === 0 && (
				<p className="m-0 rounded-lg border border-border bg-accent p-3 text-sm text-muted-foreground">
					Ningún deporte coincide con «{query}».
				</p>
			)}
		</div>
	);
}
