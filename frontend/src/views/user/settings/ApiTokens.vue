<script setup lang="ts">
import {useQuery} from '@tanstack/vue-query'
import {apiTokensQuery, useDeleteApiTokenMutation, useRotateApiTokenMutation} from '@/client/queries/apiTokens'
import {computed, onMounted, ref} from 'vue'
import {useRoute} from 'vue-router'
import {useRouteQuery} from '@vueuse/router'
import {normalizePageNumber} from '@/client/queries/pagination'
import {useClampedPage} from '@/composables/useClampedPage'
import XButton from '@/components/input/Button.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import Message from '@/components/misc/Message.vue'
import Pagination from '@/components/misc/Pagination.vue'
import type {ApiToken as IApiToken} from '@/client/generated'
import ApiTokenForm from '@/components/token/ApiTokenForm.vue'
import KeyRing from '@/components/token/KeyRing.vue'
import {useCopyToClipboard} from '@/composables/useCopyToClipboard'
import {getApiBaseUrl} from '@/helpers/apiUrl'

const page = useRouteQuery('page', '1', {transform: normalizePageNumber})
const {data, isFetching, isPlaceholderData} = useQuery(computed(() => apiTokensQuery(page.value)))
useClampedPage(page, {data, isPlaceholderData})
const tokens = computed(() => data.value?.items ?? [])
const totalPages = computed(() => data.value?.total_pages ?? 0)
const deleteMutation = useDeleteApiTokenMutation()
const apiDocsUrl = `${getApiBaseUrl()}/docs`
const showCreateForm = ref(false)
const createdToken = ref('')

const rotateMutation = useRotateApiTokenMutation()
const copy = useCopyToClipboard()
const rotation = ref<
	| {step: 'confirm' | 'pending', token: IApiToken}
	| {step: 'done', secret: string}
>()

function closeRotation() {
	if (rotation.value?.step !== 'pending') rotation.value = undefined
}

async function rotateToken() {
	if (rotation.value?.step !== 'confirm') return
	const {token} = rotation.value
	if (!token.id) return
	rotation.value = {step: 'pending', token}
	try {
		const secret = await rotateMutation.mutateAsync(token.id)
		createdToken.value = ''
		rotation.value = {step: 'done', secret}
	} catch {
		rotation.value = {step: 'confirm', token}
	}
}

const showDeleteModal = ref<boolean>(false)
const tokenToDelete = ref<IApiToken>()

const route = useRoute()

const initialTitle = ref('')
const initialScopes = ref('')

onMounted(() => {
	// Apply query parameters if present
	const titleParam = Array.isArray(route.query.title) ? route.query.title[0] : route.query.title
	const scopesParam = Array.isArray(route.query.scopes) ? route.query.scopes[0] : route.query.scopes

	if (titleParam) {
		initialTitle.value = titleParam
	}
	if (scopesParam) {
		initialScopes.value = scopesParam
	}
	if (titleParam || scopesParam) {
		showCreateForm.value = true
	}
})

async function deleteToken() {
	const token = tokenToDelete.value
	if (!token?.id) {
		return
	}
	tokenToDelete.value = undefined
	showDeleteModal.value = false
	try {
		await deleteMutation.mutateAsync(token.id)
	} catch { /* Mutation reports the error. */ }
}

function onTokenCreated(token: IApiToken) {
	createdToken.value = token.token ?? ''
	showCreateForm.value = false
}
</script>

<template>
	<Card :title="$t('user.settings.apiTokens.title')">
		<Message
			v-if="createdToken !== ''"
			class="has-text-centered mbe-4"
		>
			<i18n-t
				keypath="user.settings.apiTokens.tokenCreatedSuccess"
				scope="global"
			>
				<template #token>
					<code>{{ createdToken }}</code>
				</template>
			</i18n-t><br>
			{{ $t('user.settings.apiTokens.tokenCreatedNotSeeAgain') }}
		</Message>

		<p>
			{{ $t('user.settings.apiTokens.general') }}
			<BaseButton :href="apiDocsUrl">
				{{ $t('user.settings.apiTokens.apiDocs') }}
			</BaseButton>
		</p>

		<KeyRing
			v-if="!showCreateForm"
			:tokens="tokens"
			can-rotate
			@rotate="token => rotation = {step: 'confirm', token}"
			@delete="token => {tokenToDelete = token; showDeleteModal = true}"
		/>

		<Pagination
			:total-pages="totalPages"
			:current-page="page"
		/>

		<ApiTokenForm
			v-if="showCreateForm"
			:initial-title="initialTitle"
			:initial-scopes="initialScopes"
			@created="onTokenCreated"
			@cancel="showCreateForm = false"
		/>

		<XButton
			v-else
			class="key-new"
			:loading="isFetching || deleteMutation.isPending.value"
			@click="() => showCreateForm = true"
		>
			{{ $t('user.settings.apiTokens.createAToken') }}
		</XButton>

		<Modal
			:enabled="!!rotation"
			escape-sound="menu-close"
			@close="closeRotation"
		>
			<template #header>
				<template v-if="rotation?.step === 'done'">
					{{ $t('user.settings.apiTokens.rotate.success') }}
				</template>
				<template v-else-if="rotation">
					{{ $t('user.settings.apiTokens.rotate.confirm', {title: rotation.token.title}) }}
				</template>
			</template>
			<template #text>
				<template v-if="rotation?.step === 'done'">
					<p><code>{{ rotation.secret }}</code></p>
					<p>{{ $t('user.settings.apiTokens.tokenCreatedNotSeeAgain') }}</p>
				</template>
				<p v-else>
					{{ $t('user.settings.apiTokens.rotate.warning') }}
				</p>
			</template>
			<template #actions>
				<template v-if="rotation?.step === 'done'">
					<XButton
						variant="secondary"
						class="mie-2"
						@click="copy(rotation.secret)"
					>
						{{ $t('user.settings.apiTokens.rotate.copy') }}
					</XButton>
					<XButton @click="closeRotation">
						{{ $t('task.attributes.done') }}
					</XButton>
				</template>
				<template v-else>
					<XButton
						variant="tertiary"
						class="mie-2"
						:disabled="rotation?.step === 'pending'"
						@click="closeRotation"
					>
						{{ $t('misc.cancel') }}
					</XButton>
					<XButton
						:loading="rotation?.step === 'pending'"
						:disabled="rotation?.step === 'pending'"
						@click="rotateToken"
					>
						{{ $t('user.settings.apiTokens.rotate.action') }}
					</XButton>
				</template>
			</template>
		</Modal>

		<Modal
			:enabled="showDeleteModal"
			escape-sound="menu-close"
			@close="showDeleteModal = false"
			@submit="deleteToken()"
		>
			<template #header>
				{{ $t('user.settings.apiTokens.delete.header') }}
			</template>

			<template #text>
				<p v-if="tokenToDelete">
					{{ $t('user.settings.apiTokens.delete.text1', {token: tokenToDelete.title}) }}<br>
					{{ $t('user.settings.apiTokens.delete.text2') }}
				</p>
			</template>
		</Modal>
	</Card>
</template>

<style lang="scss" scoped>
// "New" sits at the bottom right of the key ring, like the macro window's button row.
.key-new {
	display: flex;
	margin-inline-start: auto;
}
</style>
