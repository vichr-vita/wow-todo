<script setup lang="ts">
import {
	computed,
	nextTick,
	ref,
	useId,
	watch,
} from 'vue'
import {useI18n} from 'vue-i18n'
import {emptySimpleFilter, fromQuery, toQuery, type SimpleFilter} from '@/helpers/simpleFilter'
import {useAuthStore} from '@/stores/auth'
import {useUpdateFrontendSettingsMutation} from '@/client/queries/account'
import FilterInput from './FilterInput.vue'
import FilterInputDocs from './FilterInputDocs.vue'
import SimpleFilterForm from './SimpleFilterForm.vue'
import XButton from '@/components/input/Button.vue'
import FormField from '@/components/input/FormField.vue'

const props = defineProps<{
	modelValue: string
	search?: string
	projectId?: number
	label?: string
}>()
const emit = defineEmits<{
	'update:modelValue': [value: string]
	'update:search': [value: string]
	'change': [mode: 'simple' | 'advanced']
}>()
const {t} = useI18n({useScope: 'global'})
const auth = useAuthStore()
const updateSettings = useUpdateFrontendSettingsMutation()
const parsed = computed(() => fromQuery(props.modelValue))
// Saved filters and favorites have negative pseudo project ids.
const realProjectId = computed(() => (props.projectId ?? 0) > 0 ? props.projectId : undefined)
// eslint-disable-next-line vue/no-ref-object-reactivity-loss -- the watch on parsed takes over after setup
const initial = parsed.value
const mode = ref<'simple' | 'advanced'>(initial === null ? 'advanced' : auth.settings.frontend_settings.filter_editor_mode)
const simple = ref(initial ?? emptySimpleFilter())
const searchText = ref('')
const advancedInput = ref<InstanceType<typeof FilterInput>>()
const root = ref<HTMLElement>()
const id = useId()
watch(() => props.search, value => { searchText.value = value ?? '' }, {immediate: true})
watch(parsed, value => {
	if (value === null) {
		mode.value = 'advanced'
	} else if (toQuery(simple.value) !== props.modelValue) {
		simple.value = value
	}
})

function selectMode(value: 'simple' | 'advanced') {
	if (value === 'simple') {
		if (parsed.value === null) {
			return
		}
		simple.value = parsed.value
	}
	mode.value = value
	saveMode(value)
}

function saveMode(value: 'simple' | 'advanced') {
	const session = auth.session
	if (session && auth.settings.frontend_settings.filter_editor_mode !== value) {
		updateSettings.mutate({
			id: session.id,
			type: session.type,
			frontendSettings: {filter_editor_mode: value},
		})
	}
}

// Focus lands on the disabled Simple tab too, so keyboard users get its tooltip.
async function moveTab(from: 'simple' | 'advanced') {
	const to = from === 'simple' ? 'advanced' : 'simple'
	selectMode(to)
	await nextTick()
	document.getElementById(`${id}-${to}`)?.focus()
}

function changeSimple(value: SimpleFilter) {
	simple.value = value
	emit('update:modelValue', toQuery(value))
	emit('change', 'simple')
}

function changeAdvanced(value: string) {
	emit('update:modelValue', value)
	emit('change', 'advanced')
}

async function clearAndUseSimple() {
	simple.value = emptySimpleFilter()
	emit('update:modelValue', '')
	emit('change', 'simple')
	mode.value = 'simple'
	saveMode('simple')
	await nextTick()
	document.getElementById(`${id}-simple`)?.focus()
}

function focus() {
	if (mode.value === 'advanced') {
		advancedInput.value?.focus()
	} else {
		root.value?.querySelector<HTMLInputElement>('input')?.focus()
	}
}

defineExpose({focus})
</script>

<template>
	<div
		ref="root"
		class="filter-editor"
	>
		<slot name="hint" />
		<div class="mode-bar is-flex is-justify-content-space-between">
			<div
				class="is-flex mode-tablist"
				role="tablist"
				:aria-label="label ?? t('filters.title')"
			>
				<XButton
					v-for="tab in (['simple', 'advanced'] as const)"
					:id="`${id}-${tab}`"
					:key="tab"
					v-tooltip="tab === 'simple' && parsed === null ? t('filters.modes.tooAdvanced') : undefined"
					:variant="mode === tab ? 'primary' : 'secondary'"
					:shadow="false"
					class="mode-tab"
					role="tab"
					:tabindex="mode === tab ? 0 : -1"
					:aria-selected="mode === tab"
					:aria-controls="`${id}-panel`"
					:aria-disabled="tab === 'simple' && parsed === null"
					data-sound="tab"
					@click="selectMode(tab)"
					@keydown.left.prevent="moveTab(tab)"
					@keydown.right.prevent="moveTab(tab)"
				>
					{{ t(`filters.modes.${tab}`) }}
				</XButton>
			</div>
			<XButton
				v-if="parsed === null"
				data-test="clear-simple"
				variant="tertiary"
				:wrap="false"
				@click="clearAndUseSimple"
			>
				{{ t('filters.modes.clear') }}
			</XButton>
		</div>
		<div
			:id="`${id}-panel`"
			class="options-panel"
			role="tabpanel"
			:aria-labelledby="`${id}-${mode}`"
		>
			<SimpleFilterForm
				v-if="mode === 'simple'"
				:model-value="simple"
				:project-id="realProjectId"
				@update:modelValue="changeSimple"
			>
				<template
					v-if="search !== undefined"
					#search
				>
					<FormField
						v-model="searchText"
						type="search"
						:label="t('filters.simple.search')"
						@blur="emit('update:search', searchText)"
						@keydown.enter="emit('update:search', searchText)"
					/>
				</template>
			</SimpleFilterForm>
			<template v-else>
				<FilterInput
					ref="advancedInput"
					:model-value="modelValue || search"
					:project-id="realProjectId"
					class="mbe-2"
					@update:modelValue="changeAdvanced"
				/>
				<FilterInputDocs />
			</template>
		</div>
	</div>
</template>

<style lang="scss" scoped>
// Simple and Advanced are the open-bottomed tabs of the Interface Options frame,
// standing on the bordered options box. The doubled class outranks Button.vue's red
// panel texture.
.filter-editor .mode-bar {
	position: relative;
	z-index: 1;
	align-items: flex-end;
	padding-inline-start: wow-px(8);
	margin-block-end: wow-px(-4);
}

// The options box: the thin gray border Classic draws around a category's settings,
// drawn like the settings frame's boxes.
.options-panel {
	position: relative;
	container: filter-options / inline-size;
	padding: wow-px(12) wow-px(14) wow-px(10);
	background: rgba(0, 0, 0, .35);

	&::before {
		content: '';
		position: absolute;
		inset: 0;
		border: wow-px(4) solid transparent;
		border-image: url('#{$wow-textures}/frames/tooltip-border.png') 16 / wow-px(16) round;
		opacity: .45;
		pointer-events: none;
	}

	@at-root .no-wow-assets &::before {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}

	// Controls in the panel are the game's: glue edit boxes (one rim around a search box's
	// tags and its input) and UIDropDownMenu boxes with the round gold arrow.
	:deep(.label) {
		@include wow-text-gold;
	}

	:deep(.input:not(.multiselect .input, textarea)),
	:deep(.multiselect .input-wrapper) {
		border-width: wow-px(5) wow-px(6);
		border-image: url('#{$wow-textures}/ui/glue-editbox.png') 6 7 fill stretch;
		background: none;
		box-shadow: none;
		min-block-size: wow-px(30);
		block-size: auto;

		&:focus,
		&:focus-within {
			box-shadow: none;
			filter: brightness(1.35);
		}
	}

	:deep(.multiselect .input-wrapper .input) {
		border: 0;
		border-image: none;
		background: none;
		box-shadow: none;
	}

	:deep(.select) {
		max-inline-size: 100%;
	}

	// Repeats .select to outrank FormSelect's flat variant, which hides the box and arrow.
	:deep(.select.select select),
	:deep(.select.select select:not(:disabled):hover),
	:deep(.select.select select:not(:disabled):focus) {
		border-width: wow-px(9) wow-px(10);
		border-style: solid;
		border-color: transparent;
		border-image: url('#{$wow-textures}/ui/dropdown.png') 12 fill stretch;
		background: none;
		box-shadow: none;
		block-size: auto;
		min-block-size: wow-px(32);
		padding-block: 0;
		padding-inline: wow-px(4) wow-px(26);
		line-height: 1.4;

		&:focus {
			box-shadow: none;
			filter: brightness(1.3);
		}
	}

	:deep(.select.select:not(.is-multiple, .is-loading)::after) {
		opacity: 1;
		inset-inline-end: wow-px(5);
		inline-size: wow-px(24);
		block-size: wow-px(24);
		margin-block-start: wow-px(-12);
		border: 0;
		transform: none;
		background: url('#{$wow-textures}/chatframe/ui-chaticon-scrolldown-up.png') center / contain no-repeat;
	}

	:deep(.select:active::after) {
		background-image: url('#{$wow-textures}/chatframe/ui-chaticon-scrolldown-down.png');
	}

	@at-root .no-wow-assets & :deep(.input),
	.no-wow-assets & :deep(.multiselect .input-wrapper),
	.no-wow-assets & :deep(.select select) {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}

.filter-editor .mode-tablist {
	align-items: flex-end;
}

.filter-editor .mode-tab.button {
	min-block-size: wow-px(25);
	min-inline-size: wow-px(80);
	margin: 0 wow-px(-2) -1px 0 !important;
	padding: wow-px(2) .5rem 0;
	border-width: wow-px(8) wow-px(14) 0;
	border-image: url('#{$wow-textures}/ui/top-tab-inactive.png') 8 14 0 fill stretch;
	font-size: calc(var(--wow-font-size) - 1px);

	&::before {
		display: none;
	}

	&:active {
		border-image-source: url('#{$wow-textures}/ui/top-tab-inactive.png');
		padding: wow-px(2) .5rem 0;
	}

	&[aria-selected='true'] {
		min-block-size: wow-px(31);
		border-image-source: url('#{$wow-textures}/ui/top-tab-active.png');
		background: var(--wow-surface) padding-box;
		color: var(--wow-white);
	}

	// Button.vue disables pointer events on aria-disabled, which would block the hover tooltip.
	&[aria-disabled='true'] {
		pointer-events: auto;
		border-image-source: url('#{$wow-textures}/ui/top-tab-inactive.png');
	}
}
</style>
