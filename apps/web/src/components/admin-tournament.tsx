import { useTournaments } from "@sports/api-client/hooks";
import { SearchableSelect } from "@sports/ui";
import { useRouterState } from "@tanstack/react-router";
import * as React from "react";
import { api } from "../lib/api";

const STORAGE_KEY = "admin.activeTournamentId";

export interface ActiveTournamentOption {
	id: string;
	name: string;
}

interface ActiveTournamentValue {
	tournaments: ActiveTournamentOption[];
	activeTournamentId: string;
	activeTournament?: ActiveTournamentOption;
	setActiveTournamentId: (id: string) => void;
	isLoading: boolean;
}

const ActiveTournamentContext =
	React.createContext<ActiveTournamentValue | null>(null);

/**
 * El torneo activo del admin: una vez elegido, las vistas de catálogo lo
 * heredan sin volver a pedirlo. Vive en localStorage y se sincroniza cuando
 * una URL de edición/etapa trae `tournamentId` (Fase A).
 */
export function AdminTournamentProvider({
	children,
}: {
	children: React.ReactNode;
}) {
	const { data, isPending } = useTournaments(api);
	const tournaments =
		(data as { items: ActiveTournamentOption[]; total: number } | undefined)
			?.items ?? [];
	const [activeId, setActiveId] = React.useState(() =>
		typeof window === "undefined"
			? ""
			: (window.localStorage.getItem(STORAGE_KEY) ?? ""),
	);
	const href = useRouterState({ select: (state) => state.location.href });

	// Una URL profunda de edición/etapa manda: el contexto la adopta.
	React.useEffect(() => {
		if (!href) return;
		try {
			const url = new URL(href, "http://admin.local");
			const fromUrl = url.searchParams.get("tournamentId");
			if (fromUrl && tournaments.some((t) => t.id === fromUrl)) {
				setActiveId((current) => (current === fromUrl ? current : fromUrl));
			}
		} catch {
			// URL relativa rara: el contexto guardado sigue siendo la fuente.
		}
	}, [href, tournaments]);

	// Con lista cargada, el activo tiene que existir; si no hay, se elige el
	// primero para que el admin no arranque en un estado vacío artificial.
	React.useEffect(() => {
		if (isPending) return;
		setActiveId((current) => {
			if (current && tournaments.some((t) => t.id === current)) return current;
			return tournaments[0]?.id ?? "";
		});
	}, [isPending, tournaments]);

	const setActiveTournamentId = React.useCallback((id: string) => {
		setActiveId(id);
		try {
			if (id) window.localStorage.setItem(STORAGE_KEY, id);
			else window.localStorage.removeItem(STORAGE_KEY);
		} catch {
			// Sin almacenamiento, el contexto dura la sesión.
		}
	}, []);

	const activeTournament = tournaments.find((t) => t.id === activeId);

	return (
		<ActiveTournamentContext.Provider
			value={{
				tournaments,
				activeTournamentId: activeId,
				activeTournament,
				setActiveTournamentId,
				isLoading: isPending,
			}}
		>
			{children}
		</ActiveTournamentContext.Provider>
	);
}

export function useActiveTournament(): ActiveTournamentValue {
	const value = React.useContext(ActiveTournamentContext);
	if (!value) {
		throw new Error(
			"useActiveTournament debe usarse dentro de AdminTournamentProvider",
		);
	}
	return value;
}

export function ActiveTournamentSelect({ className }: { className?: string }) {
	const { tournaments, activeTournamentId, setActiveTournamentId } =
		useActiveTournament();

	return (
		<SearchableSelect
			ariaLabel="Torneo activo"
			value={activeTournamentId}
			onChange={setActiveTournamentId}
			options={tournaments.map((tournament) => ({
				value: tournament.id,
				label: tournament.name,
			}))}
			placeholder={tournaments.length === 0 ? "Sin torneos" : "Buscar torneo…"}
			emptyText="No hay torneos"
			className={className}
		/>
	);
}
