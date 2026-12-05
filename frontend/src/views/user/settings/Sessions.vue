<script setup lang="ts">
import {
	ref,
	computed,
} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRouteQuery} from '@vueuse/router'

import {useTitle} from '@/composables/useTitle'
import {useClampedPage} from '@/composables/useClampedPage'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {useAuthStore} from '@/stores/auth'
import {formatDateSince} from '@/helpers/time/formatDate'
import {useQuery} from '@tanstack/vue-query'
import {sessionsQuery, useDeleteSessionMutation} from '@/client/queries/sessions'
import {normalizePageNumber} from '@/client/queries/pagination'
import type {Session} from '@/client/generated'
import ErrorMessage from '@/components/misc/Error.vue'
import Pagination from '@/components/misc/Pagination.vue'

const {t} = useI18n({useScope: 'global'})
useTitle(() => `${t('user.settings.sessions.title')} - ${t('user.settings.title')}`)

const authStore = useAuthStore()
const page = useRouteQuery('page', '1', {transform: normalizePageNumber})
const sessionQuery = useQuery(computed(() => sessionsQuery(page.value)))
const sessions = computed(() => sessionQuery.data.value?.items ?? [])
const totalPages = computed(() => sessionQuery.data.value?.total_pages ?? 0)
useClampedPage(page, sessionQuery)
const reloading = useDelayedLoading(sessionQuery.isPlaceholderData)
const deleteMutation = useDeleteSessionMutation()

const showDeleteModal = ref(false)
const sessionToDelete = ref<Session | null>(null)

// A user agent in words, the way a roster names a character: "Chrome on Linux" for a
// browser, "Command line" or "Script" for a tool. Tools keep the agent they sent as detail.
function deviceName(info = ''): {name: string, detail?: string} {
	const browser = [['Edg/', 'Edge'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']]
		.find(([token]) => info.includes(token))?.[1]
	const system = [['Windows', 'Windows'], ['Android', 'Android'], ['iPhone', 'iOS'], ['iPad', 'iOS'], ['Mac OS X', 'macOS'], ['Linux', 'Linux']]
		.find(([token]) => info.includes(token))?.[1]
	if (browser) {
		return {name: system ? t('user.settings.sessions.deviceName', {browser, system}) : browser}
	}
	const kind = [['curl/', 'commandLine'], ['Wget/', 'commandLine'], ['HTTPie/', 'commandLine'], ['node', 'script'], ['python', 'script'], ['Go-http-client', 'script']]
		.find(([token]) => info.toLowerCase().startsWith(token.toLowerCase()))?.[1] ?? 'otherApp'
	return {name: t(`user.settings.sessions.${kind}`), detail: info || undefined}
}

function confirmDelete(session: Session) {
	sessionToDelete.value = session
	showDeleteModal.value = true
}

async function deleteSession() {
	if (deleteMutation.isPending.value) return
	if (!sessionToDelete.value?.id) return

	try {
		await deleteMutation.mutateAsync(sessionToDelete.value.id)
	} catch { return }
	showDeleteModal.value = false
	sessionToDelete.value = null
}
</script>

<template>
	<Card
		:title="$t('user.settings.sessions.title')"
		:loading="sessionQuery.isPending.value"
	>
		<p class="mbe-4">
			{{ $t('user.settings.sessions.description') }}
		</p>

		<ErrorMessage v-if="sessionQuery.isError.value" />

		<div
			v-if="sessions.length > 0"
			class="has-horizontal-overflow loader-container"
			:class="{'is-loading': reloading}"
		>
			<table class="table">
				<thead>
					<tr>
						<th>{{ $t('user.settings.sessions.deviceInfo') }}</th>
						<th>{{ $t('user.settings.sessions.ipAddress') }}</th>
						<th>{{ $t('user.settings.sessions.lastActive') }}</th>
						<th class="has-text-end">
							{{ $t('misc.actions') }}
						</th>
					</tr>
				</thead>
				<tbody>
					<tr
						v-for="session in sessions"
						:key="session.id"
					>
						<td
							:data-label="$t('user.settings.sessions.deviceInfo')"
							:title="session.device_info"
						>
							{{ deviceName(session.device_info).name }}
							<span
								v-if="session.id === authStore.currentSessionId"
								class="current-session mis-2"
							>
								{{ $t('user.settings.sessions.current') }}
							</span>
							<span
								v-if="deviceName(session.device_info).detail"
								class="device-detail"
							>
								{{ deviceName(session.device_info).detail }}
							</span>
						</td>
						<td :data-label="$t('user.settings.sessions.ipAddress')">
							{{ session.ip_address }}
						</td>
						<td :data-label="$t('user.settings.sessions.lastActive')">
							{{ formatDateSince(session.last_active) }}
						</td>
						<td class="has-text-end">
							<XButton
								v-if="session.id !== authStore.currentSessionId"
								variant="secondary"
								:wrap="false"
								@click="confirmDelete(session)"
							>
								{{ $t('user.settings.sessions.logOut') }}
							</XButton>
						</td>
					</tr>
				</tbody>
			</table>
		</div>

		<p v-else-if="!sessionQuery.isPending.value && !sessionQuery.isError.value">
			{{ $t('user.settings.sessions.noOtherSessions') }}
		</p>

		<Pagination
			:total-pages="totalPages"
			:current-page="page"
		/>

		<Modal
			:enabled="showDeleteModal"
			@close="showDeleteModal = false"
			@submit="deleteSession()"
		>
			<template #header>
				{{ $t('user.settings.sessions.delete.header') }}
			</template>

			<template #text>
				<p>
					{{ $t('user.settings.sessions.delete.text') }}
				</p>
			</template>
		</Modal>
	</Card>
</template>

<style lang="scss" scoped>
// Marked in green like a friendly name in a Classic roster.
.current-session {
	color: var(--wow-green);
	white-space: nowrap;
}

// The agent a tool sent, small and grey under its name, like a roster's zone line.
.device-detail {
	display: block;
	color: var(--wow-gray);
	font-size: .8em;
	overflow-wrap: anywhere;
}
</style>
