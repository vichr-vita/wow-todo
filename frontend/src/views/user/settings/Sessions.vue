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
// browser, "Console" or "Add-on" for a tool. The full agent shows in the row's tooltip.
function deviceName(info = ''): string {
	const browser = [['Edg/', 'Edge'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']]
		.find(([token]) => info.includes(token))?.[1]
	const system = [['Windows', 'Windows'], ['Android', 'Android'], ['iPhone', 'iOS'], ['iPad', 'iOS'], ['Mac OS X', 'macOS'], ['Linux', 'Linux']]
		.find(([token]) => info.includes(token))?.[1]
	if (browser) {
		return system ? t('user.settings.sessions.deviceName', {browser, system}) : browser
	}
	const kind = [['curl/', 'commandLine'], ['Wget/', 'commandLine'], ['HTTPie/', 'commandLine'], ['node', 'script'], ['python', 'script'], ['Go-http-client', 'script']]
		.find(([token]) => info.toLowerCase().startsWith(token.toLowerCase()))?.[1] ?? 'otherApp'
	return t(`user.settings.sessions.${kind}`)
}

const groups = computed(() => {
	const current = sessions.value.filter(session => session.id === authStore.currentSessionId)
	const others = sessions.value.filter(session => session.id !== authStore.currentSessionId)
	return [
		{key: 'current', title: t('user.settings.sessions.current'), sessions: current},
		{key: 'others', title: t('user.settings.sessions.others'), sessions: others},
	].filter(group => group.sessions.length > 0)
})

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
			class="loader-container"
			:class="{'is-loading': reloading}"
		>
			<!-- Listed like the realm list: this device on its own, then every other one. -->
			<section
				v-for="group in groups"
				:key="group.key"
				class="session-group"
			>
				<h3 class="session-group__title">
					{{ group.title }}
				</h3>
				<table class="table">
					<thead class="is-sr-only">
						<tr>
							<th>{{ $t('user.settings.sessions.deviceInfo') }}</th>
							<th>{{ $t('user.settings.sessions.ipAddress') }}</th>
							<th>{{ $t('user.settings.sessions.lastActive') }}</th>
							<th>{{ $t('misc.actions') }}</th>
						</tr>
					</thead>
					<tbody>
						<tr
							v-for="session in group.sessions"
							:key="session.id"
						>
							<td
								v-tooltip="session.device_info"
								class="session-name"
							>
								{{ deviceName(session.device_info) }}
							</td>
							<td
								class="session-address"
							>
								{{ session.ip_address }}
							</td>
							<td>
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
			</section>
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
.session-group + .session-group {
	margin-block-start: wow-px(10);
}

// A gold group label over its rows, like the realm list's category headers.
.session-group__title {
	@include wow-text-gold;
	margin-block-end: wow-px(2);
	font-family: $wow-font;
	font-size: 1em;
	font-weight: 400;
}

// Both groups share one set of column widths, so their rows line up. On a phone the
// Options panel stacks each row: the device, then its address, last seen and Log Out.
.session-group .table {
	@media screen and (min-width: $tablet) {
		table-layout: fixed;
		inline-size: 100%;
	}

	@media screen and (min-width: $tablet) {
		td:nth-child(1) {
			inline-size: 38%;
		}

		td:nth-child(2) {
			inline-size: 20%;
		}

		td:nth-child(3) {
			inline-size: 24%;
		}
	}
}

.session-name {
	@include wow-text-highlight;
}

.session-address {
	color: var(--wow-gray);
}
</style>
