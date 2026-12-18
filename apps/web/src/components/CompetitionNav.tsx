import { cn } from "@sports/ui";
import { Link, useRouterState } from "@tanstack/react-router";
import * as React from "react";

type NavTarget = {
	id: string;
	label: string;
	to: string;
	hash?: string;
};

/**
 * Barra de navegación de la competencia: del torneo a la etapa y a sus
 * secciones en un click. Vive en la landing, la edición, la etapa y la
 * tabla; cada una declara dónde está (`active`) y la etapa resuelve sus
 * secciones por el hash de la URL.
 */
export function CompetitionNav({
	tournament,
	edition,
	stage,
	hasBracket = false,
	active,
	className,
}: {
	tournament: { id: string; slug?: string | null };
	edition?: { id: string } | null;
	stage?: { id: string } | null;
	hasBracket?: boolean;
	active?: "tournament" | "edition" | "stage" | "matches";
	className?: string;
}) {
	const rawHash = useRouterState({
		select: (state) => state.location.hash ?? "",
	});
	// El hash no viaja al servidor: usarlo en el primer render haría que el HTML
	// del servidor y el del cliente difieran. Se aplica al montar.
	const [mounted, setMounted] = React.useState(false);
	React.useEffect(() => setMounted(true), []);
	const hash = mounted ? rawHash : "";

	const targets: NavTarget[] = [
		{
			id: "tournament",
			label: "Torneo",
			to: tournament.slug
				? `/t/${tournament.slug}`
				: `/tournaments/${tournament.id}`,
		},
	];
	if (edition) {
		targets.push({
			id: "edition",
			label: "Edición",
			to: `/editions/${edition.id}`,
		});
	}
	if (stage) {
		const query = edition
			? `?editionId=${edition.id}&tournamentId=${tournament.id}`
			: `?tournamentId=${tournament.id}`;
		const base = `/stages/${stage.id}${query}`;
		targets.push(
			{ id: "stage", label: "Etapa", to: base },
			{ id: "standings", label: "Posiciones", to: base, hash: "posiciones" },
			{ id: "fixture", label: "Fixture", to: base, hash: "fixture" },
			...(hasBracket
				? [{ id: "bracket", label: "Llave", to: base, hash: "llave" }]
				: []),
		);
	}
	targets.push({
		id: "matches",
		label: "Todos los partidos",
		to: `/matches?tournamentId=${tournament.id}`,
	});

	const isActive = (target: NavTarget): boolean => {
		if (target.id === "tournament" || target.id === "edition") {
			return active === target.id;
		}
		if (target.id === "matches") return active === "matches";
		if (target.id === "stage") return active === "stage" && !hash;
		return hash === `#${target.hash}`;
	};

	return (
		<nav
			aria-label="Navegación de la competencia"
			className={cn("-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1", className)}
		>
			{targets.map((target) => (
				<Link
					key={target.id}
					to={target.to}
					hash={target.hash}
					className={cn(
						"inline-flex shrink-0 items-center rounded-md border px-3.5 py-1.5 text-sm font-medium no-underline transition-colors",
						isActive(target)
							? "border-primary/40 bg-primary/10 text-foreground"
							: "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
					)}
				>
					{target.label}
				</Link>
			))}
		</nav>
	);
}
