<template>
	<div
		class="gantt-timeline"
		role="columnheader"
		:aria-label="$t('project.gantt.timelineHeader')"
	>
		<!-- Upper timeunit for months -->
		<div
			class="gantt-timeline-months"
			role="row"
			:aria-label="$t('project.gantt.monthsRow')"
		>
			<div
				v-for="monthGroup in monthGroups"
				:key="monthGroup.key"
				class="timeunit-month"
				:style="{ width: `${monthGroup.width}px` }"
				role="columnheader"
				:aria-label="$t('project.gantt.monthLabel', {month: monthGroup.label})"
			>
				<span class="month-label">{{ monthGroup.label }}</span>
			</div>
		</div>
        
		<!-- Lower timeunit for days -->
		<div
			class="gantt-timeline-days"
			role="row"
			:aria-label="$t('project.gantt.daysRow')"
		>
			<div
				v-for="date in timelineData"
				:key="date.toISOString()"
				class="timeunit"
				:style="{ width: `${dayWidthPixels}px` }"
				role="columnheader"
				:aria-label="dateIsToday(date) 
					? $t('project.gantt.dayLabelToday', {
						date: date.toLocaleDateString(),
						weekday: weekDayFromDate(date)
					})
					: $t('project.gantt.dayLabel', {
						date: date.toLocaleDateString(),
						weekday: weekDayFromDate(date)
					})"
			>
				<div
					class="timeunit-wrapper"
					:class="{'today': dateIsToday(date)}"
				>
					<span v-if="showsDayNumber(date)">{{ date.getDate() }}</span>
					<span
						v-if="dayWidthPixels >= WEEKDAY_MIN_PIXELS"
						class="weekday"
					>
						{{ weekDayFromDate(date) }}
					</span>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useGlobalNow} from '@/composables/useGlobalNow'
import {useWeekDayFromDate} from '@/helpers/time/formatDate'
import dayjs from 'dayjs'

const props = defineProps<{
    timelineData: Date[]
    dayWidthPixels: number
}>()

// On a phone the range is squeezed to fit, so labels drop out as the days get narrower:
// first the weekday, then every day number except Mondays, then the long month name.
const WEEKDAY_MIN_PIXELS = 28
const DAY_NUMBER_MIN_PIXELS = 16
const LONG_MONTH_MIN_PIXELS = 130
const SHORT_MONTH_MIN_PIXELS = 36

function showsDayNumber(date: Date) {
	return props.dayWidthPixels >= DAY_NUMBER_MIN_PIXELS || date.getDay() === 1
}

function monthLabel(date: Date, width: number) {
	if (width >= LONG_MONTH_MIN_PIXELS) return dayjs(date).format('MMMM YYYY')
	return width >= SHORT_MONTH_MIN_PIXELS ? dayjs(date).format('MMM') : ''
}

const weekDayFromDate = useWeekDayFromDate()
const { now: today } = useGlobalNow()

const dateIsToday = computed(() => {
	const todayStr = today.value.toDateString()
	return (date: Date) => date.toDateString() === todayStr
})

const monthGroups = computed(() => {
	const groups = props.timelineData.reduce(
		(groups, date) => {
			const month = date.getMonth()
			const year = date.getFullYear()
			const key = `${year}-${month}`

			const lastGroup = groups[groups.length - 1]
			if (lastGroup?.key === key) {
				lastGroup.width += props.dayWidthPixels
			} else {
				groups.push({
					key,
					date,
					width: props.dayWidthPixels,
				})
			}

			return groups
		},
		[] as Array<{key: string; date: Date; width: number}>,
	)

	return groups.map(group => ({...group, label: monthLabel(group.date, group.width)}))
})
</script>

<style scoped lang="scss">
// Gold labels on a dark strip, like the column header band of the Classic list frames.
.gantt-timeline {
	position: sticky;
	inset-block-start: 0;
	z-index: 10;
	background: rgba(0, 0, 0, .75);
	border-block-end: 1px solid var(--wow-metal);
	text-shadow: 1px 1px 0 #000000;
}

.gantt-timeline-months {
	display: flex;

	// Each month is a column tab, like the headers of the who and guild lists.
	.timeunit-month {
		padding: wow-px(2) 0;
		border-style: solid;
		border-color: transparent;
		border-width: wow-px(3) wow-px(3) wow-px(1);
		border-image: url('#{$wow-textures}/ui/column-tab.png') 6 6 2 6 fill stretch;
		color: var(--wow-gold);
		font-family: $wow-font;
		font-size: var(--wow-font-size);
		white-space: nowrap;
	}

	// Stays at the visible edge while the timeline scrolls inside its panel.
	.month-label {
		position: sticky;
		inset-inline-start: 0;
		padding-inline: wow-px(8);
	}
}

.gantt-timeline-days {
	display: flex;
	border-block-start: 1px solid rgba(107, 100, 87, .4);

	.timeunit {
		.timeunit-wrapper {
			display: flex;
			flex-direction: column;
			align-items: center;
			inline-size: 100%;
			padding: wow-px(2) 0;
			color: var(--wow-white);
			font-family: $wow-font;
			font-size: calc(var(--wow-font-size) * .9);
			line-height: 1.2;

			&.today {
				color: var(--wow-gold);
				background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
			}

			.weekday {
				color: var(--wow-gray);
				font-size: .8em;
			}

			&.today .weekday {
				color: var(--wow-gold);
			}
		}
	}
}
</style>
