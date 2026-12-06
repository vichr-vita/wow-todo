<template>
	<svg
		class="gantt-row-bars"
		:width="totalWidth"
		:height="layout.rowHeight"
		xmlns="http://www.w3.org/2000/svg"
		role="img"
		:aria-label="$t('project.gantt.taskBarsForRow', { rowId })"
		:data-row-id="rowId"
	>
		<!-- The status bar texture, stretched over each bar's box and multiplied onto its colour. -->
		<defs>
			<pattern
				:id="`statusbar-${rowId}`"
				width="1"
				height="1"
				patternContentUnits="objectBoundingBox"
			>
				<image
					:href="'/wow/textures/targetingframe/ui-statusbar.png'"
					width="1"
					height="1"
					preserveAspectRatio="none"
				/>
			</pattern>
			<!-- Darkens a bar's last stretch where it runs on past the chart's date range. -->
			<linearGradient
				:id="`overflow-fade-${rowId}`"
				x1="0"
				y1="0"
				x2="1"
				y2="0"
			>
				<stop
					offset="0%"
					stop-color="#000"
					stop-opacity="0"
				/>
				<stop
					offset="100%"
					stop-color="#000"
					stop-opacity=".85"
				/>
			</linearGradient>
		</defs>
		<GanttBarPrimitive
			v-for="bar in bars"
			:key="bar.id"
			:model="bar"
			:timeline-start="dateFromDate"
			:timeline-end="dateToDate"
			:on-update="(id, start, end) => emit('updateTask', id, start, end)"
		>
			<!-- Gradient definitions for partial-date bars -->
			<defs v-if="bar.meta?.dateType === 'startOnly' || bar.meta?.dateType === 'endOnly'">
				<linearGradient
					:id="`gradient-${bar.id}`"
					x1="0"
					y1="0"
					x2="1"
					y2="0"
				>
					<stop
						v-if="bar.meta?.dateType === 'endOnly'"
						offset="0%"
						:stop-color="getBarFill(bar)"
						stop-opacity="0"
					/>
					<stop
						v-if="bar.meta?.dateType === 'endOnly'"
						offset="40%"
						:stop-color="getBarFill(bar)"
						stop-opacity="1"
					/>
					<stop
						v-if="bar.meta?.dateType === 'startOnly'"
						offset="60%"
						:stop-color="getBarFill(bar)"
						stop-opacity="1"
					/>
					<stop
						v-if="bar.meta?.dateType === 'startOnly'"
						offset="100%"
						:stop-color="getBarFill(bar)"
						stop-opacity="0"
					/>
				</linearGradient>
				<!-- The same fade as a mask, so the bar texture and rim fade with the colour. -->
				<linearGradient
					:id="`fade-gradient-${bar.id}`"
					x1="0"
					y1="0"
					x2="1"
					y2="0"
				>
					<stop
						:offset="bar.meta?.dateType === 'endOnly' ? '0%' : '60%'"
						stop-color="#fff"
						:stop-opacity="bar.meta?.dateType === 'endOnly' ? 0 : 1"
					/>
					<stop
						:offset="bar.meta?.dateType === 'endOnly' ? '40%' : '100%'"
						stop-color="#fff"
						:stop-opacity="bar.meta?.dateType === 'endOnly' ? 1 : 0"
					/>
				</linearGradient>
				<mask :id="`fade-${bar.id}`">
					<rect
						:x="getBarX(bar)"
						:y="BAR_Y"
						:width="getBarWidth(bar)"
						:height="BAR_HEIGHT"
						:fill="`url(#fade-gradient-${bar.id})`"
					/>
				</mask>
			</defs>

			<!-- A quest with only a deadline: a diamond on its due day in the difficulty colour,
			     shaded with the status bar texture and rimmed in gold like the parent diamonds. -->
			<g
				v-if="isDueOnly(bar)"
				class="gantt-due-marker"
			>
				<polygon
					:points="getDueMarkerPoints(bar)"
					class="gantt-due-marker-shadow"
				/>
				<polygon
					v-tooltip="getBarTooltip(bar)"
					:points="getDueMarkerPoints(bar)"
					:fill="getBarFill(bar)"
					:opacity="bar.meta?.isDone ? 0.5 : 1"
					class="gantt-bar"
					role="button"
					:aria-label="getBarAriaLabel(bar)"
					:aria-pressed="isRowFocused"
					@pointerdown="handleBarPointerDown(bar, $event)"
				/>
				<polygon
					:points="getDueMarkerPoints(bar)"
					:fill="`url(#statusbar-${rowId})`"
					class="gantt-bar-texture"
				/>
				<polygon
					:points="getDueMarkerPoints(bar)"
					class="gantt-due-marker-rim"
				/>
			</g>

			<!-- Main bar (regular task) -->
			<rect
				v-else-if="!bar.meta?.isParent"
				v-tooltip="getBarTooltip(bar)"
				:x="getBarX(bar)"
				:y="BAR_Y"
				:width="getBarWidth(bar)"
				:height="BAR_HEIGHT"
				:rx="3"
				:fill="getBarFillAttr(bar)"
				:opacity="bar.meta?.isDone ? 0.5 : 1"
				class="gantt-bar"
				role="button"
				:aria-label="getBarAriaLabel(bar)"
				:aria-pressed="isRowFocused"
				@pointerdown="handleBarPointerDown(bar, $event)"
			/>
			<!-- An undated bar has no texture: on its faint fill the texture would paint its own grey. -->
			<rect
				v-if="!bar.meta?.isParent && !isDateless(bar) && !isDueOnly(bar)"
				:x="getBarX(bar)"
				:y="BAR_Y"
				:width="getBarWidth(bar)"
				:height="BAR_HEIGHT"
				:rx="2"
				:fill="`url(#statusbar-${rowId})`"
				:opacity="bar.meta?.isDone ? 0.5 : 1"
				:mask="isPartialDate(bar) ? `url(#fade-${bar.id})` : undefined"
				class="gantt-bar-texture"
			/>
			<rect
				v-if="!bar.meta?.isParent && !isDueOnly(bar)"
				:x="getBarX(bar)"
				:y="BAR_Y"
				:width="getBarWidth(bar)"
				:height="BAR_HEIGHT"
				:rx="3"
				:mask="isPartialDate(bar) ? `url(#fade-${bar.id})` : undefined"
				class="gantt-bar-border"
				:class="{'is-undated': isDateless(bar)}"
			/>
			<!-- A quest without dates is an empty, parchment-tinted status bar marked with the
			     grey question mark of a quest not yet done, so it reads as "no dates yet". -->
			<text
				v-if="!bar.meta?.isParent && isDateless(bar)"
				:x="Math.max(getBarX(bar), 0) + UNDATED_MARK_INSET"
				:y="BAR_Y + BAR_HEIGHT / 2 + 5"
				class="gantt-undated-mark"
				aria-hidden="true"
			>?</text>

			<!-- Parent summary bar (full height with diamond endpoints) -->
			<g
				v-if="bar.meta?.isParent"
				v-tooltip="getBarTooltip(bar)"
				class="gantt-bar gantt-parent-bar"
				role="button"
				:aria-label="getBarAriaLabel(bar)"
				:aria-pressed="isRowFocused"
				@pointerdown="handleBarPointerDown(bar, $event)"
			>
				<rect
					:x="getBarX(bar)"
					:y="BAR_Y"
					:width="getBarWidth(bar)"
					:height="BAR_HEIGHT"
					:rx="3"
					:fill="getBarFillAttr(bar)"
					:opacity="bar.meta?.isDone ? 0.5 : 1"
					:stroke="isDateless(bar) ? 'var(--wow-metal)' : 'none'"
					:stroke-width="isDateless(bar) ? 1.5 : 0"
					:stroke-dasharray="bar.meta?.hasDerivedDates ? '4,2' : 'none'"
				/>
				<rect
					:x="getBarX(bar)"
					:y="BAR_Y"
					:width="getBarWidth(bar)"
					:height="BAR_HEIGHT"
					:rx="2"
					:fill="`url(#statusbar-${rowId})`"
					class="gantt-bar-texture"
				/>
				<rect
					:x="getBarX(bar)"
					:y="BAR_Y"
					:width="getBarWidth(bar)"
					:height="BAR_HEIGHT"
					:rx="3"
					class="gantt-bar-border"
				/>
				<!-- The end diamonds, left out on a bar too short to show them apart from it. -->
				<polygon
					v-if="hasParentDiamonds(bar)"
					:points="getLeftDiamondPoints(bar)"
					:fill="getParentDiamondFill()"
					:stroke="getBarFillAttr(bar)"
					stroke-width="1"
					:opacity="bar.meta?.isDone ? 0.5 : 1"
				/>
				<polygon
					v-if="hasParentDiamonds(bar)"
					:points="getRightDiamondPoints(bar)"
					:fill="getParentDiamondFill()"
					:stroke="getBarFillAttr(bar)"
					stroke-width="1"
					:opacity="bar.meta?.isDone ? 0.5 : 1"
				/>
			</g>

			<!-- Left resize handle (hidden for endOnly bars and deadline markers) -->
			<rect
				v-if="bar.meta?.dateType !== 'endOnly' && !isDueOnly(bar)"
				:x="getBarX(bar) - RESIZE_HANDLE_OFFSET"
				:y="BAR_Y"
				:width="6"
				:height="BAR_HEIGHT"
				:rx="3"
				fill="var(--wow-gold)"
				stroke="#000"
				stroke-width="1"
				class="gantt-resize-handle gantt-resize-left"
				role="button"
				:aria-label="$t('project.gantt.resizeStartDate', { task: bar.meta?.label || bar.id })"
				@pointerdown="startResize(bar, 'start', $event)"
			/>

			<!-- Right resize handle (hidden for startOnly bars and deadline markers) -->
			<rect
				v-if="bar.meta?.dateType !== 'startOnly' && !isDueOnly(bar)"
				:x="getBarX(bar) + getBarWidth(bar) - RESIZE_HANDLE_OFFSET"
				:y="BAR_Y"
				:width="6"
				:height="BAR_HEIGHT"
				:rx="3"
				fill="var(--wow-gold)"
				stroke="#000"
				stroke-width="1"
				class="gantt-resize-handle gantt-resize-right"
				role="button"
				:aria-label="$t('project.gantt.resizeEndDate', { task: bar.meta?.label || bar.id })"
				@pointerdown="startResize(bar, 'end', $event)"
			/>

			<!-- A quest that runs on past the date range fades out at the chart's edge under
			     a gold arrow pointing the way it continues, instead of stopping dead. -->
			<template
				v-for="edge in getOverflowEdges(bar)"
				:key="edge"
			>
				<rect
					:x="edge === 'end' ? totalWidth - OVERFLOW_FADE_WIDTH : 0"
					:y="BAR_Y"
					:width="OVERFLOW_FADE_WIDTH"
					:height="BAR_HEIGHT"
					:fill="`url(#overflow-fade-${rowId})`"
					:transform="edge === 'start' ? `rotate(180 ${OVERFLOW_FADE_WIDTH / 2} ${BAR_Y + BAR_HEIGHT / 2})` : undefined"
					class="gantt-bar-overflow"
				/>
				<polygon
					:points="getOverflowArrowPoints(edge)"
					class="gantt-bar-overflow gantt-bar-overflow-arrow"
				/>
			</template>

			<!-- On a narrow chart the quest name is a caption above the bar, wrapped onto as
			     many lines as it needs. -->
			<text
				v-if="caption"
				:x="getCaptionX(bar) + captionIndent"
				:y="layout.captionTop"
				class="gantt-bar-text is-outside"
				:class="{'is-done': bar.meta?.isDone}"
				aria-hidden="true"
			>
				<tspan
					v-for="(line, lineIndex) in caption"
					:key="lineIndex"
					:x="getCaptionX(bar) + captionIndent"
					:dy="CAPTION_LINE_HEIGHT"
				>{{ line }}</tspan>
			</text>
			<!-- The quest name: inside the bar when it fits, otherwise beside it, never cut. -->
			<text
				v-else
				:x="getBarLabel(bar).x"
				:y="BAR_Y + BAR_HEIGHT / 2 + 5"
				:text-anchor="getBarLabel(bar).anchor"
				class="gantt-bar-text"
				:class="{'is-outside': !getBarLabel(bar).inside, 'is-done': bar.meta?.isDone}"
				:fill="getBarTextColor(bar)"
				aria-hidden="true"
			>
				{{ getBarName(bar) }}<tspan
					v-if="bar.meta?.projectTitle"
					class="gantt-bar-project"
					dx="6"
				>{{ bar.meta.projectTitle }}</tspan>
			</text>
		</GanttBarPrimitive>

		<!-- Collapse/expand arrow for parent tasks: before the caption on a narrow chart, beside
		     or just inside the bar on a wide one. Rendered after the bars so it paints on top. -->
		<g
			v-if="isParent && bars[0]"
			class="gantt-collapse-toggle"
			:transform="`translate(${collapseTogglePosition.x}, ${collapseTogglePosition.y})`"
			role="button"
			:aria-label="isCollapsed
				? $t('project.gantt.expandGroup', { task: bars[0]?.meta?.label || '' })
				: $t('project.gantt.collapseGroup', { task: bars[0]?.meta?.label || '' })"
			tabindex="0"
			@pointerdown.stop="emit('toggleCollapse')"
			@keydown.enter.stop="emit('toggleCollapse')"
		>
			<rect
				x="-2"
				y="-2"
				width="14"
				height="14"
				fill="transparent"
			/>
			<polygon
				v-if="isCollapsed"
				points="2,0 10,5 2,10"
				fill="var(--wow-gold)"
			/>
			<polygon
				v-else
				points="0,2 10,2 5,10"
				fill="var(--wow-gold)"
			/>
		</g>
	</svg>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import dayjs from 'dayjs'
import {useI18n} from 'vue-i18n'

import type {GanttBarModel} from '@/composables/useGanttBar'
import {getNaturalDayCount} from '@/helpers/time/roundToNaturalDayBoundary'

import GanttBarPrimitive from './primitives/GanttBarPrimitive.vue'
import {BAR_HEIGHT, CAPTION_LINE_HEIGHT, COLLAPSE_TOGGLE_WIDTH, ganttRowLayout, measureLabel, questName} from './ganttLabel'
import {difficultyColor} from '@/helpers/wowDifficulty'

const props = defineProps<{
	bars: GanttBarModel[]
	totalWidth: number
	dateFromDate: Date
	dateToDate: Date
	dayWidthPixels: number
	isDragging: boolean
	isResizing: boolean
	dragState: {
		barId: string
		startX: number
		originalStart: Date
		originalEnd: Date
		currentDays: number
		edge?: 'start' | 'end'
	} | null
	focusedRow: string | null
	focusedCell: number | null
	rowId: string
	isParent: boolean
	isCollapsed: boolean
	// The name wrapped into caption lines above the bar, on a narrow chart only.
	caption?: string[]
	// Caption lines every row of the chart has room for.
	captionLineCount?: number
}>()

const emit = defineEmits<{
	(e: 'barPointerDown', bar: GanttBarModel, event: PointerEvent): void
	(e: 'startResize', bar: GanttBarModel, edge: 'start' | 'end', event: PointerEvent): void
	(e: 'updateTask', id: string, newStart: Date, newEnd: Date): void
	(e: 'toggleCollapse'): void
}>()

const {t} = useI18n({useScope: 'global'})

const RESIZE_HANDLE_OFFSET = 3
// A slim Classic status bar, like the reputation and skill bars: centred in a wide chart's
// row, under the caption lines in a narrow one.
const layout = computed(() => ganttRowLayout(props.captionLineCount ?? 0))
const BAR_Y = computed(() => layout.value.barY)
// The blue of the skill bars, for quests without a difficulty or colour.
const SKILL_BAR_BLUE = '#2533b4'
const LABEL_PADDING = 8
const DIAMOND_SIZE = 5
// A parent bar narrower than three diamonds would vanish under its end diamonds.
const PARENT_DIAMONDS_MIN_WIDTH = DIAMOND_SIZE * 2 * 3
// The collapse arrow glyph is 10px square.
const COLLAPSE_GLYPH_SIZE = 10
const COLLAPSE_GLYPH_GAP = 2
const DUE_MARKER_RADIUS = 13
// How far the diamond's black outline reaches past its points; half the .gantt-due-marker-shadow stroke.
const DUE_MARKER_OUTLINE = 2


// The faded parchment of an undated quest's bar, and where its question mark sits.
const UNDATED_BAR_FILL = 'rgba(214, 184, 128, .2)'
const UNDATED_MARK_INSET = 6
const UNDATED_MARK_WIDTH = 10

const OVERFLOW_FADE_WIDTH = 36
const OVERFLOW_ARROW_WIDTH = 9

// Every bar shows its quest name in a tooltip on hover, like a GameTooltip over a status bar.
// A bar cut off by the date range also says on which side it continues.
function getBarTooltip(bar: GanttBarModel): string {
	const label = bar.meta?.label || bar.id
	const edges = getOverflowEdges(bar)
	if (edges.includes('start')) {
		return `${label} (${t('project.gantt.startsEarlier', {date: bar.start.toLocaleDateString()})})`
	}
	if (edges.includes('end')) {
		return `${label} (${t('project.gantt.endsLater', {date: bar.end.toLocaleDateString()})})`
	}
	return label
}

// The chart edges a bar runs past. A partial-date bar already fades out on its open end,
// and a dateless placeholder has no real dates, so neither gets a marker there.
function getOverflowEdges(bar: GanttBarModel): ('start' | 'end')[] {
	if (isDateless(bar) || isDueOnly(bar)) {
		return []
	}
	const start = getBarX.value(bar)
	const end = start + getBarWidth.value(bar)
	const edges: ('start' | 'end')[] = []
	if (start < 0 && end > 0 && bar.meta?.dateType !== 'endOnly') {
		edges.push('start')
	}
	if (end > props.totalWidth && start < props.totalWidth && bar.meta?.dateType !== 'startOnly') {
		edges.push('end')
	}
	return edges
}

// A gold arrowhead just inside the chart edge, centred on the bar, pointing outwards.
function getOverflowArrowPoints(edge: 'start' | 'end'): string {
	const top = BAR_Y.value + 4
	const bottom = BAR_Y.value + BAR_HEIGHT - 4
	const middle = BAR_Y.value + BAR_HEIGHT / 2
	if (edge === 'end') {
		const tip = props.totalWidth - 3
		return `${tip - OVERFLOW_ARROW_WIDTH},${top} ${tip},${middle} ${tip - OVERFLOW_ARROW_WIDTH},${bottom}`
	}
	return `${3 + OVERFLOW_ARROW_WIDTH},${top} 3,${middle} ${3 + OVERFLOW_ARROW_WIDTH},${bottom}`
}

function addDays(dateOrValue: Date | string | number, days: number): Date {
	const date = new Date(dateOrValue)
	const newDate = new Date(date)
	newDate.setDate(newDate.getDate() + days)
	return newDate
}

const isRowFocused = computed(() => props.focusedRow === props.rowId)

function computeBarX(startDate: Date) {
	const daysDiff = dayjs(startDate).diff(dayjs(props.dateFromDate), 'day')
	const x = daysDiff * props.dayWidthPixels
	return x
}

function computeBarWidth(bar: GanttBarModel) {
	const diff = getNaturalDayCount(bar.start, bar.end)
	const width = diff * props.dayWidthPixels
	return width
}

const originalEndX = computed(() => props.dragState?.originalEnd 
	? computeBarX(props.dragState.originalEnd) 
	: 0)
const originalStartX = computed(() => props.dragState?.originalStart 
	? computeBarX(props.dragState.originalStart) 
	: 0)

const getBarX = computed(() => (bar: GanttBarModel) => {
	if (props.isDragging && props.dragState?.barId === bar.id) {
		const offset = props.dragState.currentDays * props.dayWidthPixels
		return originalStartX.value + offset
	}

	if (props.isResizing && props.dragState?.barId === bar.id && props.dragState.edge === 'start') {
		const newStart = addDays(props.dragState.originalStart, props.dragState.currentDays)
		return computeBarX(newStart)
	}
	return computeBarX(bar.start)
})

const getBarWidth = computed(() => (bar: GanttBarModel) => {
	if (props.isResizing && props.dragState?.barId === bar.id) {
		if (props.dragState.edge === 'start') {
			const newStart = addDays(props.dragState.originalStart, props.dragState.currentDays)
			const newStartX = computeBarX(newStart)
			return Math.max(0, originalEndX.value - newStartX)
		} else {
			const newEnd = addDays(props.dragState.originalEnd, props.dragState.currentDays)
			const newEndX = computeBarX(newEnd)
			return Math.max(0, newEndX - originalStartX.value)
		}
	}
	return computeBarWidth(bar)
})

// Where the quest name goes. It sits inside the visible part of the bar when it fits;
// otherwise it is printed beside the bar, to the right if the chart has room there and to
// the left if not, the way a cast bar's text is never cut off. Parent bars keep clear of
// their diamonds and of the collapse arrow on their left.
const getBarLabel = computed(() => (bar: GanttBarModel): {x: number, anchor: 'start' | 'end', inside: boolean} => {
	const label = [getBarName(bar), bar.meta?.projectTitle].filter(Boolean).join('  ')
	const labelWidth = measureLabel(label)
	// A deadline marker is never wide enough for its name, which goes beside the diamond.
	const markerCenter = getDueMarkerCenter(bar)
	const barStart = isDueOnly(bar) ? markerCenter - DUE_MARKER_RADIUS : getBarX.value(bar)
	const barEnd = isDueOnly(bar) ? markerCenter + DUE_MARKER_RADIUS : barStart + getBarWidth.value(bar)
	const visibleStart = Math.max(barStart, 0)
	const visibleEnd = Math.min(barEnd, props.totalWidth)

	// A collapse arrow inside the bar's start pushes the name along.
	const toggleInside = bar.meta?.isParent && collapseTogglePosition.value.insideBar
	// So does the question mark of an undated quest.
	const undatedMark = isDateless(bar) && !bar.meta?.isParent ? UNDATED_MARK_INSET + UNDATED_MARK_WIDTH : 0
	const insideStart = toggleInside ? collapseTogglePosition.value.x + COLLAPSE_TOGGLE_WIDTH : visibleStart + Math.max(LABEL_PADDING, undatedMark)

	if (!isDueOnly(bar) && labelWidth + LABEL_PADDING <= visibleEnd - insideStart) {
		return bar.meta?.dateType === 'endOnly'
			? {x: visibleEnd - LABEL_PADDING, anchor: 'end', inside: true}
			: {x: insideStart, anchor: 'start', inside: true}
	}

	const outsideGap = LABEL_PADDING + (hasParentDiamonds(bar) ? DIAMOND_SIZE * 2 : 0)
	const afterX = barEnd + outsideGap
	const beforeX = barStart - outsideGap - (props.isParent && !toggleInside ? COLLAPSE_TOGGLE_WIDTH : 0)
	const roomAfter = props.totalWidth - afterX
	if (roomAfter >= labelWidth) {
		return {x: afterX, anchor: 'start', inside: false}
	}
	if (beforeX >= labelWidth) {
		return {x: beforeX, anchor: 'end', inside: false}
	}
	// Neither side has room (a narrow chart on a phone): the name slides left until it
	// ends inside the chart and runs over the bar in white, as it does inside a bar.
	return {x: Math.max(LABEL_PADDING / 2, props.totalWidth - labelWidth - LABEL_PADDING / 2), anchor: 'start', inside: true}
})

// A caption starts where the bar starts and slides left only as far as it must to end
// inside the chart. A parent's caption starts with its collapse arrow, which the text follows.
function getCaptionX(bar: GanttBarModel): number {
	const width = captionIndent.value + Math.max(...(props.caption ?? []).map(measureLabel))
	const start = Math.max(getBarX.value(bar), 0) + (hasParentDiamonds(bar) ? DIAMOND_SIZE : 0)
	return Math.max(LABEL_PADDING / 2, Math.min(start, props.totalWidth - width - LABEL_PADDING / 2))
}

const captionIndent = computed(() => props.isParent ? COLLAPSE_TOGGLE_WIDTH : 0)

// Where the parent's collapse arrow sits. On a narrow chart it leads the caption, so it never
// lands on a short bar or its diamonds. On a wide chart it sits left of the bar and its start
// diamond, or, when the bar starts too near the chart's left edge for that, just inside the
// bar after its start diamond or overflow arrow.
const collapseTogglePosition = computed((): {x: number, y: number, insideBar: boolean} => {
	const bar = props.bars[0]
	if (!bar) return {x: 0, y: 0, insideBar: false}
	const barY = BAR_Y.value + (BAR_HEIGHT - COLLAPSE_GLYPH_SIZE) / 2
	if (props.caption) {
		// Level with the first caption line's lowercase letters.
		const y = layout.value.captionTop + CAPTION_LINE_HEIGHT - COLLAPSE_GLYPH_SIZE - 1
		return {x: getCaptionX(bar), y, insideBar: false}
	}
	const startDecoration = hasParentDiamonds(bar) ? DIAMOND_SIZE : 0
	const besideX = getBarX.value(bar) - startDecoration - COLLAPSE_GLYPH_GAP - COLLAPSE_GLYPH_SIZE
	if (besideX >= 0) return {x: besideX, y: barY, insideBar: false}
	const afterStart = getOverflowEdges(bar).includes('start')
		? 3 + OVERFLOW_ARROW_WIDTH
		: getBarX.value(bar) + startDecoration
	return {x: Math.max(afterStart, 0) + COLLAPSE_GLYPH_GAP + 1, y: barY, insideBar: true}
})

// Diamond endpoint helpers for parent summary bars

function hasParentDiamonds(bar: GanttBarModel): boolean {
	return Boolean(bar.meta?.isParent) && getBarWidth.value(bar) >= PARENT_DIAMONDS_MIN_WIDTH
}

function getLeftDiamondPoints(bar: GanttBarModel): string {
	const x = getBarX.value(bar) - DIAMOND_SIZE
	const cy = BAR_Y.value + BAR_HEIGHT / 2
	return `${x},${cy} ${x + DIAMOND_SIZE},${cy - DIAMOND_SIZE} ${x + DIAMOND_SIZE * 2},${cy} ${x + DIAMOND_SIZE},${cy + DIAMOND_SIZE}`
}

function getRightDiamondPoints(bar: GanttBarModel): string {
	const x = getBarX.value(bar) + getBarWidth.value(bar) + DIAMOND_SIZE
	const cy = BAR_Y.value + BAR_HEIGHT / 2
	return `${x - DIAMOND_SIZE * 2},${cy} ${x - DIAMOND_SIZE},${cy - DIAMOND_SIZE} ${x},${cy} ${x - DIAMOND_SIZE},${cy + DIAMOND_SIZE}`
}

function getParentDiamondFill(): string {
	return 'var(--wow-gold)'
}

// Where the deadline diamond is centred: on the due day, moved in just far enough that the
// whole diamond and its outline stay inside the chart when the day is at either end.
function getDueMarkerCenter(bar: GanttBarModel): number {
	const center = getBarX.value(bar) + getBarWidth.value(bar) / 2
	const reach = DUE_MARKER_RADIUS + DUE_MARKER_OUTLINE
	return Math.min(Math.max(center, reach), Math.max(reach, props.totalWidth - reach))
}

// The deadline diamond, centred on the due day and a little taller than a bar.
function getDueMarkerPoints(bar: GanttBarModel): string {
	const cx = getDueMarkerCenter(bar)
	const cy = BAR_Y.value + BAR_HEIGHT / 2
	const r = DUE_MARKER_RADIUS
	return `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`
}

function isPartialDate(bar: GanttBarModel) {
	return bar.meta?.dateType === 'startOnly' || bar.meta?.dateType === 'endOnly'
}

function isDueOnly(bar: GanttBarModel) {
	return bar.meta?.dateType === 'dueOnly'
}

function isDateless(bar: GanttBarModel) {
	return !bar.meta?.hasActualDates && !isPartialDate(bar) && !isDueOnly(bar)
}

// Bars are tinted like the game tints its status bars: the quest's own colour when it has
// one, otherwise its difficulty colour, otherwise the skill bar blue. Completed quests go grey.
function getBarFill(bar: GanttBarModel) {
	if (isDateless(bar)) {
		// A parent without dates of its own keeps its faint summary outline.
		return bar.meta?.isParent ? 'rgba(255, 255, 255, .06)' : UNDATED_BAR_FILL
	}
	if (bar.meta?.isDone) {
		return 'var(--wow-difficulty-trivial)'
	}
	if (bar.meta?.color) {
		return bar.meta.color
	}
	const task = bar.meta?.task as {priority?: number} | undefined
	return difficultyColor(task?.priority) ?? SKILL_BAR_BLUE
}

function getBarFillAttr(bar: GanttBarModel): string {
	if (isPartialDate(bar)) {
		return `url(#gradient-${bar.id})`
	}
	return getBarFill(bar)
}

// The name printed on the bar, with "(Complete)" after a finished quest.
function getBarName(bar: GanttBarModel): string {
	return questName(bar.meta?.label || bar.id, bar.meta?.isDone, t('task.attributes.done'))
}

// Status bar text is always white with a black outline; dateless placeholders read grey.
function getBarTextColor(bar: GanttBarModel) {
	return isDateless(bar) ? 'var(--wow-header)' : 'var(--wow-white)'
}

function getBarAriaLabel(bar: GanttBarModel): string {
	const task = bar.meta?.label || bar.id
	const startDate = bar.start.toLocaleDateString()
	const endDate = bar.end.toLocaleDateString()

	let dateType: string
	if (bar.meta?.dateType === 'startOnly') {
		dateType = t('project.gantt.partialDatesStart')
	} else if (bar.meta?.dateType === 'endOnly') {
		dateType = t('project.gantt.partialDatesEnd')
	} else if (isDueOnly(bar)) {
		dateType = t('project.gantt.deadlineOnly')
	} else if (bar.meta?.hasActualDates) {
		dateType = t('project.gantt.scheduledDates')
	} else {
		dateType = t('project.gantt.estimatedDates')
	}

	return t('project.gantt.taskBarLabel', {task, startDate, endDate, dateType})
}

function handleBarPointerDown(bar: GanttBarModel, event: PointerEvent) {
	emit('barPointerDown', bar, event)
}

function startResize(bar: GanttBarModel, edge: 'start' | 'end', event: PointerEvent) {
	emit('startResize', bar, edge, event)
}
</script>

<style scoped lang="scss">
.gantt-row-bars {
	position: absolute;
	inset-block-start: 0;
	inset-inline-start: 0;
	pointer-events: none;
	z-index: 4;

	.gantt-bar {
		cursor: grab;
		pointer-events: all;

		&:hover {
			filter: brightness(1.25);
		}

		&:active {
			cursor: grabbing;
		}
	}

	:deep(text) {
		pointer-events: none;
		user-select: none;
	}
}

.gantt-collapse-toggle {
	pointer-events: all;
	cursor: pointer;

	&:hover polygon {
		fill: var(--wow-white);
	}

	&:focus {
		outline: none;

		polygon {
			fill: var(--wow-white);
		}
	}
}

.gantt-bar-overflow {
	pointer-events: none;
}

.gantt-bar-overflow-arrow {
	fill: var(--wow-gold);
	stroke: #000000;
	stroke-width: 1.5;
	stroke-linejoin: round;
}

.gantt-bar-texture {
	mix-blend-mode: multiply;
	pointer-events: none;
}

// The deadline diamond: a black outline under a gold rim, so it reads on every row shade.
.gantt-due-marker-shadow {
	fill: none;
	stroke: #000000;
	stroke-width: 4;
	stroke-linejoin: round;
	pointer-events: none;
}

.gantt-due-marker-rim {
	fill: none;
	stroke: var(--wow-gold);
	stroke-width: 1.5;
	stroke-linejoin: round;
	pointer-events: none;
}

// The thin grey rim of the skill and reputation bars.
.gantt-bar-border {
	fill: none;
	stroke: #9a9a9a;
	stroke-width: 1.5;
	pointer-events: none;
}

// An undated bar's rim is faint, so it reads as an empty slot of the frame.
.gantt-bar-border.is-undated {
	stroke-opacity: .45;
}

// The grey "?" of a quest giver whose quest is not done yet.
.gantt-undated-mark {
	font-family: $wow-font;
	font-size: 1rem;
	font-weight: 700;
	fill: var(--wow-gray);
	stroke: #000000;
	stroke-width: 2.5px;
	stroke-linejoin: round;
	paint-order: stroke;
	pointer-events: none;
	user-select: none;
}

// GameFontHighlightSmall: white with a hard black outline so it reads on every bar colour.
.gantt-bar-text {
	font-family: $wow-font;
	font-size: .85rem;
	stroke: #000000;
	stroke-width: 2.5px;
	stroke-linejoin: round;
	paint-order: stroke;
	pointer-events: none;
	user-select: none;
}

// A name printed beside its bar reads as a status bar caption: gold, like a label. It sits on
// the bare chart, where the gold today line and the week rules can cross it, so its black
// outline is thick enough to fill the gaps between the letters and break the line around them.
.gantt-bar-text.is-outside {
	fill: var(--wow-gold);
	stroke-width: 5px;
}

// A finished quest is greyed out like a trivial one in the quest log, wherever its name sits.
.gantt-bar-text.is-done {
	fill: var(--wow-difficulty-trivial);
}

.gantt-bar-project {
	font-size: .9em;
	opacity: .75;
}

.gantt-parent-bar {
	cursor: grab;
	pointer-events: all;
}

:deep(.gantt-resize-handle) {
	cursor: col-resize !important;
	opacity: 0;
	transition: opacity 0.2s ease;
	pointer-events: all; // Ensure they receive pointer events
}

// Show resize handles on bar hover
:deep(g:hover) .gantt-resize-handle {
	opacity: 0.8;

	&:hover {
		opacity: 1;
		cursor: inherit; // Use the specific cursor defined above
	}
}

// Focus styles for task bars
:deep(g[role="slider"]:focus) {
	outline: none; // Remove default browser outline
	
	.gantt-bar {
		stroke: var(--wow-gold) !important;
		stroke-width: 3 !important;
	}
}
</style>
