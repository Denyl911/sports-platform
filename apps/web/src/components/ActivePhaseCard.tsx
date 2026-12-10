import {
	ArrowRight,
	CalendarDays,
	Card,
	DECORATIVE,
	Layers,
	Swords,
} from "@sports/ui";
import { Link } from "@tanstack/react-router";
import { isKnockoutStage, stageTypeLabel } from "../lib/stage-types";

/**
 * La fase que está viva: edición + etapa con accesos directos a posiciones,
 * fixture y llave. Es el atajo que evita edición → etapa → scroll.
 */
export function ActivePhaseCard({
	tournamentId,
	edition,
	stage,
	nextMatch,
}: {
	tournamentId: string;
	edition: { id: string; name: string } | null;
	stage: { id: string; name: string; stageType: string } | null;
	nextMatch?: {
		id: string;
		homeTeam?: { name: string } | null;
		awayTeam?: { name: string } | null;
		scheduledAt?: string | null;
	} | null;
}) {
	if (!edition || !stage) return null;
	const base = `/stages/${stage.id}?editionId=${edition.id}&tournamentId=${tournamentId}`;
	const knockout = isKnockoutStage(stage.stageType);

	return (
		<Card className="relative overflow-hidden border-primary/25 bg-primary/5 p-5">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="min-w-0">
					<p className="m-0 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
						Fase actual
					</p>
					<h3 className="mt-1 flex items-center gap-2 text-lg font-bold text-foreground">
						<Layers {...DECORATIVE} className="size-4 text-primary" />
						{stage.name}
					</h3>
					<p className="m-0 mt-1 text-sm text-muted-foreground">
						{edition.name} · {stageTypeLabel(stage.stageType)}
					</p>
				</div>
				<Link
					to={base}
					className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
				>
					Abrir etapa
					<ArrowRight {...DECORATIVE} className="size-4" />
				</Link>
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-1.5">
				<Link
					to={base}
					hash="posiciones"
					className="inline-flex items-center rounded-full border border-border bg-background/60 px-3 py-1 text-xs font-semibold text-foreground no-underline hover:bg-accent"
				>
					Posiciones
				</Link>
				<Link
					to={base}
					hash="fixture"
					className="inline-flex items-center gap-1 rounded-full border border-border bg-background/60 px-3 py-1 text-xs font-semibold text-foreground no-underline hover:bg-accent"
				>
					<Swords {...DECORATIVE} className="size-3.5" />
					Fixture
				</Link>
				{knockout && (
					<Link
						to={base}
						hash="llave"
						className="inline-flex items-center rounded-full border border-border bg-background/60 px-3 py-1 text-xs font-semibold text-foreground no-underline hover:bg-accent"
					>
						Llave
					</Link>
				)}
				{nextMatch && (
					<Link
						to="/matches/$matchId"
						params={{ matchId: nextMatch.id }}
						className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-foreground no-underline hover:bg-primary/15"
					>
						<CalendarDays {...DECORATIVE} className="size-3.5" />
						{nextMatch.homeTeam?.name ?? "Por definir"} vs{" "}
						{nextMatch.awayTeam?.name ?? "Por definir"}
					</Link>
				)}
			</div>
		</Card>
	);
}
