<template>
	<div class="gantt-grid-lines">
		<svg
			class="gantt-vertical-lines"
			:width="totalWidth"
			:height="height"
			xmlns="http://www.w3.org/2000/svg"
		>
			<rect
				v-for="week in shadedWeeks"
				:key="`week-${week.x}`"
				:x="week.x"
				:y="0"
				:width="week.width"
				:height="height"
				class="week-band"
			/>
			<line
				v-for="x in weekStartXs"
				:key="x"
				:x1="x"
				:y1="0"
				:x2="x"
				:y2="height"
				class="week-line"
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

// The week grid behind the gantt rows: a faint rule where each week starts, every other
// week a shade lighter like the rows of a Classic calendar, and the current moment as a
// gold line. Single days get no rule, so the chart reads as weeks, not a spreadsheet.
const props = defineProps<{
	timelineData: Date[]
	totalWidth: number
	height: number
	dayWidthPixels: number
}>()

const {now} = useGlobalNow()

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_START_DAY = 1

const weekStartXs = computed(() => props.timelineData
	.map((date, index) => date.getDay() === WEEK_START_DAY && index > 0 ? index * props.dayWidthPixels : null)
	.filter((x): x is number => x !== null))

const shadedWeeks = computed(() => {
	const edges = [0, ...weekStartXs.value, props.timelineData.length * props.dayWidthPixels]
	const weeks: {x: number, width: number}[] = []
	for (let i = 1; i < edges.length - 1; i += 2) {
		weeks.push({x: edges[i]!, width: edges[i + 1]! - edges[i]!})
	}
	return weeks
})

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

.week-band {
	fill: rgba(255, 255, 255, .035);
}

.week-line {
	stroke: var(--wow-metal);
	stroke-width: 1;
	opacity: .6;
}

.today-line {
	stroke: var(--wow-gold);
	stroke-width: 2;
}
</style>
