import {
	ArrowRight,
	Badge,
	Bracket,
	type BracketMatch,
	CalendarClock,
	Check,
	ChevronDown,
	cn,
	DECORATIVE,
	Dumbbell,
	Info,
	Layers,
	Medal,
	Radio,
	ShieldCheck,
	Sparkles,
	SplitText,
	SpotlightCard,
	Swords,
	Trophy,
	Users,
} from "@sports/ui";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SectionHeader } from "../../components/SectionHeader";
import { FAQ_ITEMS, PRICING_PLANS, type PricingPlan } from "../../lib/site";

export const Route = createFileRoute("/_public/")({
	head: () => ({
		meta: [
			{ title: "Sports Platform — Organizá y seguí torneos multideporte" },
			{
				name: "description",
				content:
					"Fixture automático, llaves, inscripciones con QR y marcador en vivo para clubes, ligas y organizadores de torneos multideporte.",
			},
		],
	}),
	component: LandingPage,
});

const FEATURES = [
	{
		icon: CalendarClock,
		title: "Fixture automático",
		body: "Jornadas, fechas, horas y canchas repartidas sin planillas, con ida y vuelta si hace falta.",
	},
	{
		icon: Trophy,
		title: "Llaves y avance",
		body: "Eliminación directa, doble eliminación y clasificados que pasan de una etapa a la siguiente.",
	},
	{
		icon: Users,
		title: "Inscripciones con link y QR",
		body: "El capitán carga equipo y plantel; el organizador valida o pide correcciones.",
	},
	{
		icon: Radio,
		title: "Marcador en vivo",
		body: "Cada gol llega al instante a la cancha y a la web, con eventos y periodos.",
	},
	{
		icon: ShieldCheck,
		title: "Roles por torneo",
		body: "Organizador, árbitro, estadístico y lectura: cada uno con su alcance.",
	},
	{
		icon: Dumbbell,
		title: "Multideporte de verdad",
		body: "Periodos, empates y puntos definidos por deporte; una variante es otro deporte.",
	},
];

const STEPS = [
	{
		title: "Creá el torneo",
		body: "Elegí el deporte, poné nombre y fechas, y definí la primera etapa.",
	},
	{
		title: "Sumá equipos",
		body: "Invitá con un link o cargalos a mano; el capitán completa el plantel.",
	},
	{
		title: "Jugá y seguí",
		body: "Generá el fixture o la llave, programá canchas y cargá el marcador en vivo.",
	},
];

const HERO_BRACKET: BracketMatch[] = [
	{
		id: "hero-sf1",
		roundLabel: "Semifinal",
		homeTeam: { id: "tigres", name: "Tigres" },
		awayTeam: { id: "aguilas", name: "Águilas" },
		homeScore: 2,
		awayScore: 1,
		status: "finished",
		winnerTeamId: "tigres",
	},
	{
		id: "hero-sf2",
		roundLabel: "Semifinal",
		homeTeam: { id: "leones", name: "Leones" },
		awayTeam: { id: "pumas", name: "Pumas" },
		homeScore: 0,
		awayScore: 3,
		status: "finished",
		winnerTeamId: "pumas",
	},
	{
		id: "hero-final",
		roundLabel: "Final",
		homeTeam: { id: "tigres", name: "Tigres" },
		awayTeam: { id: "pumas", name: "Pumas" },
		homeScore: 1,
		awayScore: 1,
		status: "in_progress",
		winnerTeamId: null,
	},
];

function LandingPage() {
	return (
		<main className="flex-1">
			<section className="relative isolate overflow-hidden border-b border-border/60">
				<div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
					<div className="absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(70%_60%_at_50%_-10%,var(--accent),transparent_70%)]" />
					<div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:56px_56px] opacity-40 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
				</div>

				<div className="page-wrap px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
					<div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
						<div>
							<p className="island-kicker mb-4">
								Plataforma de torneos multideporte
							</p>
							<SplitText
								tag="h1"
								text="Organizá el torneo. Nosotros llevamos el resto."
								className="display-title max-w-[22ch] text-4xl leading-[1.05] font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl"
								textAlign="left"
								effect="rise"
								splitType="words"
								staggerSeconds={0.05}
								durationSeconds={0.85}
							/>
							<p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
								Fixture, llaves, inscripciones y marcador en vivo en un solo
								lugar. Para clubes, ligas y organizadores que quieren jugar, no
								pelear con planillas.
							</p>
							<div className="mt-8 flex flex-wrap items-center gap-3">
								<Link
									to="/auth/register"
									className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground no-underline shadow-[0_12px_30px_-12px_var(--primary)] transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-primary/90"
								>
									Empezar gratis
									<ArrowRight {...DECORATIVE} className="size-4" />
								</Link>
								<Link
									to="/tournaments"
									className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card/70 px-6 text-sm font-semibold text-foreground no-underline backdrop-blur transition-colors hover:bg-accent"
								>
									<Trophy {...DECORATIVE} className="size-4" />
									Ver torneos
								</Link>
							</div>
							<p className="mt-5 text-xs font-medium text-muted-foreground">
								Sin instalar · Multideporte · Resultados en vivo
							</p>
						</div>

						<div className="relative">
							<div
								aria-hidden
								className="pointer-events-none absolute -inset-6 -z-10 rounded-[2.5rem] bg-primary/10 blur-3xl"
							/>
							<SpotlightCard
								className="rounded-[1.75rem] p-4"
								spotlightColor="var(--primary)"
								intensity={0.1}
							>
								<div className="flex flex-wrap items-center justify-between gap-2 px-1">
									<span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
										Llave · Eliminación directa
									</span>
									<Badge variant="success" className="gap-1.5">
										<span className="relative flex size-1.5">
											<span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
											<span className="relative inline-flex size-1.5 rounded-full bg-primary" />
										</span>
										En vivo
									</Badge>
								</div>
								<Bracket className="mt-3" matches={HERO_BRACKET} />
								<div className="mt-2 rounded-xl bg-background/60 px-3 py-2 text-xs">
									<div className="flex items-center justify-between gap-3">
										<span className="font-semibold text-foreground">
											Final · 2.º tiempo
										</span>
										<span className="font-black text-foreground tabular-nums">
											1 : 1
										</span>
									</div>
									<p className="m-0 mt-0.5 text-muted-foreground">
										Tigres vs Pumas · Cancha 2
									</p>
								</div>
							</SpotlightCard>
						</div>
					</div>
				</div>
			</section>

			<section className="border-b border-border/60 bg-card/40">
				<div className="page-wrap flex flex-wrap items-center justify-center gap-2 px-4 py-5 text-sm text-muted-foreground sm:px-6">
					<span className="font-semibold text-foreground">
						Un solo sistema para:
					</span>
					{[
						"Fútbol",
						"Básquet",
						"Vóley",
						"Béisbol",
						"Tenis",
						"Sóftbol",
						"y más",
					].map((sport) => (
						<Badge key={sport} variant="outline" className="bg-background/60">
							{sport}
						</Badge>
					))}
				</div>
			</section>

			<div className="page-wrap space-y-16 px-4 py-12 sm:px-6 sm:py-16 lg:space-y-20">
				<section id="producto" className="scroll-mt-24">
					<SectionHeader
						icon={Sparkles}
						title="Todo el torneo, en un lugar"
						subtitle="Desde la inscripción del primer equipo hasta el último partido."
					/>
					<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
						{FEATURES.map((feature) => (
							<SpotlightCard
								key={feature.title}
								className="h-full rounded-[1.25rem] p-5"
								spotlightColor="var(--primary)"
								intensity={0.1}
							>
								<span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
									<feature.icon {...DECORATIVE} className="size-5" />
								</span>
								<h3 className="mt-4 text-base font-bold text-foreground">
									{feature.title}
								</h3>
								<p className="mt-1 text-sm text-muted-foreground">
									{feature.body}
								</p>
							</SpotlightCard>
						))}
					</div>
				</section>

				<section>
					<SectionHeader
						icon={Layers}
						title="De la idea al fixture en tres pasos"
						subtitle="Sin planillas ni grupos de mensajes."
					/>
					<div className="grid gap-4 md:grid-cols-3">
						{STEPS.map((step, index) => (
							<div
								key={step.title}
								className="rounded-2xl border border-border bg-card p-5"
							>
								<span className="text-xs font-bold tracking-wider text-primary uppercase">
									Paso {index + 1}
								</span>
								<h3 className="mt-2 text-base font-bold text-foreground">
									{step.title}
								</h3>
								<p className="mt-1 text-sm text-muted-foreground">
									{step.body}
								</p>
							</div>
						))}
					</div>
				</section>

				<section id="precios" className="scroll-mt-24">
					<SectionHeader
						icon={Medal}
						title="Planes"
						subtitle="La estructura está lista; los precios se publican cuando la facturación esté disponible."
					/>
					<div className="grid gap-4 lg:grid-cols-3">
						{PRICING_PLANS.map((plan) => (
							<PricingCard key={plan.id} plan={plan} />
						))}
					</div>
					<p className="mt-4 text-center text-xs text-muted-foreground">
						Precios de referencia pendientes de definición comercial.
					</p>
				</section>

				<section id="faq" className="scroll-mt-24">
					<SectionHeader
						icon={Info}
						title="Preguntas frecuentes"
						subtitle="Lo que suele preguntar un organizador antes de empezar."
					/>
					<div className="grid gap-2 md:grid-cols-2">
						{FAQ_ITEMS.map((item) => (
							<details
								key={item.question}
								className="group rounded-xl border border-border bg-card p-4"
							>
								<summary className="flex cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-foreground">
									{item.question}
									<ChevronDown
										{...DECORATIVE}
										className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
									/>
								</summary>
								<p className="mt-2 text-sm text-muted-foreground">
									{item.answer}
								</p>
							</details>
						))}
					</div>
				</section>

				<section className="rounded-[2rem] border border-border bg-card/60 px-6 py-10 text-center sm:px-10">
					<p className="island-kicker">Tu próximo torneo</p>
					<h2 className="display-title mx-auto mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
						Creá la competencia y dejá que el fixture se arme solo.
					</h2>
					<p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
						Inscribí equipos con un link, armá grupos y llaves, y seguí el
						marcador en vivo desde el primer partido.
					</p>
					<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
						<Link
							to="/auth/register"
							className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
						>
							Empezar gratis
							<ArrowRight {...DECORATIVE} className="size-4" />
						</Link>
						<Link
							to="/matches"
							className="inline-flex h-10 items-center gap-2 rounded-full border border-border px-5 text-sm font-semibold text-foreground no-underline transition-colors hover:bg-accent"
						>
							<Swords {...DECORATIVE} className="size-4" />
							Ver partidos
						</Link>
					</div>
				</section>
			</div>
		</main>
	);
}

function PricingCard({ plan }: { plan: PricingPlan }) {
	return (
		<div
			className={cn(
				"relative flex flex-col rounded-[1.5rem] border bg-card p-6",
				plan.highlighted
					? "border-primary/50 shadow-[0_24px_60px_-30px_var(--primary)]"
					: "border-border",
			)}
		>
			{plan.badge && (
				<Badge className="absolute -top-3 left-6">{plan.badge}</Badge>
			)}
			<h3 className="text-base font-bold text-foreground">{plan.name}</h3>
			<p className="mt-2 text-3xl font-black tracking-tight text-foreground">
				{plan.price}
				{plan.period && (
					<span className="text-sm font-medium text-muted-foreground">
						{plan.period}
					</span>
				)}
			</p>
			<p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
			<ul className="m-0 mt-4 flex-1 list-none space-y-2 p-0">
				{plan.features.map((feature) => (
					<li
						key={feature}
						className="flex items-start gap-2 text-sm text-foreground"
					>
						<Check
							{...DECORATIVE}
							className="mt-0.5 size-4 shrink-0 text-primary"
						/>
						{feature}
					</li>
				))}
			</ul>
			<Link
				to="/auth/register"
				className={cn(
					"mt-5 inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-semibold no-underline transition-colors",
					plan.highlighted
						? "bg-primary text-primary-foreground hover:bg-primary/90"
						: "border border-border bg-background text-foreground hover:bg-accent",
				)}
			>
				{plan.cta}
			</Link>
		</div>
	);
}
