<template>
	<Card
		class="filters has-overflow"
		:title="hasTitle ? $t('filters.title') : ''"
		role="search"
		:show-close="showClose"
		@close="$emit('close')"
	>
		<FilterEditor
			ref="filterInputRef"
			v-model="params.filter"
			v-model:search="params.s"
			:project-id="projectId"
			:done-fixed-by-view="isPlainViewFilter"
			@change="editorChanged"
			@update:search="change('always')"
		>
			<template
				v-if="filterFromView"
				#hint
			>
				<p class="view-filter-note">
					{{ viewFilterNote }}
					<code v-if="!isPlainViewFilter">{{ filterFromView }}</code>
				</p>
			</template>
			<template #options>
				<div class="filter-options wow-check-grid">
					<FancyCheckbox
						v-model="params.filter_include_nulls"
						@update:modelValue="change('always')"
					>
						{{ $t('filters.attributes.includeNulls') }}
					</FancyCheckbox>
					<FancyCheckbox
						v-if="showIncludeSubprojectsToggle"
						v-model="includeSubprojects"
						v-tooltip="includeSubprojectsFromView
							? $t('project.views.includeSubprojectsFromView')
							: $t('project.views.includeSubprojectsHint')"
						:disabled="includeSubprojectsFromView"
					>
						{{ $t('project.views.includeSubprojects') }}
					</FancyCheckbox>
				</div>
			</template>
		</FilterEditor>

		<template
			v-if="hasFooter"
			#footer
		>
			<XButton
				variant="secondary"
				class="mie-2"
				:disabled="!hasActiveFilters"
				@click.prevent.stop="clearFiltersAndEmit"
			>
				{{ $t('filters.clear') }}
			</XButton>
			<XButton
				variant="primary"
				@click.prevent.stop="changeAndEmitButton"
			>
				{{ $t('filters.showResults') }}
			</XButton>
		</template>
	</Card>
</template>

<script setup lang="ts" generic="T extends EditableTaskCollection">
import {computed, ref, watch, type DeepReadonly} from 'vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import {useRoute} from 'vue-router'
import {useI18n} from 'vue-i18n'
import type {EditableTaskCollection} from '@/types/EditableTaskCollection'
import {useIncludeSubprojects} from '@/composables/useIncludeSubprojects'
import type {ProjectView} from '@/client/generated'
import {hasFilterQuery} from '@/helpers/filters'
import FilterEditor from '@/components/input/filter/FilterEditor.vue'

const props = withDefaults(defineProps<{
	modelValue: T,
	hasTitle?: boolean,
	hasFooter?: boolean,
	changeImmediately?: boolean,
	filterFromView?: string,
	showClose?: boolean,
	view?: ProjectView | DeepReadonly<ProjectView>,
}>(), {
	hasTitle: false,
	hasFooter: true,
	changeImmediately: false,
	filterFromView: undefined,
	showClose: false,
	view: undefined,
})

const emit = defineEmits<{
	'update:modelValue': [value: T],
	'showResults': [],
	'close': [],
}>()

const route = useRoute()
const {t} = useI18n({useScope: 'global'})
const projectId = computed(() => {
	if (typeof route.name === 'string' && route.name.startsWith('project.')) {
		return Number(route.params.projectId)
	}

	return undefined
})

const params = ref<EditableTaskCollection>({
	sort_by: [],
	order_by: [],
	filter: '',
	filter_include_nulls: false,
	s: '',
})

// A subproject's task has no bucket in a kanban view, so the api ignores the flag there.
const showIncludeSubprojectsToggle = computed(() => (props.view?.project_id ?? 0) > 0 && props.view?.view_kind !== 'kanban')

const {
	includeSubprojects,
	fromView: includeSubprojectsFromView,
	overridesView,
} = useIncludeSubprojects(() => props.view)

const hasActiveFilters = computed(() => params.value.filter !== ''
	|| params.value.s !== ''
	|| params.value.filter_include_nulls
	|| overridesView.value)

const filterInputRef = ref()

// The view's own filter, said in quest terms. Only an unusual query is also shown verbatim.
const VIEW_FILTER_NOTES: Record<string, string> = {
	'done = false': 'filters.viewFilter.hidesDone',
	'done = true': 'filters.viewFilter.onlyDone',
}
const viewFilterKey = computed(() => VIEW_FILTER_NOTES[props.filterFromView?.trim().replace(/\s+/g, ' ') ?? ''])
const isPlainViewFilter = computed(() => viewFilterKey.value !== undefined)
const viewFilterNote = computed(() => t(viewFilterKey.value ?? 'filters.viewFilter.other'))

watch(
	() => props.modelValue,
	(value: T) => {
		params.value = {...value}
	},
	{
		immediate: true,
		deep: true,
	},
)

function change(event: 'modelValue' | 'always') {
	if (event === 'modelValue' && !props.changeImmediately) {
		return
	}

	let filter = params.value.filter ?? ''
	let s = params.value.s ?? ''
	if (filter !== '' && !hasFilterQuery(filter)) {
		s = filter
		filter = ''
	}

	const newParams = {
		...props.modelValue,
		...params.value,
		filter,
		s,
	}

	if (JSON.stringify(props.modelValue) === JSON.stringify(newParams)) {
		return
	}

	emit('update:modelValue', newParams)
}

// The Advanced input shows `filter || s`, so it owns both.
function editorChanged(mode: 'simple' | 'advanced') {
	if (mode === 'advanced') {
		params.value.s = ''
	}
	change(mode === 'simple' ? 'always' : 'modelValue')
}

function changeAndEmitButton() {
	change('always')
	emit('showResults')
}

function clearFiltersAndEmit() {
	params.value.filter = ''
	params.value.s = ''
	params.value.filter_include_nulls = false
	if (overridesView.value) {
		includeSubprojects.value = false
	}
	changeAndEmitButton()
}

function focusFilterInput() {
	filterInputRef.value?.focus()
}

defineExpose({
	focusFilterInput,
})
</script>

<style lang="scss" scoped>
// With a title the card is a Classic dialog: the title sits on the stone header plate
// across the top edge and the close box is the red X in the top corner.
.filters :deep(.card-header) {
	position: relative;
	justify-content: center;
	min-block-size: wow-px(14);
	border-block-end: 0;
}

.filters :deep(.card-header-title) {
	position: absolute;
	inset-block-start: wow-px(-27);
	inset-inline-start: 50%;
	transform: translateX(-50%);
	justify-content: center;
	inline-size: wow-px(160);
	block-size: wow-px(41);
	padding: wow-px(10) 0 0;
	align-items: flex-start;
	background: url('#{$wow-textures}/ui/dialog-header.png') center / 100% 100% no-repeat;
	font-size: var(--wow-font-size);
	white-space: nowrap;

	[dir="rtl"] & {
		transform: translateX(50%);
	}
}

// Repeats the classes to outrank Modal.vue, which hides card close icons on wide screens.
.filters.has-overflow :deep(.card-header .card-header-icon.close) {
	display: block;
	position: absolute;
	inset-block-start: wow-px(-8);
	inset-inline-end: wow-px(-8);
	inline-size: wow-px(24);
	block-size: wow-px(23);
	padding: 0;
	background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/ui/close-down.png');
	}

	.icon {
		display: none;
	}
}

// Where the card fills a phone's height, the rules stay under the title, not centred.
.filters :deep(.card-content) {
	margin-block-end: auto;
	padding-block-start: .5rem;
}

// Inside the saved filter form the options box lines up with the other fields.
.filters.has-no-border :deep(.card-content) {
	padding-inline: 0;
}

// Check buttons that apply to listed and typed rules alike, at the bottom of the rules box.
.filter-options {
	margin-block-start: wow-px(2);
}

// What the view itself filters, in white above the tabs. An unusual query follows on its
// own line in the chat font.
.view-filter-note {
	@include wow-text-highlight;
	margin-block-end: wow-px(10);
	font-size: calc(var(--wow-font-size) - 1px);

	code {
		display: block;
		padding: 0;
		background: none;
		color: var(--wow-gray);
		font-family: $wow-font-chat;
		overflow-wrap: anywhere;
	}
}
</style>
