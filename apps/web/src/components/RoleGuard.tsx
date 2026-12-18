import { useMyTournamentMembership } from "@sports/api-client/hooks";
import { Navigate } from "@tanstack/react-router";
import type * as React from "react";
import { api } from "../lib/api";
import { type AuthUser, useAuth } from "../lib/auth";

export function RoleGuard({
	children,
	roles,
	fallback = "/auth/login",
}: {
	children: React.ReactNode;
	roles: AuthUser["role"][];
	fallback?: string;
}) {
	const { user, isLoading, hasRole } = useAuth();

	if (isLoading) {
		return (
			<div className="flex min-h-[calc(100dvh-9rem)] items-center justify-center text-sm text-muted-foreground">
				Cargando…
			</div>
		);
	}
	if (!user) return <Navigate to={fallback} />;
	if (!hasRole(...roles)) {
		return (
			<div className="page-wrap py-8 sm:py-12">
				<div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-foreground">
					No tienes permisos para esta sección. Requiere: {roles.join(", ")}
				</div>
			</div>
		);
	}
	return <>{children}</>;
}

// Guard espejando requireGlobalRole / requireTournamentRole del backend.
// Ahora usa GET /tournaments/:id/members/me para verificar membresía real.
export function useCanTournamentRole(
	tournamentId: string | null,
	...roles: AuthUser["role"][]
): { can: boolean; isLoading: boolean } {
	const { user, hasRole, isLoading: authLoading } = useAuth();
	const shouldBypass = !!user && hasRole("super_admin", "admin");
	const { data, isPending, error } = useMyTournamentMembership(
		api,
		tournamentId ?? "",
		{
			enabled: !!tournamentId && !!user && !shouldBypass,
			retry: false,
		},
	);

	if (authLoading) return { can: false, isLoading: true };
	if (!user || !tournamentId) return { can: false, isLoading: false };
	// El bypass no consulta la membresía: su query deshabilitada queda
	// `isPending` y no debe confundirse con una carga.
	if (shouldBypass) return { can: true, isLoading: false };
	if (isPending) return { can: false, isLoading: true };
	if (error || !data) return { can: false, isLoading: false };
	const membership = data as { role: string };
	return {
		can: roles.includes(membership.role as AuthUser["role"]),
		isLoading: false,
	};
}
