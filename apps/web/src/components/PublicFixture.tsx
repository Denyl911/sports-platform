import type { StageFixture } from "@sports/api-client";
import {
	Badge,
	Button,
	CalendarClock,
	Card,
	Clock,
	DECORATIVE,
	EmptyState,
	Field,
	MapPin,
	type MatchStatus,
	RubberSegment,
	Select,
	Swords,
	Table2,
	X,
} from "@sports/ui";
import { Link } from "@tanstack/react-router";
import {
	formatDateKey,
	formatDay,
	formatTime,
	groupByMatchday,
	localDateKey,
	matchdayDateLabel,
	toDate,
} from "../lib/fixture-date";
import { MatchStatusMark } from "./MatchStatusMark";

type FixtureItem = StageFixture["items"][number];
type GroupOption = { id: string; name: string };

/** Filtros del fixture público: viajan en la URL de la página de etapa.
 * `day` es el día local del espectador (YYYY-MM-DD), no un instante UTC. */
export interface FixtureFilters {
	day?: string;
	groupId?: string;
	venueId?: string;
}

// Hasta esta cantidad de grupos el selector segmentado entra cómodo;
// con más, un select etiquetado (el control no se desborda).
const SEGMENT_GROUP_LIMIT = 6;

/**
 * Fixture público de una etapa, agrupado por jornada. La API ya entrega el
 * fixture completo y ordenado; acá se filtra client-side por día local,
 * grupo y sede, y se muestra la fecha en la zona del navegador con la zona
 * visible. Los partidos de llave siguen teniendo su bracket aparte.
 */
export function PublicFixture({
	items,
	groups,
	roundLabel = "Jornada",
	filters,
	onFiltersChange,
}: {
	items: FixtureItem[];
	groups: GroupOption[];
	roundLabel?: string;
	filters?: FixtureFilters;
	onFiltersChange?: (patch: Partial<FixtureFilters>) => void;
}) {
	const groupNameById = new Map(groups.map((group) => [group.id, group.name]));

	// Opciones derivadas del fixture completo: solo días y sedes presentes.
	const days = Array.from(
		new Set(
			items
				.map((item) => localDateKey(item.scheduledAt))
				.filter((key): key is string => key !== null),
		),
	).sort();
	const venueById = new Map<string, string>();
	for (const item of items) {
		if (item.venue) venueById.set(item.venue.id, item.venue.name);
	}
	const venues = Array.from(venueById.entries()).sort((a, b) =>
		a[1].localeCompare(b[1]),
	);

	// Un filtro que no existe en este fixture se ignora, no rompe: la URL
	// puede traer un grupo o una sede de otra etapa (idiom del repo).
	const day = days.includes(filters?.day ?? "") ? filters?.day : undefined;
	const groupId = groups.some((g) => g.id === filters?.groupId)
		? filters?.groupId
		: undefined;
	const venueId = venueById.has(filters?.venueId ?? "")
		? filters?.venueId
		: undefined;
	const hasFilters = Boolean(day || groupId || venueId);

	const filtered = items.filter(
		(item) =>
			(!day || localDateKey(item.scheduledAt) === day) &&
			(!groupId || item.groupId === groupId) &&
			(!venueId || item.venue?.id === venueId),
	);
	const matchdays = groupByMatchday(filtered);
	const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const currentRound =
		matchdays.find((matchday) =>
			matchday.items.some((item) => item.status === "in_progress"),
		)?.roundNumber ??
		matchdays.find((matchday) =>
			matchday.items.some((item) => item.status === "scheduled"),
		)?.roundNumber;

	const clearFilters = () =>
		onFiltersChange?.({
			day: undefined,
			groupId: undefined,
			venueId: undefined,
		});

	if (items.length === 0) {
		return (
			<EmptyState
				icon={Swords}
				title="Sin partidos"
				description="El fixture de esta etapa todavía no está programado."
			/>
		);
	}

	return (
		<div className="space-y-5">
			{onFiltersChange && (
				<div className="space-y-3">
					<div className="flex flex-wrap items-end gap-3">
						{days.length > 0 && (
							<Field label="Día" htmlFor="fixture-day" className="min-w-40">
								<Select
									id="fixture-day"
									value={day ?? ""}
									onChange={(e) =>
										onFiltersChange({ day: e.target.value || undefined })
									}
								>
									<option value="">Todos los días</option>
									{days.map((key) => (
										<option key={key} value={key}>
											{formatDateKey(key)}
										</option>
									))}
								</Select>
							</Field>
						)}
						{groups.length > 0 &&
							(groups.length <= SEGMENT_GROUP_LIMIT ? (
								<div className="flex flex-col gap-1.5">
									<span className="text-sm font-semibold leading-none text-foreground">
										Grupo
									</span>
									<RubberSegment
										size="sm"
										aria-label="Filtrar por grupo"
										items={[
											{ value: "", label: "Todos" },
											...groups.map((g) => ({ value: g.id, label: g.name })),
										]}
										value={groupId ?? ""}
										onChange={(value) =>
											onFiltersChange({ groupId: value || undefined })
										}
									/>
								</div>
							) : (
								<Field
									label="Grupo"
									htmlFor="fixture-group"
									className="min-w-40"
								>
									<Select
										id="fixture-group"
										value={groupId ?? ""}
										onChange={(e) =>
											onFiltersChange({ groupId: e.target.value || undefined })
										}
									>
										<option value="">Todos los grupos</option>
										{groups.map((g) => (
											<option key={g.id} value={g.id}>
												{g.name}
											</option>
										))}
									</Select>
								</Field>
							))}
						{venues.length > 0 && (
							<Field label="Sede" htmlFor="fixture-venue" className="min-w-48">
								<Select
									id="fixture-venue"
									value={venueId ?? ""}
									onChange={(e) =>
										onFiltersChange({ venueId: e.target.value || undefined })
									}
								>
									<option value="">Todas las sedes</option>
									{venues.map(([id, name]) => (
										<option key={id} value={id}>
											{name}
										</option>
									))}
								</Select>
							</Field>
						)}
						{hasFilters && (
							<Button
								variant="outline"
								size="sm"
								onClick={clearFilters}
								className="gap-1.5"
							>
								<X {...DECORATIVE} className="size-3.5" />
								Limpiar
							</Button>
						)}
					</div>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<p
							className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
							suppressHydrationWarning
						>
							<Clock {...DECORATIVE} className="size-3.5 shrink-0" />
							Horarios en tu zona: {timeZone}
						</p>
						{hasFilters && (
							<Badge variant="outline">
								{filtered.length} de {items.length} partidos
							</Badge>
						)}
						{currentRound != null && (
							<Button
								variant="outline"
								size="sm"
								className="gap-1.5"
								onClick={() =>
									document
										.getElementById(`matchday-${currentRound}`)
										?.scrollIntoView({ behavior: "smooth", block: "start" })
								}
							>
								<CalendarClock {...DECORATIVE} className="size-3.5" />
								Ir a la {roundLabel.toLowerCase()} {currentRound}
							</Button>
						)}
					</div>
				</div>
			)}
			{matchdays.map((matchday) => (
				<section
					key={matchday.roundNumber}
					id={`matchday-${matchday.roundNumber}`}
					className="scroll-mt-24 space-y-3"
				>
					<div className="flex flex-wrap items-center gap-2">
						<h3 className="text-sm font-bold">
							{roundLabel} {matchday.roundNumber}
						</h3>
						{matchday.roundNumber === currentRound && (
							<Badge variant="success">
								{matchday.items.some((item) => item.status === "in_progress")
									? "En juego"
									: "Próxima"}
							</Badge>
						)}
						<span
							className="text-xs text-muted-foreground"
							suppressHydrationWarning
						>
							{matchdayDateLabel(matchday.items)}
						</span>
						<Badge variant="outline">{matchday.items.length} partidos</Badge>
					</div>
					<div className="grid gap-3 sm:grid-cols-2">
						{matchday.items.map((match) => (
							<PublicMatchCard
								key={match.id}
								match={match}
								groupName={
									match.groupId
										? (groupNameById.get(match.groupId) ?? null)
										: null
								}
							/>
						))}
					</div>
				</section>
			))}
			{matchdays.length === 0 && (
				<EmptyState
					icon={Swords}
					title="Sin partidos con esos filtros"
					description="Prueba con otro día, grupo o sede."
					action={
						onFiltersChange ? (
							<Button
								variant="outline"
								size="sm"
								onClick={clearFilters}
								className="gap-1.5"
							>
								<X {...DECORATIVE} className="size-3.5" />
								Limpiar filtros
							</Button>
						) : undefined
					}
				/>
			)}
		</div>
	);
}

function PublicMatchCard({
	match,
	groupName,
}: {
	match: FixtureItem;
	groupName: string | null;
}) {
	const status = match.status as MatchStatus;
	const showScore = status !== "scheduled" && status !== "cancelled";
	const date = toDate(match.scheduledAt);

	return (
		<Link
			to="/matches/$matchId"
			params={{ matchId: match.id }}
			className="no-underline"
		>
			<Card className="h-full p-4 hover:border-primary">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
						<CalendarClock {...DECORATIVE} className="size-3.5 shrink-0" />
						{date ? (
							<time dateTime={date.toISOString()} suppressHydrationWarning>
								{formatDay(date)} · {formatTime(date)}
							</time>
						) : (
							"Sin programar"
						)}
					</span>
					<MatchStatusMark status={status} />
				</div>

				<div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
					<span className="truncate text-sm font-bold">
						{match.homeTeam?.name ?? "Por definir"}
					</span>
					<span className="text-lg font-semibold tabular-nums text-foreground">
						{showScore ? `${match.homeScore} : ${match.awayScore}` : "vs"}
					</span>
					<span className="truncate text-right text-sm font-bold">
						{match.awayTeam?.name ?? "Por definir"}
					</span>
				</div>

				<div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
					{groupName && (
						<Badge variant="secondary" className="gap-1">
							<Table2 {...DECORATIVE} className="size-3.5" />
							{groupName}
						</Badge>
					)}
					{match.venue ? (
						<span className="inline-flex items-center gap-1">
							<MapPin {...DECORATIVE} className="size-3.5 shrink-0" />
							{match.venue.name}
							{match.fieldNumber ? ` · Cancha ${match.fieldNumber}` : ""}
						</span>
					) : (
						<span>Sin sede</span>
					)}
				</div>
			</Card>
		</Link>
	);
}
