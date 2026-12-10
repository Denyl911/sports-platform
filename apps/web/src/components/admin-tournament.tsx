import { queryKeys, unwrap } from "@sports/api-client";
import {
	useTournamentEditions,
	useTournaments,
} from "@sports/api-client/hooks";
import { SearchableSelect } from "@sports/ui";
import { useQueries } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import * as React from "react";
import { api } from "../lib/api";

const STORAGE_KEY = "admin.activeTournamentId";
const STAGE_STORAGE_KEY = "admin.activeStageId";

export interface ActiveTournamentOption {
	id: string;
	name: string;
}

export interface ActiveStageOption {
	id: string;
	name: string;
	editionId: string;
	editionName: string;
	sequenceOrder: number;
}

interface ActiveTournamentValue {
	tournaments: ActiveTournamentOption[];
	activeTournamentId: string;
	activeTournament?: ActiveTournamentOption;
	setActiveTournamentId: (id: string) => void;
	stages: ActiveStageOption[];
	activeStageId: string;
	activeStage?: ActiveStageOption;
	setActiveStageId: (id: string) => void;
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
	const [activeStageId, setActiveStageIdState] = React.useState(() =>
		typeof window === "undefined"
			? ""
			: (window.localStorage.getItem(STAGE_STORAGE_KEY) ?? ""),
	);
	const href = useRouterState({ select: (state) => state.location.href });

	// Etapas del torneo activo: ediciones + sus etapas, para el selector del
	// sidebar y para navegar a cada sección de la etapa.
	const { data: editionsData } = useTournamentEditions(api, activeId, {
		enabled: !!activeId,
	});
	const editions =
		(
			editionsData as
				| { items: Array<{ id: string; name: string }>; total: number }
				| undefined
		)?.items ?? [];
	const stageQueries = useQueries({
		queries: editions.map((edition) => ({
			queryKey: queryKeys.stages.listByEdition(edition.id),
			queryFn: () =>
				unwrap(
					api.tournaments.editions({ editionId: edition.id }).stages.get(),
				),
			enabled: !!activeId,
		})),
	});
	const stages: ActiveStageOption[] = editions
		.flatMap((edition, index) => {
			const items =
				(
					stageQueries[index]?.data as
						| {
								items: Array<{
									id: string;
									name: string;
									sequenceOrder: number;
								}>;
						  }
						| undefined
				)?.items ?? [];
			return items.map((stage) => ({
				id: stage.id,
				name: stage.name,
				editionId: edition.id,
				editionName: edition.name,
				sequenceOrder: stage.sequenceOrder,
			}));
		})
		.sort((a, b) => a.sequenceOrder - b.sequenceOrder);

	// Una URL profunda de edición/etapa manda: el contexto la adopta.
	React.useEffect(() => {
		if (!href) return;
		try {
			const url = new URL(href, "http://admin.local");
			const fromUrl = url.searchParams.get("tournamentId");
			if (fromUrl && tournaments.some((t) => t.id === fromUrl)) {
				setActiveId((current) => (current === fromUrl ? current : fromUrl));
			}
			const stageMatch = /^\/admin\/stages\/([0-9a-f-]+)/i.exec(url.pathname);
			if (stageMatch?.[1]) {
				setActiveStageIdState((current) =>
					current === stageMatch[1] ? current : (stageMatch[1] ?? ""),
				);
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

	React.useEffect(() => {
		if (activeStageId && stages.some((stage) => stage.id === activeStageId)) {
			return;
		}
		setActiveStageIdState((current) => {
			if (current && stages.some((stage) => stage.id === current))
				return current;
			return stages[0]?.id ?? "";
		});
	}, [stages, activeStageId]);

	const setActiveTournamentId = React.useCallback((id: string) => {
		setActiveId(id);
		try {
			if (id) window.localStorage.setItem(STORAGE_KEY, id);
			else window.localStorage.removeItem(STORAGE_KEY);
		} catch {
			// Sin almacenamiento, el contexto dura la sesión.
		}
	}, []);

	const setActiveStageId = React.useCallback((id: string) => {
		setActiveStageId(id);
		try {
			if (id) window.localStorage.setItem(STAGE_STORAGE_KEY, id);
			else window.localStorage.removeItem(STAGE_STORAGE_KEY);
		} catch {
			// Sin almacenamiento, el contexto dura la sesión.
		}
	}, []);

	const activeTournament = tournaments.find((t) => t.id === activeId);
	const activeStage = stages.find((stage) => stage.id === activeStageId);

	return (
		<ActiveTournamentContext.Provider
			value={{
				tournaments,
				activeTournamentId: activeId,
				activeTournament,
				setActiveTournamentId,
				stages,
				activeStageId,
				activeStage,
				setActiveStageId,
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

export function ActiveStageSelect({ className }: { className?: string }) {
	const { stages, activeStageId, setActiveStageId, activeTournamentId } =
		useActiveTournament();
	const navigate = useNavigate();
	return (
		<SearchableSelect
			ariaLabel="Etapa activa"
			value={activeStageId}
			onChange={(id) => {
				setActiveStageId(id);
				const stage = stages.find((item) => item.id === id);
				if (stage) {
					// La selección lleva a la etapa; las secciones viven en sus tabs.
					void navigate({
						to: "/admin/stages/$stageId",
						params: { stageId: stage.id },
						search: {
							editionId: stage.editionId,
							tournamentId: activeTournamentId,
						},
					});
				}
			}}
			options={stages.map((stage) => ({
				value: stage.id,
				label: `${stage.name} · ${stage.editionName}`,
			}))}
			placeholder={stages.length === 0 ? "Sin etapas" : "Buscar etapa…"}
			emptyText="El torneo no tiene etapas"
			className={className}
		/>
	);
}
