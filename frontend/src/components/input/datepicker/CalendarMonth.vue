<template>
	<div
		ref="root"
		class="calendar-month"
		:class="{'is-large': large}"
	>
		<div class="calendar-month__nav">
			<BaseButton
				v-tooltip="$t('input.datepicker.previousMonth')"
				class="calendar-month__nav-button"
				:aria-label="$t('input.datepicker.previousMonth')"
				@click.stop="moveMonth(-1)"
			>
				<Icon icon="angle-left" />
			</BaseButton>
			<div class="calendar-month__title">
				<select
					:value="view.month"
					class="calendar-month__month-select"
					:aria-label="$t('input.datepicker.month')"
					@change="setMonth(($event.target as HTMLSelectElement).value)"
				>
					<option
						v-for="(name, index) in monthNames"
						:key="index"
						:value="index"
					>
						{{ name }}
					</option>
				</select>
				<input
					:value="view.year"
					class="calendar-month__year-input"
					type="text"
					inputmode="numeric"
					pattern="[0-9]*"
					maxlength="4"
					:aria-label="$t('input.datepicker.year')"
					@change="setYear($event)"
					@keydown.enter.prevent="setYear($event)"
				>
			</div>
			<BaseButton
				v-tooltip="$t('input.datepicker.nextMonth')"
				class="calendar-month__nav-button"
				:aria-label="$t('input.datepicker.nextMonth')"
				@click.stop="moveMonth(1)"
			>
				<Icon icon="angle-right" />
			</BaseButton>
		</div>

		<div
			class="calendar-month__grid"
			role="grid"
			@pointerleave="hovered = null"
			@keydown="onKeydown"
		>
			<div
				class="calendar-month__row"
				role="row"
			>
				<div
					v-for="label in weekdayLabels"
					:key="label"
					class="calendar-month__weekday"
					role="columnheader"
				>
					{{ label }}
				</div>
			</div>
			<div
				v-for="(week, index) in weeks"
				:key="index"
				class="calendar-month__row"
				role="row"
			>
				<div
					v-for="cell in week"
					:key="cell.date.getTime()"
					class="calendar-month__cell"
					:class="cell.classes"
					role="gridcell"
					:aria-selected="cell.classes['is-selected']"
					@pointerenter="previewRangeTo(cell.date, $event)"
				>
					<button
						type="button"
						class="calendar-month__day"
						:class="{'is-today': isSameDay(cell.date, today)}"
						:tabindex="isSameDay(cell.date, focusedDate) ? 0 : -1"
						:aria-label="formatDate(cell.date, 'LL')"
						:disabled="isDisabled(cell.date) || undefined"
						:data-date="dateKey(cell.date)"
						data-sound="click"
						@click.stop="pick(cell.date)"
						@focus="focusedDate = cell.date"
					>
						{{ cell.date.getDate() }}
					</button>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed, nextTick, ref, watch} from 'vue'

import BaseButton from '@/components/base/BaseButton.vue'

import {useAuthStore} from '@/stores/auth'
import {formatDate} from '@/helpers/time/formatDate'
import {
	buildMonthGrid,
	weekdayOrder,
	type CalendarCell,
} from '@/helpers/time/calendarGrid'
import {
	addDays,
	isDayBetween,
	isSameDay,
	startOfDay,
} from '@/helpers/time/dateMath'

const props = withDefaults(defineProps<{
	mode?: 'single' | 'range'
	selected?: Date | null
	rangeStart?: Date | null
	rangeEnd?: Date | null
	minDate?: Date | null
	large?: boolean
}>(), {
	mode: 'single',
	selected: null,
	rangeStart: null,
	rangeEnd: null,
	minDate: null,
	large: false,
})

const emit = defineEmits<{
	pick: [date: Date]
}>()

const authStore = useAuthStore()
const weekStart = computed(() => authStore.settings.week_start ?? 0)

const today = startOfDay(new Date())
const root = ref<HTMLElement | null>(null)
const hovered = ref<Date | null>(null)

// A mouse pointing at a day previews the range up to it. A touch screen has no pointing
// before the tap, and the mouse events it fires after one would leave a stale preview, so
// only a mouse on a device that can hover previews.
const canHover = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches === true
function previewRangeTo(date: Date, event: PointerEvent) {
	if (props.mode === 'range' && canHover && event.pointerType === 'mouse') {
		hovered.value = date
	}
}

const anchor = computed(() => props.mode === 'range' ? props.rangeStart : props.selected)

const initialDate = (props.mode === 'range' ? props.rangeStart : props.selected) ?? today
const view = ref(monthOf(initialDate))
const focusedDate = ref<Date>(initialDate)

function monthOf(date: Date) {
	return {year: date.getFullYear(), month: date.getMonth()}
}

const cells = computed(() => buildMonthGrid(view.value.year, view.value.month, weekStart.value)
	.map(cell => ({...cell, classes: cellClasses(cell)})))

// Follow outside changes (shortcut, v-model) but stay put when the new value lies in the month on screen.
// The greyed days of the neighbouring months do not count: a range starting on one opens on its own month.
watch(anchor, (date) => {
	if (!date) {
		return
	}
	focusedDate.value = date
	if (!cells.value.some(cell => cell.inMonth && isSameDay(cell.date, date))) {
		view.value = monthOf(date)
	}
})
const weeks = computed(() => Array.from({length: cells.value.length / 7}, (_, week) => cells.value.slice(week * 7, week * 7 + 7)))

// The roving tabindex sits on the focused day: if it leaves the rendered month, no cell is tabbable.
watch(view, () => {
	if (cells.value.some(cell => isSameDay(cell.date, focusedDate.value))) {
		return
	}
	const fallback = cells.value.find(cell => isSameDay(cell.date, anchor.value))
		?? cells.value.find(cell => cell.inMonth && !isDisabled(cell.date))
		?? cells.value.find(cell => !isDisabled(cell.date))
	if (fallback) {
		focusedDate.value = fallback.date
	}
})

const monthNames = computed(() => Array.from({length: 12}, (_, month) => formatDate(new Date(2024, month, 1), 'MMMM')))

function setMonth(value: string) {
	view.value = {year: view.value.year, month: Number(value)}
}

function setYear(event: Event) {
	const target = event.target as HTMLInputElement
	const year = Number.parseInt(target.value, 10)
	if (Number.isNaN(year) || year < 1 || year > 9999) {
		target.value = String(view.value.year)
		return
	}
	view.value = {year, month: view.value.month}
}

// Dayjs 'dd' gives the locale's two-letter weekday; a fixed reference week avoids DST oddities.
const weekdayLabels = computed(() => weekdayOrder(weekStart.value)
	.map(day => formatDate(new Date(2024, 0, 7 + day), 'dd')))

function dateKey(date: Date) {
	return formatDate(date, 'YYYY-MM-DD')
}

function isDisabled(date: Date) {
	return props.minDate !== null && startOfDay(date).getTime() < startOfDay(props.minDate).getTime()
}

function cellClasses(cell: CalendarCell) {
	const date = cell.date
	const classes: Record<string, boolean> = {
		'is-outside': !cell.inMonth,
		'is-selected': false,
		'is-range-start': false,
		'is-range-end': false,
		'is-in-range': false,
	}

	if (props.mode !== 'range') {
		classes['is-selected'] = isSameDay(date, props.selected)
		return classes
	}

	// While only the start is picked, preview the span to the hovered day in either direction.
	const pending = props.rangeStart !== null && props.rangeEnd === null && hovered.value !== null
		? [props.rangeStart, hovered.value].sort((a, b) => a.getTime() - b.getTime())
		: null
	const start = pending?.[0] ?? props.rangeStart
	const end = pending?.[1] ?? props.rangeEnd

	if (start && isSameDay(date, start)) {
		classes['is-selected'] = true
		classes['is-range-start'] = end !== null && !isSameDay(start, end)
	}
	if (end && isSameDay(date, end)) {
		classes['is-selected'] = true
		classes['is-range-end'] = start !== null && !isSameDay(start, end)
	}
	if (start && end && isDayBetween(date, start, end)) {
		classes['is-in-range'] = true
	}

	return classes
}

function moveMonth(delta: number) {
	const date = new Date(view.value.year, view.value.month + delta, 1)
	view.value = monthOf(date)
}

function pick(date: Date) {
	if (isDisabled(date)) {
		return
	}
	emit('pick', startOfDay(date))
}

async function focusDay(date: Date) {
	if (isDisabled(date)) {
		return
	}
	focusedDate.value = date
	if (date.getMonth() !== view.value.month || date.getFullYear() !== view.value.year) {
		view.value = monthOf(date)
	}
	await nextTick()
	const el = root.value?.querySelector<HTMLButtonElement>(`.calendar-month__day[data-date="${dateKey(date)}"]`)
	el?.focus()
}

function onKeydown(event: KeyboardEvent) {
	const steps: Record<string, number> = {
		ArrowLeft: -1,
		ArrowRight: 1,
		ArrowUp: -7,
		ArrowDown: 7,
	}
	if (event.key in steps) {
		event.preventDefault()
		focusDay(addDays(focusedDate.value, steps[event.key]))
		return
	}
	if (event.key === 'PageUp' || event.key === 'PageDown') {
		event.preventDefault()
		const year = focusedDate.value.getFullYear()
		const month = focusedDate.value.getMonth() + (event.key === 'PageUp' ? -1 : 1)
		const lastDay = new Date(year, month + 1, 0).getDate()
		focusDay(new Date(year, month, Math.min(focusedDate.value.getDate(), lastDay)))
	}
}
</script>

<style lang="scss" scoped>
// The calendar always sits on a dark tooltip box or dialog, so it prints in the Classic
// font colours directly: gold month title and weekdays, white days, grey days of other
// months, and the quest log's highlight bars for the hovered and the picked day.
.calendar-month {
	--calendar-day-size: 2.125rem;
	--calendar-range-bg: rgba(255, 209, 0, .14);
	inline-size: 100%;
	user-select: none;
	font-family: $wow-font;

	&.is-large {
		--calendar-day-size: 2.625rem;
	}
}

.calendar-month__nav {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-block-end: .5rem;
}

// The round gold page buttons of the spellbook.
.calendar-month__nav-button {
	inline-size: wow-px(28);
	block-size: wow-px(28);
	background: url('#{$wow-textures}/buttons/ui-spellbookicon-prevpage-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-prevpage-down.png');
	}

	&:last-child {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-nextpage-up.png');

		&:active {
			background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-nextpage-down.png');
		}
	}

	@media (hover: hover) {
		&:hover {
			filter: brightness(1.25);
		}
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
	}

	:deep(svg) {
		display: none;
	}

	@at-root .no-wow-assets & :deep(svg) {
		display: inline;
		color: var(--wow-gold);
	}

	[dir="rtl"] & {
		transform: scaleX(-1);
	}
}

.calendar-month__title {
	display: flex;
	align-items: center;
	gap: .25rem;
}

// Both read as the plain gold "December 2026" title; the native controls only show on interaction.
.calendar-month__month-select,
.calendar-month__year-input {
	appearance: none;
	border: 0;
	background: transparent;
	padding: .125rem .25rem;
	border-radius: 0;
	font-family: $wow-font;
	font-weight: 400;
	font-size: 1.1rem;
	@include wow-text-gold;
	cursor: pointer;

	@media (hover: hover) {
		&:hover {
			color: var(--wow-white);
		}
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
	}

	option {
		background: var(--wow-surface);
		color: var(--wow-white);
	}
}

.calendar-month__month-select {
	// Shrink to the selected month instead of the widest option (falls back to the full width where unsupported).
	field-sizing: content;
	text-align: end;
}

// type="text" rather than number: Firefox keeps spinner arrows on number inputs regardless of appearance.
.calendar-month__year-input {
	inline-size: 3.25em;
	min-inline-size: 3.25em;
	field-sizing: content;
}

.calendar-month__grid {
	display: grid;
	grid-template-columns: repeat(7, 1fr);
}

// The rows only exist for role="row"; the cells stay direct grid items.
.calendar-month__row {
	display: contents;
}

.calendar-month__weekday {
	text-align: center;
	font-size: .75rem;
	@include wow-text-gold;
	padding-block-end: .25rem;
}

.calendar-month__cell {
	display: grid;
	place-items: center;
	block-size: calc(var(--calendar-day-size) + .25rem);

	&.is-in-range {
		background: var(--calendar-range-bg);
	}

	&.is-range-start {
		background: linear-gradient(to right, transparent 50%, var(--calendar-range-bg) 50%);
	}

	&.is-range-end {
		background: linear-gradient(to left, transparent 50%, var(--calendar-range-bg) 50%);
	}
}

// The quest log's highlight bar behind a day. The game tints this grey texture with the row's
// colour; multiply does the same here.
@mixin day-highlight {
	background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat var(--wow-gold);
	background-blend-mode: multiply;
	outline: none;
}

.calendar-month__day {
	inline-size: var(--calendar-day-size);
	block-size: var(--calendar-day-size);
	display: grid;
	place-items: center;
	border: 1px solid transparent;
	border-radius: 0;
	background: transparent;
	font-family: inherit;
	font-size: .95rem;
	font-variant-numeric: tabular-nums;
	@include wow-text-highlight;
	cursor: pointer;

	.is-large & {
		font-size: 1.05rem;
	}

	.is-outside & {
		color: var(--wow-gray);
	}

	// Today prints in gold (GameFontNormal) among the white days, without a box.
	&.is-today {
		color: var(--wow-gold);
	}

	// Keyboard focus shows the same highlight bar as the pointer, with the number in gold. Only a
	// device that can hover shows it under the pointer: a touch screen keeps :hover on the
	// last tapped day, which would read as a second pick.
	&:focus-visible {
		@include day-highlight;
		color: var(--wow-gold);
	}

	@media (hover: hover) {
		&:hover:not(:disabled) {
			@include day-highlight;
		}
	}

	.is-selected &,
	.is-selected &:hover,
	.is-selected &:focus-visible {
		background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;
		color: var(--wow-white);
	}

	&:disabled {
		color: #4d4d4d;
		cursor: not-allowed;
	}

	@at-root .no-wow-assets .is-selected & {
		background: rgba(255, 209, 0, .35);
	}
}
</style>
