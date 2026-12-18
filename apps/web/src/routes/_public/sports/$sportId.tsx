import { queryKeys, unwrap } from "@sports/api-client";
import {
	Badge,
	Card,
	DECORATIVE,
	Dumbbell,
	SportIcon,
	Target,
} from "@sports/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "../../../lib/api";

export const Route = createFileRoute("/_public/sports/$sportId")({
	loader: async ({ context, params }) => {
		const qc = (
			context as { queryClient: import("@tanstack/react-query").QueryClient }
		).queryClient;
		const sport = await qc.query({
			staleTime: "static",
			queryKey: queryKeys.sports.detail(params.sportId),
			queryFn: () => unwrap(api.sports({ id: params.sportId }).get()),
		});
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.sports.eventTypes(params.sportId),
			queryFn: () =>
				unwrap(api.sports({ id: params.sportId })["event-types"].get()),
		});
		return sport;
	},
	head: ({ loaderData }) => {
		const s = loaderData as { name?: string } | undefined;
		return {
			meta: [
				{ title: `${s?.name ?? "Deporte"} — Sports Platform` },
				{
					name: "description",
					content: "Equipos y torneos de este deporte en Sports Platform.",
				},
			],
		};
	},
	component: SportDetailPage,
});

function SportDetailPage() {
	const { sportId } = Route.useParams();
	const { data: sport } = useSuspenseQuery({
		queryKey: queryKeys.sports.detail(sportId),
		queryFn: () => unwrap(api.sports({ id: sportId }).get()),
	});
	const { data: eventTypesData } = useSuspenseQuery({
		queryKey: queryKeys.sports.eventTypes(sportId),
		queryFn: () => unwrap(api.sports({ id: sportId })["event-types"].get()),
	});

	const s = sport as { id: string; name: string; hasDraws?: boolean | null };
	const eventTypes = (
		eventTypesData as {
			items: Array<{
				id: string;
				code: string;
				name: string;
				affectsScore: boolean;
			}>;
			total: number;
		}
	).items;

	return (
		<div className="page-wrap py-8 sm:py-12 space-y-6">
			<div className="flex items-center gap-3">
				<SportIcon sportId={s.id} />
				<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
					{s.name}
				</h1>
			</div>
			<div className="flex gap-2">
				<Badge variant="outline" className="gap-1.5">
					<Dumbbell {...DECORATIVE} className="size-3.5" />
					{s.id}
				</Badge>
				<Badge variant={s.hasDraws ? "success" : "secondary"}>
					{s.hasDraws ? "Con empates" : "Sin empates"}
				</Badge>
			</div>
			<div>
				<h2 className="text-lg font-semibold tracking-tight mb-2">
					Tipos de evento
				</h2>
				<div className="flex flex-wrap gap-2">
					{eventTypes.map((e) => (
						<Badge
							key={e.id}
							variant={e.affectsScore ? "success" : "outline"}
							className="gap-1"
						>
							{e.code}
							{e.affectsScore && (
								<Target {...DECORATIVE} className="size-3.5" />
							)}
						</Badge>
					))}
				</div>
				{eventTypes.length === 0 && (
					<div className="rounded-lg border border-border bg-card p-5 shadow-sm text-center text-sm mt-2">
						Sin tipos de evento.
					</div>
				)}
			</div>
			<Card className="p-4">
				<p className="text-sm text-muted-foreground">ID: {s.id}</p>
			</Card>
		</div>
	);
}
