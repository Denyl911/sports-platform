import {
	ChevronRight,
	DECORATIVE,
	LogoLoop,
	SplitText,
	SportIcon,
	Trophy,
} from "@sports/ui";
import { Link } from "@tanstack/react-router";
import type * as React from "react";

const SPORTS = [
	{ id: "football", name: "Fútbol" },
	{ id: "basketball", name: "Básquet" },
	{ id: "volleyball", name: "Vóley" },
	{ id: "baseball", name: "Béisbol" },
	{ id: "tennis", name: "Tenis" },
	{ id: "softball", name: "Sóftbol" },
];

const CHAIN = ["Torneo", "Edición", "Etapa", "Partido"];

/**
 * Marco de las pantallas de acceso: el formulario a un lado y la marca del
 * producto al otro, contada con la cadena de una competencia y el riel de
 * deportes. En móvil queda solo el formulario.
 */
export function AuthShell({
	title,
	description,
	children,
	footer,
}: {
	title: string;
	description: string;
	children: React.ReactNode;
	footer?: React.ReactNode;
}) {
	return (
		<main
			id="main"
			className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]"
		>
			<div className="flex min-w-0 flex-col px-4 py-6 sm:px-8">
				<Link
					to="/"
					className="flex w-fit items-center gap-2 rounded-md no-underline"
				>
					<span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
						<Trophy {...DECORATIVE} className="size-4" />
					</span>
					<span className="text-sm font-medium text-foreground">
						Sports Platform
					</span>
				</Link>

				<div className="flex flex-1 items-center justify-center py-10">
					<div className="w-full max-w-sm">
						<h1 className="text-2xl font-semibold tracking-tight text-foreground">
							{title}
						</h1>
						<p className="mt-1 text-sm text-muted-foreground">{description}</p>
						<div className="mt-6">{children}</div>
						{footer && <div className="mt-6">{footer}</div>}
					</div>
				</div>
			</div>

			<aside className="relative hidden flex-col overflow-hidden border-l border-border/60 lg:flex">
				<div className="flex flex-1 flex-col justify-center px-10 xl:px-14">
					<p className="island-kicker">Torneos multideporte</p>
					<SplitText
						tag="h2"
						text="Tu torneo, de principio a fin."
						className="display-title mt-3 max-w-[18ch] text-4xl font-semibold tracking-tight text-foreground xl:text-5xl"
						textAlign="left"
						effect="rise"
						splitType="words"
						staggerSeconds={0.05}
						durationSeconds={0.8}
					/>
					<p className="mt-4 max-w-sm text-sm text-muted-foreground">
						Organizá competencias, sumá equipos y seguí cada partido en vivo
						desde un solo panel.
					</p>
					<ol className="mt-8 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
						{CHAIN.map((step, index) => (
							<li key={step} className="flex items-center gap-1.5">
								<span className={index === 0 ? "text-foreground" : undefined}>
									{step}
								</span>
								{index < CHAIN.length - 1 && (
									<ChevronRight
										{...DECORATIVE}
										className="size-3.5 text-muted-foreground/60"
									/>
								)}
							</li>
						))}
					</ol>
				</div>
				<div className="pb-8">
					<LogoLoop
						logos={SPORTS.map((sport) => ({
							node: (
								<span className="flex items-center gap-1.5 text-sm text-muted-foreground">
									<SportIcon sportId={sport.id} className="size-6" />
									{sport.name}
								</span>
							),
							title: sport.name,
						}))}
						logoHeight={28}
						gap={20}
						speed={26}
						pauseOnHover
						fadeOut
						fadeOutColor="var(--background)"
						ariaLabel="Deportes de la plataforma"
					/>
				</div>
			</aside>
		</main>
	);
}
