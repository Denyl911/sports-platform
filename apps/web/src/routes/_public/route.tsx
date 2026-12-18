import { createFileRoute, Outlet } from "@tanstack/react-router";
import Header from "../../components/Header";
import SiteFooter from "../../components/SiteFooter";

export const Route = createFileRoute("/_public")({
	component: PublicLayout,
});

/** Shell público: header flotante, contenido y pie. El admin y las rutas de
 * acceso (login, registro, invitación) viven fuera de este layout. */
function PublicLayout() {
	return (
		<>
			<Header />
			<main id="main" className="flex-1 scroll-mt-24">
				<Outlet />
			</main>
			<SiteFooter />
		</>
	);
}
