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
import FormSelect from '@/components/input/FormSelect.vue'

const props = defineProps<{
	modelValue: string
	search?: string
	projectId?: number
	label?: string
	doneFixedByView?: boolean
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
	document.getElementById(`${id}-mode`)?.focus()
}

// The way the rules are given, as the entries of the Rules drop-down. Lists need a query
// that the simple form can show.
const modeOptions = computed(() => [
	{value: 'simple', label: t('filters.modes.simple'), disabled: parsed.value === null},
	{value: 'advanced', label: t('filters.modes.advanced')},
])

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
	<!-- The rules sit in an Interface Options box: the Rules drop-down picks between the
	 option rows of the simple form and a typed query, like the Who list's query box.
	 #options adds check buttons that apply either way at the bottom of the box. -->
	<div
		ref="root"
		class="filter-editor"
	>
		<slot name="hint" />
		<fieldset
			class="options-panel wow-options-box"
			:aria-label="label"
		>
			<legend>{{ t('filters.rules') }}</legend>
			<div class="mode-row wow-option-rows">
				<label
					class="wow-option-label"
					:for="`${id}-mode`"
				>{{ t('filters.modes.label') }}</label>
				<div class="mode-control">
					<FormSelect
						:id="`${id}-mode`"
						:model-value="mode"
						:options="modeOptions"
						data-sound="click"
						@update:modelValue="selectMode($event as 'simple' | 'advanced')"
					/>
					<template v-if="parsed === null">
						<span class="too-advanced">{{ t('filters.modes.tooAdvanced') }}</span>
						<XButton
							data-test="clear-simple"
							variant="secondary"
							class="is-small"
							:shadow="false"
							@click="clearAndUseSimple"
						>
							{{ t('filters.modes.clear') }}
						</XButton>
					</template>
				</div>
			</div>
			<SimpleFilterForm
				v-if="mode === 'simple'"
				:model-value="simple"
				:project-id="realProjectId"
				:done-fixed-by-view="doneFixedByView"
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
			<div
				v-else
				class="advanced-rules"
			>
				<FilterInput
					ref="advancedInput"
					:model-value="modelValue || search"
					:project-id="realProjectId"
					class="mbe-2"
					@update:modelValue="changeAdvanced"
				/>
				<FilterInputDocs />
			</div>
			<slot name="options" />
		</fieldset>
	</div>
</template>

<style lang="scss" scoped>
// The options box (.wow-options-box) is the size container of the simple form. Its row
// groups share one label width, so Rules, Deadline and Tags line up.
.options-panel {
	--wow-option-label-min: 6.8em;

	container: filter-options / inline-size;

	// Controls in the panel are the game's: glue edit boxes (one rim around a search box's
	// tags and its input) and UIDropDownMenu boxes with the round gold arrow.
	:deep(.label) {
		@include wow-text-gold;
	}

	:deep(.input:not(.multiselect .input, textarea)),
	:deep(.multiselect .input-wrapper) {
		@include wow-edit-box;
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

// Rules: the drop-down, and when the query is too complex for lists, why and the way back.
.mode-row {
	margin-block-end: wow-px(8);
}

.mode-control {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: wow-px(4) wow-px(10);
}

.mode-control :deep(.select) {
	flex: 0 1 wow-px(200);
	min-inline-size: 0;
}

.too-advanced {
	color: var(--wow-gray);
	font-size: calc(var(--wow-font-size) - 1px);
	text-shadow: 1px 1px 0 #000000;
}
</style>
