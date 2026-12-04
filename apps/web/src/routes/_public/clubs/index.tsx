import { queryKeys, unwrap } from "@sports/api-client";
import {
	ArrowRight,
	BlurText,
	Building2,
	Card,
	CardHeader,
	CardTitle,
	DECORATIVE,
	EmptyState,
	LogoLoop,
} from "@sports/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { api } from "../../../lib/api";

export const Route = createFileRoute("/_public/clubs/")({
	loader: async ({ context }) => {
		const qc = (
			context as { queryClient: import("@tanstack/react-query").QueryClient }
		).queryClient;
		await qc.query({
			staleTime: "static",
			queryKey: queryKeys.clubs.lists(),
			queryFn: () => unwrap(api.clubs.get()),
		});
	},
	head: () => ({
		meta: [{ title: "Clubes — Sports Platform" }],
	}),
	component: ClubsPage,
});

function ClubsPage() {
	const { data } = useSuspenseQuery({
		queryKey: queryKeys.clubs.lists(),
		queryFn: () => unwrap(api.clubs.get()),
	});
	const clubs = (
		data as {
			items: Array<{
				id: string;
				name: string;
				logoUrl?: string | null;
			}>;
			total: number;
		}
	).items;

	return (
		<div className="demo-page space-y-4">
			<BlurText
				tag="h1"
				text="Clubes"
				className="demo-title"
				animateBy="words"
			/>
			{clubs.length > 0 && (
				<div className="py-1">
					<LogoLoop
						logos={clubs.map((c) => ({
							node: (
								<span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-sm font-semibold text-foreground">
									{c.logoUrl ? (
										<img
											src={c.logoUrl}
											alt=""
											className="size-5 rounded-full object-cover"
										/>
									) : (
										<span className="grid size-5 place-items-center rounded-full bg-primary/15 text-[10px] font-black text-primary">
											{c.name.slice(0, 2).toUpperCase()}
										</span>
									)}
									{c.name}
								</span>
							),
							title: c.name,
							href: `/clubs/${c.id}`,
						}))}
						logoHeight={32}
						gap={12}
						speed={28}
						pauseOnHover
						fadeOut
						fadeOutColor="var(--background)"
						ariaLabel="Clubes del catálogo"
					/>
				</div>
			)}
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{clubs.map((c) => (
					<Link
						key={c.id}
						to="/clubs/$clubId"
						params={{ clubId: c.id }}
						className="no-underline"
					>
						<Card className="p-4 hover:border-(--lagoon-deep)">
							<CardHeader className="p-0">
								<div className="flex items-center gap-3">
									{c.logoUrl ? (
										<img
											src={c.logoUrl}
											alt={`Escudo de ${c.name}`}
											className="h-10 w-10 rounded-full object-cover"
										/>
									) : (
										<span className="flex h-10 w-10 items-center justify-center rounded-full bg-(--chip-bg) text-base font-black text-(--sea-ink)">
											{c.name.charAt(0).toUpperCase()}
										</span>
									)}
									<CardTitle className="text-base">{c.name}</CardTitle>
									<ArrowRight
										{...DECORATIVE}
										className="ml-auto size-4 shrink-0 text-(--sea-ink-soft)"
									/>
								</div>
							</CardHeader>
						</Card>
					</Link>
				))}
			</div>
			{clubs.length === 0 && (
				<EmptyState
					icon={Building2}
					title="No hay clubes"
					description="Aún no se publica ningún club."
				/>
			)}
		</div>
	);
}
