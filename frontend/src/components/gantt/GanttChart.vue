<template>
	<Loading
		v-if="(isLoading && !ganttBars.length) || dayjsLanguageLoading"
		class="gantt-container"
	/>
	<div
		v-else
		ref="ganttContainer"
		class="gantt-container"
		role="application"
		:aria-label="$t('project.gantt.chartLabel')"
	>
		<div class="gantt-chart-wrapper">
			<GanttTimelineHeader
				:timeline-data="timelineData"
				:day-width-pixels="dayWidthPixels"
			/>

			<GanttVerticalGridLines
				:timeline-data="timelineData"
				:total-width="totalWidth"
				:height="totalHeight"
				:day-width-pixels="dayWidthPixels"
			/>

			<GanttChartBody
				ref="ganttChartBodyRef"
				:rows="ganttRows"
				:cells-by-row="cellsByRow"
				@update:focused="handleFocusChange"
				@enterPressed="handleEnterPressed"
			>
				<template #default="{ focusedRow, focusedCell }">
					<div class="gantt-rows-container">
						<!-- Group background bands for parent-child visual grouping -->
						<div
							v-for="(band, bandIndex) in parentGroupBands"
							:key="`band-${bandIndex}`"
							class="gantt-group-band"
							:style="{
								top: `${band.startIndex * rowLayout.rowHeight}px`,
								height: `${(band.endIndex - band.startIndex + 1) * rowLayout.rowHeight}px`,
								left: `${band.left}px`,
								width: `${band.width}px`,
							}"
						/>
						<div class="gantt-rows">
							<GanttRow
								v-for="(rowId, index) in ganttRows"
								:id="rowId"
								:key="rowId"
								:index="index"
							>
								<div
									class="gantt-row-content"
									:style="{minBlockSize: `${rowLayout.rowHeight}px`}"
									@contextmenu="openBarMenu(index, $event)"
								>
									<GanttRowBars
										:bars="ganttBars[index] ?? []"
										:total-width="totalWidth"
										:date-from-date="dateFromDate"
										:date-to-date="dateToDate"
										:day-width-pixels="dayWidthPixels"
										:is-dragging="isDragging"
										:is-resizing="isResizing"
										:drag-state="dragState"
										:focused-row="focusedRow ?? null"
										:focused-cell="focusedCell"
										:row-id="rowId"
										:is-parent="ganttBars[index]?.[0]?.meta?.isParent ?? false"
										:is-collapsed="collapsedTaskIds.has(Number(ganttBars[index]?.[0]?.id))"
										:caption="captions?.[index]"
										:caption-line-count="captionLineCount"
										@barPointerDown="handleBarPointerDown"
										@startResize="startResize"
										@updateTask="updateGanttTask"
										@toggleCollapse="toggleCollapse(Number(ganttBars[index]?.[0]?.id))"
									/>
								</div>
							</GanttRow>
						</div>
						<GanttRelationArrows
							v-if="relationArrows.length > 0"
							:arrows="relationArrows"
							:width="totalWidth"
							:height="totalHeight"
							:row-height="rowLayout.rowHeight"
						/>
					</div>
				</template>
			</GanttChartBody>
		</div>
	</div>
	<!-- Every quest can fall outside the range, undated ones included: they sit at the default dates. -->
	<Nothing v-if="!isLoading && !dayjsLanguageLoading && ganttRows.length === 0">
		{{ $t('project.gantt.empty') }}
	</Nothing>
</template>

<script setup lang="ts">
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import {computed, ref, watch, toRefs, nextTick, onMounted, onBeforeUnmount, onUnmounted} from 'vue'
import {useRouter} from 'vue-router'
import {useI18n} from 'vue-i18n'
import dayjs from 'dayjs'
import {useDayjsLanguageSync} from '@/i18n/useDayjsLanguageSync'

import {getHexColor} from '@/helpers/task'
import {buildGanttTaskTree, type GanttTaskTreeNode} from '@/helpers/ganttTaskTree'
import {buildRelationArrows, type GanttBarPosition, type GanttArrow} from '@/helpers/ganttRelationArrows'

import type {Task as ITask} from '@/client/generated'
import type {TaskResponse} from '@/client/queries/tasks'
type ITaskPartialWithId = ITask & Required<Pick<ITask, 'id'>>
import type {DateISO} from '@/types/DateISO'
import type {GanttFilters} from '@/views/project/helpers/useGanttFilters'
import type {GanttBarModel, GanttBarDateType} from '@/composables/useGanttBar'
import {useProjects} from '@/composables/useProjects'

import GanttChartBody from '@/components/gantt/GanttChartBody.vue'
import GanttRow from '@/components/gantt/GanttRow.vue'
import GanttRowBars from '@/components/gantt/GanttRowBars.vue'
import {openQuestMenu} from '@/composables/useQuestMenu'
import GanttVerticalGridLines from '@/components/gantt/GanttVerticalGridLines.vue'
import GanttTimelineHeader from '@/components/gantt/GanttTimelineHeader.vue'
import GanttRelationArrows from '@/components/gantt/GanttRelationArrows.vue'
import Loading from '@/components/misc/Loading.vue'
import Nothing from '@/components/misc/Nothing.vue'
import {BAR_HEIGHT, COLLAPSE_TOGGLE_WIDTH, ganttRowLayout, questName, wrapLabel} from '@/components/gantt/ganttLabel'
import {clampToTimeline} from '@/components/gantt/ganttBand'

import {getCalendarDayDiff, getNaturalDayCount, roundToNaturalDayBoundary} from '@/helpers/time/roundToNaturalDayBoundary'

const props = withDefaults(defineProps<{
	isLoading: boolean,
	filters: GanttFilters,
	includeSubprojects?: boolean,
	tasks: Map<number, TaskResponse>,
	defaultTaskStartDate: DateISO
	defaultTaskEndDate: DateISO
}>(), {
	includeSubprojects: false,
})

const emit = defineEmits<{
  (e: 'update:task', task: ITaskPartialWithId): void
}>()

const DAY_WIDTH_PIXELS_MIN = 30
// A panel narrower than this (a phone) squeezes the whole range into view instead of scrolling sideways.
const FIT_RANGE_BELOW_PIXELS = 600
const dayWidthPixels = ref(0)
// A narrow chart prints each quest name as a caption above its bar, since there is no room beside it.
const isNarrowChart = ref(false)
let resizeObserver: ResizeObserver | undefined

const {tasks, filters} = toRefs(props)
const projectList = useProjects()

const dayjsLanguageLoading = useDayjsLanguageSync(dayjs)
const ganttContainer = ref<HTMLElement | null>(null)
const ganttChartBodyRef = ref<InstanceType<typeof GanttChartBody> | null>(null)
const router = useRouter()

const isDragging = ref(false)
const isResizing = ref(false)

const currentFocusedRow = ref<string | null>(null)
const currentFocusedCell = ref<number | null>(null)

const dragState = ref<{
	barId: string
	startX: number
	originalStart: Date
	originalEnd: Date
	currentDays: number
	edge?: 'start' | 'end'
} | null>(null)

let dragMoveHandler: ((e: PointerEvent) => void) | null = null
let dragStopHandler: (() => void) | null = null

const dateFromDate = computed(() => dayjs(filters.value.dateFrom).startOf('day').toDate())
const dateToDate = computed(() => dayjs(filters.value.dateTo).endOf('day').toDate())

function getTimelineDayCount(): number {
	return getCalendarDayDiff(dateFromDate.value, dateToDate.value) + 1
}

const totalWidth = computed(() => {
	return getTimelineDayCount() * dayWidthPixels.value
})

const timelineData = computed(() => {
	const dates: Date[] = []
	const currentDate = new Date(dateFromDate.value)
	
	while (currentDate <= dateToDate.value) {
		dates.push(new Date(currentDate))
		currentDate.setDate(currentDate.getDate() + 1)
	}
	
	return dates
})

const ganttBars = ref<GanttBarModel[][]>([])
const ganttRows = ref<string[]>([])
const cellsByRow = ref<Record<string, string[]>>({})

// Hierarchy state
const collapsedTaskIds = ref(new Set<number>())
const allNodes = ref<GanttTaskTreeNode[]>([])

const visibleNodes = computed(() => {
	const result: GanttTaskTreeNode[] = []
	const hiddenParents = new Set<number>()

	for (const node of allNodes.value) {
		const parents = node.task.related_tasks.parenttask ?? []
		const isHidden = parents.some(p =>
			collapsedTaskIds.value.has(p.id) || hiddenParents.has(p.id),
		)

		if (isHidden) {
			hiddenParents.add(node.task.id)
			continue
		}

		result.push(node)
	}

	return result
})

// Map hidden tasks to their visible ancestor for arrow re-routing
const hiddenToAncestor = computed(() => {
	const map = new Map<number, number>()
	const hiddenParents = new Set<number>()

	for (const node of allNodes.value) {
		const parents = node.task.related_tasks.parenttask ?? []
		const collapsedParent = parents.find(p =>
			collapsedTaskIds.value.has(p.id),
		)

		if (collapsedParent && tasks.value.has(collapsedParent.id)) {
			map.set(node.task.id, collapsedParent.id)
			hiddenParents.add(node.task.id)
		} else {
			const hiddenAncestor = parents.find(p => hiddenParents.has(p.id))
			if (hiddenAncestor) {
				const ancestorTarget = map.get(hiddenAncestor.id) ?? hiddenAncestor.id
				map.set(node.task.id, ancestorTarget)
				hiddenParents.add(node.task.id)
			}
		}
	}

	return map
})

function toggleCollapse(taskId: number) {
	const newSet = new Set(collapsedTaskIds.value)
	if (newSet.has(taskId)) {
		newSet.delete(taskId)
	} else {
		newSet.add(taskId)
	}
	collapsedTaskIds.value = newSet
}

function getRoundedDate(value: string | Date | undefined, fallback: Date | string, isStart: boolean) {
	return roundToNaturalDayBoundary(value ? new Date(value) : new Date(fallback), isStart)
}

function getTaskProjectTitle(task: ITask): string | undefined {
	if (!props.includeSubprojects) {
		return undefined
	}

	const isProjectContext = filters.value.projectId > 0
	if (isProjectContext && task.project_id === filters.value.projectId) {
		return undefined
	}

	return task.project_id ? projectList.projects[task.project_id]?.title : undefined
}

function transformTaskToGanttBar(node: GanttTaskTreeNode): GanttBarModel {
	const t = node.task
	const DEFAULT_SPAN_DAYS = 7

	// Use derived dates for dateless parents
	const effectiveEndDate = parseDateOrNull(t.end_date)
		|| parseDateOrNull(t.due_date)
		|| (node.hasDerivedDates ? node.derivedEndDate : null)
	const effectiveStartDate = parseDateOrNull(t.start_date) || (node.hasDerivedDates ? node.derivedStartDate : null)

	let startDate: Date
	let endDate: Date
	let dateType: GanttBarDateType

	if (effectiveStartDate && effectiveEndDate) {
		startDate = getRoundedDate(effectiveStartDate, effectiveStartDate, true)
		endDate = getRoundedDate(effectiveEndDate, effectiveEndDate, false)
		dateType = 'both'
	} else if (effectiveStartDate && !effectiveEndDate) {
		startDate = getRoundedDate(effectiveStartDate, effectiveStartDate, true)
		const defaultEnd = new Date(startDate)
		defaultEnd.setDate(defaultEnd.getDate() + DEFAULT_SPAN_DAYS)
		endDate = getRoundedDate(defaultEnd, defaultEnd, false)
		dateType = 'startOnly'
	} else if (!effectiveStartDate && effectiveEndDate && !parseDateOrNull(t.end_date) && !node.isParent) {
		// Only a deadline: a marker on the due day rather than a bar.
		startDate = getRoundedDate(effectiveEndDate, effectiveEndDate, true)
		endDate = new Date(startDate)
		endDate.setHours(23, 59, 59, 999)
		dateType = 'dueOnly'
	} else if (!effectiveStartDate && effectiveEndDate) {
		endDate = getRoundedDate(effectiveEndDate, effectiveEndDate, false)
		const defaultStart = new Date(endDate)
		defaultStart.setDate(defaultStart.getDate() - DEFAULT_SPAN_DAYS)
		startDate = getRoundedDate(defaultStart, defaultStart, true)
		dateType = 'endOnly'
	} else {
		// An undated quest has no place on the timeline, so it sits at the start of the visible range
		// (with the default span) and is always in view, whatever range is chosen.
		const defaultSpanMs = new Date(props.defaultTaskEndDate).getTime() - new Date(props.defaultTaskStartDate).getTime()
		startDate = new Date(dateFromDate.value)
		endDate = roundToNaturalDayBoundary(new Date(startDate.getTime() + defaultSpanMs), false)
		dateType = 'both'
	}

	const taskColor = getHexColor(t.hex_color)

	return {
		id: String(t.id),
		start: startDate,
		end: endDate,
		meta: {
			label: t.title,
			projectTitle: getTaskProjectTitle(t),
			task: t,
			color: taskColor,
			hasActualDates: Boolean(
				parseDateOrNull(t.start_date)
				&& (parseDateOrNull(t.end_date) || parseDateOrNull(t.due_date)),
			),
			dateType,
			isDone: t.done,
			isParent: node.isParent,
			hasDerivedDates: node.hasDerivedDates,
			indentLevel: node.indentLevel,
		},
	}
}

function updateDayWidthPixels() {
	const node = ganttContainer.value
	if (!node) return

	const rect = node.getBoundingClientRect()
	const styles = window.getComputedStyle(node)

	const marginLeft = parseFloat(styles.marginLeft) || 0
	const marginRight = parseFloat(styles.marginRight) || 0

	// max width without overflow
	const maxWidth = rect.width - marginLeft - marginRight

	const dayCount = getTimelineDayCount()

	isNarrowChart.value = maxWidth > 0 && maxWidth < FIT_RANGE_BELOW_PIXELS

	// A panel that is not laid out yet measures 0 and keeps the minimum.
	if (maxWidth <= 0) {
		dayWidthPixels.value = DAY_WIDTH_PIXELS_MIN
		return
	}
	if (maxWidth < FIT_RANGE_BELOW_PIXELS || maxWidth / dayCount >= DAY_WIDTH_PIXELS_MIN) {
		dayWidthPixels.value = maxWidth / dayCount
		return
	}
	// A range wider than the panel scrolls. The panel then shows a whole number of days,
	// so no day column is cut at either edge.
	dayWidthPixels.value = maxWidth / Math.floor(maxWidth / DAY_WIDTH_PIXELS_MIN)
}

// The container only exists once loading finished, so measure and observe when the element appears
// instead of on mount - otherwise the day width stays 0 until the next window resize.
watch(ganttContainer, el => {
	resizeObserver?.disconnect()
	resizeObserver = undefined

	if (!el) {
		return
	}

	updateDayWidthPixels()
	resizeObserver = new ResizeObserver(updateDayWidthPixels)
	resizeObserver.observe(el)
	scrollToToday(el)
}, {flush: 'post', immediate: true})

// When the timeline itself is wider than its panel (long ranges), it opens at today
// instead of at the start of the range, which usually lies in the past. Otherwise it opens at the range start.
async function scrollToToday(el: HTMLElement) {
	await nextTick()
	el.scrollLeft = 0
	const todayIndex = getCalendarDayDiff(dateFromDate.value, new Date())
	// Judged by the timeline's own width, so nothing drawn past it can invite a scroll into blank space.
	if (todayIndex <= 0 || todayIndex >= getTimelineDayCount() || totalWidth.value <= el.clientWidth + 1) {
		return
	}
	// Today sits a third of the way in, with the scroll resting on a day boundary.
	const daysBeforeToday = Math.floor(el.clientWidth / 3 / dayWidthPixels.value)
	el.scrollLeft = Math.max(0, todayIndex - daysBeforeToday) * dayWidthPixels.value
}

onMounted(() => window.addEventListener('resize', updateDayWidthPixels))

onBeforeUnmount(() => {
	resizeObserver?.disconnect()
	window.removeEventListener('resize', updateDayWidthPixels)
})

watch(
	[dateFromDate, dateToDate],
	async () => {
		await nextTick()
		updateDayWidthPixels()
	},
	{flush: 'post'},
)

// Build the task tree when tasks change
watch(
	[tasks, filters],
	() => {
		allNodes.value = buildGanttTaskTree(tasks.value)
	},
	{deep: true, immediate: true},
)

// Derive bars, rows, and cells from visible nodes
watch(
	[visibleNodes, filters],
	() => {
		const bars: GanttBarModel[] = []
		const rows: string[] = []
		const cells: Record<string, string[]> = {}

		visibleNodes.value.forEach((node, index) => {
			const bar = transformTaskToGanttBar(node)

			// Check if task is visible in the current date range
			const hasAnyDate = Boolean(
				parseDateOrNull(node.task.start_date)
				|| parseDateOrNull(node.task.end_date)
				|| parseDateOrNull(node.task.due_date)
				|| node.hasDerivedDates,
			)
			if (!filters.value.showTasksWithoutDates && !hasAnyDate) {
				return
			}
			if (bar.start > dateToDate.value || bar.end < dateFromDate.value) {
				return
			}

			bars.push(bar)

			const rowId = `row-${index}`
			rows.push(rowId)

			const rowCells: string[] = []
			timelineData.value.forEach((_, dayIndex) => {
				rowCells.push(`${rowId}-cell-${dayIndex}`)
			})
			cells[rowId] = rowCells
		})

		ganttBars.value = bars.map(bar => [bar])
		ganttRows.value = rows
		cellsByRow.value = cells
	},
	{deep: true, immediate: true},
)

// Caption lines are measured in the quest font, so they are laid out again once it loads.
const fontsLoaded = ref(false)
onMounted(() => document.fonts?.ready.then(() => { fontsLoaded.value = true }))

const {t} = useI18n({useScope: 'global'})
const CAPTION_SIDE_PADDING = 8

const captions = computed(() => {
	if (!isNarrowChart.value || totalWidth.value <= 0) {
		return null
	}
	void fontsLoaded.value
	// A parent's caption starts with its collapse arrow, so its lines are shorter.
	return ganttBars.value.map(([bar]) => wrapLabel(
		[questName(bar?.meta?.label || bar?.id || '', bar?.meta?.isDone, t('task.attributes.done')), bar?.meta?.projectTitle].filter(Boolean).join('  '),
		totalWidth.value - CAPTION_SIDE_PADDING - (bar?.meta?.isParent ? COLLAPSE_TOGGLE_WIDTH : 0),
	))
})
const captionLineCount = computed(() => captions.value
	? Math.max(1, ...captions.value.map(lines => lines.length))
	: 0)
const rowLayout = computed(() => ganttRowLayout(captionLineCount.value))

// Compute bar positions for arrow rendering

const barPositions = computed(() => {
	const positions = new Map<number, GanttBarPosition>()
	const ds = dragState.value
	const dragPixelOffset = ds ? ds.currentDays * dayWidthPixels.value : 0

	ganttBars.value.forEach((rowBars, rowIndex) => {
		for (const bar of rowBars) {
			const taskId = Number(bar.id)
			let x = computeBarX(bar.start)
			let width = computeBarWidth(bar)
			const y = rowIndex * rowLayout.value.rowHeight + rowLayout.value.barY + BAR_HEIGHT / 2

			// Apply drag/resize offset for the active bar
			if (ds && bar.id === ds.barId && dragPixelOffset !== 0) {
				if (isDragging.value) {
					x += dragPixelOffset
				} else if (isResizing.value) {
					if (ds.edge === 'start') {
						x += dragPixelOffset
						width -= dragPixelOffset
					} else {
						width += dragPixelOffset
					}
				}
			}

			positions.set(taskId, {x, y, width, rowIndex})
		}
	})

	return positions
})

function computeBarX(date: Date): number {
	return getCalendarDayDiff(dateFromDate.value, date) * dayWidthPixels.value
}

function computeBarWidth(bar: GanttBarModel): number {
	return getNaturalDayCount(bar.start, bar.end) * dayWidthPixels.value
}

// Compute relation arrows
const relationArrows = computed<GanttArrow[]>(() => {
	return buildRelationArrows(tasks.value, barPositions.value, hiddenToAncestor.value)
})

const totalHeight = computed(() => ganttRows.value.length * rowLayout.value.rowHeight)

// Compute parent-child group bands for visual grouping background
const GROUP_BAND_PADDING = 12

const parentGroupBands = computed(() => {
	const bands: Array<{ startIndex: number; endIndex: number; left: number; width: number }> = []
	const bars = ganttBars.value
	const positions = barPositions.value

	for (let i = 0; i < bars.length; i++) {
		const bar = bars[i]?.[0]
		if (!bar?.meta?.isParent) continue

		const parentLevel = bar.meta.indentLevel ?? 0
		let endIndex = i

		// Find last consecutive child with deeper indent
		for (let j = i + 1; j < bars.length; j++) {
			const childBar = bars[j]?.[0]
			const childLevel = childBar?.meta?.indentLevel ?? 0
			if (childLevel <= parentLevel) break
			endIndex = j
		}

		// Only create a band if there are actual children visible
		if (endIndex > i) {
			// Compute horizontal extent from bar positions
			let minX = Infinity
			let maxX = -Infinity

			for (let k = i; k <= endIndex; k++) {
				const taskId = Number(bars[k]?.[0]?.id)
				const pos = positions.get(taskId)
				if (!pos) continue
				minX = Math.min(minX, pos.x)
				maxX = Math.max(maxX, pos.x + pos.width)
			}

			if (minX < Infinity) {
				bands.push({
					startIndex: i,
					endIndex,
					...clampToTimeline(minX - GROUP_BAND_PADDING, maxX - minX + GROUP_BAND_PADDING * 2, totalWidth.value),
				})
			}
		}
	}

	return bands
})

function updateGanttTask(id: string, newStart: Date, newEnd: Date) {
	const task = tasks.value.get(Number(id))
	if (!task) return

	const update: ITaskPartialWithId = {
		id: Number(id),
	}

	const hasStartDate = Boolean(parseDateOrNull(task.start_date))
	const hasEndDate = Boolean(parseDateOrNull(task.end_date))
	const hasDueDate = Boolean(parseDateOrNull(task.due_date))

	if (hasStartDate && hasEndDate) {
		// Both dates exist — update both
		update.start_date = roundToNaturalDayBoundary(newStart, true).toISOString()
		update.end_date = roundToNaturalDayBoundary(newEnd).toISOString()
	} else if (hasStartDate && !hasEndDate && hasDueDate) {
		// startDate + dueDate (no endDate) — treat as fully dated
		update.start_date = roundToNaturalDayBoundary(newStart, true).toISOString()
		update.due_date = roundToNaturalDayBoundary(newEnd).toISOString()
	} else if (hasStartDate && !hasEndDate) {
		// startOnly — only update startDate, don't persist the synthetic end
		update.start_date = roundToNaturalDayBoundary(newStart, true).toISOString()
	} else if (!hasStartDate && (hasEndDate || hasDueDate)) {
		// endOnly / dueOnly — only update the end side
		if (hasEndDate) {
			update.end_date = roundToNaturalDayBoundary(newEnd).toISOString()
		}
		if (hasDueDate) {
			update.due_date = roundToNaturalDayBoundary(newEnd).toISOString()
		}
	} else {
		// No dates at all — update both (existing behavior for dateless tasks)
		update.start_date = roundToNaturalDayBoundary(newStart, true).toISOString()
		update.end_date = roundToNaturalDayBoundary(newEnd).toISOString()
	}

	emit('update:task', update)
}

function openTask(bar: GanttBarModel) {
	router.push({
		name: 'task.detail',
		params: {id: bar.id},
		state: {backdropView: router.currentRoute.value.fullPath},
	})
}

// Double-click and drag detection
let lastClickTime = 0
let dragStarted = false

const DOUBLE_CLICK_THRESHOLD_MS = 500
const DRAG_THRESHOLD_PIXELS = 5

// A right click anywhere on a quest's row opens its quest menu.
function openBarMenu(rowIndex: number, event: MouseEvent) {
	const bar = ganttBars.value[rowIndex]?.[0]
	const task = bar ? tasks.value.get(Number(bar.id)) : undefined
	if (task) {
		openQuestMenu(task, event)
	}
}

function handleBarPointerDown(bar: GanttBarModel, event: PointerEvent) {
	// Only the main button drags or opens a bar; the right one opens its menu.
	if (event.button !== 0) {
		return
	}
	event.preventDefault()
	
	const barIndex = ganttBars.value.findIndex(barGroup => barGroup.some(b => b.id === bar.id))
	if (barIndex !== -1 && ganttRows.value[barIndex]) {
		focusTaskBar(ganttRows.value[barIndex])
	}
	
	const currentTime = Date.now()
	const timeDiff = currentTime - lastClickTime
	
	if (timeDiff < DOUBLE_CLICK_THRESHOLD_MS) {	
		openTask(bar)
		lastClickTime = 0
		return
	}
	
	lastClickTime = currentTime
	dragStarted = false
	
	const startX = event.clientX
	const startY = event.clientY
	
	const handleMove = (e: PointerEvent) => {
		const diffX = Math.abs(e.clientX - startX)
		const diffY = Math.abs(e.clientY - startY)
		
		// Start drag if mouse moved more than threshhold
		if (!dragStarted && (diffX > DRAG_THRESHOLD_PIXELS || diffY > DRAG_THRESHOLD_PIXELS)) {	
			dragStarted = true
			document.removeEventListener('pointermove', handleMove)
			document.removeEventListener('pointerup', handleStop)
			startDrag(bar, event)
		}
	}
	
	const handleStop = () => {
		document.removeEventListener('pointermove', handleMove)
		document.removeEventListener('pointerup', handleStop)
		// If no drag was started, this was just a click (do nothing)
	}
	
	document.addEventListener('pointermove', handleMove)
	document.addEventListener('pointerup', handleStop)
}

function setCursor(cursor: string, barElement?: Element | null) {
	document.body.style.setProperty('cursor', cursor, 'important')
	if (barElement) {
		(barElement as HTMLElement).style.setProperty('cursor', cursor, 'important')
	}
}

function clearCursor(barElement?: Element | null) {
	document.body.style.removeProperty('cursor')
	if (barElement) {
		(barElement as HTMLElement).style.removeProperty('cursor')
	}
}

function startDrag(bar: GanttBarModel, event: PointerEvent) {
	event.preventDefault()
	
	isDragging.value = true
	dragState.value = {
		barId: bar.id,
		startX: event.clientX,
		originalStart: new Date(bar.start),
		originalEnd: new Date(bar.end),
		currentDays: 0,
	}
	
	const barGroup = (event.target as Element).closest('g')
	const barElement = barGroup?.querySelector('.gantt-bar')
	setCursor('grabbing', barElement)
	
	const handleMove = (e: PointerEvent) => {
		if (!dragState.value || !isDragging.value) return
		
		const diff = e.clientX - dragState.value.startX
		const days = Math.round(diff / dayWidthPixels.value)
		
		if (days !== dragState.value.currentDays) {
			dragState.value.currentDays = days
		}
	}
	
	const handleStop = () => {
		if (dragMoveHandler) {
			document.removeEventListener('pointermove', dragMoveHandler)
			dragMoveHandler = null
		}
		if (dragStopHandler) {
			document.removeEventListener('pointerup', dragStopHandler)
			dragStopHandler = null
		}
		
		clearCursor(barElement)
		
		if (dragState.value && dragState.value.currentDays !== 0) {
			const newStart = new Date(dragState.value.originalStart)
			newStart.setDate(newStart.getDate() + dragState.value.currentDays)
			const newEnd = new Date(dragState.value.originalEnd)
			newEnd.setDate(newEnd.getDate() + dragState.value.currentDays)
			
			updateGanttTask(bar.id, newStart, newEnd)
		}
		
		isDragging.value = false
		dragState.value = null
	}
	
	// Store handlers for cleanup
	dragMoveHandler = handleMove
	dragStopHandler = handleStop
	
	document.addEventListener('pointermove', handleMove)
	document.addEventListener('pointerup', handleStop)
}

function startResize(bar: GanttBarModel, edge: 'start' | 'end', event: PointerEvent) {
	if (event.button !== 0) {
		return
	}
	event.preventDefault()
	event.stopPropagation() // Prevent drag from triggering
	
	isResizing.value = true
	dragState.value = {
		barId: bar.id,
		startX: event.clientX,
		originalStart: new Date(bar.start),
		originalEnd: new Date(bar.end),
		currentDays: 0,
		edge,
	}
	
	const barGroup = (event.target as Element).closest('g')
	const barElement = barGroup?.querySelector('.gantt-bar')
	setCursor('col-resize', barElement)
	
	const handleMove = (e: PointerEvent) => {
		if (!dragState.value || !isResizing.value) return
		
		const diff = e.clientX - dragState.value.startX
		const days = Math.round(diff / dayWidthPixels.value)
		
		if (edge === 'start') {
			const newStart = new Date(dragState.value.originalStart)
			newStart.setDate(newStart.getDate() + days)
			if (newStart >= dragState.value.originalEnd) return
		} else {
			const newEnd = new Date(dragState.value.originalEnd)
			newEnd.setDate(newEnd.getDate() + days)
			if (newEnd <= dragState.value.originalStart) return
		}
		
		if (days !== dragState.value.currentDays) {
			dragState.value.currentDays = days
		}
	}
	
	const handleStop = () => {
		if (dragMoveHandler) {
			document.removeEventListener('pointermove', dragMoveHandler)
			dragMoveHandler = null
		}
		if (dragStopHandler) {
			document.removeEventListener('pointerup', dragStopHandler)
			dragStopHandler = null
		}
		
		clearCursor(barElement)
		
		if (dragState.value && dragState.value.currentDays !== 0) {
			if (edge === 'start') {
				const newStart = new Date(dragState.value.originalStart)
				newStart.setDate(newStart.getDate() + dragState.value.currentDays)
				
				// Ensure start doesn't go past end
				if (newStart < dragState.value.originalEnd) {
					updateGanttTask(bar.id, newStart, dragState.value.originalEnd)
				}
			} else {
				const newEnd = new Date(dragState.value.originalEnd)
				newEnd.setDate(newEnd.getDate() + dragState.value.currentDays)
				
				// Ensure end doesn't go before start
				if (newEnd > dragState.value.originalStart) {
					updateGanttTask(bar.id, dragState.value.originalStart, newEnd)
				}
			}
		}
		
		isResizing.value = false
		dragState.value = null
	}
	
	// Store handlers for cleanup
	dragMoveHandler = handleMove
	dragStopHandler = handleStop
	
	document.addEventListener('pointermove', handleMove)
	document.addEventListener('pointerup', handleStop)
}

function handleFocusChange(payload: { row: string | null; cell: number | null }) {
	currentFocusedRow.value = payload.row
	currentFocusedCell.value = payload.cell
}

function handleEnterPressed(payload: { row: string; cell: number }) {
	const rowIndex = ganttRows.value.indexOf(payload.row)
	if (rowIndex !== -1 && ganttBars.value[rowIndex]?.[0]) {
		const bar = ganttBars.value[rowIndex][0]
		openTask(bar)
	}
}

function focusTaskBar(rowId: string) {
	setTimeout(() => {
		const taskBarElement = document.querySelector(`[data-row-id="${rowId}"] [role="slider"]`) as HTMLElement
		if (taskBarElement) {
			taskBarElement.focus({preventScroll: true})
		}
	}, 0)
}

onUnmounted(() => {
	if (dragMoveHandler) {
		document.removeEventListener('pointermove', dragMoveHandler)
		dragMoveHandler = null
	}
	if (dragStopHandler) {
		document.removeEventListener('pointerup', dragStopHandler)
		dragStopHandler = null
	}
	document.body.style.removeProperty('cursor')
})
</script>

<style scoped lang="scss">
.gantt-container {
	overflow-x: auto;
	min-inline-size: 100%;
}

.gantt-chart-wrapper {
	inline-size: max-content;
	min-inline-size: 100%;
	position: relative;
}

.gantt-rows-container {
	position: relative;
}

.gantt-group-band {
	position: absolute;
	background: rgba(255, 209, 0, .05);
	border: 1px solid rgba(255, 209, 0, .15);
	border-radius: 0;
	pointer-events: none;
	z-index: 1;
}

.gantt-rows {
	position: relative;
	z-index: 2;
}

.gantt-row-content {
	position: relative;
	inline-size: 100%;
}
</style>
