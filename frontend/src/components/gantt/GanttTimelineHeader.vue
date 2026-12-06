<template>
	<div
		ref="headerElement"
		class="gantt-timeline"
		role="columnheader"
		:aria-label="$t('project.gantt.timelineHeader')"
	>
		<!-- Upper timeunit for months -->
		<div
			ref="monthsRow"
			class="gantt-timeline-months"
			role="row"
			:aria-label="$t('project.gantt.monthsRow')"
			:style="{inlineSize: `${timelineWidth}px`}"
		>
			<div
				v-for="monthGroup in monthGroups"
				:key="monthGroup.key"
				class="timeunit-month"
				:class="{'is-unlabelled': !monthGroup.label.text, 'is-tight': monthGroup.label.tight}"
				:style="{flex: `${monthGroup.dayCount} 1 ${monthGroup.width}px`}"
				role="columnheader"
				:aria-label="$t('project.gantt.monthLabel', {month: monthGroup.fullLabel})"
			>
				<span
					v-if="monthGroup.label.text"
					class="month-label"
				>{{ monthGroup.label.text }}</span>
			</div>
		</div>

		<!-- Lower timeunit for days -->
		<div
			class="gantt-timeline-days"
			role="row"
			:aria-label="$t('project.gantt.daysRow')"
			:style="{inlineSize: `${timelineWidth}px`}"
		>
			<div
				v-for="(date, index) in timelineData"
				:key="date.toISOString()"
				class="timeunit"
				:style="{flex: `1 1 ${dayWidthPixels}px`}"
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
import {dayNumbersShown, fitMonthLabel, monthSegments, weekdayLabelsShown} from '@/components/gantt/ganttHeaderLabels'
import {useGlobalNow} from '@/composables/useGlobalNow'
import {useWeekDayFromDate} from '@/helpers/time/formatDate'
import dayjs from 'dayjs'

const props = defineProps<{
    timelineData: Date[]
    dayWidthPixels: number
}>()

// On a phone the range is squeezed to fit, so labels drop out as the days get narrower:
// first the weekday names shrink to initials and disappear, then the day numbers thin out to
// every second day, the Mondays and every second Monday, and the month name shrinks from
// "December 2026" to "Dec" and then disappears together with its frame. The day numbers
// follow one step for the whole row, and a weekday only shows in a column that also shows its
// day number (or when no numbers show). Each label is measured in its rendered font and shows
// only when it fits, and every row is exactly as wide as the timeline, so no label or
// segment can widen the timeline or be cut.
const headerElement = ref<HTMLElement | null>(null)
const monthsRow = ref<HTMLElement | null>(null)

const timelineWidth = computed(() => props.timelineData.length * props.dayWidthPixels)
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

// What the day measurers read: a day column's wrapper, which renders even when it shows no
// label. Before the first render there is none and every label stays hidden.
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

// A labelled month segment's column tab border and label padding, in Classic art pixels.
// Must match the .timeunit-month border and .month-label padding in the style block.
const MONTH_TAB_BORDER = 3
const MONTH_LABEL_PADDING = 8
const MONTH_LABEL_PADDING_TIGHT = 2

// How a month label is measured, and how much of its segment the tab border and padding take
// with the normal and the tight padding. Read from the months row, which always renders, so
// the labels can be decided before any shows.
function monthLabelSpace() {
	void measureRevision.value
	const row = monthsRow.value
	if (!row) return null
	const measureText = textMeasurerFor(row)
	const scale = parseFloat(getComputedStyle(row).getPropertyValue('--wow-scale'))
	if (!measureText || !scale) return null
	const chromeWidth = (padding: number) => 2 * (MONTH_TAB_BORDER + padding) * scale
	return {measureText, chrome: chromeWidth(MONTH_LABEL_PADDING), tightChrome: chromeWidth(MONTH_LABEL_PADDING_TIGHT)}
}

// The month's full name, else its three-letter abbreviation, which may close up its padding
// to fit, else nothing: a lone initial reads as a glitch, so a segment too narrow for the
// abbreviation is left blank.
function monthLabel(date: Date, width: number): {text: string, tight: boolean} {
	const space = monthLabelSpace()
	if (!space) return {text: '', tight: false}
	const abbreviation = dayjs(date).format('MMM')
	const text = fitMonthLabel([dayjs(date).format('MMMM YYYY'), abbreviation], width, space.measureText, space.chrome)
	if (text) return {text, tight: false}
	const tight = fitMonthLabel([abbreviation], width, space.measureText, space.tightChrome)
	return {text: tight, tight: Boolean(tight)}
}

const weekDayFromDate = useWeekDayFromDate()
const { now: today } = useGlobalNow()

const dateIsToday = computed(() => {
	const todayStr = today.value.toDateString()
	return (date: Date) => date.toDateString() === todayStr
})

const monthGroups = computed(() => monthSegments(props.timelineData, props.dayWidthPixels).map(segment => ({
	...segment,
	label: monthLabel(segment.date, segment.width),
	// What assistive technology reads, whatever the shortened label shows.
	fullLabel: dayjs(segment.date).format('MMMM YYYY'),
})))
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

// Each row is exactly as wide as the timeline. Its cells start from the widths the script
// gives them, borders and padding included; the flex factors only spread the fraction of a
// pixel the browser's layout rounding leaves over or under, in proportion to the days.
.gantt-timeline-months,
.gantt-timeline-days {
	display: flex;

	> * {
		box-sizing: border-box;
		min-inline-size: 0;
	}
}

.gantt-timeline-months {
	// Keeps the row's height when no month is wide enough for a label.
	min-block-size: calc(1lh + #{wow-px(8)});
	color: var(--wow-gold);
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	white-space: nowrap;

	// Each month is a column tab, like the headers of the who and guild lists. The border
	// width must match MONTH_TAB_BORDER in the script.
	.timeunit-month {
		padding: wow-px(2) 0;
		border-style: solid;
		border-color: transparent;
		border-width: wow-px(3) wow-px(3) wow-px(1);
		border-image: url('#{$wow-textures}/ui/column-tab.png') 6 6 2 6 fill stretch;
	}

	// A segment too narrow for the month's abbreviation draws no frame and takes no side
	// border, so the header background simply runs on through it.
	.timeunit-month.is-unlabelled {
		border-inline-width: 0;
		border-image: none;
	}

	// Stays at the visible edge while the timeline scrolls inside its panel. The paddings must
	// match MONTH_LABEL_PADDING and MONTH_LABEL_PADDING_TIGHT in the script.
	.month-label {
		position: sticky;
		inset-inline-start: 0;
		padding-inline: wow-px(8);
	}

	.timeunit-month.is-tight .month-label {
		padding-inline: wow-px(2);
	}
}

.gantt-timeline-days {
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
