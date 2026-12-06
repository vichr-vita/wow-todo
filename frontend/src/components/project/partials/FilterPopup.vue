<template>
	<XButton
		variant="secondary"
		icon="filter"
		:class="{'has-filters': hasFilters}"
		data-sound="menu-open"
		@click="() => modalOpen = true"
	>
		{{ $t('filters.title') }}
	</XButton>
	<Modal
		:enabled="modalOpen"
		:overflow="true"
		variant="hint-modal"
		:aria-label="$t('filters.title')"
		@close="closeModal"
	>
		<Filters
			ref="filtersRef"
			v-model="value"
			:has-title="true"
			class="filter-popup"
			:change-immediately="false"
			:filter-from-view="filterFromView"
			:view
			show-close
			@close="closeModal"
			@showResults="showResults"
			@update:modelValue="updateFilters"
		/>
	</Modal>
</template>

<script setup lang="ts">
import {computed, ref, watch, nextTick, type DeepReadonly} from 'vue'

import Filters from '@/components/project/partials/Filters.vue'
import {playSound} from '@/helpers/wowSound'

import type {EditableTaskCollection} from '@/types/EditableTaskCollection'
import {type TaskFilterParams} from '@/client/queries/tasks'
import type {ProjectView} from '@/client/generated'
import {useIncludeSubprojects} from '@/composables/useIncludeSubprojects'

const props = defineProps<{
	modelValue: TaskFilterParams,
	view?: ProjectView | DeepReadonly<ProjectView>,
}>()

const emit = defineEmits<{
	'update:modelValue': [value: TaskFilterParams]
}>()

const value = ref<EditableTaskCollection>({
	sort_by: [],
	order_by: [],
	filter: '',
	filter_include_nulls: false,
	s: '',
})
const filtersRef = ref()

watch(
	() => props.modelValue,
	(modelValue: TaskFilterParams) => {
		value.value = {
			sort_by: modelValue.sort_by ?? [],
			order_by: modelValue.order_by ?? [],
			filter: modelValue.filter ?? '',
			filter_include_nulls: modelValue.filter_include_nulls ?? false,
			s: modelValue.q ?? '',
		}
	},
	{
		immediate: true,
		deep: true,
	},
)

const hasFilters = computed(() => {
	return value.value.filter !== '' ||
		value.value.s !== '' ||
		overridesView.value
})

const modalOpen = ref(false)

// Auto-focus filter input when modal opens
watch(modalOpen, (isOpen) => {
	if (isOpen) {
		nextTick(() => {
			filtersRef.value?.focusFilterInput()
		})
	}
})

function updateFilters() {
	const {s, ...rest} = value.value
	emit('update:modelValue', {...props.modelValue, ...rest, q: s})
}

function showResults() {
	updateFilters()
	closeModal()
}

// Every way out of the dialog (close box, Escape, click outside, Show results) closes it with the menu sound.
function closeModal() {
	playSound('menu-close')
	modalOpen.value = false
}

const {overridesView} = useIncludeSubprojects(() => props.view)

const filterFromView = computed(() => props.view?.filter?.filter)
</script>

<style scoped lang="scss">
// The top margin leaves room for the header plate inside the modal's scrolling box.
.filter-popup {
	margin: wow-px(28) 0 0;
	text-align: start;
}

$filter-bubble-size: .75rem;
.has-filters {
	position: relative;

	&::after {
		content: '';
		position: absolute;
		inset-block-start: math.div($filter-bubble-size, -2);
		inset-inline-end: math.div($filter-bubble-size, -2);

		inline-size: $filter-bubble-size;
		block-size: $filter-bubble-size;
		border-radius: 100%;
		background: radial-gradient(circle at 35% 35%, #fff6a0, var(--wow-gold) 45%, #8a5a00);
		box-shadow: 0 0 0 1px #000000;
	}
}
</style>

<style lang="scss">
// The dialog has its own close box, so the modal's floating one stays hidden.
.modal-container:has(.filter-popup) > .close {
	display: none;
}

// On small screens the modal strips card chrome; the filter dialog keeps its frame.
@media screen and (max-width: $tablet) {
	.modal-content .card.filter-popup {
		border: wow-px(11) solid transparent !important;
		border-image: url('#{$wow-textures}/frames/dialog-border.png') 32 / wow-px(32) round !important;
		min-block-size: calc(100dvh - #{wow-px(28)});
	}
}
</style>
