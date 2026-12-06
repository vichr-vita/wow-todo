<template>
	<div
		ref="root"
		class="date-range-menu"
		role="group"
		:aria-label="label"
	>
		<button
			type="button"
			class="date-range-menu__step is-earlier"
			:aria-label="$t('input.datepickerRange.earlier')"
			:disabled="current === null"
			data-sound="click"
			@click="step(-1)"
		/>
		<Dropdown class="date-range-menu__dropdown">
			<template #trigger="{toggleOpen, open}">
				<button
					type="button"
					class="date-range-menu__box"
					aria-haspopup="menu"
					:aria-expanded="open"
					data-sound="click"
					@click="toggleOpen"
				>
					<span class="date-range-menu__value">{{ valueText }}</span>
					<span
						class="wow-menu-button"
						:aria-expanded="open"
						aria-hidden="true"
					/>
				</button>
			</template>
			<template #default="{close}">
				<DropdownItem
					v-for="preset in presets"
					:key="preset.key"
					class="date-range-menu__entry"
					:class="{'is-active': preset.key === activePreset?.key}"
					data-sound="click"
					@click="choosePreset(preset); close()"
				>
					{{ preset.label }}
				</DropdownItem>
				<DropdownItem
					class="date-range-menu__entry"
					:class="{'is-active': current !== null && activePreset === null}"
					data-sound="click"
					@click="openCalendar(); close()"
				>
					{{ $t('input.datepickerRange.customRange') }}
				</DropdownItem>
			</template>
		</Dropdown>
		<button
			type="button"
			class="date-range-menu__step is-later"
			:aria-label="$t('input.datepickerRange.later')"
			:disabled="current === null"
			data-sound="click"
			@click="step(1)"
		/>
		<Popup
			v-model:open="isCalendarOpen"
			placement="bottom-start"
			:anchor="root"
			sheet-on-mobile
			:sheet-title="label"
		>
			<template #content>
				<div class="date-range-menu__calendar-body">
					<p class="date-range-menu__hint">
						{{ $t(rangeEnd === null ? 'input.datepickerRange.pickLast' : 'input.datepickerRange.pickFirst') }}
					</p>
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
import {computed, ref} from 'vue'
import {useI18n} from 'vue-i18n'

import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import Popup from '@/components/misc/Popup.vue'
import CalendarMonth from '@/components/input/datepicker/CalendarMonth.vue'

import {useRangePick} from '@/composables/useRangePick'
import {formatDate} from '@/helpers/time/formatDate'
import {isSameDayRange, rangeLabelFormats, resolvePreset, stepDayRange, toDayRange, type DateRangePreset, type DayRange} from './dayRange'

// The Classic date range control of the Gantt and Upcoming frames: a UIDropDownMenu box
// naming the range, with page arrows either side that step to the range before or after.
// The menu lists the presets and "Custom range...", which opens the calendar in a dialog box.
// It emits the picked days, and the preset when one was chosen, so a caller can keep its
// datemath (`now/w`) in the url instead of the dates it stands for today.
const props = defineProps<{
	// The first and last day shown; null when the caller has no range yet.
	start: Date | null
	end: Date | null
	presets: DateRangePreset[]
	label: string
}>()

const emit = defineEmits<{
	'update:range': [range: DayRange, preset: DateRangePreset | null]
}>()

const {t} = useI18n({useScope: 'global'})

const root = ref<HTMLElement | null>(null)

const current = computed(() => props.start && props.end ? toDayRange(props.start, props.end) : null)

const activePreset = computed(() => {
	const range = current.value
	if (range === null) {
		return null
	}
	return props.presets.find(preset => {
		const resolved = resolvePreset(preset)
		return resolved !== null && isSameDayRange(resolved, range)
	}) ?? null
})

// "Dec 6 – Dec 13" in the current year, with years only when the range leaves it. It is kept
// short enough for one line in the box on a phone.
const valueText = computed(() => {
	if (activePreset.value) {
		return activePreset.value.label
	}
	const range = current.value
	if (range === null) {
		return t('task.show.select')
	}
	const formats = rangeLabelFormats(range, new Date().getFullYear())
	return t('input.datepickerRange.compactRange', {
		from: formatDate(range.start, formats.start),
		to: formatDate(range.end, formats.end),
	})
})

function choosePreset(preset: DateRangePreset) {
	const range = resolvePreset(preset)
	if (range !== null) {
		emit('update:range', range, preset)
	}
}

function step(direction: -1 | 1) {
	if (current.value !== null) {
		emit('update:range', stepDayRange(current.value, direction), null)
	}
}

const isCalendarOpen = ref(false)

function openCalendar() {
	isCalendarOpen.value = true
}

// Two clicks on the calendar pick the first and the last day; the second closes it.
const {rangeStart, rangeEnd, pickDay} = useRangePick(
	() => current.value?.start ?? null,
	() => current.value?.end ?? null,
	(start, end) => {
		emit('update:range', toDayRange(start, end), null)
		isCalendarOpen.value = false
	},
	isCalendarOpen,
)
</script>

<style lang="scss" scoped>
.date-range-menu {
	display: inline-flex;
	align-items: center;
	gap: wow-px(2);
	max-inline-size: 100%;
}

// The square gold page arrows of the spellbook and the quest log's page buttons.
.date-range-menu__step {
	flex: none;
	inline-size: wow-px(28);
	block-size: wow-px(28);
	padding: 0;
	border: 0;
	background: url('#{$wow-textures}/buttons/ui-spellbookicon-prevpage-up.png') center / 100% 100% no-repeat;
	cursor: pointer;

	&.is-later {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-nextpage-up.png');
	}

	&:hover,
	&:focus-visible {
		filter: brightness(1.3);
		outline: none;
	}

	&:active {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-prevpage-down.png');

		&.is-later {
			background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-nextpage-down.png');
		}
	}

	&:disabled {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-prevpage-disabled.png');
		cursor: default;
		filter: none;

		&.is-later {
			background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-nextpage-disabled.png');
		}
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		color: var(--wow-gold);

		&.is-earlier::before {
			content: '<';
		}

		&.is-later::before {
			content: '>';
		}
	}
}

.date-range-menu__dropdown {
	min-inline-size: 0;
}

// UIDropDownMenu: the white value on the dark stone well, the round arrow button at its right end.
.date-range-menu__box {
	display: inline-flex;
	align-items: center;
	justify-content: space-between;
	gap: wow-px(4);
	min-inline-size: wow-px(130);
	max-inline-size: 100%;
	min-block-size: wow-px(28);
	padding: 0 0 0 wow-px(8);
	border: wow-px(4) solid transparent;
	border-image: url('#{$wow-textures}/ui/dropdown.png') 12 fill stretch;
	background: none;
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	@include wow-text-highlight;
	text-align: start;
	cursor: pointer;

	&:hover .wow-menu-button,
	&:focus-visible .wow-menu-button {
		filter: brightness(1.3);
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}

// The value is a little smaller than the menu entries so that "Next Three Months" and a
// range across a year boundary fit the box on a phone. A name too long even then wraps
// rather than being cut.
.date-range-menu__value {
	min-inline-size: 0;
	padding-inline-end: wow-px(4);
	font-size: .9em;
	text-wrap: balance;
}

// The entries of a select menu: white names, a gold check before the chosen one.
.date-range-menu__entry {
	padding-inline-start: 1.6rem;

	&.is-active {
		color: var(--wow-white);

		&::before {
			content: '';
			position: absolute;
			inset-inline-start: .3rem;
			inset-block-start: 50%;
			inline-size: 1.1rem;
			block-size: 1.1rem;
			margin-block-start: -.55rem;
			background: url('#{$wow-textures}/buttons/ui-checkbox-check.png') center / contain no-repeat;
		}
	}
}

// The calendar opens in the dark stone dialog box under the control.
:deep(.popup) {
	@include wow-dialog;
	color: var(--wow-white);

	&.is-open {
		inline-size: 320px;
		max-inline-size: calc(100vw - 1rem);
	}
}

.date-range-menu__calendar-body {
	padding: .5rem .75rem .75rem;
}

.bottom-sheet .date-range-menu__calendar-body {
	padding-block-end: 1.5rem;
}

.date-range-menu__hint {
	margin: 0 0 .5rem;
	@include wow-text-gold;
	font-family: $wow-font;
	text-align: center;
}
</style>
