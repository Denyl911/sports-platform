import {
	Badge,
	Button,
	Card,
	cn,
	DECORATIVE,
	ListOrdered,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@sports/ui";
import type * as React from "react";

export interface StandingBoardStats {
	played: number;
	won: number;
	drawn: number;
	lost: number;
	points: number;
	scoreFor: number;
	scoreAgainst: number;
}

export interface StandingBoardItem {
	groupId: string | null;
	groupName: string;
	position: number;
	qualified: boolean;
	team: { id: string; name: string };
	stats?: StandingBoardStats;
}

interface StandingSection {
	key: string;
	groupId: string | null;
	label: string;
	items: StandingBoardItem[];
}

function groupSections(items: StandingBoardItem[]): StandingSection[] {
	const map = new Map<string, StandingSection>();
	for (const item of items) {
		const key = item.groupId ?? "general";
		const section = map.get(key) ?? {
			key,
			groupId: item.groupId,
			label: item.groupId ? item.groupName : "Tabla general",
			items: [],
		};
		section.items.push(item);
		map.set(key, section);
	}
	return [...map.values()];
}

function score(value: number | undefined): React.ReactNode {
	return value == null ? "–" : value;
}

/**
 * Tabla de posiciones de una etapa, una tabla por grupo (o la general).
 *
 * Lee la misma previa de clasificados que el avance (`GET /stages/:id/qualifiers`):
 * una sola lectura de dos round trips trae posición, estadísticas y la marca de
 * clasificado, sin una consulta por grupo. En eliminación muestra los ganadores
 * y perdedores de la última ronda cerrada.
 */
export function StandingsBoard({
	items,
	showQualified = false,
	renderTeamName,
	onOpenGroup,
	className,
}: {
	items: StandingBoardItem[];
	showQualified?: boolean;
	renderTeamName?: (team: { id: string; name: string }) => React.ReactNode;
	onOpenGroup?: (groupId: string) => void;
	className?: string;
}) {
	if (items.length === 0) {
		return (
			<p
				className={cn(
					"m-0 rounded-xl border border-border bg-accent p-4 text-sm text-muted-foreground",
					className,
				)}
			>
				Sin posiciones todavía. Cargá equipos y resultados para poblarla.
			</p>
		);
	}

	const sections = groupSections(items);
	return (
		<div className={cn("space-y-5", className)}>
			{sections.map((section) => (
				<Card key={section.key} className="overflow-hidden p-0">
					<div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
						<h3 className="m-0 flex items-center gap-2 text-sm font-bold text-foreground">
							<ListOrdered
								{...DECORATIVE}
								className="size-4 text-muted-foreground"
							/>
							{section.label}
						</h3>
						{onOpenGroup && section.groupId && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => onOpenGroup(section.groupId!)}
							>
								Abrir tabla
							</Button>
						)}
					</div>
					<div className="overflow-x-auto">
						<Table containerClassName="rounded-none border-0 bg-transparent">
							<TableHeader>
								<TableRow>
									<TableHead className="w-10">#</TableHead>
									<TableHead>Equipo</TableHead>
									<TableHead className="text-right">PJ</TableHead>
									<TableHead className="text-right">G</TableHead>
									<TableHead className="text-right">E</TableHead>
									<TableHead className="text-right">P</TableHead>
									<TableHead className="text-right">GF</TableHead>
									<TableHead className="text-right">GC</TableHead>
									<TableHead className="text-right">DG</TableHead>
									<TableHead className="text-right">Pts</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{section.items.map((item) => (
									<TableRow key={item.team.id}>
										<TableCell className="text-muted-foreground">
											{item.position}
										</TableCell>
										<TableCell>
											<span className="inline-flex flex-wrap items-center gap-2">
												{renderTeamName
													? renderTeamName(item.team)
													: item.team.name}
												{showQualified && item.qualified && (
													<Badge variant="success">clasifica</Badge>
												)}
											</span>
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{score(item.stats?.played)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{score(item.stats?.won)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{score(item.stats?.drawn)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{score(item.stats?.lost)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{score(item.stats?.scoreFor)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{score(item.stats?.scoreAgainst)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{item.stats
												? item.stats.scoreFor - item.stats.scoreAgainst
												: "–"}
										</TableCell>
										<TableCell className="text-right font-bold tabular-nums">
											{score(item.stats?.points)}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				</Card>
			))}
		</div>
	);
}
