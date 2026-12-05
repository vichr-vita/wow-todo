<template>
	<div class="color-picker-container">
		<datalist :id="colorListID">
			<option
				v-for="defaultColor in DEFAULT_COLORS"
				:key="defaultColor.value"
				:value="defaultColor.value"
			/>
		</datalist>

		<!-- The chat options' colour swatches: the common colours, then one more that opens the colour dialog. -->
		<div
			class="swatches"
			role="group"
			:aria-label="$t('input.projectColor')"
		>
			<button
				v-for="preset in DEFAULT_COLORS"
				:key="preset.value"
				v-tooltip="$t(`input.colors.${preset.name}`)"
				type="button"
				class="swatch"
				:class="{'is-selected': isSelected(preset.value)}"
				:aria-label="$t(`input.colors.${preset.name}`)"
				:aria-pressed="isSelected(preset.value)"
				data-sound="click"
				@click="choose(preset.value)"
			>
				<span
					class="swatch__color"
					:style="{'--swatch-color': preset.value}"
				/>
			</button>
			<div
				v-tooltip="$t('input.colors.other')"
				class="swatch is-custom"
				:class="{'is-selected': !isEmpty && !isPreset}"
			>
				<span
					class="swatch__color"
					:class="{'is-empty': isEmpty || isPreset}"
					:style="isEmpty || isPreset ? undefined : {'--swatch-color': color}"
				/>
				<input
					:value="color || DEFAULT_COLORS[0].value"
					class="picker__input"
					type="color"
					:list="colorListID"
					:aria-label="$t('input.colors.other')"
					@input="onInput"
				>
			</div>
		</div>
		<span
			v-if="isEmpty"
			class="picker__none"
		>{{ $t('input.colorNone') }}</span>

		<XButton
			v-if="resettable && !isEmpty"
			:disabled="isEmpty"
			class="is-small"
			:shadow="false"
			variant="secondary"
			@click="reset"
		>
			{{ $t('input.resetColor') }}
		</XButton>
	</div>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {createRandomID} from '@/helpers/randomId'
import XButton from '@/components/input/Button.vue'

const {resettable = true} = defineProps<{
	resettable?: boolean,
}>()

const model = defineModel<string>({ required: true })

// Okabe-Ito based (plus brand blue/purple): survives red-green colorblindness.
const DEFAULT_COLORS = [
	{name: 'blue', value: '#1973ff'},
	{name: 'purple', value: '#7f23ff'},
	{name: 'vermilion', value: '#d55e00'},
	{name: 'orange', value: '#e69f00'},
	{name: 'yellow', value: '#f0e442'},
	{name: 'green', value: '#009e73'},
	{name: 'sky', value: '#56b4e9'},
	{name: 'pink', value: '#cc79a7'},
] as const

const color = ref('')
const colorListID = ref(createRandomID())

watch(
	model,
	(newValue) => {
		if (newValue === '' || newValue.startsWith('var(')) {
			color.value = ''
			return
		}

		if (!newValue.startsWith('#') && (newValue.length === 6 || newValue.length === 3)) {
			newValue = `#${newValue}`
		}

		color.value = newValue
	},
	{immediate: true},
)

const isEmpty = computed(() => color.value === '')
const isSelected = (value: string) => color.value.toLowerCase() === value
const isPreset = computed(() => DEFAULT_COLORS.some(preset => isSelected(preset.value)))

function choose(value: string) {
	color.value = value
	update()
}

// Not a watcher on color: that would echo parent model changes back as updates (#4156)
function onInput(e: Event) {
	color.value = (e.target as HTMLInputElement).value
	update()
}

function update(force = false) {
	if(isEmpty.value && !force) {
		return
	}

	model.value = color.value
}

function reset() {
	// FIXME: I havn't found a way to make it clear to the user the color war reset.
	//  Not sure if verte is capable of this - it does not show the change when setting this.color = ''
	color.value = ''
	update(true)
}
</script>

<style lang="scss" scoped>
.color-picker-container {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: .5rem;
}

.swatches {
	display: flex;
	flex-wrap: wrap;
	gap: wow-px(4);
}

// A swatch button; the chosen one glows gold, as the game marks a chosen option.
.swatch {
	position: relative;
	flex: 0 0 auto;
	inline-size: wow-px(20);
	block-size: wow-px(20);
	padding: 0;
	border: 0;
	background: none;
	cursor: pointer;

	&:hover,
	&:has(.picker__input:hover) {
		filter: brightness(1.25);
	}

	&.is-selected {
		filter: drop-shadow(0 0 2px var(--wow-gold)) drop-shadow(0 0 1px var(--wow-gold));
	}

	&:focus-visible,
	&:has(.picker__input:focus-visible) {
		box-shadow: 0 0 4px 1px rgba(255, 209, 0, .7);
	}
}

// Interface/ChatFrame/ChatFrameColorSwatch: a white square in a grey rim that the game
// tints with SetVertexColor. Multiplying it with the colour does the same; masked by the
// texture so only the swatch shows. An unset colour is the bare dark slot.
.swatch__color {
	--swatch-color: #1a1a1a;

	position: absolute;
	inset: 0;
	background: url('#{$wow-textures}/chatframe/chatframecolorswatch.png') center / 100% 100% no-repeat, var(--swatch-color);
	background-blend-mode: multiply;
	mask: url('#{$wow-textures}/chatframe/chatframecolorswatch.png') center / 100% 100% no-repeat;

	@at-root .no-wow-assets & {
		mask: none;
		background: var(--swatch-color);
		box-shadow: 0 0 0 1px var(--wow-metal);
	}
}

// The last swatch, unset or holding a colour that is not a preset, marks "other" with a gold plus.
.swatch.is-custom::after {
	content: '+';
	position: absolute;
	inset: 0;
	display: grid;
	place-items: center;
	pointer-events: none;
	@include wow-text-gold;
	font-size: .9em;
	line-height: 1;
}

.swatch.is-custom.is-selected::after {
	content: none;
}

// Invisible, but it takes the clicks and opens the colour dialog.
.picker__input {
	position: absolute;
	inset: 0;
	inline-size: 100%;
	block-size: 100%;
	padding: 0;
	border: 0;
	opacity: 0;
	cursor: pointer;
}

.picker__none {
	color: var(--wow-gray);
	font-style: italic;
}
</style>
