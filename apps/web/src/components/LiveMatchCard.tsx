import { type LiveScoreMessage, useMatchLive } from "@sports/api-client/live";
import {
	Badge,
	DECORATIVE,
	MatchCard,
	type MatchStatus,
	Radio,
} from "@sports/ui";
import { Link } from "@tanstack/react-router";
import * as React from "react";
import { getStoredAccessToken } from "../lib/api";

export interface LiveMatchItem {
	id: string;
	status: MatchStatus;
	homeTeam?: { id: string; name: string } | null;
	awayTeam?: { id: string; name: string } | null;
	homeScore?: number | null;
	awayScore?: number | null;
	scheduledAt?: string | Date | null;
	venue?: { name: string } | null;
	roundLabel?: string | null;
}

/**
 * Tarjeta de un partido en juego suscrita a su canal WebSocket: el marcador
 * se mueve sin recargar. Un socket por partido en vivo (la API hace fanout
 * por partido); el resto de la página sigue siendo SSR.
 */
export function LiveMatchCard({
	match,
	search,
}: {
	match: LiveMatchItem;
	/** Contexto que viaja al detalle (p. ej. el torneo del micrositio). */
	search?: { tournamentId?: string };
}) {
	const [score, setScore] = React.useState({
		home: match.homeScore ?? 0,
		away: match.awayScore ?? 0,
		status: match.status,
	});

	React.useEffect(() => {
		setScore({
			home: match.homeScore ?? 0,
			away: match.awayScore ?? 0,
			status: match.status,
		});
	}, [match.id, match.homeScore, match.awayScore, match.status]);

	// Estable: si cambia en cada render, el hook reconecta el socket.
	const onScore = React.useCallback((message: LiveScoreMessage) => {
		const payload = message.payload as {
			homeScore: number;
			awayScore: number;
			status: string;
		};
		setScore({
			home: payload.homeScore,
			away: payload.awayScore,
			status: payload.status as MatchStatus,
		});
	}, []);

	const live = useMatchLive(match.id, {
		getToken: getStoredAccessToken,
		onScore,
	});

	return (
		<Link
			to="/matches/$matchId"
			params={{ matchId: match.id }}
			search={search}
			className="block no-underline"
		>
			<MatchCard
				homeTeam={
					match.homeTeam ?? { id: `${match.id}-home`, name: "Por definir" }
				}
				awayTeam={
					match.awayTeam ?? { id: `${match.id}-away`, name: "Por definir" }
				}
				homeScore={score.home}
				awayScore={score.away}
				status={score.status}
				scheduledAt={match.scheduledAt}
				venueName={match.venue?.name}
				roundLabel={match.roundLabel}
				live={live.isOpen}
			/>
			<div className="mt-1 flex items-center justify-between gap-2 px-1">
				<Badge
					variant={live.isOpen ? "success" : "secondary"}
					className="gap-1"
				>
					<Radio {...DECORATIVE} className="size-3" />
					{live.isOpen ? "En vivo" : "Sin conexión en vivo"}
				</Badge>
				{match.venue?.name && (
					<span className="text-xs text-muted-foreground">
						{match.venue.name}
					</span>
				)}
			</div>
		</Link>
	);
}
