import {
	ArrowRight,
	CalendarDays,
	Card,
	cn,
	DECORATIVE,
	Layers,
	type LucideIcon,
	Swords,
	Trophy,
} from "@sports/ui";
import { Link } from "@tanstack/react-router";

/**
 * Guía del primer torneo: la cadena de una competencia contada antes de
 * tener datos. Vive aquí y no en cada página porque la usan la lista de
 * torneos (vacía) y cualquier otro lugar sin competencias, y todas deben
 * decir lo mismo.
 */
const FIRST_TOURNAMENT_STEPS: Array<{
	icon: LucideIcon;
	title: string;
	body: string;
}> = [
	{
		icon: Trophy,
		title: "Torneo",
		body: "La competición: nómbrala y elige el deporte.",
	},
	{
		icon: CalendarDays,
		title: "Edición",
		body: "La temporada concreta: fechas y categoría.",
	},
	{
		icon: Layers,
		title: "Etapas",
		body: "Liguilla, cuadro o fase de grupos con sus grupos.",
	},
	{
		icon: Swords,
		title: "Partidos",
		body: "Inscribe equipos, arma el fixture y juega.",
	},
];

export function FirstTournamentGuide({
	className,
	cta = true,
}: {
	className?: string;
	/** El CTA sobra donde el formulario ya está a la vista. */
	cta?: boolean;
}) {
	return (
		<Card className={cn("p-5", className)}>
			<h3 className="text-sm font-medium text-foreground">
				Tu primer torneo, en cuatro pasos
			</h3>
			<ol className="mt-3 divide-y divide-border/60">
				{FIRST_TOURNAMENT_STEPS.map((step) => (
					<li key={step.title} className="flex gap-3 py-3 first:pt-0 last:pb-0">
						<step.icon
							{...DECORATIVE}
							className="mt-0.5 size-4 shrink-0 text-muted-foreground"
						/>
						<div className="min-w-0">
							<p className="text-sm font-medium text-foreground">
								{step.title}
							</p>
							<p className="text-xs text-muted-foreground">{step.body}</p>
						</div>
					</li>
				))}
			</ol>
			{cta && (
				<Link
					to="/admin/tournaments"
					className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-foreground no-underline"
				>
					Crear el primer torneo
					<ArrowRight {...DECORATIVE} className="size-4" />
				</Link>
			)}
		</Card>
	);
}
