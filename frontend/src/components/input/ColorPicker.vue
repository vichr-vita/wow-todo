<!--
	A colour control for tags, zones and quests, drawn as a box of dye slots: sixteen
	preset dyes named after item qualities and class colours, and under them one slot that
	opens the colour dialog for any other dye. The chosen slot glows like a checked action button,
	and the line under the slots names the dye. v-model is the hex colour, '' for none.
-->
<template>
	<div
		class="dye-picker"
		role="group"
		:aria-label="$t('input.colors.palette')"
	>
		<div class="dye-slots">
			<button
				v-for="preset in DYES"
				:key="preset.value"
				v-tooltip="$t(`input.colors.${preset.name}`)"
				type="button"
				class="dye-slot"
				:class="{'is-selected': isSelected(preset.value)}"
				:aria-label="$t(`input.colors.${preset.name}`)"
				:aria-pressed="isSelected(preset.value)"
				data-sound="click"
				@click="choose(preset.value)"
			>
				<span
					class="dye-slot__color"
					:style="{'--dye': preset.value}"
				/>
			</button>
		</div>
		<div class="dye-status">
			<div
				v-tooltip="$t('input.colors.other')"
				class="dye-slot is-custom"
				:class="{'is-selected': isCustom}"
			>
				<span
					class="dye-slot__color"
					:style="isCustom ? {'--dye': color} : undefined"
				/>
				<input
					:value="color || DYES[0].value"
					class="dye-slot__input"
					type="color"
					:aria-label="$t('input.colors.other')"
					@input="onInput"
				>
			</div>
			<span
				class="dye-name"
				:class="{'is-none': isEmpty}"
				:style="isEmpty ? undefined : {color: readableOnDark(color)}"
			>{{ chosenName }}</span>
			<XButton
				v-if="resettable && !isEmpty"
				class="is-small dye-clear"
				:shadow="false"
				variant="secondary"
				@click="reset"
			>
				{{ $t('input.resetColor') }}
			</XButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import XButton from '@/components/input/Button.vue'
import {readableOnDark} from '@/helpers/color/readableOnDark'
import {DYES} from '@/helpers/color/randomColor'

const {resettable = true} = defineProps<{
	resettable?: boolean,
}>()

const model = defineModel<string>({ required: true })

const {t} = useI18n({useScope: 'global'})


const color = ref('')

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
const chosenPreset = computed(() => DYES.find(preset => isSelected(preset.value)))
const isCustom = computed(() => !isEmpty.value && !chosenPreset.value)
const chosenName = computed(() => {
	if (isEmpty.value) {
		return t('input.colorNone')
	}
	return chosenPreset.value
		? t(`input.colors.${chosenPreset.value.name}`)
		: t('input.colors.custom')
})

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
	color.value = ''
	update(true)
}
</script>

<style lang="scss" scoped>
// The slots sit in a dark box with the dimmed tooltip rim of an Interface Options group,
// like the bag and bank slot grids.
.dye-picker {
	position: relative;
	display: inline-flex;
	flex-direction: column;
	gap: wow-px(4);
	box-sizing: border-box;
	max-inline-size: 100%;
	padding: wow-px(10) wow-px(12);
	background: rgba(0, 0, 0, .55);

	&::before {
		content: '';
		position: absolute;
		inset: 0;
		border: wow-px(4) solid transparent;
		border-image: url('#{$wow-textures}/frames/tooltip-border.png') 16 / wow-px(16) round;
		opacity: .6;
		pointer-events: none;
	}

	@at-root .no-wow-assets &::before {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}

// Two rows of eight preset slots.
.dye-slots {
	display: grid;
	// The slots shrink rather than overflow when the control column is narrow.
	grid-template-columns: repeat(8, minmax(0, wow-px(26)));
	gap: wow-px(3);
}

// One slot: the dye fills the square inside the action button rim (Buttons/UI-Quickslot2).
// The chosen slot glows with CheckButtonHilight, as a checked action button does.
.dye-slot {
	position: relative;
	aspect-ratio: 1;
	padding: 0;
	border: 0;
	background: url('#{$wow-textures}/buttons/ui-quickslot2.png') center / 142% 142% no-repeat;
	cursor: pointer;

	&::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	&:hover::after,
	&:has(.dye-slot__input:hover)::after {
		background: url('#{$wow-textures}/buttons/buttonhilight-square.png') center / 100% 100% no-repeat;
		mix-blend-mode: screen;
	}

	&.is-selected::after {
		inset: wow-px(-3);
		background: url('#{$wow-textures}/buttons/checkbuttonhilight.png') center / 100% 100% no-repeat;
		mix-blend-mode: screen;
	}

	&:focus-visible,
	&:has(.dye-slot__input:focus-visible) {
		outline: 1px solid var(--wow-gold);
		outline-offset: 1px;
	}

	@at-root .no-wow-assets & {
		background: none;
		box-shadow: 0 0 0 1px var(--wow-metal);

		&.is-selected {
			box-shadow: 0 0 0 2px var(--wow-gold);
		}
	}
}

.dye-slot__color {
	--dye: transparent;

	position: absolute;
	inset: 12%;
	background: linear-gradient(rgba(255, 255, 255, .18), transparent 45%, rgba(0, 0, 0, .3)), var(--dye);
	box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .6);
}

// The other-dye slot shows a gold plus until it holds a colour that is not a preset.
.dye-slot.is-custom:not(.is-selected) .dye-slot__color::after {
	content: '+';
	position: absolute;
	inset: 0;
	display: grid;
	place-items: center;
	@include wow-text-gold;
	font-size: 1.1em;
	line-height: 1;
}

// Invisible, but it takes the clicks and opens the colour dialog.
.dye-slot__input {
	position: absolute;
	inset: 0;
	inline-size: 100%;
	block-size: 100%;
	padding: 0;
	border: 0;
	opacity: 0;
	cursor: pointer;
}

// The other-dye slot, the chosen dye's name in its own colour, and Clear at the end of the line.
.dye-status {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: wow-px(4) wow-px(8);
	min-block-size: wow-px(26);

	.dye-slot {
		flex: 0 0 wow-px(26);
	}
}

.dye-name {
	@include wow-text-highlight;
	font-size: calc(var(--wow-font-size) - 1px);
	overflow-wrap: anywhere;

	&.is-none {
		color: var(--wow-gray);
	}
}

.dye-clear {
	margin-inline-start: auto;
}
</style>
