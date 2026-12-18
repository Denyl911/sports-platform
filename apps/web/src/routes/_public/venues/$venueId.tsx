import { queryKeys, unwrap } from "@sports/api-client";
import { useMatches } from "@sports/api-client/hooks";
import {
	ArrowRight,
	Badge,
	CalendarDays,
	Car,
	Card,
	Clock,
	DECORATIVE,
	EmptyState,
	ExternalLink,
	FadeContent,
	MATCH_STATUS_LABELS,
	MapPin,
	type MatchStatus,
	Skeleton,
	VenuePill,
} from "@sports/ui";
import type { QueryClient } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { VenueMap } from "../../../components/VenueMap";
import { api } from "../../../lib/api";
import { formatDay, formatTime } from "../../../lib/fixture-date";

export const Route = createFileRoute("/_public/venues/$venueId")({
	loader: async ({ context, params }) => {
		const qc = (context as { queryClient: QueryClient }).queryClient;
		const venue = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.venues.detail(params.venueId),
			queryFn: () => unwrap(api.venues({ id: params.venueId }).get()),
		});
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.matches.list({ venueId: params.venueId }),
			queryFn: () =>
				unwrap(api.matches.get({ query: { venueId: params.venueId } })),
		});
		return venue;
	},
	head: ({ loaderData }) => {
		const v = loaderData as { name?: string } | undefined;
		return {
			meta: [
				{ title: `${v?.name ?? "Sede"} — Sports Platform` },
				{
					name: "description",
					content: "Sede deportiva: partidos programados y ubicación.",
				},
			],
		};
	},
	component: VenueDetailPage,
});

function VenueDetailPage() {
	const { venueId } = Route.useParams();
	const { data } = useSuspenseQuery({
		queryKey: queryKeys.venues.detail(venueId),
		queryFn: () => unwrap(api.venues({ id: venueId }).get()),
	});
	const v = data as {
		id: string;
		name: string;
		address?: string | null;
		fieldCount?: number | null;
		latitude?: number | null;
		longitude?: number | null;
	};

	const located = v.latitude != null && v.longitude != null;
	// Con coordenadas, la ruta en OpenStreetMap; sin ellas, la dirección sola
	// como búsqueda en Google Maps.
	const directionsUrl = located
		? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=;${v.latitude},${v.longitude}`
		: v.address
			? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.address)}`
			: null;

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-4">
			<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
				{v.name}
			</h1>
			<VenuePill name={v.name} address={v.address} />
			<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
				<div className="min-w-0 space-y-4">
					{located && (
						<FadeContent effect="focus" duration={0.8} once>
							<VenueMap
								latitude={v.latitude}
								longitude={v.longitude}
								name={v.name}
								height="280px"
							/>
						</FadeContent>
					)}
					<Card className="space-y-1 p-4 text-sm">
						<div className="flex items-center gap-1.5">
							<MapPin {...DECORATIVE} className="size-3.5 shrink-0" />
							Dirección: {v.address ?? "—"}
						</div>
						<div>Canchas: {v.fieldCount ?? "—"}</div>
						{directionsUrl && (
							<a
								href={directionsUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-1.5 pt-1 font-bold text-primary underline-offset-4 hover:underline"
							>
								<Car {...DECORATIVE} className="size-3.5 shrink-0" />
								Cómo llegar
								<ExternalLink {...DECORATIVE} className="size-3 shrink-0" />
							</a>
						)}
					</Card>
				</div>
				<aside className="lg:sticky lg:top-24">
					<VenueMatches venueId={venueId} />
				</aside>
			</div>
		</div>
	);
}

function VenueMatches({ venueId }: { venueId: string }) {
	const { data, isPending, error } = useMatches(api, { venueId });

	if (error)
		return (
			<div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-foreground">
				{String(error)}
			</div>
		);

	// La respuesta viene validada por el contrato de la API; el hook la tipa
	// unknown, así que se afirma la forma del envelope una sola vez.
	const envelope = data as
		| {
				items: Array<{
					id: string;
					scheduledAt?: string | null;
					status: MatchStatus;
					homeScore?: number | null;
					awayScore?: number | null;
					homeTeam: { id: string; name: string } | null;
					awayTeam: { id: string; name: string } | null;
				}>;
				total: number;
		  }
		| undefined;
	const matches = envelope?.items ?? [];

	return (
		<section>
			<h2 className="text-lg font-semibold tracking-tight mb-3">
				Partidos en esta sede
			</h2>
			{isPending ? (
				<Skeleton className="h-24 w-full" />
			) : matches.length === 0 ? (
				<EmptyState
					icon={CalendarDays}
					title="Sin partidos en esta sede"
					description="Cuando se programe un partido aquí, aparece en esta lista."
					action={
						<Link
							to="/matches"
							className="inline-flex items-center gap-1.5 text-sm font-bold text-primary no-underline underline-offset-4 hover:underline"
						>
							Ver todos los partidos
							<ArrowRight {...DECORATIVE} className="size-3.5" />
						</Link>
					}
				/>
			) : (
				<div className="space-y-2">
					{matches.map((m) => {
						const time = formatTime(m.scheduledAt);
						const played = m.status !== "scheduled" && m.status !== "cancelled";
						return (
							<Link
								key={m.id}
								to="/matches/$matchId"
								params={{ matchId: m.id }}
								className="no-underline"
							>
								<Card className="p-3 hover:border-primary">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div className="flex items-center gap-2 text-sm">
											<span className="font-semibold text-foreground">
												{m.homeTeam?.name ?? "Por definir"}
											</span>
											<span className="text-xs text-muted-foreground">vs</span>
											<span className="font-semibold text-foreground">
												{m.awayTeam?.name ?? "Por definir"}
											</span>
											{played && (
												<span className="font-bold tabular-nums text-foreground">
													{m.homeScore} - {m.awayScore}
												</span>
											)}
										</div>
										<div className="flex items-center gap-2 text-xs text-muted-foreground">
											<span className="inline-flex items-center gap-1">
												<CalendarDays
													{...DECORATIVE}
													className="size-3.5 shrink-0"
												/>
												{formatDay(m.scheduledAt)}
											</span>
											{time && (
												<span className="inline-flex items-center gap-1">
													<Clock
														{...DECORATIVE}
														className="size-3.5 shrink-0"
													/>
													{time}
												</span>
											)}
											<Badge variant="secondary">
												{MATCH_STATUS_LABELS[m.status]}
											</Badge>
										</div>
									</div>
								</Card>
							</Link>
						);
					})}
				</div>
			)}
		</section>
	);
}
