import { DECORATIVE, Dumbbell, Swords, Trophy } from "@sports/ui";
import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_public/about")({
	head: () => ({
		meta: [
			{ title: "Acerca de — Sports Platform" },
			{
				name: "description",
				content: "Qué es Sports Platform y cómo está construida.",
			},
		],
	}),
	component: About,
});

function About() {
	return (
		<div className="page-wrap space-y-6 px-4 py-12">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<p className="island-kicker mb-2">Acerca de</p>
				<h1 className="display-title mb-3 text-4xl font-bold text-foreground sm:text-5xl">
					Sports Platform
				</h1>
				<p className="m-0 max-w-3xl text-base leading-8 text-muted-foreground">
					Plataforma multideporte para organizar y seguir torneos: fixture,
					tablas de posiciones, planteles, sedes y marcadores en vivo con
					actualización en tiempo real.
				</p>
			</section>

			<section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{[
					{
						to: "/tournaments",
						title: "Torneos",
						icon: Trophy,
						desc: "Ediciones, etapas, grupos e inscriptos.",
					},
					{
						to: "/matches",
						title: "Partidos y en vivo",
						icon: Swords,
						desc: "Fixture, resultados y eventos en tiempo real.",
					},
					{
						to: "/sports",
						title: "Deportes",
						icon: Dumbbell,
						desc: "El catálogo global que define reglas y tipos de evento.",
					},
				].map((c) => (
					<Link
						key={c.to}
						to={c.to}
						className="rounded-lg border border-border bg-card p-5 shadow-sm no-underline"
					>
						<h3 className="flex items-center gap-2 font-bold">
							<c.icon {...DECORATIVE} className="size-4" />
							{c.title}
						</h3>
						<p className="text-muted-foreground text-sm">{c.desc}</p>
					</Link>
				))}
			</section>
		</div>
	);
}
