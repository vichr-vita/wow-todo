<template>
	<div
		ref="headerElement"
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
				:class="{'is-unlabelled': !monthGroup.label}"
				:style="{ width: `${monthGroup.width}px` }"
				role="columnheader"
				:aria-label="$t('project.gantt.monthLabel', {month: monthGroup.fullLabel})"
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
				v-for="(date, index) in timelineData"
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
					<span v-if="dayNumbers[index]">{{ date.getDate() }}</span>
					<span
						v-if="weekdayLabels[index]"
						class="weekday"
					>
						{{ weekdayLabels[index] }}
					</span>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {dayNumbersShown, fitMonthLabel, weekdayLabelsShown} from '@/components/gantt/ganttHeaderLabels'
import {useGlobalNow} from '@/composables/useGlobalNow'
import {useWeekDayFromDate} from '@/helpers/time/formatDate'
import dayjs from 'dayjs'

const props = defineProps<{
    timelineData: Date[]
    dayWidthPixels: number
}>()

// On a phone the range is squeezed to fit, so labels drop out as the days get narrower:
// first the weekday names shrink to initials and disappear, then the day numbers shrink to
// the Mondays, then the month name shrinks from "December 2026" to "Dec", to "D" and finally
// disappears together with its frame. The day numbers follow one rule for the whole row, and a
// weekday only shows in a column that also shows its day number (or when no numbers show). Each label is measured in its
// rendered font and shows only when it fits, so none can widen the timeline or be cut.
const headerElement = ref<HTMLElement | null>(null)
// Bumped once the header is in the DOM and again when the web fonts load, so labels are
// measured with the real font instead of a fallback.
const measureRevision = ref(0)
onMounted(() => {
	measureRevision.value++
	document.fonts?.ready.then(() => measureRevision.value++)
})

// Must match the .weekday font-size in the style block.
const WEEKDAY_FONT_SCALE = 0.8

let measureContext: CanvasRenderingContext2D | null | undefined

// The width of text in the font of a rendered header element, scaled by `fontScale`.
function textMeasurerFor(element: Element, fontScale = 1): ((text: string) => number) | null {
	measureContext ??= document.createElement('canvas').getContext('2d')
	if (!measureContext) return null
	const context = measureContext
	const style = getComputedStyle(element)
	const font = `${style.fontStyle} ${style.fontWeight} ${parseFloat(style.fontSize) * fontScale}px ${style.fontFamily}`
	// The canvas is shared, so each measurement sets its own font.
	return text => {
		context.font = font
		return context.measureText(text).width
	}
}

function sumOf(style: CSSStyleDeclaration, ...properties: string[]) {
	return properties.reduce((sum, property) => sum + (parseFloat(style.getPropertyValue(property)) || 0), 0)
}

// What the measurers read. The labels render even when empty, so there is always an element
// to read; before the first render there is none and every label stays hidden.
function dayMeasurers() {
	void measureRevision.value
	const wrapper = headerElement.value?.querySelector('.timeunit-wrapper')
	if (!wrapper) return null
	const number = textMeasurerFor(wrapper)
	const weekday = textMeasurerFor(wrapper, WEEKDAY_FONT_SCALE)
	return number && weekday ? {number, weekday} : null
}

const measurers = computed(() => {
	void props.dayWidthPixels // re-measure whenever the columns change size
	return dayMeasurers()
})

// Each row of labels follows one rule for the whole range, so it reads evenly.
const dayNumbers = computed(() => {
	if (!measurers.value) return props.timelineData.map(() => false)
	return dayNumbersShown(
		props.timelineData.map(date => ({dayNumberText: String(date.getDate()), dayOfWeek: date.getDay()})),
		props.dayWidthPixels,
		measurers.value.number,
	)
})

const weekdayLabels = computed(() => {
	if (!measurers.value) return props.timelineData.map(() => '')
	return weekdayLabelsShown(
		props.timelineData.map(date => weekDayFromDate.value(date)),
		props.dayWidthPixels,
		measurers.value.weekday,
		dayNumbers.value,
	)
})

// How much of a month segment is taken by the label's padding and the column tab borders.
function monthLabelSpace(): {measureText: (text: string) => number, chromeWidth: number} | null {
	void measureRevision.value
	const label = headerElement.value?.querySelector<HTMLElement>('.month-label')
	const tab = label?.parentElement
	if (!label || !tab) return null
	const measureText = textMeasurerFor(label)
	if (!measureText) return null
	return {
		measureText,
		chromeWidth:
			sumOf(getComputedStyle(label), 'padding-left', 'padding-right') +
			sumOf(getComputedStyle(tab), 'padding-left', 'padding-right', 'border-left-width', 'border-right-width'),
	}
}

function monthLabel(date: Date, width: number) {
	const space = monthLabelSpace()
	if (!space) return ''
	return fitMonthLabel(
		[dayjs(date).format('MMMM YYYY'), dayjs(date).format('MMM'), dayjs(date).format('MMM').charAt(0)],
		width,
		space.measureText,
		space.chromeWidth,
	)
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

	return groups.map(group => ({
		...group,
		label: monthLabel(group.date, group.width),
		// What assistive technology reads, whatever the shortened label shows.
		fullLabel: dayjs(group.date).format('MMMM YYYY'),
	}))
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

	// A segment too narrow for even a one-letter label draws no frame, so no empty box shows.
	.timeunit-month.is-unlabelled {
		border-color: transparent;
		border-image: none;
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

	// The wrapper fills the column, so the today highlight keeps its height in a column
	// that shows no label.
	.timeunit {
		display: flex;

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
