import { DomainError } from "../services/errors";

// Contador en memoria por proceso, ventana fija: suficiente para frenar
// fuerza bruta y spam de alta en un despliegue de una instancia.
// shortcut: la memoria es de este proceso; con varias instancias cada una
// limita por su cuenta, mover a un store compartido cuando haya más de una.
type Entry = { count: number; resetAt: number };

const hits = new Map<string, Entry>();
const MAX_KEYS = 5000;

export function assertWithinRateLimit(
	key: string,
	limit: number,
	windowMs: number,
): void {
	const now = Date.now();
	const entry = hits.get(key);
	if (!entry || entry.resetAt <= now) {
		hits.set(key, { count: 1, resetAt: now + windowMs });
	} else if (entry.count >= limit) {
		throw DomainError.tooManyRequests(
			"Demasiados intentos. Esperá un momento y volvé a probar.",
		);
	} else {
		entry.count += 1;
	}
	// Sin timer: se limpia al crecer el mapa, no en un intervalo eterno.
	if (hits.size > MAX_KEYS) {
		for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
	}
}

// Dirección del cliente para la clave. `server` es null cuando no hay listener
// (tests con treaty(app)); ahí cae al header o a una clave común.
export function clientAddress(
	request: Request,
	server: {
		requestIP?: (request: Request) => { address: string } | null;
	} | null,
): string {
	return (
		server?.requestIP?.(request)?.address ??
		request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
		"unknown"
	);
}

// Solo tests: cada suite arranca con el contador limpio.
export function _resetRateLimits(): void {
	hits.clear();
}
