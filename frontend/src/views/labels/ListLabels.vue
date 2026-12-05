<template>
	<div
		:class="{ 'is-loading': showLoading}"
		class="loader-container tags-page"
	>
		<QuestLogFrame
			:title="$t('label.title')"
			heading-level="h1"
			portrait="/wow/textures/icons/inv_misc_ribbon_01.png"
			class="tags-frame"
		>
			<table
				v-if="labels.length > 0"
				class="roster"
			>
				<thead>
					<tr>
						<th scope="col">
							{{ $t('label.attributes.title') }}
						</th>
						<th scope="col">
							{{ $t('label.owner') }}
						</th>
						<th scope="col">
							<span class="is-sr-only">{{ $t('label.edit.header') }}</span>
						</th>
					</tr>
				</thead>
				<tbody>
					<tr
						v-for="label in labels"
						:key="label.id"
						:class="{'is-selected': isLabelEdit && labelEditLabel.id === label.id}"
					>
						<td>
							<RouterLink
								:to="{name: 'home', query: {labels: label.id}}"
								:style="{color: getLabelColor(label) ? readableOnDark(getLabelColor(label)) : undefined}"
								class="tag-name"
							>
								{{ label.title }}
							</RouterLink>
						</td>
						<td class="tag-owner">
							{{ getDisplayName(label.created_by) }}
						</td>
						<td class="tag-actions">
							<BaseButton
								v-if="userInfo?.id === label.created_by?.id"
								class="label-edit-button"
								:aria-label="`${$t('label.edit.header')}: ${label.title}`"
								data-sound="click"
								@click="editLabel(label)"
							>
								{{ $t('menu.edit') }}
							</BaseButton>
						</td>
					</tr>
				</tbody>
			</table>
			<p
				v-else
				class="no-tags"
			>
				{{ $t('label.newCTA') }}
			</p>

			<template #footer>
				<XButton
					:to="{name:'labels.create'}"
				>
					{{ $t('label.create.header') }}
				</XButton>
			</template>
		</QuestLogFrame>

		<QuestLogFrame
			v-if="isLabelEdit"
			class="tag-edit-panel"
			:title="$t('label.edit.header')"
			portrait="/wow/textures/icons/inv_misc_ribbon_01.png"
			emit-close
			@close="() => isLabelEdit = false"
		>
			<form
				class="tag-edit-form"
				@submit.prevent="editLabelSubmit()"
			>
				<FormField
					v-model="labelEditLabel.title"
					:label="$t('label.attributes.title')"
					type="text"
				/>
				<FormField :label="$t('label.attributes.description')">
					<Editor
						v-if="editorActive"
						v-model="labelEditLabel.description"
						:placeholder="$t('label.attributes.description')"
					/>
				</FormField>
				<FormField :label="$t('label.attributes.color')">
					<ColorPicker v-model="labelEditLabel.hex_color" />
				</FormField>
			</form>

			<template #footer>
				<XButton
					:aria-label="$t('task.label.delete.header')"
					@click="showDeleteDialoge(labelEditLabel)"
				>
					{{ $t('misc.delete') }}
				</XButton>
				<XButton
					:loading="loading"
					class="tag-edit-save"
					@click="editLabelSubmit()"
				>
					{{ $t('misc.save') }}
				</XButton>
			</template>
		</QuestLogFrame>

		<Modal
			:enabled="showDeleteModal"
			@close="showDeleteModal = false"
			@submit="deleteLabel(labelToDelete)"
		>
			<template #header>
				<span>{{ $t('task.label.delete.header') }}</span>
			</template>

			<template #text>
				<p>
					{{ $t('task.label.delete.text1') }}<br>
					{{ $t('task.label.delete.text2') }}
				</p>
			</template>
		</Modal>
	</div>
</template>

<script setup lang="ts">
import {computed, nextTick, ref} from 'vue'
import {useI18n} from 'vue-i18n'

import BaseButton from '@/components/base/BaseButton.vue'
import Editor from '@/components/input/AsyncEditor'
import ColorPicker from '@/components/input/ColorPicker.vue'
import FormField from '@/components/input/FormField.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'

import {useAuthStore} from '@/stores/auth'
import {getDisplayName} from '@/helpers/user'

import { useTitle } from '@/composables/useTitle'
import {getLabelColor} from '@/composables/useLabelStyles'
import {readableOnDark} from '@/helpers/color/readableOnDark'
import {useLabels} from '@/composables/useLabels'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {
	type UpdateLabelInput,
	useDeleteLabelMutation,
	useUpdateLabelMutation,
} from '@/client/queries/labels'
import type {Label} from '@/client/generated'

const {t} = useI18n({useScope: 'global'})

const labelEditLabel = ref<Required<UpdateLabelInput>>({id: 0, title: '', description: '', hex_color: ''})
const isLabelEdit = ref(false)
const editorActive = ref(false)
const showDeleteModal = ref(false)
const labelToDelete = ref<Label | undefined>(undefined)

useTitle(() => t('label.title'))

const authStore = useAuthStore()
const userInfo = computed(() => authStore.info)

const {labels, isPending} = useLabels()
const updateLabelMutation = useUpdateLabelMutation()
const deleteLabelMutation = useDeleteLabelMutation()
const loading = computed(() => isPending.value || updateLabelMutation.isPending.value || deleteLabelMutation.isPending.value)
const showLoading = useDelayedLoading(loading)

function deleteLabel(label?: Label) {
	if (!label) {
		return
	}

	showDeleteModal.value = false
	isLabelEdit.value = false
	return deleteLabelMutation.mutateAsync(label)
}

function editLabelSubmit() {
	return updateLabelMutation.mutateAsync(labelEditLabel.value)
}

function editLabel(label: Label) {
	if (typeof label.id === 'undefined' || label.created_by?.id !== userInfo.value?.id) {
		return
	}
	labelEditLabel.value = {
		id: label.id,
		title: label.title ?? '',
		description: label.description ?? '',
		hex_color: label.hex_color ?? '',
	}
	isLabelEdit.value = true

	// This makes the editor trigger its mounted function again which makes it forget every input
	// it currently has in its textarea. This is a counter-hack to a hack inside of vue-easymde
	// which made it impossible to detect change from the outside. Therefore the component would
	// not update if new content from the outside was made available.
	// See https://github.com/NikulinIlya/vue-easymde/issues/3
	editorActive.value = false
	nextTick(() => editorActive.value = true)
}

function showDeleteDialoge(label: Label) {
	labelToDelete.value = label
	showDeleteModal.value = true
}
</script>

<style lang="scss" scoped>
// The tag list frame with the edit form as a dialog box beside it.
.tags-page {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: 1rem;
}

.tags-frame {
	flex: 1 1 28rem;
	min-inline-size: 0;
	max-inline-size: 48rem;
	margin-block-end: 0;
}

.tag-edit-panel {
	flex: 1 1 20rem;
}

.no-tags {
	padding-block: wow-px(24);
	color: var(--wow-white);
	text-align: center;
	text-shadow: 1px 1px 0 #000000;
}

// Tag names keep their own colour, lifted to read on the dark frame, like class colours in the guild roster.
.roster {
	.is-selected {
		background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;
	}

	.tag-name {
		overflow-wrap: anywhere;
		text-shadow: 1px 1px 0 #000000;

		&:hover,
		&:focus-visible {
			filter: brightness(1.3);
		}
	}

	.tag-owner {
		color: var(--wow-white);
	}

	.tag-actions {
		inline-size: 1%;
		text-align: end;
	}
}

.label-edit-button {
	color: var(--wow-gold);
	font-size: .85em;

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
	}
}

.tag-edit-form {
	padding-inline: wow-px(4);
}

// Delete at the left end of the button row, Save at the right, as in the guild frame.
.tag-edit-save {
	margin-inline-start: auto;
}
</style>
