import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AdminBreadcrumbs } from "../../../components/AdminBreadcrumbs";
import { AdminPageHeader } from "../../../components/AdminPageHeader";
import { CreateTournamentWizard } from "../../../components/CreateTournamentWizard";

export const Route = createFileRoute("/admin/tournaments/new")({
	component: NewTournamentPage,
});

function NewTournamentPage() {
	const navigate = useNavigate();
	return (
		<div className="space-y-6">
			<AdminBreadcrumbs
				pieces={[
					{ label: "Torneos", to: "/admin/tournaments" },
					{ label: "Nuevo torneo" },
				]}
			/>
			<AdminPageHeader
				title="Nuevo torneo"
				description="Deporte, torneo, edición y primera etapa. Después inscribís equipos."
			/>
			<CreateTournamentWizard
				onClose={() => void navigate({ to: "/admin/tournaments" })}
			/>
		</div>
	);
}
