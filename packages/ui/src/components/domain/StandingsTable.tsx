import type * as React from "react";
import { cn } from "../../lib/utils";
import { Badge } from "../ui/badge";
import { ArrowDown, ArrowUp, DECORATIVE, ListOrdered, Medal } from "../ui/icon";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "../ui/table";

export interface StandingRow {
	id: string;
	team: { id: string; name: string; logo?: string | null };
	played: number;
	won: number;
	drawn: number;
	lost: number;
	points: number;
	scoreFor: number;
	scoreAgainst: number;
	scoreDifference: number;
	bonusPoints?: number;
	rankPosition?: number | null;
}

export interface StandingsTableProps
	extends React.HTMLAttributes<HTMLDivElement> {
	rows: StandingRow[];
	caption?: string;
	highlightTeamIds?: string[];
	/** Nombre del equipo como enlace: la vista pública lo lleva a la ficha
	 * del equipo; el paquete UI no conoce el router, así que el caller
	 * inyecta el nodo (p. ej. un Link de TanStack). */
	renderTeamName?: (team: { id: string; name: string }) => React.ReactNode;
}

export function StandingsTable({
	rows,
	caption,
	highlightTeamIds,
	renderTeamName,
	className,
	...props
}: StandingsTableProps) {
	if (!rows.length) {
		return (
			<div
				className={cn(
					"flex items-center justify-center gap-2 rounded-xl border border-(--line) bg-(--surface) p-6 text-center text-sm text-(--sea-ink-soft)",
					className,
				)}
				{...props}
			>
				<ListOrdered {...DECORATIVE} className="size-4" />
				No hay posiciones aún.
			</div>
		);
	}
	return (
		<div className={cn("w-full", className)} {...props}>
			{caption && (
				<div className="mb-2 flex items-center gap-1.5 text-sm font-bold text-(--sea-ink)">
					<ListOrdered {...DECORATIVE} className="size-4" />
					{caption}
				</div>
			)}
			<Table className="tabular-nums">
				<TableHeader>
					<TableRow>
						<TableHead className="w-10">#</TableHead>
						<TableHead>Equipo</TableHead>
						<TableHead className="text-center">PJ</TableHead>
						<TableHead className="text-center">G</TableHead>
						<TableHead className="text-center">E</TableHead>
						<TableHead className="text-center">P</TableHead>
						<TableHead className="text-center">GF</TableHead>
						<TableHead className="text-center">GC</TableHead>
						<TableHead className="text-center">DG</TableHead>
						<TableHead className="text-center">Pts</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows
						.slice()
						.sort((a, b) => (a.rankPosition ?? 999) - (b.rankPosition ?? 999))
						.map((r) => {
							const isHighlight = highlightTeamIds?.includes(r.team.id);
							return (
								<TableRow
									key={r.id}
									className={cn(
										isHighlight &&
											"bg-[color-mix(in_oklab,var(--lagoon)_10%,transparent)]",
									)}
								>
									<TableCell className="font-bold">
										<span className="inline-flex items-center gap-1">
											{r.rankPosition === 1 && (
												<Medal
													{...DECORATIVE}
													className="size-3.5 text-(--palm)"
												/>
											)}
											{r.rankPosition ?? "—"}
										</span>
										{isHighlight && (
											<Badge variant="success" className="ml-2">
												Tú
											</Badge>
										)}
									</TableCell>
									<TableCell>
										<div className="flex items-center gap-2">
											<span className="flex h-6 w-6 items-center justify-center rounded-full border border-(--line) bg-(--chip-bg) text-[10px] font-black">
												{r.team.name.slice(0, 2).toUpperCase()}
											</span>
											{renderTeamName ? (
												renderTeamName(r.team)
											) : (
												<span className="font-semibold">{r.team.name}</span>
											)}
										</div>
									</TableCell>
									<TableCell className="text-center">{r.played}</TableCell>
									<TableCell className="text-center">{r.won}</TableCell>
									<TableCell className="text-center">{r.drawn}</TableCell>
									<TableCell className="text-center">{r.lost}</TableCell>
									<TableCell className="text-center">{r.scoreFor}</TableCell>
									<TableCell className="text-center">
										{r.scoreAgainst}
									</TableCell>
									<TableCell className="text-center font-bold">
										<span className="inline-flex items-center gap-0.5">
											{r.scoreDifference > 0 && (
												<ArrowUp
													{...DECORATIVE}
													className="size-3.5 text-(--palm)"
												/>
											)}
											{r.scoreDifference < 0 && (
												<ArrowDown
													{...DECORATIVE}
													className="size-3.5 text-[#9f3030]"
												/>
											)}
											{r.scoreDifference}
										</span>
									</TableCell>
									<TableCell className="text-center font-black">
										{r.points}
									</TableCell>
								</TableRow>
							);
						})}
				</TableBody>
			</Table>
		</div>
	);
}
