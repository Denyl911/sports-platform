import type {
	PresignedUrlRequest,
	PresignedUrlResponse,
	RegisterWithInvitation,
	RegistrationDetail,
	RegistrationPlayerCreate,
	RegistrationReview,
	RegistrationUpdate,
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

const tokenHeaders = (token: string) => ({ "x-registration-token": token });

/** Ficha de la inscripción para el capitán (token de edición). */
export function useRegistration(
	client: ApiClient,
	id: string,
	token: string,
	options?: Omit<
		UseQueryOptions<unknown, Error, RegistrationDetail, readonly unknown[]>,
		"queryKey" | "queryFn"
	>,
) {
	return useQuery({
		queryKey: queryKeys.registrations.lifecycle(id),
		queryFn: () =>
			unwrap(
				client["tournament-registrations"]({ id }).get({
					headers: tokenHeaders(token),
				}),
			) as Promise<RegistrationDetail>,
		enabled: !!id && !!token && options?.enabled !== false,
		...((options as unknown as object) ?? ({} as object)),
	});
}

/** Ficha completa para el organizador (sin token de capitán). */
export function useRegistrationForReview(
	client: ApiClient,
	id: string,
	options?: Omit<
		UseQueryOptions<unknown, Error, RegistrationDetail, readonly unknown[]>,
		"queryKey" | "queryFn"
	>,
) {
	return useQuery({
		queryKey: queryKeys.registrations.lifecycle(`${id}:review`),
		queryFn: () =>
			unwrap(
				client["tournament-registrations"]({ id }).review.get(),
			) as Promise<RegistrationDetail>,
		enabled: !!id && options?.enabled !== false,
		...((options as unknown as object) ?? ({} as object)),
	});
}

/** Crea el borrador desde el link; devuelve el token de edición una vez. */
export function useCreateRegistration(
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
			unwrap(
				client.invitations({ token })["tournament-registrations"].post(body),
			) as Promise<{
				registration: { id: string; status: string };
				team: { id: string; name: string };
				editToken: string;
			}>,
		...(options as unknown as object),
	});
}

export function useUpdateRegistration(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<
			unknown,
			Error,
			{ id: string; token: string; body: RegistrationUpdate }
		>,
		"mutationFn"
	>,
) {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			token,
			body,
		}: {
			id: string;
			token: string;
			body: RegistrationUpdate;
		}) =>
			unwrap(
				client["tournament-registrations"]({ id }).patch(body, {
					headers: tokenHeaders(token),
				}),
			),
		onSuccess: (_data, vars, _result, context) => {
			qc.invalidateQueries({
				queryKey: queryKeys.registrations.lifecycle(vars.id),
			});
			options?.onSuccess?.(_data, vars, _result, context);
		},
		...(options as unknown as object),
	});
}

export function useSubmitRegistration(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<unknown, Error, { id: string; token: string }>,
		"mutationFn"
	>,
) {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, token }: { id: string; token: string }) =>
			unwrap(
				client["tournament-registrations"]({ id }).submit.post(undefined, {
					headers: tokenHeaders(token),
				}),
			),
		onSuccess: (_data, vars, _result, context) => {
			qc.invalidateQueries({
				queryKey: queryKeys.registrations.lifecycle(vars.id),
			});
			options?.onSuccess?.(_data, vars, _result, context);
		},
		...(options as unknown as object),
	});
}

export function useAddRegistrationPlayer(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<
			unknown,
			Error,
			{ id: string; token: string; body: RegistrationPlayerCreate }
		>,
		"mutationFn"
	>,
) {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			token,
			body,
		}: {
			id: string;
			token: string;
			body: RegistrationPlayerCreate;
		}) =>
			unwrap(
				client["tournament-registrations"]({ id }).players.post(body, {
					headers: tokenHeaders(token),
				}),
			),
		onSuccess: (_data, vars, _result, context) => {
			qc.invalidateQueries({
				queryKey: queryKeys.registrations.lifecycle(vars.id),
			});
			options?.onSuccess?.(_data, vars, _result, context);
		},
		...(options as unknown as object),
	});
}

export function useUpdateRegistrationPlayer(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<
			unknown,
			Error,
			{
				id: string;
				playerId: string;
				token: string;
				body: Partial<RegistrationPlayerCreate>;
			}
		>,
		"mutationFn"
	>,
) {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			playerId,
			token,
			body,
		}: {
			id: string;
			playerId: string;
			token: string;
			body: Partial<RegistrationPlayerCreate>;
		}) =>
			unwrap(
				client["tournament-registrations"]({ id })
					.players({ playerId })
					.patch(body, { headers: tokenHeaders(token) }),
			),
		onSuccess: (_data, vars, _result, context) => {
			qc.invalidateQueries({
				queryKey: queryKeys.registrations.lifecycle(vars.id),
			});
			options?.onSuccess?.(_data, vars, _result, context);
		},
		...(options as unknown as object),
	});
}

export function useDeleteRegistrationPlayer(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<
			unknown,
			Error,
			{ id: string; playerId: string; token: string }
		>,
		"mutationFn"
	>,
) {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			playerId,
			token,
		}: {
			id: string;
			playerId: string;
			token: string;
		}) =>
			unwrap(
				client["tournament-registrations"]({ id })
					.players({ playerId })
					.delete(undefined, { headers: tokenHeaders(token) }),
			),
		onSuccess: (_data, vars, _result, context) => {
			qc.invalidateQueries({
				queryKey: queryKeys.registrations.lifecycle(vars.id),
			});
			options?.onSuccess?.(_data, vars, _result, context);
		},
		...(options as unknown as object),
	});
}

export function useRegistrationMediaUpload(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<
			unknown,
			Error,
			{ id: string; token: string; body: PresignedUrlRequest }
		>,
		"mutationFn"
	>,
) {
	return useMutation({
		mutationFn: ({
			id,
			token,
			body,
		}: {
			id: string;
			token: string;
			body: PresignedUrlRequest;
		}) =>
			unwrap(
				client["tournament-registrations"]({ id }).media["presigned-url"].post(
					body,
					{
						headers: tokenHeaders(token),
					},
				),
			) as Promise<PresignedUrlResponse>,
		...(options as unknown as object),
	});
}

/** Cola de revisión de una edición (sesión de organizador). */
export function useRegistrationsByEdition(
	client: ApiClient,
	editionId: string,
	options?: Omit<
		UseQueryOptions<unknown, Error, unknown, readonly unknown[]>,
		"queryKey" | "queryFn"
	>,
) {
	return useQuery({
		queryKey: queryKeys.registrations.byEdition(editionId),
		queryFn: () =>
			unwrap(
				client.tournaments
					.editions({ editionId })
					["tournament-registrations"].get(),
			),
		enabled: !!editionId && options?.enabled !== false,
		...((options as unknown as object) ?? ({} as object)),
	});
}

export function useReviewRegistration(
	client: ApiClient,
	options?: Omit<
		UseMutationOptions<
			unknown,
			Error,
			{ id: string; body: RegistrationReview }
		>,
		"mutationFn"
	>,
) {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, body }: { id: string; body: RegistrationReview }) =>
			unwrap(client["tournament-registrations"]({ id }).review.post(body)),
		onSuccess: (_data, vars, _result, context) => {
			qc.invalidateQueries({ queryKey: queryKeys.registrations.all() });
			options?.onSuccess?.(_data, vars, _result, context);
		},
		...(options as unknown as object),
	});
}
