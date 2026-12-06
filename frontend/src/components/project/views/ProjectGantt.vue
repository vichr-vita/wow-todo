<template>
	<ProjectWrapper
		class="project-gantt"
		:is-loading-project="isLoadingProject"
		:project-id
		:view-id
	>
		<template #default>
			<QuestLogFrame
				class="quest-timeline"
				:title="$t('project.gantt.frameTitle')"
				portrait="/wow/textures/icons/inv_misc_pocketwatch_02.png"
			>
				<template #controls>
					<DateRangeMenu
						:start="new Date(filters.dateFrom)"
						:end="new Date(filters.dateTo)"
						:presets="rangePresets"
						:label="$t('misc.dateRange')"
						@update:range="setDateRange"
					/>
					<XButton
						v-if="!hasDefaultFilters"
						variant="secondary"
						@click="setDefaultFilters"
					>
						{{ $t('project.gantt.reset') }}
					</XButton>
					<FancyCheckbox v-model="filters.showTasksWithoutDates">
						{{ $t('task.show.noDates') }}
					</FancyCheckbox>
					<FancyCheckbox
						v-if="filters.projectId > 0"
						v-model="includeSubprojects"
						v-tooltip="includeSubprojectsFromView
							? $t('project.views.includeSubprojectsFromView')
							: $t('project.views.includeSubprojectsHint')"
						:disabled="includeSubprojectsFromView"
					>
						{{ $t('project.views.includeSubprojects') }}
					</FancyCheckbox>
				</template>

				<div class="gantt-chart-container">
					<GanttChart
						:filters="filters"
						:include-subprojects="includeSubprojects"
						:tasks="tasks"
						:is-loading="isLoading"
						:default-task-start-date="defaultTaskStartDate"
						:default-task-end-date="defaultTaskEndDate"
						@update:task="updateTask"
					/>
					<Nothing v-if="!isLoading && tasks.size === 0">
						{{ $t('project.gantt.empty') }}
					</Nothing>
				</div>

				<template
					v-if="canWrite"
					#footer
				>
					<TaskForm :create-task="addGanttTask" />
				</template>
			</QuestLogFrame>
		</template>
	</ProjectWrapper>
</template>

<script setup lang="ts">
import {computed, toRefs} from 'vue'
import {useI18n} from 'vue-i18n'
import type {RouteLocationNormalized} from 'vue-router'

import {useCurrentProject} from '@/composables/useCurrentProject'

import DateRangeMenu from '@/components/date/DateRangeMenu.vue'
import ProjectWrapper from '@/components/project/ProjectWrapper.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import TaskForm from '@/components/tasks/TaskForm.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import Nothing from '@/components/misc/Nothing.vue'

import GanttChart from '@/components/gantt/GanttChart.vue'
import {GANTT_DEFAULT_RANGE, useGanttFilters} from '../../../views/project/helpers/useGanttFilters'
import {PERMISSIONS} from '@/constants/permissions'

import type {DateISO} from '@/types/DateISO'
import type {DateRangePreset, DayRange} from '@/components/date/dayRange'
import type {Task as ITask, ProjectView} from '@/client/generated'

const props = defineProps<{
	isLoadingProject: boolean,
	projectId: number,
	route: RouteLocationNormalized
	viewId: number
	view: ProjectView
}>()


const {currentProject} = useCurrentProject()
const canWrite = computed(() =>
	typeof currentProject.value?.max_permission === 'number' &&
	currentProject.value.max_permission > PERMISSIONS.READ,
)

const {route, projectId, viewId} = toRefs(props)
const {
	filters,
	hasDefaultFilters,
	setDefaultFilters,
	tasks,
	isLoading,
	addTask,
	updateTask,
	includeSubprojects,
	includeSubprojectsFromView,
} = useGanttFilters(route, projectId, viewId, () => props.view)

const DEFAULT_DATE_RANGE_DAYS = 7

const today = new Date()
const defaultTaskStartDate: DateISO = new Date(today.setHours(0, 0, 0, 0)).toISOString()
const defaultTaskEndDate: DateISO = new Date(new Date(
	today.getFullYear(),
	today.getMonth(),
	today.getDate() + DEFAULT_DATE_RANGE_DAYS,
).setHours(23, 59, 0, 0)).toISOString()

async function addGanttTask(title: ITask['title']) {
	return await addTask({
		title,
		project_id: filters.value.projectId,
		start_date: defaultTaskStartDate,
		end_date: defaultTaskEndDate,
	})
}

const {t} = useI18n({useScope: 'global'})

// The range menu's entries; "Around Today" is the range the chart opens with.
const rangePresets = computed<DateRangePreset[]>(() => [
	{key: 'aroundToday', ...GANTT_DEFAULT_RANGE},
	{key: 'thisWeek', from: 'now/w', to: 'now/w+1w'},
	{key: 'nextWeek', from: 'now/w+1w', to: 'now/w+2w'},
	{key: 'next14Days', from: 'now/d', to: 'now/d+14d'},
	{key: 'thisMonth', from: 'now/M', to: 'now/M+1M'},
	{key: 'nextMonth', from: 'now/M+1M', to: 'now/M+2M'},
	{key: 'nextThreeMonths', from: 'now/M', to: 'now/M+3M'},
].map(preset => ({...preset, label: t(`input.datepickerRange.ranges.${preset.key}`)})))

// The filters hold each end of the range as the midnight that starts the day.
function setDateRange({start, end}: DayRange) {
	Object.assign(filters.value, {dateFrom: start.toISOString(), dateTo: end.toISOString()})
}
</script>

<style lang="scss" scoped>
// The chart sits in a Classic frame: title bar, a band of gold labelled controls under it
// (date range, Reset, the two check buttons) and Accept in the bottom button row. The
// timeline scrolls sideways inside the frame when the range is wider than the frame.
.loader-container > .quest-timeline {
	margin-block-end: 0;
}

// The controls are items of the frame's control band itself, so on a phone the range menu
// stays beside the portrait and the check buttons wrap below it.
.quest-timeline :deep(.fancy-checkbox) {
	margin: 0;
}

.gantt-chart-container {
	position: relative;
	z-index: 0;
}
</style>
