<script setup lang="ts">
import {computed, ref} from 'vue'
import {useI18n} from 'vue-i18n'
import {useQuery} from '@tanstack/vue-query'
import {allApiTokensQuery, mcpInfoQuery, useDeleteApiTokenMutation} from '@/client/queries/apiTokens'
import type {ApiToken as IApiToken} from '@/client/generated'
import type {ApiTokenPreset, ApiTokenPresetGroups} from '@/helpers/apiToken'
import ApiTokenForm from '@/components/token/ApiTokenForm.vue'
import McpClientGuide from '@/components/token/McpClientGuide.vue'
import KeyRing from '@/components/token/KeyRing.vue'
import XButton from '@/components/input/Button.vue'
import CopyAddress from './CopyAddress.vue'
import Message from '@/components/misc/Message.vue'
import ErrorMessage from '@/components/misc/Error.vue'
import {useTitle} from '@/composables/useTitle'
import {MCP_HELP} from '@/urls'

defineOptions({name: 'McpSettings'})

const {t} = useI18n({useScope: 'global'})
useTitle(() => `${t('user.settings.mcp.title')} - ${t('user.settings.title')}`)
const {data: info, isPending: infoPending, isError: infoError} = useQuery(mcpInfoQuery())
const {
	data: allTokens,
	isPending: tokensPending,
	isError: tokensError,
} = useQuery(allApiTokensQuery())
const deleteMutation = useDeleteApiTokenMutation()
const endpoint = computed(() => info.value?.endpoint ?? '')
const tokens = computed(() => (allTokens.value ?? []).filter(token => token.permissions?.mcp?.includes('access')))
const loading = computed(() => infoPending.value || tokensPending.value)
const loadFailed = computed(() => infoError.value || tokensError.value)
const showCreateForm = ref(false)
const newToken = ref('')
const tokenToDelete = ref<IApiToken>()
const showDeleteModal = ref(false)

function presetGroups(groups: Record<string, string | string[] | null> = {}): ApiTokenPresetGroups {
	return Object.fromEntries(Object.entries(groups).map(([group, permissions]) => [
		group,
		permissions === '*' ? '*' : Array.isArray(permissions) ? permissions : [],
	]))
}

const presets = computed<ApiTokenPreset[]>(() => info.value ? [
	{id: 'readOnly', groups: presetGroups(info.value.presets?.read_only)},
	{id: 'typed', groups: presetGroups(info.value.presets?.typed)},
	{id: 'fullAccess', groups: presetGroups(info.value.presets?.full)},
] : [])
const initialScopes = computed(() => Object.entries(info.value?.presets?.typed ?? {})
	.flatMap(([group, permissions]) => (permissions ?? []).map(permission => `${group}:${permission}`))
	.join(','))

function onTokenCreated(token: IApiToken) {
	newToken.value = token.token ?? ''
	showCreateForm.value = false
}

function done() { newToken.value = '' }

async function deleteToken() {
	const token = tokenToDelete.value
	if (!token?.id) return
	tokenToDelete.value = undefined
	showDeleteModal.value = false
	try { await deleteMutation.mutateAsync(token.id) } catch { /* Mutation reports the error. */ }
}
</script>

<template>
	<Card
		:title="t('user.settings.mcp.title')"
		:loading="loading"
	>
		<p>
			{{ t('user.settings.mcp.intro') }}
			<a
				:href="MCP_HELP"
				target="_blank"
				rel="noreferrer"
			>{{ t('user.settings.mcp.more') }}</a>
		</p>
		<ErrorMessage v-if="loadFailed" />
		<template v-if="info">
			<CopyAddress
				:address="endpoint"
				:label="t('user.settings.mcp.endpoint')"
			/>
			<template v-if="newToken">
				<Message
					variant="success"
					class="mbe-4"
				>
					{{ t('user.settings.mcp.created') }}<br>
					{{ t('user.settings.apiTokens.tokenCreatedNotSeeAgain') }}
				</Message>
				<McpClientGuide
					:endpoint="endpoint"
					:token="newToken"
				/>
				<XButton
					class="mbs-4"
					@click="done"
				>
					{{ t('task.attributes.done') }}
				</XButton>
			</template>
			<template v-else>
				<h5 class="section-title">
					{{ t('user.settings.mcp.tokens') }}
				</h5>
				<KeyRing
					v-if="!showCreateForm"
					:tokens="tokens"
					@delete="token => {tokenToDelete = token; showDeleteModal = true}"
				/>
				<ApiTokenForm
					v-if="showCreateForm"
					:routes="info.routes ?? {}"
					:presets="presets"
					:locked-scopes="{mcp: ['access']}"
					:initial-title="t('user.settings.mcp.keyName')"
					:initial-scopes="initialScopes"
					initial-preset="typed"
					@created="onTokenCreated"
					@cancel="showCreateForm = false"
				/>
				<div
					v-else
					class="key-ring-buttons"
				>
					<RouterLink :to="{name: 'user.settings.apiTokens'}">
						{{ t('user.settings.mcp.manageTokens') }}
					</RouterLink>
					<XButton @click="showCreateForm = true">
						{{ t('user.settings.apiTokens.createAToken') }}
					</XButton>
				</div>
			</template>
		</template>
		<Modal
			:enabled="showDeleteModal"
			escape-sound="menu-close"
			@close="showDeleteModal = false"
			@submit="deleteToken"
		>
			<template #header>
				{{ t('user.settings.apiTokens.delete.header') }}
			</template>
			<template #text>
				<p v-if="tokenToDelete">
					{{ t('user.settings.apiTokens.delete.text1', {token: tokenToDelete.title}) }}<br>
					{{ t('user.settings.apiTokens.delete.text2') }}
				</p>
			</template>
		</Modal>
	</Card>
</template>

<style scoped lang="scss">
// Below the key ring: the link to every key on the left, New on the right.
.key-ring-buttons {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: wow-px(6);
}

// A sub-heading inside the panel, gold like the game's option group titles.
.section-title {
	@include wow-text-gold;
	font-size: 1rem;
	font-weight: 400;
	margin-block: wow-px(12) wow-px(4);
}
</style>
