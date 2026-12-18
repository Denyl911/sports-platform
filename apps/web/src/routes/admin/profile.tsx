import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "../../components/ProfileView";

export const Route = createFileRoute("/admin/profile")({
	head: () => ({
		meta: [{ title: "Mi perfil — Panel" }],
	}),
	component: AdminProfilePage,
});

/** El perfil dentro del panel: mismo contenido, con el sidebar del admin. */
function AdminProfilePage() {
	return <ProfileView />;
}
