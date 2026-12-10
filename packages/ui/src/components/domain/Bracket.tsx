import * as React from "react";
import { cn } from "../../lib/utils";
import { Badge } from "../ui/badge";
import { Card } from "../ui/card";
import { Check, DECORATIVE } from "../ui/icon";
import { MATCH_STATUS_LABELS } from "./MatchCard";

export interface BracketTeam {
	id?: string;
	name: string;
}

export interface BracketMatch {
	id: string;
	roundLabel: string;
	homeTeam?: BracketTeam | null;
	awayTeam?: BracketTeam | null;
	homeScore?: number | null;
	awayScore?: number | null;
	status: string;
	winnerTeamId?: string | null;
	nextMatchId?: string | null;
	/** `bye: true` cuando el equipo pasó libre; también se detecta por forma. */
	metadata?: unknown;
}

export interface BracketProps extends React.HTMLAttributes<HTMLDivElement> {
	matches: BracketMatch[];
	onMatchClick?: (match: BracketMatch) => void;
}

const STARTED_STATUSES = new Set([
	"in_progress",
	"paused",
	"finished",
	"walkover",
]);

function hasStarted(status: string): boolean {
	return STARTED_STATUSES.has(status);
}

/**
 * Un bye es un cruce con un solo equipo que ya se resolvió: el equipo pasó
 * libre. Se reconoce por `metadata.bye` o, mientras el generador no lo marque,
 * por la forma del partido (un equipo, estado final).
 */
function isBye(match: BracketMatch): boolean {
	const meta = match.metadata;
	if (
		meta !== null &&
		typeof meta === "object" &&
		!Array.isArray(meta) &&
		(meta as Record<string, unknown>).bye === true
	) {
		return true;
	}
	const hasHome = Boolean(match.homeTeam);
	const hasAway = Boolean(match.awayTeam);
	return (
		hasHome !== hasAway &&
		(match.status === "finished" || match.status === "walkover")
	);
}

function sideScore(match: BracketMatch, side: "home" | "away"): string {
	if (isBye(match)) return "";
	if (!hasStarted(match.status)) return "–";
	const value = side === "home" ? match.homeScore : match.awayScore;
	return value == null ? "–" : String(value);
}

function statusLabel(match: BracketMatch): string {
	if (isBye(match)) return "Pase libre";
	return (
		MATCH_STATUS_LABELS[match.status as keyof typeof MATCH_STATUS_LABELS] ??
		match.status
	);
}

function statusVariant(
	match: BracketMatch,
): "default" | "secondary" | "outline" | "success" {
	if (isBye(match)) return "outline";
	if (match.status === "finished" || match.status === "walkover")
		return "secondary";
	if (match.status === "in_progress") return "success";
	return "outline";
}

export function Bracket({
	matches,
	onMatchClick,
	className,
	...props
}: BracketProps) {
	const rounds = React.useMemo(() => {
		const map = new Map<string, BracketMatch[]>();
		for (const m of matches) {
			const arr = map.get(m.roundLabel) ?? [];
			arr.push(m);
			map.set(m.roundLabel, arr);
		}
		return Array.from(map.entries());
	}, [matches]);

	if (!matches.length) {
		return (
			<div
				className={cn(
					"p-6 text-center text-sm text-muted-foreground",
					className,
				)}
			>
				Sin cruces aún.
			</div>
		);
	}

	return (
		<div
			className={cn("flex gap-4 overflow-x-auto pb-4", className)}
			{...props}
		>
			{rounds.map(([round, ms], roundIndex) => (
				<div key={round} className="min-w-65 flex-1">
					<div className="mb-2 text-xs font-bold uppercase tracking-wide text-primary">
						{round}
					</div>
					<div className="flex flex-col gap-3">
						{ms.map((m) => {
							const bye = isBye(m);
							// Solo se atenúa el perdedor: el ganador conserva su
							// nombre legible.
							const homeLost = Boolean(
								m.winnerTeamId &&
									m.homeTeam?.id &&
									m.homeTeam.id !== m.winnerTeamId,
							);
							const awayLost = Boolean(
								m.winnerTeamId &&
									m.awayTeam?.id &&
									m.awayTeam.id !== m.winnerTeamId,
							);
							return (
								<Card
									key={m.id}
									onClick={() => onMatchClick?.(m)}
									className={cn(
										"p-3",
										// Conector al árbol anterior: la llave se lee como cuadro,
										// no como columnas sueltas.
										roundIndex > 0 &&
											"relative before:absolute before:top-1/2 before:-left-4 before:h-px before:w-4 before:bg-border",
										onMatchClick && "cursor-pointer hover:border-primary",
									)}
								>
									<div className="flex items-center justify-between gap-2 text-sm">
										<span
											className={cn(
												"truncate font-semibold",
												homeLost && "opacity-60",
											)}
										>
											{m.homeTeam?.name ?? "Por definir"}
										</span>
										<span className="font-black tabular-nums">
											{sideScore(m, "home")}
										</span>
									</div>
									<div className="my-1 h-px bg-border" />
									<div className="flex items-center justify-between gap-2 text-sm">
										<span
											className={cn(
												"truncate font-semibold",
												awayLost && "opacity-60",
											)}
										>
											{m.awayTeam?.name ?? "Por definir"}
										</span>
										<span className="font-black tabular-nums">
											{sideScore(m, "away")}
										</span>
									</div>
									<div className="mt-2 flex items-center justify-between">
										<Badge variant={statusVariant(m)}>{statusLabel(m)}</Badge>
										{!bye && m.winnerTeamId && (
											<span className="flex items-center gap-1 text-chart-2">
												<Check {...DECORATIVE} className="size-3.5" />
												<span className="sr-only">Ganador</span>
											</span>
										)}
									</div>
								</Card>
							);
						})}
					</div>
				</div>
			))}
		</div>
	);
}
