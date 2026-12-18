import type * as React from "react";
import { cn } from "../../lib/utils";
import { Badge } from "../ui/badge";
import {
	CalendarDays,
	CircleDot,
	DECORATIVE,
	Dumbbell,
	Goal,
	Layers,
	type LucideIcon,
	MapPin,
	Swords,
	Table2,
} from "../ui/icon";

/**
 * Estados de una edición: los mismos valores que `editionStatusEnum`
 * (@sports/db). El paquete UI no importa el contrato, así que la unión vive
 * aquí; las vistas la consumen para no pintar el enum crudo.
 */
export type EditionStatus =
	| "draft"
	| "registration"
	| "in_progress"
	| "finished"
	| "archived"
	| "cancelled";

export const EDITION_STATUS_LABELS: Record<EditionStatus, string> = {
	draft: "Borrador",
	registration: "Inscripción",
	in_progress: "En curso",
	finished: "Finalizada",
	archived: "Archivada",
	cancelled: "Cancelada",
};

// Fechas de la edición en español (Intl, no toLocaleDateString del motor):
// el paquete UI no importa los helpers de la web, así que el formato vive acá.
const EDITION_DAY_FORMAT = new Intl.DateTimeFormat("es-AR", {
	day: "numeric",
	month: "short",
	year: "numeric",
});

export interface TournamentHeaderProps
	extends React.HTMLAttributes<HTMLDivElement> {
	tournament: {
		id: string;
		name: string;
		sportId?: string;
		sportName?: string;
	};
	edition?: {
		id: string;
		name: string;
		status?: string;
		startDate?: string | null;
		endDate?: string | null;
	} | null;
	stage?: {
		id: string;
		name: string;
		/** Etiqueta del formato ya traducida por el caller (el paquete UI
		 * no conoce los enums del dominio): "Liguilla", no "round_robin". */
		stageTypeLabel?: string;
		sequenceOrder?: number;
	} | null;
	group?: { id: string; name: string } | null;
}

export function TournamentHeader({
	tournament,
	edition,
	stage,
	group,
	className,
	...props
}: TournamentHeaderProps) {
	return (
		<div
			className={cn(
				"rounded-2xl border border-border bg-[linear-gradient(165deg,var(--card),var(--muted))] p-4 backdrop-blur-xs",
				className,
			)}
			{...props}
		>
			<div className="flex flex-wrap items-center gap-2 text-xs">
				<Badge variant="secondary" className="gap-1">
					<Dumbbell {...DECORATIVE} className="size-3.5" />
					{tournament.sportName ?? tournament.sportId ?? "Deporte"}
				</Badge>
				{edition && (
					<Badge variant="outline" className="gap-1">
						<CalendarDays {...DECORATIVE} className="size-3.5" />
						{(edition.status &&
							EDITION_STATUS_LABELS[edition.status as EditionStatus]) ||
							"edición"}
					</Badge>
				)}
				{stage && (
					<Badge className="gap-1">
						<Layers {...DECORATIVE} className="size-3.5" />
						{stage.name}
					</Badge>
				)}
				{group && (
					<Badge variant="success" className="gap-1">
						<Table2 {...DECORATIVE} className="size-3.5" />
						{group.name}
					</Badge>
				)}
			</div>
			<h2 className="mt-2 text-lg font-semibold leading-tight text-foreground">
				{tournament.name}
			</h2>
			{edition && (
				<p className="mt-1 text-sm text-muted-foreground">
					<span className="inline-flex items-center gap-1">
						<CalendarDays {...DECORATIVE} className="size-3.5" />
						{edition.name}{" "}
						{edition.startDate &&
							`· ${EDITION_DAY_FORMAT.format(new Date(edition.startDate))}`}
						{edition.endDate &&
							` – ${EDITION_DAY_FORMAT.format(new Date(edition.endDate))}`}
					</span>
				</p>
			)}
			{stage && (
				<p className="text-xs text-muted-foreground">
					<span className="inline-flex items-center gap-1">
						<Layers {...DECORATIVE} className="size-3.5" />
						Etapa {stage.sequenceOrder ?? "—"}: {stage.name}{" "}
						{stage.stageTypeLabel && `· ${stage.stageTypeLabel}`}
					</span>
				</p>
			)}
		</div>
	);
}

export function VenuePill({
	name,
	address,
	className,
	...props
}: {
	name: string;
	address?: string | null;
} & React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn(
				"inline-flex items-center gap-1.5 rounded-md border border-border bg-accent px-3 py-1 text-xs font-medium text-muted-foreground",
				className,
			)}
			{...props}
		>
			<MapPin {...DECORATIVE} className="size-3.5 shrink-0" />
			<span>{name}</span>
			{address && (
				<span className="hidden sm:inline opacity-60">· {address}</span>
			)}
		</div>
	);
}

/** El deporte, como glifo de línea: un icono por id conocido, Dumbbell si no. */
const SPORT_GLYPHS: Record<string, LucideIcon> = {
	football: Goal,
	futsal: Goal,
	"football-7": Goal,
	basketball: CircleDot,
	"basketball-3x3": CircleDot,
	volleyball: CircleDot,
	"beach-volleyball": CircleDot,
	baseball: Swords,
	softball: Swords,
	tennis: CircleDot,
	"tennis-best-of-5": CircleDot,
};

export function SportIcon({
	sportId,
	className,
	...props
}: { sportId: string } & React.HTMLAttributes<HTMLDivElement>) {
	const Glyph = SPORT_GLYPHS[sportId] ?? Dumbbell;
	return (
		<div
			className={cn(
				"flex h-8 w-8 items-center justify-center rounded-full border border-border bg-accent",
				className,
			)}
			{...props}
		>
			<Glyph {...DECORATIVE} className="size-4" />
		</div>
	);
}
