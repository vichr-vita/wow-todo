<template>
	<div
		ref="headerElement"
		class="gantt-timeline"
		:class="`is-${layout.scale}-scale`"
		role="columnheader"
		:aria-label="$t('project.gantt.timelineHeader')"
	>
		<!-- Upper timeunit: months on the day scale, years on the month scale -->
		<div
			ref="monthsRow"
			class="gantt-timeline-months"
			role="row"
			:aria-label="$t(layout.scale === 'days' ? 'project.gantt.monthsRow' : 'project.gantt.yearsRow')"
			:style="{inlineSize: `${timelineWidth}px`}"
		>
			<div
				v-for="tab in layout.tabs"
				:key="tab.key"
				class="timeunit-month"
				:class="{'is-unlabelled': !tab.text, 'is-tight': tab.tight}"
				:style="{flex: `${tab.dayCount} 1 ${tab.width}px`}"
				role="columnheader"
				:aria-label="layout.scale === 'days'
					? $t('project.gantt.monthLabel', {month: monthName(tab.date)})
					: $t('project.gantt.yearLabel', {year: tab.date.getFullYear()})"
			>
				<span
					v-if="tab.text"
					class="month-label"
				>{{ tab.text }}</span>
			</div>
		</div>

		<!-- Lower timeunit: days on the day scale, months or groups of months on the month scale -->
		<div
			ref="daysRow"
			class="gantt-timeline-days"
			role="row"
			:aria-label="$t(layout.scale === 'days' ? 'project.gantt.daysRow' : 'project.gantt.monthsRow')"
			:style="{inlineSize: `${timelineWidth}px`}"
		>
			<template v-if="layout.scale === 'days'">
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
						<span v-if="layout.dayNumbers[index]">{{ date.getDate() }}</span>
						<span
							v-if="layout.weekdays[index]"
							class="weekday"
						>
							{{ layout.weekdays[index] }}
						</span>
					</div>
				</div>
			</template>
			<template v-else>
				<div
					v-for="period in layout.periods"
					:key="period.key"
					class="timeunit-period"
					:class="{'today': periodHoldsToday(period), 'is-group': layout.monthsPerPeriod > 1}"
					:style="{flex: `${period.dayCount} 1 ${period.width}px`}"
					role="columnheader"
					:aria-label="layout.monthsPerPeriod === 1
						? $t('project.gantt.monthLabel', {month: monthName(period.date)})
						: $t('project.gantt.monthsLabel', {from: monthName(period.date), to: monthName(period.lastDate)})"
				>
					<span v-if="period.text">{{ period.text }}</span>
				</div>
			</template>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {ganttHeaderLayout, type HeaderLayout, type HeaderPeriod} from '@/components/gantt/ganttHeaderLabels'
import {useGlobalNow} from '@/composables/useGlobalNow'
import {useWeekDayFromDate} from '@/helpers/time/formatDate'
import dayjs from 'dayjs'

const props = defineProps<{
    timelineData: Date[]
    dayWidthPixels: number
}>()

// The header picks its scale from the width a day gets (see ganttHeaderLayout). On the day
// scale, labels drop out as the days get narrower: the weekday names shrink to initials and
// disappear, the day numbers thin out to every second day, the Mondays and every second
// Monday, and the month name shrinks from "December 2026" to "Dec". Once a month can no
// longer hold "Dec" or the Mondays no longer fit, the header shows years over months, whose
// labels shrink from "Dec" to "D" and then thin out to quarters and half years. Each label is
// measured in its rendered font and shows only when it fits, and every row is exactly as wide
// as the timeline, so no label or segment can widen the timeline or be cut.
const headerElement = ref<HTMLElement | null>(null)
const monthsRow = ref<HTMLElement | null>(null)
const daysRow = ref<HTMLElement | null>(null)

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

// A tab's border and label padding, in Classic art pixels. Must match the .timeunit-month
// border and .month-label padding in the style block.
const MONTH_TAB_BORDER = 3
const MONTH_LABEL_PADDING = 8
const MONTH_LABEL_PADDING_TIGHT = 2

// How the header's labels are measured, read from its two rows, which render whatever the
// scale, so the labels can be decided before any shows. Before the first render there are no
// rows and every label stays hidden.
const measures = computed(() => {
	void measureRevision.value
	void props.dayWidthPixels // re-measure whenever the columns change size
	const upper = monthsRow.value
	const lower = daysRow.value
	if (!upper || !lower) return null
	const tabLabel = textMeasurerFor(upper)
	const lowerLabel = textMeasurerFor(lower)
	const weekday = textMeasurerFor(lower, WEEKDAY_FONT_SCALE)
	const scale = parseFloat(getComputedStyle(upper).getPropertyValue('--wow-scale'))
	if (!tabLabel || !lowerLabel || !weekday || !scale) return null
	const chromeWidth = (padding: number) => 2 * (MONTH_TAB_BORDER + padding) * scale
	return {
		tabLabel,
		tabChrome: chromeWidth(MONTH_LABEL_PADDING),
		tabTightChrome: chromeWidth(MONTH_LABEL_PADDING_TIGHT),
		lowerLabel,
		weekday,
	}
})

const weekDayFromDate = useWeekDayFromDate()
const { now: today } = useGlobalNow()

// What assistive technology reads for a month, whatever the shortened label shows.
const monthName = (date: Date) => dayjs(date).format('MMMM YYYY')

const layout = computed((): HeaderLayout => {
	if (!measures.value) {
		return {scale: 'days', tabs: [], dayNumbers: [], weekdays: []}
	}
	return ganttHeaderLayout(props.timelineData, props.dayWidthPixels, {
		monthName,
		monthAbbreviation: date => dayjs(date).format('MMM'),
		weekday: weekDayFromDate.value,
	}, measures.value)
})

const dateIsToday = computed(() => {
	const todayStr = today.value.toDateString()
	return (date: Date) => date.toDateString() === todayStr
})

function periodHoldsToday(period: HeaderPeriod) {
	const day = dayjs(today.value)
	return !day.isBefore(period.date, 'day') && !day.isAfter(period.lastDate, 'day')
}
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

// The lower row sets the font its labels are measured in, so the script can read it whatever
// the scale.
.gantt-timeline-days {
	border-block-start: 1px solid rgba(107, 100, 87, .4);
	color: var(--wow-white);
	font-family: $wow-font;
	font-size: calc(var(--wow-font-size) * .9);
	line-height: 1.2;
	white-space: nowrap;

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

	// A month's label is centred on it. A quarter or half year is labelled with its first
	// month at its start, a tick label after LABEL_GAP in the script, so "Apr" reads as the
	// quarter that begins in April.
	.timeunit-period {
		padding: wow-px(2) 0;
		text-align: center;

		&.is-group {
			padding-inline-start: 3px;
			text-align: start;
		}

		&.today {
			color: var(--wow-gold);
		}
	}
}
</style>
