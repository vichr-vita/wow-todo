import {mutationOptions, type QueryClient, type QueryKey} from '@tanstack/vue-query'
import {
	assertClientRequestContext,
	captureClientRequestContext,
	isClientRequestContextCurrent,
	isRequestContextAbort,
	type ClientRequestContext,
} from '@/client/requestContext'
import {error, success} from '@/message'

export function contextMutationOptions<TData, TInput, TOptimistic = undefined>(options: {
	mutationFn: (input: TInput, context: {request: ClientRequestContext, client: QueryClient}) => Promise<TData>
	optimistic?: {
		queryKeys: (input: TInput, client: QueryClient) => readonly QueryKey[]
		update: (input: TInput, client: QueryClient) => TOptimistic
	}
	onSuccess?: (data: TData, input: TInput, client: QueryClient, optimistic: TOptimistic) => void
	onSettled?: (input: TInput, client: QueryClient, optimistic: TOptimistic) => Promise<unknown>
	successMessage?: (data: TData, input: TInput) => string | undefined
	toastError?: (input: TInput) => boolean
}) {
	return mutationOptions({
		onMutate: async (input: TInput, {client}) => {
			const request = captureClientRequestContext()
			if (!options.optimistic) {
				return {request, previous: [], interrupted: [], optimistic: undefined as TOptimistic}
			}
			const queryKeys = options.optimistic.queryKeys(input, client)
			// Cancelling reverts a fetch to its old data, which drops whatever it was loading (a task just
			// created elsewhere), so these are fetched again once the write has settled.
			const interrupted = queryKeys.flatMap(queryKey => client.getQueryCache()
				.findAll({queryKey, fetchStatus: 'fetching'})
				.map(query => query.queryKey))
			await Promise.all(queryKeys.map(queryKey => client.cancelQueries({queryKey})))
			assertClientRequestContext(request)
			const previous = queryKeys.flatMap(queryKey => client.getQueriesData({queryKey}))
			return {request, previous, interrupted, optimistic: options.optimistic.update(input, client)}
		},
		mutationFn: async (input: TInput, {client}) => {
			const request = captureClientRequestContext()
			const data = await options.mutationFn(input, {
				request,
				client,
			})
			assertClientRequestContext(request)
			return data
		},
		onSuccess: (data, input, context, {client}) => {
			assertClientRequestContext(context.request)
			options.onSuccess?.(data, input, client, context.optimistic)
			const message = options.successMessage?.(data, input)
			if (message) success({message})
		},
		onError: (cause, input, context, {client}) => {
			if (!context || !isClientRequestContextCurrent(context.request)) return
			for (const [queryKey, previous] of context.previous) {
				if (previous !== undefined) client.setQueryData(queryKey, previous)
			}
			if (!isRequestContextAbort(cause) && (options.toastError?.(input) ?? true)) error(cause)
		},
		onSettled: async (_data, cause, input, context, {client}) => {
			if (context && isClientRequestContextCurrent(context.request) && !isRequestContextAbort(cause)) {
				await options.onSettled?.(input, client, context.optimistic)
				assertClientRequestContext(context.request)
				await Promise.all(context.interrupted.map(queryKey => client.invalidateQueries({
					queryKey,
					exact: true,
					refetchType: 'active',
				})))
			}
		},
	})
}
