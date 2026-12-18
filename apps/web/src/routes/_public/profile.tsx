import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "../../components/ProfileView";

export const Route = createFileRoute("/_public/profile")({
	head: () => ({
		meta: [{ title: "Mi perfil — Sports Platform" }],
	}),
	component: PublicProfilePage,
});

function PublicProfilePage() {
	return (
		<div className="page-wrap px-4 py-8 sm:px-6 sm:py-12">
			<ProfileView />
		</div>
	);
}
