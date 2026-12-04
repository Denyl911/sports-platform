import {
	useMatches,
	useTeams,
	useTournaments,
	useUsers,
} from "@sports/api-client/hooks";
import {
	ArrowRight,
	Building2,
	CountUp,
	DECORATIVE,
	Dumbbell,
	Gauge,
	type LucideIcon,
	MapPin,
	Radio,
	Trophy,
	UserCog,
	UserRound,
	Users,
} from "@sports/ui";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FirstTournamentGuide } from "../../components/FirstTournamentGuide";
import { SectionHeader } from "../../components/SectionHeader";
import { api } from "../../lib/api";

export const Route = createFileRoute("/admin/")({
	component: AdminDashboard,
});

function AdminDashboard() {
	const { data: tournamentsData } = useTournaments(api);
	const { data: liveData } = useMatches(api, { status: "in_progress" });
	const { data: teamsData } = useTeams(api);
	const { data: usersData } = useUsers(api);

	const totals = {
		torneos: (tournamentsData as { total: number } | undefined)?.total,
		enVivo: (liveData as { total: number } | undefined)?.total,
		equipos: (teamsData as { total: number } | undefined)?.total,
		usuarios: (usersData as { total: number } | undefined)?.total,
	};

	const cards = [
		{
			to: "/admin/tournaments",
			title: "Torneos",
			desc: "Ediciones, etapas, grupos y miembros.",
			icon: Trophy,
			stat: totals.torneos,
			statOne: "torneo",
			statMany: "torneos",
		},
		{
			to: "/admin/clubs",
			title: "Clubes",
			desc: "Catálogo de clubes.",
			icon: Building2,
		},
		{
			to: "/admin/teams",
			title: "Equipos",
			desc: "Equipos por club y categoría.",
			icon: Users,
			stat: totals.equipos,
			statOne: "equipo",
			statMany: "equipos",
		},
		{
			to: "/admin/players",
			title: "Jugadores",
			desc: "Registro de jugadores.",
			icon: UserRound,
		},
		{
			to: "/admin/venues",
			title: "Sedes",
			desc: "Canchas y sedes de partidos.",
			icon: MapPin,
		},
		{
			to: "/admin/sports",
			title: "Deportes",
			desc: "Deportes y tipos de evento.",
			icon: Dumbbell,
		},
		{
			to: "/admin/users",
			title: "Usuarios",
			desc: "Usuarios y membresías por torneo.",
			icon: UserCog,
			stat: totals.usuarios,
			statOne: "usuario",
			statMany: "usuarios",
		},
	];

	return (
		<div className="space-y-8">
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<p className="m-0 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
						Administración
					</p>
					<h1 className="mt-1 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
						Panel
					</h1>
					<p className="mt-2 max-w-2xl text-sm text-muted-foreground">
						Torneos, fixture y personas en un mismo lugar.
					</p>
				</div>
				{totals.enVivo != null && totals.enVivo > 0 && (
					<span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-sm font-semibold text-primary">
						<Radio {...DECORATIVE} className="size-4" />
						{totals.enVivo} en vivo
					</span>
				)}
			</div>

			<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				<StatCard
					label="Torneos"
					value={totals.torneos}
					icon={Trophy}
					to="/admin/tournaments"
				/>
				<StatCard
					label="Equipos"
					value={totals.equipos}
					icon={Users}
					to="/admin/teams"
				/>
				<StatCard
					label="Usuarios"
					value={totals.usuarios}
					icon={UserCog}
					to="/admin/users"
				/>
				<StatCard
					label="En vivo"
					value={totals.enVivo}
					icon={Radio}
					to="/matches"
				/>
			</div>

			{totals.torneos === 0 && <FirstTournamentGuide />}

			<section>
				<SectionHeader
					icon={Gauge}
					title="Accesos rápidos"
					subtitle="Cada área del catálogo y de la competencia."
				/>
				<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
					{cards.map((c) => (
						<Link
							key={c.to}
							to={c.to}
							className="group relative block overflow-hidden rounded-[1.5rem] border border-border bg-card p-5 no-underline transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_24px_60px_-30px_var(--primary)]"
						>
							<div
								aria-hidden
								className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-primary/15 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
							/>
							<div className="relative flex items-start justify-between gap-3">
								<span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
									<c.icon {...DECORATIVE} className="size-5" />
								</span>
								<ArrowRight
									{...DECORATIVE}
									className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
								/>
							</div>
							<h3 className="relative mt-4 text-base font-bold text-foreground">
								{c.title}
							</h3>
							<p className="relative mt-1 text-sm text-muted-foreground">
								{c.desc}
							</p>
							{c.stat != null && (
								<p className="relative mt-3 text-2xl font-black text-foreground tabular-nums">
									<CountUp to={c.stat} duration={1} />{" "}
									<span className="text-sm font-normal text-muted-foreground">
										{c.stat === 1 ? c.statOne : c.statMany}
									</span>
								</p>
							)}
						</Link>
					))}
				</div>
			</section>
		</div>
	);
}

function StatCard({
	label,
	value,
	icon: Icon,
	to,
}: {
	label: string;
	value: number | undefined;
	icon: LucideIcon;
	to: string;
}) {
	return (
		<Link
			to={to}
			className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 no-underline transition-colors hover:border-primary/35 hover:bg-accent/40"
		>
			<span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
				<Icon {...DECORATIVE} className="size-5" />
			</span>
			<span>
				<span className="block text-2xl leading-none font-black text-foreground tabular-nums">
					{value == null ? "—" : <CountUp to={value} duration={1} />}
				</span>
				<span className="mt-1 block text-xs font-medium text-muted-foreground">
					{label}
				</span>
			</span>
		</Link>
	);
}
