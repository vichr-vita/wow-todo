<!--
	A time of day setting ("HH:mm") drawn with the deadline picker's time control: gold
	steppers, two small edit boxes and the common times. Used by the settings in place of the
	browser's time input. With `unsetLabel`, an empty value is allowed and reads as that label,
	with Set and Clear to switch between the two.
-->
<template>
	<div class="time-field">
		<template v-if="time">
			<TimeControl
				:hours="time.hours"
				:minutes="time.minutes"
				@update="setTime"
			/>
			<XButton
				v-if="unsetLabel"
				variant="secondary"
				@click="model = ''"
			>
				{{ $t('input.timeField.clear') }}
			</XButton>
		</template>
		<template v-else>
			<span class="time-field__unset">{{ unsetLabel }}</span>
			<XButton
				variant="secondary"
				@click="setTime(fallback)"
			>
				{{ $t('input.timeField.set') }}
			</XButton>
		</template>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import TimeControl from '@/components/input/datepicker/TimeControl.vue'
import XButton from '@/components/input/Button.vue'
import {parseUserDefaultTime} from '@/helpers/time/getDateWithTime'

const props = withDefaults(defineProps<{
	unsetLabel?: string
	// The time Set starts from.
	fallback?: {hours: number, minutes: number}
}>(), {
	unsetLabel: '',
	fallback: () => ({hours: 9, minutes: 0}),
})

const model = defineModel<string | undefined>({default: ''})

const time = computed(() => parseUserDefaultTime(model.value) ?? (props.unsetLabel ? null : props.fallback))

const pad = (n: number) => String(n).padStart(2, '0')

function setTime({hours, minutes}: {hours: number, minutes: number}) {
	model.value = `${pad(hours)}:${pad(minutes)}`
}
</script>

<style lang="scss" scoped>
.time-field {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: .5rem 1rem;

	// The picker draws a rule above its time row; a setting has its own row.
	:deep(.time-control) {
		flex: 0 1 auto;
		padding: 0;
		border: 0;
	}

	:deep(.time-control__presets) {
		margin-inline-start: 0;
	}
}

.time-field__unset {
	@include wow-text-highlight;
}
</style>
