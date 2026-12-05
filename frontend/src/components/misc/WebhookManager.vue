<!-- Lists, adds and deletes the webhooks of a zone or of the whole account, styled as a
Classic options panel: gold labels, check buttons for the events and roster rows.
Used by the account's Webhooks settings and a zone's Webhooks dialog. -->
<script lang="ts" setup>
import {computed, ref, useId, watch} from 'vue'
import {useI18n} from 'vue-i18n'

import type {WebhookWritable} from '@/client/generated'
import {useQuery} from '@tanstack/vue-query'
import {
	webhooksQuery,
	webhookEventsQuery,
	useCreateWebhookMutation,
	useDeleteWebhookMutation,
	type WebhookScope,
} from '@/client/queries/webhooks'
import {useClampedPage} from '@/composables/useClampedPage'
import BaseButton from '@/components/base/BaseButton.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import FormField from '@/components/input/FormField.vue'
import FormInput from '@/components/input/FormInput.vue'
import Expandable from '@/components/base/Expandable.vue'
import User from '@/components/misc/User.vue'
import PaginationEmit from '@/components/misc/PaginationEmit.vue'
import {formatDateShort} from '@/helpers/time/formatDate'
import {isValidHttpUrl} from '@/helpers/isValidHttpUrl'
import {useDelayedLoading} from '@/composables/useDelayedLoading'

const props = defineProps<{scope: WebhookScope}>()
const {t, te} = useI18n({useScope: 'global'})
const eventsLabelId = useId()
const currentPage = ref(1)
const {data: webhookData, isFetching, isPending, isPlaceholderData} = useQuery(computed(() => webhooksQuery(props.scope, currentPage.value)))
const {data: eventData, isPending: isEventsPending} = useQuery(computed(() => webhookEventsQuery(props.scope.kind)))
const isLoadingInitial = computed(() => isPending.value || isEventsPending.value)
const showInitialLoader = useDelayedLoading(isLoadingInitial)
const reloading = useDelayedLoading(isPlaceholderData)
const webhooks = computed(() => webhookData.value?.items ?? [])
// total, not items: a page emptied by a delete is [] until the page clamps.
const hasWebhooks = computed(() => (webhookData.value?.total ?? 0) > 0)
const totalPages = computed(() => webhookData.value?.total_pages ?? 0)
useClampedPage(currentPage, {data: webhookData, isPlaceholderData})
const availableEvents = computed(() => eventData.value ?? [])
const createMutation = useCreateWebhookMutation()
const deleteMutation = useDeleteWebhookMutation()
const loading = computed(() => isFetching.value || createMutation.isPending.value || deleteMutation.isPending.value)
function emptyDraft(): WebhookWritable & {target_url: string} {
	return {target_url: '', secret: '', basic_auth_user: '', basic_auth_password: '', events: []}
}

defineOptions({name: 'WebhookManager'})

const showNewForm = ref(false)
const showBasicAuth = ref(false)
const newWebhook = ref(emptyDraft())
const newWebhookEvents = ref<Record<string, boolean>>({})

function initEvents(events: string[]) {
	newWebhookEvents.value = Object.fromEntries(
		events.map(event => [event, false]),
	)
}

watch(availableEvents, (events) => {
	if (events) initEvents(events)
}, {immediate: true})

const webhookTargetUrlValid = ref(true)
const selectedEventsValid = ref(true)
const showDeleteModal = ref(false)
const webhookIdToDelete = ref<number>()

function validateTargetUrl() {
	webhookTargetUrlValid.value = isValidHttpUrl(newWebhook.value.target_url)
}

// An event or event group in words ("Comment posted" for task.comment.created).
// Events the copy does not know yet show their raw name.
function readable(section: 'eventNames' | 'eventGroups', name: string) {
	const key = `project.webhooks.${section}.${name.replaceAll('.', '_')}`
	return te(key) || te(key, 'en') ? t(key) : name
}

const eventGroups = computed(() => {
	const groups: Record<string, string[]> = {}
	for (const event of availableEvents.value) {
		const group = event.split('.')[0]
		groups[group] ??= []
		groups[group].push(event)
	}
	return groups
})

function allSelected(events: string[]) {
	return events.length > 0 && events.every(event => newWebhookEvents.value[event])
}

function setEventsSelected(events: string[], selected: boolean) {
	for (const event of events) {
		newWebhookEvents.value[event] = selected
	}
	validateSelectedEvents()
}

function getSelectedEventsArray() {
	return Object.entries(newWebhookEvents.value)
		.filter(([, use]) => use)
		.map(([event]) => event)
}

function validateSelectedEvents() {
	const events = getSelectedEventsArray()
	selectedEventsValid.value = events.length > 0
}

async function create() {
	validateTargetUrl()
	if (!webhookTargetUrlValid.value) {
		return
	}

	const selectedEvents = getSelectedEventsArray()
	newWebhook.value.events = selectedEvents

	validateSelectedEvents()
	if (!selectedEventsValid.value) {
		return
	}

	try {
		await createMutation.mutateAsync({scope: props.scope, body: newWebhook.value})
	} catch {
		return
	}
	newWebhook.value = emptyDraft()
	initEvents(availableEvents.value)
	showNewForm.value = false
}

function confirmDelete(webhookId: number) {
	webhookIdToDelete.value = webhookId
	showDeleteModal.value = true
}

function doDelete() {
	if (webhookIdToDelete.value) {
		deleteMutation.mutate({scope: props.scope, id: webhookIdToDelete.value})
	}
	webhookIdToDelete.value = undefined
	showDeleteModal.value = false
}
</script>

<template>
	<div
		class="webhook-manager loader-container"
		:class="{'is-loading': showInitialLoader || reloading}"
	>
		<div
			v-if="!isLoadingInitial && (!hasWebhooks || showNewForm)"
			class="webhook-form"
		>
			<FormField
				id="targetUrl"
				v-model="newWebhook.target_url"
				:label="$t('project.webhooks.targetUrl')"
				required
				type="url"
				:error="webhookTargetUrlValid ? null : $t('project.webhooks.targetUrlInvalid')"
				@focusout="validateTargetUrl"
			/>
			<FormField :label="$t('project.webhooks.secret')">
				<template #default="{id}">
					<FormInput
						:id="id"
						v-model="newWebhook.secret"
					/>
				</template>
			</FormField>
			<p class="help">
				{{ $t('project.webhooks.secretHint') }}
				<BaseButton href="https://vikunja.io/docs/webhooks/">
					{{ $t('project.webhooks.secretDocs') }}
				</BaseButton>
			</p>
			<FancyCheckbox
				v-model="showBasicAuth"
				class="basic-auth-toggle"
			>
				{{ $t('project.webhooks.basicauthlink') }}
			</FancyCheckbox>
			<Expandable
				:open="showBasicAuth"
				class="basic-auth-fields"
			>
				<FormField :label="$t('project.webhooks.basicauthuser')">
					<template #default="{id}">
						<FormInput
							:id="id"
							v-model="newWebhook.basic_auth_user"
						/>
					</template>
				</FormField>
				<FormField :label="$t('project.webhooks.basicauthpassword')">
					<template #default="{id}">
						<FormInput
							:id="id"
							v-model="newWebhook.basic_auth_password"
						/>
					</template>
				</FormField>
			</Expandable>
			<div
				class="webhook-events"
				role="group"
				:aria-labelledby="eventsLabelId"
			>
				<span
					:id="eventsLabelId"
					class="label"
				>
					{{ $t('project.webhooks.events') }}
				</span>
				<p class="help">
					{{ $t('project.webhooks.eventsHint') }}
				</p>
				<FancyCheckbox
					:model-value="allSelected(availableEvents)"
					class="webhook-events-select-all"
					@update:modelValue="checked => setEventsSelected(availableEvents, checked)"
				>
					{{ $t('project.webhooks.selectAllEvents') }}
				</FancyCheckbox>
				<div
					v-for="(events, group) in eventGroups"
					:key="group"
					class="webhook-events-group"
				>
					<FancyCheckbox
						:model-value="allSelected(events)"
						class="webhook-events-group-toggle"
						@update:modelValue="checked => setEventsSelected(events, checked)"
					>
						{{ readable('eventGroups', group) }}
					</FancyCheckbox>
					<div class="webhook-events-list">
						<FancyCheckbox
							v-for="event in events"
							:key="event"
							v-model="newWebhookEvents[event]"
							class="available-events-check"
							@update:modelValue="validateSelectedEvents"
						>
							<span class="event-name">{{ readable('eventNames', event) }}</span>
							<span class="event-raw">{{ event }}</span>
						</FancyCheckbox>
					</div>
				</div>
				<p
					v-if="!selectedEventsValid"
					class="help is-danger"
				>
					{{ $t('project.webhooks.mustSelectEvents') }}
				</p>
			</div>
			<div class="webhook-form-buttons">
				<XButton
					v-if="hasWebhooks"
					variant="tertiary"
					@click="showNewForm = false"
				>
					{{ $t('misc.cancel') }}
				</XButton>
				<XButton
					:loading="loading"
					@click="create"
				>
					{{ $t('project.webhooks.create') }}
				</XButton>
			</div>
		</div>

		<table
			v-if="webhooks.length > 0"
			class="table webhook-roster"
		>
			<thead>
				<tr>
					<th>{{ $t('project.webhooks.targetUrl') }}</th>
					<th>{{ $t('project.webhooks.events') }}</th>
					<th>{{ $t('misc.created') }}</th>
					<th>
						<span class="is-sr-only">{{ $t('misc.actions') }}</span>
					</th>
				</tr>
			</thead>
			<tbody>
				<tr
					v-for="w in webhooks"
					:key="w.id"
				>
					<td
						:data-label="$t('project.webhooks.targetUrl')"
						class="webhook-target-url"
					>
						{{ w.target_url }}
					</td>
					<td
						:data-label="$t('project.webhooks.events')"
						class="webhook-event-names"
						:title="(w.events ?? []).join(', ')"
					>
						{{ (w.events ?? []).map(event => readable('eventNames', event)).join(', ') }}
					</td>
					<td
						:data-label="$t('misc.created')"
						class="webhook-created"
					>
						{{ formatDateShort(w.created) }}
						<User
							:avatar-size="20"
							:show-username="false"
							:user="w.created_by ?? {}"
						/>
					</td>
					<td class="actions">
						<XButton
							variant="secondary"
							:wrap="false"
							:aria-label="$t('project.webhooks.delete')"
							@click="() => w.id && confirmDelete(w.id)"
						>
							{{ $t('misc.delete') }}
						</XButton>
					</td>
				</tr>
			</tbody>
		</table>
		<PaginationEmit
			:total-pages="totalPages"
			:current-page="currentPage"
			@pageChanged="currentPage = $event"
		/>

		<XButton
			v-if="hasWebhooks && !showNewForm"
			class="add-webhook"
			@click="showNewForm = true"
		>
			{{ $t('project.webhooks.create') }}
		</XButton>

		<Modal
			:enabled="showDeleteModal"
			@close="showDeleteModal = false"
			@submit="doDelete()"
		>
			<template #header>
				<span>{{ $t('project.webhooks.delete') }}</span>
			</template>

			<template #text>
				<p>{{ $t('project.webhooks.deleteText') }}</p>
			</template>
		</Modal>
	</div>
</template>

<style lang="scss" scoped>
.webhook-form {
	display: flex;
	flex-direction: column;
	gap: wow-px(4);
	margin-block-end: wow-px(10);

	// Edit boxes stay short like the game's, instead of spanning a wide panel.
	:deep(.field) {
		max-inline-size: 32rem;
		margin-block-end: 0;
	}
}

// Check button labels read white like the game's options; the gold is for titles.
.webhook-manager :deep(.fancy-checkbox__content) {
	color: var(--wow-white);
	font-size: 1em;
}

.basic-auth-toggle {
	margin-block: wow-px(4);
}

.basic-auth-fields {
	padding-inline-start: wow-px(28);
}

.webhook-events {
	margin-block-start: wow-px(8);

	.label {
		display: block;
		margin-block-end: wow-px(2);
	}
}

.webhook-events-select-all {
	margin-block: wow-px(6) wow-px(2);
}

// Each group is titled in gold with its check button, its events listed in columns under it,
// like the subcategories of the Interface Options.
.webhook-events-group {
	margin-block-start: wow-px(8);
}

.webhook-events-group-toggle :deep(.fancy-checkbox__content) {
	@include wow-text-gold;
}

.webhook-events-list {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 16rem));
	gap: wow-px(4) wow-px(10);
	padding-inline-start: wow-px(28);
	margin-block-start: wow-px(4);
}

// The event in words, its technical name small and grey beneath for whoever wires the add-on.
.available-events-check {
	align-items: flex-start;

	:deep(.fancy-checkbox__content) {
		display: flex;
		flex-direction: column;
		min-inline-size: 0;
	}
}

.event-raw {
	color: var(--wow-gray);
	font-size: .75em;
	overflow-wrap: anywhere;
}

.webhook-form-buttons,
.add-webhook {
	display: flex;
	justify-content: flex-end;
	gap: wow-px(6);
	margin-block-start: wow-px(8);
}

.add-webhook {
	margin-inline-start: auto;
}

// The roster: column header tabs, no grid lines, gold highlight under the pointer.
// On a phone each webhook becomes a short entry titled by its column names.
.webhook-roster {
	inline-size: 100%;
	border-collapse: separate;
	border-spacing: 0;
	background: none;

	th {
		position: relative;
		z-index: 0;
		padding: wow-px(3) wow-px(8) wow-px(4);
		border: 0;
		color: var(--wow-gold);
		font-weight: 400;
		white-space: nowrap;

		&::before {
			content: '';
			position: absolute;
			inset: 0 wow-px(1) wow-px(2);
			z-index: -1;
			border: wow-px(3) solid transparent;
			border-image: url('#{$wow-textures}/ui/column-tab.png') 3 fill stretch;
		}
	}

	td {
		border: 0;
		padding: wow-px(4) wow-px(8);
		vertical-align: middle;
		color: var(--wow-white);
	}

	tbody tr:hover {
		background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
		background-blend-mode: screen;
	}

	@media screen and (max-width: $tablet - 1) {
		display: block;

		thead {
			display: none;
		}

		tbody {
			display: block;
		}

		tr {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: wow-px(2) wow-px(10);
			padding-block: wow-px(6);
			border-block-end: 1px solid rgba(107, 100, 87, .35);
		}

		td {
			display: block;
			flex-basis: 100%;
			padding: 0;
		}

		td[data-label]::before {
			content: attr(data-label) ': ';
			color: var(--wow-gold);
		}

		td.actions {
			flex-basis: auto;
			margin-inline-start: auto;
		}
	}
}

// Webhook URLs have no break opportunities, so they break anywhere instead of widening the table.
// The width keeps the address column from shrinking to a few letters on a desktop.
.webhook-target-url,
.webhook-event-names {
	overflow-wrap: anywhere;
}

.webhook-target-url {
	inline-size: 45%;
}

.webhook-event-names {
	color: var(--wow-gray);
	font-size: .9em;
}

.webhook-created {
	@media screen and (min-width: $tablet) {
		white-space: nowrap;
	}

	:deep(.user) {
		display: inline-flex;
		margin-inline-start: wow-px(4);
		vertical-align: middle;
	}
}
</style>
