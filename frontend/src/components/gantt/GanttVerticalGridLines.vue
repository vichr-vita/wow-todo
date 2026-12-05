<template>
	<div class="gantt-grid-lines">
		<svg
			class="gantt-vertical-lines"
			:width="totalWidth"
			:height="height"
			xmlns="http://www.w3.org/2000/svg"
		>
			<line
				v-for="(date, index) in timelineData"
				:key="date.toISOString()"
				:x1="index * dayWidthPixels"
				:y1="0"
				:x2="index * dayWidthPixels"
				:y2="height"
				stroke="var(--wow-metal)"
				stroke-width="0.5"
				opacity="0.5"
			/>
			<line
				v-if="todayX !== null"
				class="today-line"
				:x1="todayX"
				:y1="0"
				:x2="todayX"
				:y2="height"
			/>
		</svg>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useGlobalNow} from '@/composables/useGlobalNow'

// The day grid behind the gantt rows, with the current moment as a gold line.
const props = defineProps<{
	timelineData: Date[]
	totalWidth: number
	height: number
	dayWidthPixels: number
}>()

const {now} = useGlobalNow()

const DAY_MS = 24 * 60 * 60 * 1000

const todayX = computed(() => {
	const todayString = now.value.toDateString()
	const index = props.timelineData.findIndex(date => date.toDateString() === todayString)
	if (index < 0) {
		return null
	}
	const startOfDay = new Date(now.value)
	startOfDay.setHours(0, 0, 0, 0)
	const dayFraction = (now.value.getTime() - startOfDay.getTime()) / DAY_MS
	return (index + dayFraction) * props.dayWidthPixels
})
</script>

<style scoped lang="scss">
.gantt-grid-lines {
	position: absolute;
	inset-inline-start: 0;
	z-index: 1;
	pointer-events: none;
}

.gantt-vertical-lines {
	position: absolute;
	inset: 0;
}

.today-line {
	stroke: var(--wow-gold);
	stroke-width: 2;
}
</style>
