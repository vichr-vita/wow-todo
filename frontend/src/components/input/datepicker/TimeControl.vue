<template>
	<div class="time-control">
		<div class="time-control__clock">
			<!-- Step buttons are mouse-only so Tab goes hours → minutes; arrow keys step the inputs. -->
			<div class="time-control__segment">
				<button
					v-tooltip="$t('input.datepicker.time.hourUp')"
					type="button"
					class="time-control__step"
					tabindex="-1"
					:aria-label="$t('input.datepicker.time.hourUp')"
					@click.stop="step('hours', 1)"
				>
					<Icon icon="chevron-up" />
				</button>
				<input
					class="time-control__value"
					type="text"
					inputmode="numeric"
					:value="displayHours"
					:aria-label="$t('input.datepicker.time.hours')"
					@focus="selectAll"
					@input="advanceWhenHourComplete"
					@change="onInput('hours', $event)"
					@keydown.enter.stop.prevent="confirm('hours', $event)"
					@keydown.up.prevent="step('hours', 1)"
					@keydown.down.prevent="step('hours', -1)"
				>
				<button
					v-tooltip="$t('input.datepicker.time.hourDown')"
					type="button"
					class="time-control__step"
					tabindex="-1"
					:aria-label="$t('input.datepicker.time.hourDown')"
					@click.stop="step('hours', -1)"
				>
					<Icon icon="chevron-down" />
				</button>
			</div>
			<span class="time-control__colon">:</span>
			<div class="time-control__segment">
				<button
					v-tooltip="$t('input.datepicker.time.minuteUp')"
					type="button"
					class="time-control__step"
					tabindex="-1"
					:aria-label="$t('input.datepicker.time.minuteUp')"
					@click.stop="step('minutes', 5)"
				>
					<Icon icon="chevron-up" />
				</button>
				<input
					ref="minutesInput"
					class="time-control__value"
					type="text"
					inputmode="numeric"
					:value="pad(minutes)"
					:aria-label="$t('input.datepicker.time.minutes')"
					@focus="selectAll"
					@change="onInput('minutes', $event)"
					@keydown.enter.stop.prevent="confirm('minutes', $event)"
					@keydown.up.prevent="step('minutes', 1)"
					@keydown.down.prevent="step('minutes', -1)"
				>
				<button
					v-tooltip="$t('input.datepicker.time.minuteDown')"
					type="button"
					class="time-control__step"
					tabindex="-1"
					:aria-label="$t('input.datepicker.time.minuteDown')"
					@click.stop="step('minutes', -5)"
				>
					<Icon icon="chevron-down" />
				</button>
			</div>
			<button
				v-if="!is24h"
				type="button"
				class="time-control__meridiem"
				@click.stop="toggleMeridiem"
			>
				{{ meridiemLabel }}
			</button>
		</div>

		<div class="time-control__presets">
			<button
				v-for="preset in PRESETS"
				:key="preset"
				type="button"
				class="time-control__preset"
				:class="{'is-active': hours === preset && minutes === 0}"
				@click.stop="emit('update', {hours: preset, minutes: 0})"
			>
				{{ formatPreset(preset) }}
			</button>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed, nextTick, useTemplateRef} from 'vue'

import {useTimeFormat} from '@/composables/useTimeFormat'
import {TIME_FORMAT} from '@/constants/timeFormat'
import {formatDate} from '@/helpers/time/formatDate'

const props = defineProps<{
	hours: number
	minutes: number
}>()

const emit = defineEmits<{
	update: [value: {hours: number, minutes: number}]
	confirm: []
}>()

const PRESETS = [9, 12, 17]

const minutesInput = useTemplateRef<HTMLInputElement>('minutesInput')

const {store: timeFormat} = useTimeFormat()
const is24h = computed(() => timeFormat.value === TIME_FORMAT.HOURS_24)

const pad = (n: number) => String(n).padStart(2, '0')

const displayHours = computed(() => is24h.value
	? pad(props.hours)
	: pad(((props.hours + 11) % 12) + 1))

const hourAsDate = (hours: number) => new Date(2024, 0, 1, hours)
const meridiemLabel = computed(() => formatDate(hourAsDate(props.hours), 'A'))

function step(part: 'hours' | 'minutes', delta: number) {
	if (part === 'hours') {
		emit('update', {hours: (props.hours + delta + 24) % 24, minutes: props.minutes})
		return
	}
	const total = (((props.hours * 60 + props.minutes + delta) % 1440) + 1440) % 1440
	emit('update', {hours: Math.floor(total / 60), minutes: total % 60})
}

async function onInput(part: 'hours' | 'minutes', event: Event) {
	const target = event.target as HTMLInputElement
	const value = Number.parseInt(target.value, 10)

	if (!Number.isNaN(value)) {
		if (part === 'minutes') {
			emit('update', {hours: props.hours, minutes: Math.min(59, Math.max(0, value))})
		} else if (is24h.value) {
			emit('update', {hours: Math.min(23, Math.max(0, value)), minutes: props.minutes})
		} else {
			// Typed "12" in 12h mode means 12 AM / 12 PM, not 0/24.
			const clamped = Math.min(12, Math.max(1, value))
			emit('update', {hours: (clamped % 12) + (props.hours >= 12 ? 12 : 0), minutes: props.minutes})
		}
		await nextTick()
	}

	target.value = part === 'hours' ? displayHours.value : pad(props.minutes)
}

function selectAll(event: FocusEvent) {
	(event.target as HTMLInputElement).select()
}

async function advanceWhenHourComplete(event: Event) {
	const {value} = event.target as HTMLInputElement
	// A single digit is complete once no second digit could still form a valid hour.
	const maxLeadingDigit = is24h.value ? 2 : 1
	if (!/^\d+$/.test(value) || (value.length === 1 && Number(value) <= maxLeadingDigit)) {
		return
	}
	await onInput('hours', event)
	minutesInput.value?.focus()
}

async function confirm(part: 'hours' | 'minutes', event: KeyboardEvent) {
	await onInput(part, event)
	emit('confirm')
}

function toggleMeridiem() {
	emit('update', {hours: (props.hours + 12) % 24, minutes: props.minutes})
}

function formatPreset(hours: number) {
	if (is24h.value) {
		return `${pad(hours)}:00`
	}
	return formatDate(hourAsDate(hours), 'h A')
}
</script>

<style lang="scss" scoped>
// The time row: white hour and minute values with gold arrow steppers, and the
// common times as small red panel buttons.
.time-control {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: .75rem 1rem;
	padding: .5rem 1rem;
	border-block-start: 1px solid rgba(107, 100, 87, .6);
	font-family: $wow-font;
}

.time-control__clock {
	display: flex;
	align-items: center;
	gap: .25rem;
	color: var(--wow-gold);
}

.time-control__segment {
	display: flex;
	flex-direction: column;
	align-items: center;
}

.time-control__step {
	inline-size: wow-px(16);
	block-size: wow-px(12);
	border: 0;
	padding: 0;
	background: url('#{$wow-textures}/buttons/arrow-up-up.png') center / 100% auto no-repeat;
	cursor: pointer;

	& + .time-control__value + & {
		background-image: url('#{$wow-textures}/buttons/arrow-down-up.png');
	}

	&:hover {
		filter: brightness(1.3);
	}

	:deep(svg) {
		display: none;
	}

	@at-root .no-wow-assets & :deep(svg) {
		display: inline;
		color: var(--wow-gold);
	}

	// WCAG 2.5.8 minimum target size; only the sheet is touch-first, the desktop popup stays compact.
	.bottom-sheet & {
		min-inline-size: 24px;
		min-block-size: 24px;
	}
}

// Each value sits in a small Classic edit box.
.time-control__value {
	inline-size: 2.5rem;
	border: 3px solid transparent;
	border-image: url('#{$wow-textures}/ui/input-border.png') 3 4 fill stretch;
	border-radius: 0;
	background: transparent;
	text-align: center;
	font-family: $wow-font;
	font-size: 1.35rem;
	line-height: 1;
	@include wow-text-highlight;
	font-variant-numeric: tabular-nums;
	padding: .1875rem 0;

	&:focus {
		outline: none;
		color: var(--wow-gold);
	}
}

.time-control__colon {
	font-size: 1.35rem;
	@include wow-text-gold;
}

.time-control__meridiem,
.time-control__preset {
	min-block-size: calc(var(--wow-button-height) - 4px);
	padding: 0 .25rem;
	border-style: solid;
	border-color: transparent;
	border-width: wow-px(6) wow-px(10) wow-px(7);
	@include wow-button-texture('up');
	background: none;
	font-family: $wow-font;
	font-size: .8rem;
	@include wow-text-gold;
	cursor: pointer;

	&:hover {
		color: var(--wow-white);
	}

	&.is-active,
	&:active {
		@include wow-button-texture('down');
		color: var(--wow-white);
	}
}

.time-control__meridiem {
	margin-inline-start: .375rem;
}

.time-control__presets {
	display: flex;
	flex-wrap: wrap;
	gap: .25rem;
	margin-inline-start: auto;
}
</style>
