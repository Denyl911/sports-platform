import { useSportEventTypes, useSports } from "@sports/api-client/hooks";
import {
	Badge,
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

	const selected = sports.find((sport) => sport.id === value);
	const { data: eventTypesData } = useSportEventTypes(api, value, undefined, {
		enabled: !!value,
	});
	const eventTypes =
		(
			eventTypesData as
				| {
						items: Array<{
							id: string;
							code: string;
							name: string;
							affectsScore: boolean;
						}>;
				  }
				| undefined
		)?.items ?? [];

	if (isPending) {
		return (
			<div
				className={cn("grid gap-2 sm:grid-cols-2 xl:grid-cols-3", className)}
			>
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
					placeholder="Buscar deporte…"
					aria-label="Buscar deporte"
					className="pl-9"
					disabled={disabled}
				/>
			</div>

			<div
				role="radiogroup"
				aria-label="Deporte del torneo"
				className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
			>
				{filtered.map((sport) => {
					const active = sport.id === value;
					const rules = sport.scoringRules ?? {};
					return (
						<label
							key={sport.id}
							className={cn(
								"flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
								active
									? "border-primary bg-primary/10"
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
								className="size-9 shrink-0 text-base"
							/>
							<span className="min-w-0">
								<span className="block truncate text-sm font-bold text-foreground">
									{sport.name}
								</span>
								<span className="block truncate text-xs text-muted-foreground">
									Periodos: {sport.regularPeriods} · {sport.periodName} ·{" "}
									{sport.hasDraws ? "con empates" : "sin empates"}
								</span>
								<span className="mt-1 flex flex-wrap gap-1">
									<Badge variant="outline" className="text-[10px]">
										V {rules.win ?? "—"} · E {rules.draw ?? "—"} · D{" "}
										{rules.loss ?? "—"}
									</Badge>
								</span>
							</span>
						</label>
					);
				})}
			</div>

			{filtered.length === 0 && (
				<p className="m-0 rounded-xl border border-border bg-accent p-3 text-sm text-muted-foreground">
					Ningún deporte coincide con «{query}».
				</p>
			)}

			{selected && (
				<div className="rounded-xl border border-border bg-accent/50 p-3">
					<div className="flex flex-wrap items-center gap-2">
						<SportIcon sportId={selected.id} className="size-8" />
						<span className="text-sm font-bold text-foreground">
							{selected.name}
						</span>
						<Badge variant="secondary">Elegido</Badge>
					</div>
					<dl className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
						<div>
							<dt className="text-muted-foreground">Periodos</dt>
							<dd className="m-0 font-semibold text-foreground">
								{selected.regularPeriods} · {selected.periodName}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Empates</dt>
							<dd className="m-0 font-semibold text-foreground">
								{selected.hasDraws ? "Permitidos" : "No permitidos"}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Puntos</dt>
							<dd className="m-0 font-semibold text-foreground">
								V {selected.scoringRules?.win ?? "—"} · E{" "}
								{selected.scoringRules?.draw ?? "—"} · D{" "}
								{selected.scoringRules?.loss ?? "—"}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Tipos de evento</dt>
							<dd className="m-0 font-semibold text-foreground">
								{eventTypes.length}
							</dd>
						</div>
					</dl>
					{eventTypes.length > 0 && (
						<div className="mt-2 flex flex-wrap gap-1">
							{eventTypes.map((eventType) => (
								<Badge
									key={eventType.id}
									variant={eventType.affectsScore ? "success" : "outline"}
									className="text-[10px]"
								>
									{eventType.name}
								</Badge>
							))}
						</div>
					)}
				</div>
			)}
		</div>
	);
}
