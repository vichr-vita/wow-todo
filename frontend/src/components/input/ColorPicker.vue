<template>
	<div class="color-picker-container">
		<datalist :id="colorListID">
			<option
				v-for="defaultColor in defaultColors"
				:key="defaultColor"
				:value="defaultColor"
			/>
		</datalist>
		
		<!-- The chat options' colour swatch, tinted with the colour; the native picker lies over it. -->
		<div
			class="picker"
			:class="{'is-empty': isEmpty}"
			:style="isEmpty ? undefined : {'--swatch-color': color}"
		>
			<input
				:value="color"
				class="picker__input"
				type="color"
				:list="colorListID"
				:aria-label="$t('input.projectColor')"
				@input="onInput"
			>
		</div>
		<span
			v-if="isEmpty"
			class="picker__none"
		>{{ $t('input.colorNone') }}</span>

		<XButton
			v-if="resettable && !isEmpty"
			:disabled="isEmpty"
			class="is-small mis-2"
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
	'#1973ff',
	'#7F23FF',
	'#D55E00',
	'#E69F00',
	'#F0E442',
	'#009E73',
	'#56B4E9',
	'#CC79A7',
]

const color = ref('')
const defaultColors = ref(DEFAULT_COLORS)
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
	align-items: center;
	gap: .5rem;
}

// Interface/ChatFrame/ChatFrameColorSwatch: a white square in a grey rim that the game
// tints with SetVertexColor. Multiplying it with the colour does the same; masked by the
// texture so only the swatch shows. An unset colour is the bare dark slot.
.picker {
	--swatch-color: #1a1a1a;

	position: relative;
	flex: 0 0 auto;
	inline-size: wow-px(18);
	block-size: wow-px(18);
	background: url('#{$wow-textures}/chatframe/chatframecolorswatch.png') center / 100% 100% no-repeat, var(--swatch-color);
	background-blend-mode: multiply;
	mask: url('#{$wow-textures}/chatframe/chatframecolorswatch.png') center / 100% 100% no-repeat;

	&:has(.picker__input:hover) {
		filter: brightness(1.25);
	}

	&:has(.picker__input:focus-visible) {
		outline: 1px solid var(--wow-gold);
		outline-offset: 2px;
		mask: none;
	}

	@at-root .no-wow-assets & {
		mask: none;
		background: var(--swatch-color);
		box-shadow: 0 0 0 1px var(--wow-metal);
	}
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
