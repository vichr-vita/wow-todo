<template>
	<ProjectWrapper
		class="project-list"
		:is-loading-project="isLoadingProject"
		:project-id="projectId"
		:view-id
		own-tabs
	>
		<template #default>
			<div class="quest-log-stage">
				<div
					ref="ruler"
					class="quest-log-ruler"
				/>
				<div
					class="quest-log loader-container"
					:class="{'is-loading': showLoading, 'is-stacked': stacked}"
					:style="stacked ? undefined : {'--wow-scale': scale}"
				>
					<section
						ref="listPage"
						class="quest-log__page quest-log__list-page"
						:aria-labelledby="titleId"
					>
						<img
							class="quest-log__portrait"
							:src="'/wow/textures/questframe/ui-questlog-bookicon.png'"
							alt=""
						>
						<h2
							:id="titleId"
							class="quest-log__title"
						>
							{{ $t('project.list.title') }}
						</h2>

						<button
							type="button"
							class="quest-log__close"
							:aria-label="$t('project.list.close')"
							data-sound="quest-log-close"
							data-escape-close
							@click="closeWindow(router)"
						/>

						<div class="quest-log__band">
							<p class="quest-log__count">
								{{ $t('project.list.questCount') }}
								<span>{{ openQuestCount }}</span>
							</p>
							<div class="filter-container d-print-none">
								<SortPopup
									v-model="sortByParam"
								/>
								<FilterPopup
									v-if="!isSavedFilterProject(project)"
									v-model="params"
									:view
									@update:modelValue="loadTasks()"
								/>
							</div>
							<AddTask
								v-if="!project?.is_archived && canWrite"
								ref="addTaskRef"
								class="quest-log__add d-print-none"
								@tasksAdded="handleTasksAdded"
							/>
						</div>

						<WowScrollArea class="quest-log__quests">
							<template
								v-for="zone in zones"
								:key="zone.id"
							>
								<button
									type="button"
									class="quest-log__zone"
									:aria-expanded="!collapsedZones.has(zone.id)"
									data-sound="click"
									@click="toggleZone(zone.id)"
								>
									<span
										class="quest-log__zone-toggle"
										:class="{'is-collapsed': collapsedZones.has(zone.id)}"
									/>
									{{ zone.title }}
								</button>

								<draggable
									v-if="!collapsedZones.has(zone.id) && zone.tasks.length > 0"
									:model-value="zone.tasks"
									:group="taskDragGroup"
									:disabled="!canDragTasks || !isPositionSorting"
									item-key="id"
									tag="ul"
									:component-data="{
										class: {
											tasks: true,
											'dragging-disabled': !canDragTasks || !isPositionSorting
										},
										type: 'transition-group'
									}"
									:animation="100"
									:delay="400"
									:delay-on-touch-only="true"
									ghost-class="task-ghost"
									:filter="freezeOnPress"
									@update:modelValue="(reordered: TaskResponse[]) => reorderZone(zone.id, reordered)"
									@unchoose="releasePress"
									@start="handleDragStart"
									@end="saveTaskPosition"
								>
									<template #item="{element: quest, index}">
										<SingleTaskInProject
											:ref="(el) => setTaskRef(el as InstanceType<typeof SingleTaskInProject> | null, zone.offset + index)"
											:can-mark-as-done="canWrite || isPseudoProject"
											:the-task="quest"
											:all-tasks="allTasks"
											selectable
											hide-zone
											:selected-task-id="selectedTask?.id"
											@select="selectQuest"
											@taskUpdated="updateTasks"
										/>
									</template>
								</draggable>
							</template>

							<!-- Under the zone header, where the quests would be. -->
							<p
								v-if="ctaVisible && tasks.length === 0 && !loading"
								class="quest-log__empty"
							>
								{{ $t('project.list.empty') }}
								<ButtonLink
									v-if="(project?.id ?? 0) > 0 && canWrite"
									@click="focusNewTaskInput()"
								>
									{{ $t('project.list.newTaskCta') }}
								</ButtonLink>
							</p>

							<Pagination
								:total-pages="totalPages"
								:current-page="currentPage"
							/>
						</WowScrollArea>

						<div class="quest-log__actions">
							<XButton
								class="quest-log__action is-abandon"
								:disabled="!canEditSelected"
								data-sound="menu-open"
								@click="abandoning = selectedTask"
							>
								{{ $t('task.detail.actions.delete') }}
							</XButton>
							<XButton
								class="quest-log__action is-track"
								:disabled="!canEditSelected"
								@click="toggleTracked"
							>
								{{ selectedTask?.is_favorite ? $t('task.detail.actions.unfavorite') : $t('task.detail.actions.favorite') }}
							</XButton>
							<XButton
								class="quest-log__action is-edit"
								:disabled="selectedTask === null"
								@click="openSelected"
							>
								{{ $t('project.list.editQuest') }}
							</XButton>
						</div>
					</section>

					<ProjectViewTabs
						class="quest-log__tabs"
						:project-id="projectId"
						:view-id
					/>

					<section
						ref="detailPage"
						class="quest-log__page quest-log__detail-page"
						:aria-label="$t('task.detail.title')"
					>
						<img
							class="quest-log__portrait"
							:src="'/wow/textures/questframe/ui-questlog-bookicon.png'"
							alt=""
						>
						<!-- The quest's own name is the parchment heading; the bar names the frame. -->
						<p class="quest-log__title is-detail">
							{{ $t('task.detail.title') }}
						</p>
						<button
							v-if="stacked"
							type="button"
							class="quest-log__close"
							:aria-label="$t('task.detail.closeTaskDetail')"
							data-sound="quest-log-close"
							@click="listPage?.scrollIntoView({block: 'start', behavior: 'smooth'})"
						/>

						<WowScrollArea
							ref="detailScroll"
							class="quest-log__text"
						>
							<QuestLogDetail
								v-if="selectedTask"
								:task="selectedTask"
							/>
							<p
								v-else
								class="quest-log__nothing"
							>
								{{ $t('project.list.nothingSelected') }}
							</p>
						</WowScrollArea>

						<div class="quest-log__actions is-detail">
							<XButton
								class="quest-log__action is-complete"
								:disabled="selectedTask === null || !(canWrite || isPseudoProject)"
								@click="toggleSelectedDone"
							>
								{{ selectedTask?.done ? $t('project.list.reopen') : $t('task.attributes.done') }}
							</XButton>
						</div>
					</section>
				</div>

				<AbandonQuestPopup
					:task="abandoning"
					@close="abandoning = null"
					@abandoned="abandoning = null"
				/>
			</div>
		</template>
	</ProjectWrapper>
</template>


<script setup lang="ts">
import {useUpdateTaskPositionMutation} from '@/client/queries/taskMutations'
import {useUpdateTaskMutation, useFavoriteTaskMutation} from '@/client/queries/taskMutations'
import {ref, computed, nextTick, onMounted, onBeforeUnmount, watch, toRef, useId} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRouter} from 'vue-router'
import {useElementBounding, useElementSize, useWindowScroll, useWindowSize} from '@vueuse/core'
import {draggableFor} from '@/components/base/Draggable'

import ProjectWrapper from '@/components/project/ProjectWrapper.vue'
import ProjectViewTabs from '@/components/project/ProjectViewTabs.vue'
import ButtonLink from '@/components/misc/ButtonLink.vue'
import AddTask from '@/components/tasks/AddTask.vue'
import SingleTaskInProject from '@/components/tasks/partials/SingleTaskInProject.vue'
import FilterPopup from '@/components/project/partials/FilterPopup.vue'
import Pagination from '@/components/misc/Pagination.vue'
import SortPopup from '@/components/project/partials/SortPopup.vue'
import WowScrollArea from '@/components/quest-log/WowScrollArea.vue'
import QuestLogDetail from '@/components/quest-log/QuestLogDetail.vue'
import AbandonQuestPopup from '@/components/quest-log/AbandonQuestPopup.vue'

import {useTaskList} from '@/composables/useTaskList'
import {useTaskDragToProject} from '@/composables/useTaskDragToProject'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {useProjects} from '@/composables/useProjects'
import {shouldShowTaskInListView} from '@/composables/useTaskListFiltering'
import {PERMISSIONS as Permissions} from '@/constants/permissions'
import {eventToShortcutString} from '@/helpers/shortcut'
import {calculateItemPosition} from '@/helpers/calculateItemPosition'
import type {TaskResponse} from '@/client/queries/tasks'
import type {ProjectView, Task as ITask} from '@/client/generated'
import {isSavedFilterProject} from '@/client/queries/projects'

import {useBaseStore} from '@/stores/base'
import {useTaskDragState} from '@/composables/useTaskDragState'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {playSound} from '@/helpers/wowSound'
import {closeWindow} from '@/router/windowOpener'
import {success} from '@/message'


const props = defineProps<{
	isLoadingProject: boolean,
	projectId: number,
	viewId: number,
	view: ProjectView,
}>()

const draggable = draggableFor<TaskResponse>()

// Must keep its identity: a new group object mid-drag makes Sortable reject the reorder.
const taskDragGroup = {name: 'tasks', put: false}

const projectId = toRef(props, 'projectId')

defineOptions({name: 'List'})

const baseStore = useBaseStore()
const {setDraggedTask} = useTaskDragState()
const {handleTaskDropToProject} = useTaskDragToProject()
const {currentProject: project} = useCurrentProject()

const ctaVisible = ref(false)

const drag = ref(false)

const {
	tasks: allTasks,
	loading,
	totalPages,
	currentPage,
	loadTasks,
	params,
	sortByParam,
	includeSubprojects,
} = useTaskList(
	() => projectId.value,
	() => props.viewId,
	{position: 'asc'},
	() => projectId.value === -1
		? ['comment_count', 'is_unread']
		: ['subtasks', 'comment_count', 'is_unread'],
	() => props.view,
)
const showLoading = useDelayedLoading(loading)

const positionMutation = useUpdateTaskPositionMutation()

const dragTasks = ref<TaskResponse[] | null>(null)
const tasks = computed({
	get: () => dragTasks.value ?? allTasks.value.filter(task => shouldShowTaskInListView(task, allTasks.value)),
	set: value => { dragTasks.value = value },
})
watch([projectId, () => props.viewId], () => { dragTasks.value = null })

const isPositionSorting = computed(() => 'position' in sortByParam.value)

const canWrite = computed(() => {
	return typeof project.value?.max_permission === 'number' &&
		project.value.max_permission > Permissions.READ &&
		project.value.id > 0
})

const isPseudoProject = computed(() => isSavedFilterProject(project.value) || project.value?.id === -1)

onMounted(async () => {
	await nextTick()
	ctaVisible.value = true
})

const canDragTasks = computed(() => canWrite.value || isSavedFilterProject(project.value))


const addTaskRef = ref<typeof AddTask | null>(null)

function focusNewTaskInput() {
	addTaskRef.value?.focusTaskInput()
}

// The newest accepted quest opens on the parchment.
function handleTasksAdded(created: ITask[]) {
	baseStore.setHasTasks(true)
	const newest = created[created.length - 1]
	if (newest) {
		selectedTaskId.value = newest.id
	}
}

const {t} = useI18n({useScope: 'global'})
const router = useRouter()
const titleId = useId()

// The frame is drawn at a fixed 684x442 art pixels and scaled as a whole to fit the
// space beside the sidebar. Below STACK_BELOW the two pages stack as separate frames.
const FRAME_WIDTH = 684
const FRAME_HEIGHT = 442
const STACK_BELOW = 700
const MAX_SCALE = 1.4

// Measured on an empty ruler: its size never depends on the frame it sizes.
const ruler = ref<HTMLElement | null>(null)
const {width: stageWidth} = useElementSize(ruler)
const {top: stageTop} = useElementBounding(ruler)
const {y: scrollY} = useWindowScroll()
const {width: windowWidth, height: windowHeight} = useWindowSize()

// Before the ruler is measured the window width stands in for it, so a phone starts stacked
// instead of rendering the two pane frame once and reflowing.
const stacked = computed(() => (stageWidth.value || windowWidth.value) < STACK_BELOW)
const scale = computed(() => {
	if (stageWidth.value === 0) {
		return 1.25
	}
	const availableHeight = windowHeight.value - (stageTop.value + scrollY.value) - 16
	return Math.max(1, Math.min(stageWidth.value / FRAME_WIDTH, availableHeight / FRAME_HEIGHT, MAX_SCALE))
})

// The game's quest log groups quests under the zone they belong to. A zone's own log has
// one header; a saved filter, the tracked list and a zone shown with its subzones have one
// per zone, in the order their first quest appears.
const projectList = useProjects()
const zones = computed(() => {
	const byZone = new Map<number, TaskResponse[]>()
	for (const task of tasks.value) {
		const zoneId = task.project_id ?? 0
		byZone.set(zoneId, [...(byZone.get(zoneId) ?? []), task])
	}
	if (byZone.size === 0 && project.value) {
		byZone.set(project.value.id, [])
	}

	let offset = 0
	return [...byZone].map(([id, zoneTasks]) => {
		const zone = {
			id,
			title: (id === project.value?.id ? project.value.title : projectList.projects[id]?.title) ?? '',
			tasks: zoneTasks,
			// Index of the zone's first quest among all lines, for keyboard navigation.
			offset,
		}
		offset += zoneTasks.length
		return zone
	})
})
// The lines in the order they are drawn, zone by zone.
const orderedTasks = computed(() => zones.value.flatMap(zone => zone.tasks))

const collapsedZones = ref(new Set<number>())
function toggleZone(zoneId: number) {
	if (!collapsedZones.value.delete(zoneId)) {
		collapsedZones.value.add(zoneId)
	}
}

// A drag reorders the quests of one zone; the other zones keep their order.
function reorderZone(zoneId: number, reordered: TaskResponse[]) {
	tasks.value = zones.value.flatMap(zone => zone.id === zoneId ? reordered : zone.tasks)
}
const openQuestCount = computed(() => allTasks.value.filter(task => !task.done).length)

// The quest shown on the parchment: the clicked one, else the first in the list.
const selectedTaskId = ref<number | undefined>()
const selectedTask = computed(() => allTasks.value.find(task => task.id === selectedTaskId.value) ?? orderedTasks.value[0] ?? null)
// A saved filter or the tracked list mixes zones, so there a quest's own zone decides whether it can be abandoned or tracked.
const canEditSelected = computed(() => {
	const task = selectedTask.value
	if (task === null) {
		return false
	}
	if (!isPseudoProject.value) {
		return canWrite.value
	}
	return (projectList.projects[task.project_id]?.max_permission ?? Permissions.READ) > Permissions.READ
})
watch([projectId, () => props.viewId], () => { selectedTaskId.value = undefined })

const listPage = ref<HTMLElement | null>(null)
const detailPage = ref<HTMLElement | null>(null)
const detailScroll = ref<InstanceType<typeof WowScrollArea> | null>(null)

// A right click selects with `reveal: false`: the quest menu opens over the row and plays its own
// sound, so the stacked layout must not scroll the row away to show the parchment.
function selectQuest(task: ITask, {reveal}: {reveal: boolean} = {reveal: true}) {
	selectedTaskId.value = task.id
	detailScroll.value?.scrollToTop()
	if (!reveal) {
		return
	}
	playSound('click')
	if (stacked.value) {
		void nextTick(() => detailPage.value?.scrollIntoView({block: 'start', behavior: 'smooth'}))
	}
}

function openSelected() {
	if (selectedTask.value) {
		void router.push({name: 'task.detail', params: {id: selectedTask.value.id}})
	}
}

const abandoning = ref<ITask | null>(null)

const updateTask = useUpdateTaskMutation(true)
const favoriteTask = useFavoriteTaskMutation()

async function toggleTracked() {
	const task = selectedTask.value
	if (task) {
		playSound('quest-update')
		await favoriteTask.mutateAsync({...task, id: task.id!})
	}
}

// The turn-in button under the parchment. `notify` is off when the toast's undo calls back.
async function setSelectedDone(task: ITask, done: boolean, notify = true) {
	if (notify) {
		playSound(done ? 'quest-complete' : 'quest-update')
	}
	const updated = await updateTask.mutateAsync({...task, id: task.id!, done})
	updateTasks()
	if (notify) {
		success({message: updated.done ? t('task.doneSuccess') : t('task.undoneSuccess')}, [{
			title: t('task.undo'),
			callback: () => void setSelectedDone(updated, !done, false),
		}])
	}
}

function toggleSelectedDone() {
	const task = selectedTask.value
	if (task) {
		void setSelectedDone(task, !task.done)
	}
}

function updateTasks() {
	if (projectId.value < 0) void loadTasks()
}

// Sortable reads the pressed row's index on pointerdown, but @start only fires once the drag begins
// (400 ms later on touch). A reload landing in between shifts the rows under that stale index, so the
// list freezes on the press. Sortable calls `filter` on every press it handles, with the pressed row,
// or null for a press beside the rows, which can never start a drag and so must not freeze the list.
function freezeOnPress(_event: Event, row: HTMLElement | null) {
	if (row) {
		dragTasks.value = [...tasks.value]
	}
	return false
}

// A press that never became a drag. A drag unfreezes once its position is saved.
function releasePress() {
	if (!drag.value) {
		dragTasks.value = null
	}
}

function handleDragStart(e: { item: HTMLElement }) {
	drag.value = true
	const taskId = parseInt(e.item.dataset.taskId ?? '', 10)
	const task = tasks.value.find(t => t.id === taskId)

	if (task) {
		setDraggedTask(task)
	}
}

async function saveTaskPosition(e: { originalEvent?: MouseEvent, to: HTMLElement, from: HTMLElement, item: HTMLElement, newIndex: number }) {
	drag.value = false
	try {

		// Check if dropped on a sidebar project
		const {moved} = await handleTaskDropToProject(e, (task) => {
			// The target project may still be in this list, so let the reload decide.
			if (includeSubprojects.value) {
				return
			}

			tasks.value = tasks.value.filter(t => t.id !== task.id)
		})

		if (moved) {
			if (includeSubprojects.value) {
				await loadTasks()
			}
			return
		}

		// If dropped outside this list
		if (e.to !== e.from) {
			return
		}

		// e.newIndex is a DOM index: it counts elements still leaving the transition group, so it can
		// point past the last task. The list is already reordered here, so resolve the task by its id.
		const movedTaskId = parseInt(e.item.dataset.taskId ?? '', 10)
		const newIndex = tasks.value.findIndex(t => t.id === movedTaskId)

		if (newIndex === -1) {
			return
		}

		// Neighbours in another zone say nothing about where the quest sits in its own.
		const movedTask = tasks.value[newIndex]
		const sameZone = (task?: TaskResponse) => task && task.project_id === movedTask?.project_id ? task : null
		const taskBefore = sameZone(tasks.value[newIndex - 1])
		const taskAfter = sameZone(tasks.value[newIndex + 1])

		const position = calculateItemPosition(
			taskBefore !== null ? taskBefore.position : null,
			taskAfter !== null ? taskAfter.position : null,
		)

		await positionMutation.mutateAsync({
			position,
			project_view_id: props.viewId,
			taskId: movedTaskId,
		})
	} catch { /* Mutation reports the error. */ } finally {
		dragTasks.value = null
	}
}

const taskRefs = ref<(InstanceType<typeof SingleTaskInProject> | null)[]>([])
const focusedIndex = ref(-1)

function setTaskRef(el: InstanceType<typeof SingleTaskInProject> | null, index: number) {
	if (el === null) {
		delete taskRefs.value[index]
	} else {
		taskRefs.value[index] = el
	}
}

function focusTask(index: number) {
	if (index < 0 || index >= tasks.value.length) {
		return
	}

	const taskRef = taskRefs.value[index]

	focusedIndex.value = index
	taskRef?.focus()
}

function handleListNavigation(e: KeyboardEvent) {
	if (e.target instanceof HTMLElement && (e.target.closest('input, textarea, select, [contenteditable="true"]'))) {
		return
	}

	const shortcut = eventToShortcutString(e)
	if (shortcut === 'KeyJ') {
		e.preventDefault()
		focusTask(Math.min(focusedIndex.value + 1, tasks.value.length - 1))
		return
	}

	if (shortcut === 'KeyK') {
		e.preventDefault()
		if (focusedIndex.value === -1) {
			focusTask(tasks.value.length - 1)
			return
		}

		if (focusedIndex.value === 0) {
			addTaskRef.value?.focusTaskInput()
			focusedIndex.value = -1
			return
		}

		focusTask(Math.max(focusedIndex.value - 1, 0))
		return
	}

	if (shortcut === 'Enter') {
		// Links and buttons activate natively on Enter; leave them alone
		if (e.target instanceof HTMLElement && e.target.closest('a, button, [role="button"]')) {
			return
		}

		// Only act when a row was focused via J/K roving navigation
		if (focusedIndex.value < 0) {
			return
		}

		e.preventDefault()
		taskRefs.value[focusedIndex.value]?.click(e)
	}
}

onMounted(() => {
	document.addEventListener('keydown', handleListNavigation)
})

onBeforeUnmount(() => {
	document.removeEventListener('keydown', handleListNavigation)
})
</script>

<style lang="scss" scoped>
// Positions are art pixels measured on the stitched frames: the two-page book is
// questlog-list.png (347 wide) beside questlog-detail.png (337 wide), 442 tall.
// Stacked, each page is its own 354x442 frame (panel.png, parchment.png) cut into nine slices.
// Sort and Filters, the small buttons at the end of the band above the quest list.
.filter-container {
	order: 3;
	display: flex;
	align-items: center;
	gap: wow-px(4);
	margin-inline-start: auto;

	:deep(.button) {
		min-block-size: wow-px(22);
		min-inline-size: 0;
		padding-inline: wow-px(10);
		font-size: calc(var(--wow-font-size) * .9);
	}

	:deep(.popup) {
		max-inline-size: 300px;
	}
}

.quest-log-stage {
	// Room for the tabs that hang below the frame.
	padding-block-end: 3.5rem;
}

// The view tabs hang from the bottom edge of the book, like the character frame's.
.quest-log__tabs {
	position: absolute;
	inset-block-start: calc(100% - #{wow-px(7)});
	// stylelint-disable-next-line csstools/use-logical -- the frame art is not mirrored
	left: wow-px(16);
	inline-size: calc(100% - #{wow-px(32)});
}

.quest-log-ruler {
	block-size: 0;
}

.quest-log {
	--wow-font-size: #{wow-px(11)};
	--wow-button-height: #{wow-px(22)};

	position: relative;
	inline-size: wow-px(684);
	block-size: wow-px(442);
	margin-inline: auto;
	font-family: $wow-font;
	font-size: wow-px(12);
	line-height: 1.25;
	text-align: start;
}

.quest-log__page {
	position: absolute;
	inset-block: 0;
	isolation: isolate;

	&::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		background: center / 100% 100% no-repeat;
	}
}

// stylelint-disable csstools/use-logical -- the frame art is not mirrored for right-to-left pages
.quest-log__list-page {
	left: 0;
	inline-size: wow-px(347);
	z-index: 1;

	&::before {
		background-image: url('#{$wow-textures}/frames/questlog-list.png');
	}
}

.quest-log__detail-page {
	left: wow-px(347);
	inline-size: wow-px(337);

	&::before {
		background-image: url('#{$wow-textures}/frames/questlog-detail.png');
	}

	.quest-log__portrait,
	.quest-log__title {
		display: none;
	}
}

.quest-log__portrait {
	position: absolute;
	z-index: -2;
	inset-block-start: wow-px(5);
	left: wow-px(7);
	inline-size: wow-px(60);
	block-size: wow-px(60);
	border-radius: 50%;
	object-fit: cover;
}

.quest-log__title {
	@include wow-text-gold;
	position: absolute;
	inset-block-start: wow-px(14);
	left: wow-px(72);
	inline-size: wow-px(580);
	margin: 0;
	font-family: $wow-font;
	font-size: wow-px(12);
	font-weight: 400;
	line-height: wow-px(19);
	text-align: center;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.quest-log__close {
	position: absolute;
	inset-block-start: wow-px(13);
	left: wow-px(657);
	inline-size: wow-px(21);
	block-size: wow-px(20);
	padding: 0;
	border: 0;
	cursor: pointer;
	background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/ui/close-down.png');
	}
}

.quest-log__band {
	position: absolute;
	inset-block-start: wow-px(37);
	left: wow-px(74);
	inline-size: wow-px(578);
	block-size: wow-px(34);
	display: flex;
	align-items: center;
	gap: wow-px(10);
}

// The small bordered counter above the list ("Quests: 12").
.quest-log__count {
	@include wow-tooltip;
	flex: 0 0 auto;
	margin: 0;
	padding: wow-px(1) wow-px(8);
	color: var(--wow-gold);
	text-shadow: 1px 1px 0 #000000;
	white-space: nowrap;

	span {
		color: var(--wow-white);
	}
}

.quest-log__add {
	flex: 1 1 auto;
	min-inline-size: 0;
}

.quest-log__quests {
	--bar-width: #{wow-px(17)};
	--knob-size: #{wow-px(16)};
	--bar-gap: #{wow-px(6)};

	position: absolute;
	inset-block-start: wow-px(75);
	left: wow-px(20);
	inline-size: wow-px(323);
	block-size: wow-px(333);
}

.quest-log__text {
	--bar-width: #{wow-px(17)};
	--knob-size: #{wow-px(16)};
	--bar-gap: #{wow-px(8)};

	position: absolute;
	inset-block-start: wow-px(78);
	left: wow-px(3);
	inline-size: wow-px(325);
	block-size: wow-px(326);

	:deep(.wow-scroll__viewport) {
		padding: wow-px(6) wow-px(8) wow-px(8) wow-px(10);
	}
}

.quest-log__nothing {
	color: var(--wow-ink);
	text-align: center;
}

// Indented like a quest row under its zone header.
.quest-log__empty {
	padding: .15em .2em .15em 1.6em;
	color: var(--wow-gray);
	text-shadow: 1px 1px 0 #000000;
}

.quest-log__actions {
	position: absolute;
	inset-block-start: wow-px(411);
	left: wow-px(19);
	display: flex;
	gap: wow-px(2);

	&.is-detail {
		left: wow-px(248);
	}
}

.quest-log__action {
	flex: 0 0 auto;
	inline-size: wow-px(95);
	min-block-size: wow-px(22);
	padding-inline: wow-px(4);
	white-space: nowrap;

	&.is-abandon {
		inline-size: wow-px(107);
	}

	&.is-complete {
		inline-size: wow-px(78);
	}
}
// stylelint-enable csstools/use-logical

// The zone header of the list: a plus/minus button and the zone name in grey.
.quest-log__zone {
	display: flex;
	align-items: center;
	gap: .35em;
	inline-size: 100%;
	padding: .15em .2em;
	border: 0;
	background: none;
	font: inherit;
	color: var(--wow-header);
	text-shadow: 1px 1px 0 #000000;
	text-align: start;
	cursor: pointer;

	&:hover {
		color: var(--wow-white);
	}
}

.quest-log__zone-toggle {
	flex: 0 0 auto;
	inline-size: 1.2em;
	block-size: 1.2em;
	background: url('#{$wow-textures}/buttons/ui-minusbutton-up.png') center / 100% 100% no-repeat;

	&.is-collapsed {
		background-image: url('#{$wow-textures}/buttons/ui-plusbutton-up.png');
	}
}

.tasks {
	margin: 0;
	padding: 0 0 0 1em;
	list-style: none;
}

.task-ghost {
	background: rgba(255, 255, 255, .08);
	outline: 1px dashed var(--wow-metal);

	* {
		opacity: 0;
	}
}

:deep(.tasks:not(.dragging-disabled) .single-task) {
	-webkit-touch-callout: none;
	user-select: none;
	touch-action: manipulation;

	&:active {
		cursor: grabbing;
	}
}

// Narrow screens: the list page and the parchment page stack as two flexible frames.
.quest-log.is-stacked {
	--wow-font-size: 13px;
	--wow-button-height: #{wow-px(24)};

	display: grid;
	gap: 1rem;
	inline-size: 100%;
	max-inline-size: 32rem;
	block-size: auto;
	font-size: 14px;

	// Stacked, the tabs hang from the list page; the parchment page follows below them.
	.quest-log__tabs {
		position: relative;
		inset: auto;
		inline-size: auto;
		margin-block-start: calc(-1rem - #{wow-px(9)});
		padding-inline-start: wow-px(14);
	}

	.quest-log__page {
		position: relative;
		inset: auto;
		inline-size: auto;
		display: grid;
		grid-template-rows: wow-px(20) auto 1fr auto;
		grid-template-columns: minmax(0, 1fr);
		padding-block: wow-px(13) wow-px(8);
		scroll-margin-block-start: 5rem;

		&::before {
			background: none;
			border-style: solid;
			border-color: transparent;
		}
	}

	.quest-log__list-page::before {
		border-width: wow-px(74) wow-px(32) wow-px(32) wow-px(70);
		border-image: url('#{$wow-textures}/frames/panel.png') 74 32 32 70 fill stretch;
	}

	.quest-log__detail-page::before {
		border-width: wow-px(76) wow-px(46) wow-px(44) wow-px(70);
		border-image: url('#{$wow-textures}/frames/parchment.png') 76 46 44 70 fill stretch;
	}

	.quest-log__detail-page {
		.quest-log__portrait,
		.quest-log__title {
			display: block;
		}
	}

	.quest-log__title,
	.quest-log__band,
	.quest-log__quests,
	.quest-log__text,
	.quest-log__actions {
		position: static;
		inline-size: auto;
		block-size: auto;
	}

	.quest-log__title {
		grid-row: 1;
		margin-inline: wow-px(72) wow-px(34);
		font-size: 14px;
		line-height: wow-px(20);
	}

	.quest-log__close {
		inset-block-start: wow-px(12);
		inset-inline: auto wow-px(6);
		inline-size: wow-px(22);
		block-size: wow-px(21);
	}

	.quest-log__band {
		grid-row: 2;
		flex-wrap: wrap;
		gap: wow-px(4) wow-px(8);
		min-block-size: wow-px(37);
		margin-inline: wow-px(76) wow-px(12);
	}

	.quest-log__add {
		order: 4;
		flex: 1 1 100%;
		margin-inline-start: wow-px(-56);
		padding-block-end: wow-px(4);
	}

	.quest-log__quests,
	.quest-log__text {
		grid-row: 3;
		min-block-size: wow-px(180);
		max-block-size: 60dvh;
		margin: wow-px(6) wow-px(9) wow-px(4) wow-px(20);
	}

	.quest-log__detail-page .quest-log__band {
		min-block-size: wow-px(37);
	}

	.quest-log__text {
		grid-row: 3;
		margin-block-start: wow-px(43);
	}

	.quest-log__actions {
		grid-row: 4;
		margin: wow-px(4) wow-px(16) 0;
		min-block-size: wow-px(25);
		align-items: center;

		&.is-detail {
			justify-content: flex-end;
		}
	}

	.quest-log__action {
		flex: 1 1 0;
		inline-size: auto;
		min-inline-size: 0;

		&.is-complete {
			flex: 0 1 auto;
			min-inline-size: wow-px(100);
		}
	}
}

@at-root .no-wow-assets .quest-log__page::before {
	border: 2px solid var(--wow-metal);
	background: var(--wow-surface);
}
</style>
