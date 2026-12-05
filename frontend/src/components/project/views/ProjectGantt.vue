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
					<div class="gantt-options">
						<span class="gantt-options__range">
							<label
								class="gantt-options__label"
								:for="rangeId"
							>{{ $t('misc.dateRange') }}</label>
							<DateRangeInput
								:id="rangeId"
								v-model="dateRange"
								:placeholder="$t('misc.dateRange')"
							/>
						</span>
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
					</div>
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
import {computed, toRefs, useId} from 'vue'
import type {RouteLocationNormalized} from 'vue-router'

import {useCurrentProject} from '@/composables/useCurrentProject'

import DateRangeInput from '@/components/input/DateRangeInput.vue'
import ProjectWrapper from '@/components/project/ProjectWrapper.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import TaskForm from '@/components/tasks/TaskForm.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import Nothing from '@/components/misc/Nothing.vue'

import GanttChart from '@/components/gantt/GanttChart.vue'
import {useGanttFilters} from '../../../views/project/helpers/useGanttFilters'
import {PERMISSIONS} from '@/constants/permissions'

import type {DateISO} from '@/types/DateISO'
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

const rangeId = useId()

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

const dateRange = computed({
	get: () => ({
		start: new Date(filters.value.dateFrom),
		end: new Date(filters.value.dateTo),
	}),
	set({start, end}: {start: Date, end: Date}) {
		Object.assign(filters.value, {dateFrom: start.toISOString(), dateTo: end.toISOString()})
	},
})
</script>

<style lang="scss" scoped>
// The chart sits in a Classic frame: title bar, a band of gold labelled controls under it
// (date range, Reset, the two check buttons) and Accept in the bottom button row. The
// timeline scrolls sideways inside the frame when the range is wider than the frame.
.loader-container > .quest-timeline {
	margin-block-end: 0;
}

.gantt-options {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: wow-px(4) wow-px(16);
	inline-size: 100%;

	:deep(.fancy-checkbox) {
		margin: 0;
	}
}

.gantt-options__range {
	display: inline-flex;
	align-items: center;
	gap: wow-px(8);
	min-inline-size: 0;
}

.gantt-options__label {
	@include wow-text-gold;
	white-space: nowrap;
}

.gantt-chart-container {
	position: relative;
	z-index: 0;
}

// On phones the date range takes its own line and the check buttons share the next.
@media screen and (max-width: $tablet) {
	.gantt-options__range {
		flex: 1 1 100%;

		:deep(.date-range-input) {
			flex: 1 1 auto;
			min-inline-size: 0;
		}
	}
}
</style>
