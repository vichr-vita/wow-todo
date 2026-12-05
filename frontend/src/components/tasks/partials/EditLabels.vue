<template>
	<Multiselect
		v-model="labels"
		:loading="loading"
		:placeholder="placeholder ?? $t('task.label.placeholder')"
		:multiple="true"
		:search-results="foundLabels"
		label="title"
		:creatable="creatable"
		:confirm-create-on-enter="true"
		:creation-disabled-message="creationDisabledMessage"
		:create-placeholder="$t('task.label.createPlaceholder')"
		:search-delay="10"
		:close-after-select="false"
		:disabled="disabled"
		@search="findLabel"
		@select="addLabel"
		@create="createAndAddLabel"
	>
		<template #tag="{item: label}">
			<span
				:style="labelTextStyle(label)"
				class="tag label-entry"
			>
				<span class="label-entry__title">{{ label.title }}</span>
				<BaseButton
					v-if="!disabled"
					v-cy="'taskDetail.removeLabel'"
					:aria-label="$t('task.label.removeLabel', {label: label.title})"
					class="label-entry__remove"
					@click="removeLabel(label)"
				/>
			</span>
		</template>
		<template #searchResult="{option}">
			<span
				:style="labelTextStyle(option)"
				class="tag search-result label-entry"
			>
				<span class="label-entry__title">{{ option.title }}</span>
			</span>
		</template>
		<template #createOption="{query: newLabelTitle}">
			<span class="tag search-result label-entry">
				<span class="label-entry__title">{{ newLabelTitle }}</span>
			</span>
		</template>
	</Multiselect>
</template>

<script setup lang="ts">
import {ref, computed, watch} from 'vue'
import {useI18n} from 'vue-i18n'

import {success} from '@/message'

import BaseButton from '@/components/base/BaseButton.vue'
import Multiselect from '@/components/input/Multiselect.vue'
import type {Label} from '@/client/generated'
import {useCreateLabelMutation} from '@/client/queries/labels'
import {useAddTaskLabelMutation, useRemoveTaskLabelMutation} from '@/client/queries/taskMutations'
import {getRandomColorHex} from '@/helpers/color/randomColor'
import {getLabelColor} from '@/composables/useLabelStyles'
import {playSound} from '@/helpers/wowSound'
import {useLabels} from '@/composables/useLabels'

const props = withDefaults(defineProps<{
	modelValue: Label[] | undefined
	taskId?: number
	disabled?: boolean
	creatable?: boolean
	creationDisabledMessage?: string
	placeholder?: string
}>(), {
	taskId: 0,
	disabled: false,
	creatable: true,
	creationDisabledMessage: '',
	placeholder: undefined,
})

const emit = defineEmits<{
	'update:modelValue': [labels: Label[]],
}>()

const {t} = useI18n({useScope: 'global'})

const labels = ref<Label[]>([])
const query = ref('')

watch(
	() => props.modelValue,
	(value) => {
		labels.value = Array.from(new Map((value ?? []).map(label => [label.id, label])).values())
	},
	{
		immediate: true,
		deep: true,
	},
)

const addLabelMutation = useAddTaskLabelMutation()
const removeLabelMutation = useRemoveTaskLabelMutation()
const {filterLabelsByQuery, isPending} = useLabels()
const createLabelMutation = useCreateLabelMutation()

// Tags print as "(Elite)" in their own colour, lifted towards white so dark colours stay legible.
function labelTextStyle(label: Label) {
	const color = getLabelColor(label)
	return color === '' ? {} : {'--label-color': color}
}

const foundLabels = computed(() => filterLabelsByQuery(labels.value, query.value))
const loading = computed(() => isPending.value
	|| createLabelMutation.isPending.value
	|| addLabelMutation.isPending.value
	|| removeLabelMutation.isPending.value)

function findLabel(newQuery: string) {
	query.value = newQuery
}

// Picking a tag from the list; creating one adds it through here without a second toast or sound.
async function addLabel(label: Label, showNotification = true) {
	if (props.taskId === 0) {
		emit('update:modelValue', labels.value)
		return
	}

	if (showNotification) {
		playSound('quest-update')
	}
	await addLabelMutation.mutateAsync({label: {...label, id: label.id!}, taskId: props.taskId})
	labels.value = Array.from(new Map(labels.value.map(label => [label.id, label])).values())
	if (showNotification) {
		success({message: t('task.label.addSuccess')})
	}
}

async function removeLabel(label: Label) {
	if (props.taskId !== 0) {
		playSound('quest-update')
		await removeLabelMutation.mutateAsync({label: {...label, id: label.id!}, taskId: props.taskId})
	}

	const idx = labels.value.findIndex(l => l.id === label.id)
	if (idx !== -1) {
		labels.value.splice(idx, 1)
	}
	emit('update:modelValue', labels.value)
	if (props.taskId !== 0) {
		success({message: t('task.label.removeSuccess')})
	}
}

async function createAndAddLabel(title: string) {
	if (props.taskId === 0) {
		return
	}

	playSound('quest-update')

	const newLabel = await createLabelMutation.mutateAsync({
		title,
		hex_color: getRandomColorHex(),
	})
	await addLabel(newLabel, false)
	success({message: t('task.label.addCreateSuccess')})
}
</script>

<style lang="scss" scoped>
// Selected tags read like the quest log's "(Elite) (Group)": plain text in the tag's
// colour, each with the small red close button of a Classic frame.
.tag.label-entry {
	--label-color: var(--wow-white);

	display: inline-flex;
	align-items: center;
	gap: .2rem;
	block-size: auto;
	margin: .2rem .35rem .2rem 0 !important;
	padding: 0;
	background: none;
	color: color-mix(in srgb, var(--label-color) 70%, var(--wow-white));
	font-size: inherit;
	text-shadow: 1px 1px 0 #000000;
	white-space: nowrap;
}

.label-entry__title {
	&::before {
		content: '(';
	}

	&::after {
		content: ')';
	}
}

.tag.search-result {
	margin: 0 !important;
}

.label-entry__remove {
	flex: 0 0 auto;
	inline-size: wow-px(14);
	block-size: wow-px(14);
	background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

	&:hover {
		filter: brightness(1.3);
	}

	&:active {
		background-image: url('#{$wow-textures}/ui/close-down.png');
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: 1px;
	}
}

:deep(.input-wrapper) {
	padding: .15rem .35rem !important;
}

:deep(input.input) {
	padding: 0 .25rem;
}
</style>
