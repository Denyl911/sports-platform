import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { getQueryClient } from "./lib/queryClient";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
	const queryClient = getQueryClient();
	const router = createTanStackRouter({
		routeTree,
		context: { queryClient },
		scrollRestoration: true,
		defaultPreload: "intent",
		defaultPreloadStaleTime: 0,
	});

	// Los loaders llenan el QueryClient en el servidor; esto lo deshidrata en
	// el HTML y lo hidrata en el cliente antes del primer render, así el HTML
	// del servidor coincide y la página no vuelve a pedir los mismos datos.
	// `wrapQueryClient: false` porque AppProviders ya monta el provider con
	// este mismo cliente (el del contexto del router).
	setupRouterSsrQueryIntegration({
		router,
		queryClient,
		wrapQueryClient: false,
	});

	return router;
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
