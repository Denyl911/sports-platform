/**
 * El torneo seguido sin cuenta: un único favorito en localStorage, compartido
 * por la ficha pública (botón seguir), el Header y la home («Mi torneo»).
 *
 * `useFavorite` lee con `useSyncExternalStore`: el snapshot es una referencia
 * cacheada (parsear en cada lectura rompería la igualdad de Object.is) y se
 * actualiza con las escrituras locales y con el evento `storage` de otras
 * pestañas. En SSR no hay ventana: el favorito es null hasta hidratar.
 */

import { useSyncExternalStore } from "react";

export type FavoriteTournament = { id: string; name: string; slug?: string };

const STORAGE_KEY = "sports-platform:favorite-tournament";
const CHANGE_EVENT = "sports-platform:favorite-changed";

function readStorage(): FavoriteTournament | null {
	if (typeof window === "undefined") return null;
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as {
			id?: unknown;
			name?: unknown;
			slug?: unknown;
		};
		if (
			typeof parsed.id === "string" &&
			typeof parsed.name === "string" &&
			parsed.id &&
			parsed.name
		) {
			return {
				id: parsed.id,
				name: parsed.name,
				// Los favoritos viejos no tienen slug: el header cae a /matches.
				...(typeof parsed.slug === "string" && parsed.slug
					? { slug: parsed.slug }
					: {}),
			};
		}
		return null;
	} catch {
		return null;
	}
}

let snapshot: FavoriteTournament | null = readStorage();

/** El torneo seguido hoy (null si no hay). Lectura sincrónica, sin hook. */
export function getFavorite(): FavoriteTournament | null {
	return snapshot;
}

/** Sigue un torneo: reemplaza al anterior (solo se sigue uno). */
export function subscribeFavorite(tournament: FavoriteTournament): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tournament));
	} catch {
		// Storage lleno o bloqueado: el favorito vive solo en memoria.
	}
	snapshot = tournament;
	window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Deja de seguir el torneo actual. */
export function clearFavorite(): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.removeItem(STORAGE_KEY);
	} catch {
		// Sin storage no hay nada que limpiar.
	}
	snapshot = null;
	window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribeStore(onChange: () => void): () => void {
	if (typeof window === "undefined") return () => {};
	const onStorage = (event: StorageEvent) => {
		if (event.key !== STORAGE_KEY && event.key !== null) return;
		snapshot = readStorage();
		onChange();
	};
	window.addEventListener(CHANGE_EVENT, onChange);
	window.addEventListener("storage", onStorage);
	return () => {
		window.removeEventListener(CHANGE_EVENT, onChange);
		window.removeEventListener("storage", onStorage);
	};
}

/** El torneo seguido, reactivo entre pestañas y dentro de la misma. */
export function useFavorite(): FavoriteTournament | null {
	return useSyncExternalStore(subscribeStore, getFavorite, () => null);
}
