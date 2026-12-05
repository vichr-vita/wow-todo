<template>
	<div class="date-range-input">
		<Popup
			v-model:open="isPopupOpen"
			placement="bottom-start"
			:anchor="triggerEl"
			sheet-on-mobile
			:sheet-title="placeholder"
		>
			<template #trigger="{toggle, isOpen}">
				<button
					:id="inputId"
					ref="triggerEl"
					type="button"
					class="date-range-input__trigger"
					:class="{'is-open': isOpen}"
					:aria-expanded="isOpen"
					@click.stop="toggle"
				>
					<span
						v-if="modelValue.start && modelValue.end"
						class="date-range-input__value"
					>
						{{ formatDate(modelValue.start, 'll') }} – {{ formatDate(modelValue.end, 'll') }}
					</span>
					<span
						v-else
						class="date-range-input__value date-range-input__placeholder"
					>{{ placeholder }}</span>
					<span
						class="date-range-input__arrow"
						aria-hidden="true"
					/>
				</button>
			</template>
			<template #content>
				<div class="date-range-input__popup">
					<CalendarMonth
						mode="range"
						:range-start="rangeStart"
						:range-end="rangeEnd"
						@pick="pickDay"
					/>
				</div>
			</template>
		</Popup>
	</div>
</template>

<script setup lang="ts">
import {computed, ref, useId} from 'vue'

import Popup from '@/components/misc/Popup.vue'
import CalendarMonth from '@/components/input/datepicker/CalendarMonth.vue'

import {useRangePick} from '@/composables/useRangePick'
import {formatDate} from '@/helpers/time/formatDate'

const props = withDefaults(defineProps<{
	modelValue: {start: Date | null, end: Date | null}
	placeholder?: string
	id?: string
}>(), {
	placeholder: '',
})

const emit = defineEmits<{
	'update:modelValue': [value: {start: Date, end: Date}]
}>()

const fallbackId = useId()
const inputId = computed(() => props.id ?? fallbackId)

const triggerEl = ref<HTMLElement | null>(null)
const isPopupOpen = ref(false)

const {rangeStart, rangeEnd, pickDay} = useRangePick(
	() => props.modelValue.start,
	() => props.modelValue.end,
	(start, end) => emit('update:modelValue', {start, end}),
	isPopupOpen,
)
</script>

<style lang="scss" scoped>
.date-range-input {
	position: relative;
}

// A UIDropDownMenu box: the value in white on the dark stone well, the yellow arrow
// button of UIDropDownMenuTemplate at its right end.
.date-range-input__trigger {
	display: inline-flex;
	align-items: center;
	gap: .25rem;
	max-inline-size: 100%;
	min-block-size: wow-px(26);
	padding: 0 0 0 wow-px(10);
	border: wow-px(4) solid transparent;
	border-image: url('#{$wow-textures}/ui/dropdown.png') 12 fill stretch;
	background: none;
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	@include wow-text-highlight;
	text-align: start;
	cursor: pointer;

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}

.date-range-input__value {
	min-inline-size: 0;
	padding-inline-end: .5rem;
}

.date-range-input__placeholder {
	color: var(--wow-gray);
}

.date-range-input__arrow {
	flex: none;
	inline-size: wow-px(24);
	block-size: wow-px(24);
	background: url('#{$wow-textures}/chatframe/ui-chaticon-scrolldown-up.png') center / 100% 100% no-repeat;

	.date-range-input__trigger:hover & {
		filter: brightness(1.3);
	}

	.date-range-input__trigger:active &,
	.is-open & {
		background-image: url('#{$wow-textures}/chatframe/ui-chaticon-scrolldown-down.png');
	}
}

// The calendar opens in the dark stone dialog box.
:deep(.popup) {
	@include wow-dialog;
	color: var(--wow-white);

	&.is-open {
		inline-size: 320px;
		max-inline-size: calc(100vw - 1rem);
	}
}

.bottom-sheet .date-range-input__popup {
	padding-block-end: 1.5rem;
}

.date-range-input__popup {
	padding: .5rem .75rem .75rem;
}
</style>
