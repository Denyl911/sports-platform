import type {
	CreateInvitation,
	InvitationInfo,
	InvitationResponse,
	RegisterWithInvitation,
} from "@sports/schemas";
import {
	type UseMutationOptions,
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { type ApiClient, unwrap } from "../client";
import { queryKeys } from "../queryKeys";

export function useInvitationInfo(
	token: string,
	options?: Omit<
		UseQueryOptions<unknown, Error, InvitationInfo, readonly unknown[]>,
		"queryKey" | "queryFn"
	>,
) {
	return useQuery({
		queryKey: queryKeys.invitations.info(token),
		queryFn: async () => {
			const client = await import("../client").then((m) =>
				m.createApiClient({}),
			);
			const res = await client.invitations({ token }).get();
			return res.data as InvitationInfo;
		},
		...(options as unknown as object),
	});
}

/**
 * Invitaciones de una etapa: el link que ya se compartió, sus usos y su
 * vencimiento. Es la lectura que la pantalla de inscripciones muestra al lado
 * del formulario para crear una nueva.
 */
export function useStageInvitations(
	client: ApiClient,
	stageId: string,
	options?: Omit<
		UseQueryOptions<unknown, Error, unknown, readonly unknown[]>,
		"queryKey" | "queryFn"
	>,
) {
	return useQuery({
		queryKey: queryKeys.invitations.byStage(stageId),
		queryFn: () => unwrap(client.invitations.stage({ stageId }).get()),
		enabled: !!stageId && options?.enabled !== false,
		...((options as unknown as object) ?? ({} as object)),
	});
}

export function useRegisterWithInvitation(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<
			unknown,
			Error,
			{ token: string; body: RegisterWithInvitation }
		>,
		"mutationFn"
	>,
) {
	return useMutation({
		mutationFn: ({
			token,
			body,
		}: {
			token: string;
			body: RegisterWithInvitation;
		}) =>
			unwrap(client.invitations({ token }).register.post(body)) as Promise<{
				success: true;
			}>,
		...((options as unknown as object) ?? ({} as object)),
	});
}

export function useCreateInvitation(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<unknown, Error, CreateInvitation>,
		"mutationFn"
	>,
) {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (body: CreateInvitation) =>
			unwrap(client.invitations.post(body)) as Promise<InvitationResponse>,
		...((options as unknown as object) ?? ({} as object)),
		onSuccess: (data, variables, onMutateResult, context) => {
			qc.invalidateQueries({
				queryKey: queryKeys.invitations.byStage(variables.stageId),
			});
			options?.onSuccess?.(data, variables, onMutateResult, context);
		},
	});
}

export function useDeactivateInvitation(
	client: ApiClient,
	options?: Omit<UseMutationOptions<unknown, Error, string>, "mutationFn">,
) {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (token: string) =>
			unwrap(client.invitations({ token }).delete(undefined, undefined)),
		...((options as unknown as object) ?? ({} as object)),
		onSuccess: (data, token, onMutateResult, context) => {
			qc.invalidateQueries({ queryKey: queryKeys.invitations.all() });
			options?.onSuccess?.(data, token, onMutateResult, context);
		},
	});
}
