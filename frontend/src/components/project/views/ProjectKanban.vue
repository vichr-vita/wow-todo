<template>
	<ProjectWrapper
		class="project-kanban"
		:is-loading-project="isLoadingProject"
		:project-id="projectId"
		:view-id
	>
		<template #default>
			<QuestLogFrame
				class="quest-board"
				:title="$t('project.kanban.frameTitle')"
			>
				<template
					v-if="!isSavedFilterProject(project)"
					#controls
				>
					<FilterPopup
						v-model="params"
						:view
						@update:modelValue="updateFilters"
					/>
				</template>
				<div class="kanban-view">
					<div
						:class="{ 'is-loading': showInitialLoading, 'is-dragging': drag || dragBucket }"
						class="kanban kanban-bucket-container loader-container"
					>
						<BucketDraggable
							v-bind="DRAG_OPTIONS"
							:model-value="buckets"
							group="buckets"
							:disabled="!canWrite || newTaskInputFocused"
							tag="ul"
							:item-key="({id}: BucketResponse) => `bucket${id}`"
							:component-data="bucketDraggableComponentData"
							@update:modelValue="updateBuckets"
							@end="updateBucketPosition"
							@start="handleBucketDragStart"
						>
							<template #item="{element: bucket, index: bucketIndex }">
								<li
									class="bucket"
									:class="{'is-collapsed': isCollapsed(bucket)}"
									:data-bucket-id="bucket.id"
								>
									<div
										class="bucket-header"
										@click="() => unCollapseBucket(bucket)"
										@dragenter="() => expandWhileDragging(bucket)"
										@contextmenu="openBucketMenu(bucket.id, $event)"
									>
										<div class="bucket-plate">
											<button
												type="button"
												class="collapse-toggle"
												:class="{'is-collapsed': isCollapsed(bucket)}"
												:aria-expanded="!isCollapsed(bucket)"
												:aria-label="$t(isCollapsed(bucket) ? 'project.kanban.expand' : 'project.kanban.collapse')"
												:data-sound="isCollapsed(bucket) ? 'window-open' : 'window-close'"
												@click.stop="() => isCollapsed(bucket) ? unCollapseBucket(bucket) : collapseBucket(bucket)"
											/>
											<span
												v-if="bucket.id !== 0 && view.done_bucket_id === bucket.id"
												v-tooltip="$t('project.kanban.doneBucketHint')"
												class="done-check"
												role="img"
												:aria-label="$t('project.kanban.doneBucket')"
												@click.stop="() => collapseBucket(bucket)"
											/>
											<h2
												class="title input"
												:contenteditable="(bucketTitleEditable && canWrite && !collapsedBuckets[bucket.id]) ? true : undefined"
												:spellcheck="false"
												@keydown.enter.prevent.stop="!$event.isComposing && ($event.target as HTMLElement).blur()"
												@keydown.esc.prevent.stop="!$event.isComposing && ($event.target as HTMLElement).blur()"
												@blur="saveBucketTitle(bucket.id, ($event.target as HTMLElement).textContent as string)"
												@click="focusBucketTitle"
											>
												{{ bucket.title }}
											</h2>
											<span
												v-if="isCollapsed(bucket)"
												class="collapsed-count"
											>({{ bucket.count }})</span>
										</div>
										<span
											v-if="bucket.limit > 0 || alwaysShowBucketTaskCount"
											v-tooltip="isBucketFull(bucket) ? $t('project.kanban.bucketLimitReached') : ''"
											:class="{'is-max': isBucketFull(bucket)}"
											class="limit"
										>
											{{ $t('project.kanban.questCount') }}
											<span class="limit-value">{{ bucket.limit > 0 ? `${bucket.count}/${bucket.limit}` : bucket.count }}</span>
											<span
												v-if="isBucketFull(bucket)"
												class="is-sr-only"
											>{{ $t('project.kanban.bucketLimitReachedShort') }}</span>
										</span>
										<Dropdown
											v-if="canWrite && !collapsedBuckets[bucket.id]"
											:ref="el => setBucketMenu(bucket.id, el)"
											class="is-right options"
											:title="bucket.title"
											@close="() => showSetLimitInput = false"
										>
											<template #trigger="{toggleOpen, open}">
												<BaseButton
													class="dropdown-trigger bucket-menu-button"
													:aria-label="$t('project.kanban.bucketOptions')"
													:aria-expanded="open"
													@click="toggleOpen"
												/>
											</template>
											<div
												v-if="showSetLimitInput"
												class="field has-addons"
											>
												<div class="control">
													<input
														ref="bucketLimitInputRef"
														v-focus.always
														:value="bucket.limit"
														class="input"
														type="number"
														min="0"
														@keyup.esc="() => showSetLimitInput = false"
														@keyup.enter="() => {setBucketLimit(bucket.id, true); showSetLimitInput = false}"
														@input="setBucketLimit(bucket.id)"
													>
												</div>
												<div class="control">
													<XButton
														v-cy="'setBucketLimit'"
														:aria-label="$t('misc.save')"
														:disabled="bucket.limit < 0"
														:icon="['far', 'save']"
														:shadow="false"
														@click="() => {setBucketLimit(bucket.id, true); showSetLimitInput = false}"
													/>
												</div>
											</div>
											<DropdownItem
												v-else
												@click.stop="showSetLimitInput = true"
											>
												{{
													$t('project.kanban.limit', {limit: bucket.limit > 0 ? bucket.limit : $t('misc.notSet')})
												}}
											</DropdownItem>
											<DropdownItem
												v-tooltip="$t('project.kanban.doneBucketHintExtended')"
												:icon-class="{'has-text-success': bucket.id === view.done_bucket_id}"
												icon="check-double"
												@click.stop="toggleDoneBucket(bucket)"
											>
												{{ $t('project.kanban.doneBucket') }}
											</DropdownItem>
											<DropdownItem
												v-tooltip="$t('project.kanban.defaultBucketHint')"
												:icon-class="{'has-text-primary': bucket.id === view.default_bucket_id}"
												icon="th"
												@click.stop="toggleDefaultBucket(bucket)"
											>
												{{ $t('project.kanban.defaultBucket') }}
											</DropdownItem>
											<DropdownItem
												icon="angles-up"
												@click.stop="() => collapseBucket(bucket)"
											>
												{{ $t('project.kanban.collapse') }}
											</DropdownItem>
											<DropdownItem
												v-tooltip="buckets.length <= 1 ? $t('project.kanban.deleteLast') : ''"
												class="has-text-danger"
												:class="{'is-disabled': buckets.length <= 1}"
												icon-class="has-text-danger"
												icon="trash-alt"
												@click.stop="() => deleteBucketModal(bucket.id)"
											>
												{{ $t('misc.delete') }}
											</DropdownItem>
										</Dropdown>
									</div>

									<TaskDraggable
										v-bind="DRAG_OPTIONS"
										:handle="taskDragHandle"
										:delay="isTouchDevice ? 300 : 1000"
										:force-fallback="isTouchDevice"
										:scroll="!isTouchDevice"
										:model-value="bucket.tasks"
										:group="{name: 'tasks', put: shouldAcceptDrop(bucket) && !dragBucket}"
										:disabled="!canWrite"
										:data-bucket-index="bucketIndex"
										tag="ul"
										:item-key="(task: TaskResponse) => `bucket${bucket.id}-task${task.id}`"
										:component-data="getTaskDraggableTaskComponentData(bucket)"
										@update:modelValue="(tasks) => updateTasks(bucket.id, tasks)"
										@choose="handleTaskChoose"
										@unchoose="touchDragAutoScroll.stop()"
										@start="handleTaskDragStart"
										@end="updateTaskPosition"
									>
										<template #footer>
											<li
												v-if="canAcceptInto(bucket, bucketIndex)"
												class="bucket-footer"
											>
												<div
													v-if="showNewTaskInput === bucket.id"
													class="field"
												>
													<div
														class="control"
														:class="{'is-loading': showTaskLoading}"
													>
														<input
															v-model="newTaskText"
															v-focus.always
															class="input"
															:disabled="initialLoading || taskLoading || undefined"
															:placeholder="$t('project.kanban.addTaskPlaceholder')"
															type="text"
															@focusout="toggleShowNewTaskInput(bucket.id)"
															@focusin="() => newTaskInputFocused = true"
															@keyup.enter="addTaskToBucket(bucket.id)"
															@keyup.esc="toggleShowNewTaskInput(bucket.id)"
														>
													</div>
													<p
														v-if="newTaskError[bucket.id] && newTaskText === ''"
														class="help is-danger"
													>
														{{ $t('project.create.addTitleRequired') }}
													</p>
												</div>
												<XButton
													v-else
													v-tooltip="isBucketFull(bucket) ? $t('project.kanban.bucketLimitReached') : ''"
													class="add-task-button"
													:shadow="false"
													icon="plus"
													variant="secondary"
													:disabled="isBucketFull(bucket)"
													@click="toggleShowNewTaskInput(bucket.id)"
												>
													{{
														bucket.tasks.length === 0 ? $t('project.kanban.addTask') : $t('project.kanban.addAnotherTask')
													}}
												</XButton>
											</li>
										</template>

										<template #item="{element: task}">
											<li
												class="task-item"
												:data-task-id="task.id"
												@contextmenu="openCardMenu(task, bucket.id, $event)"
											>
												<span
													v-if="canWrite && isTouchDevice"
													class="handle"
													@click="openTask(task)"
												/>
												<KanbanCard
													class="kanban-card"
													:task="task"
													:project-id="projectId"
													@taskCompletedRecurring="handleRecurringTaskCompletion"
												/>
											</li>
										</template>
									</TaskDraggable>
								</li>
							</template>
						</BucketDraggable>

						<div
							v-if="canWrite && !initialLoading && buckets.length > 0"
							class="bucket new-bucket"
						>
							<input
								v-if="showNewBucketInput"
								v-model="newBucketTitle"
								v-focus.always
								:class="{'is-loading': showInitialLoading}"
								:disabled="showInitialLoading || undefined"
								class="input"
								:placeholder="$t('project.kanban.addBucketPlaceholder')"
								type="text"
								@blur="() => showNewBucketInput = false"
								@keyup.enter="createNewBucket"
								@keyup.esc="($event.target as HTMLInputElement).blur()"
							>
							<XButton
								v-else
								:shadow="false"
								class="is-transparent is-fullwidth has-text-centered"
								variant="secondary"
								icon="plus"
								@click="() => showNewBucketInput = true"
							>
								{{ $t('project.kanban.addBucket') }}
							</XButton>
						</div>
					</div>

					<Modal
						:enabled="showBucketDeleteModal"
						@close="showBucketDeleteModal = false"
						@submit="deleteBucket()"
					>
						<template #header>
							<span>{{ $t('project.kanban.deleteHeaderBucket') }}</span>
						</template>

						<template #text>
							<p>
								{{ $t('project.kanban.deleteBucketText1') }}<br>
								{{ $t('project.kanban.deleteBucketText2') }}
							</p>
						</template>
					</Modal>
				</div>
			</QuestLogFrame>
		</template>
	</ProjectWrapper>
</template>

<script setup lang="ts">
import {useKanban} from '@/composables/useKanban'
import {bucketHasMore, kanbanKeys, nextBucketPage, type BucketResponse} from '@/client/queries/kanban'
import {removeTaskFromBoard} from '@/client/queries/taskCache'
import {useUpdateTaskPositionMutation, useMoveTaskMutation} from '@/client/queries/taskMutations'
import {
	useCreateBucketMutation,
	useDeleteBucketMutation,
	useUpdateBucketMutation,
	useLoadBucketPageMutation,
} from '@/client/queries/kanbanMutations'
import {computed, nextTick, ref, watch, toRef} from 'vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import {useQuery, useQueryClient} from '@tanstack/vue-query'
import {useRouter} from 'vue-router'
import {useRouteQuery} from '@vueuse/router'
import {useI18n} from 'vue-i18n'
import {success} from '@/message'
import {draggableFor} from '@/components/base/Draggable'
import type {SortableEvent} from 'sortablejs'

import {PERMISSIONS as Permissions} from '@/constants/permissions'

import {useQuickAddTask} from '@/composables/useQuickAddTask'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {useQuestDraft} from '@/composables/useQuestDraft'
import {useTaskDragState} from '@/composables/useTaskDragState'
import {useTouchDragAutoScroll} from '@/composables/useTouchDragAutoScroll'
import {useAuthStore} from '@/stores/auth'

import ProjectWrapper from '@/components/project/ProjectWrapper.vue'
import FilterPopup from '@/components/project/partials/FilterPopup.vue'
import KanbanCard from '@/components/tasks/partials/KanbanCard.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'

import {
	type CollapsedBuckets,
	getCollapsedBucketState,
	saveCollapsedBucketState,
} from '@/helpers/saveCollapsedBucketState'
import {calculateItemPosition} from '@/helpers/calculateItemPosition'

import {getSavedFilterIdFromProjectId, isSavedFilterProject} from '@/client/queries/projects'
import {savedFilterQuery} from '@/client/queries/savedFilters'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {useTaskDragToProject} from '@/composables/useTaskDragToProject'
import {playSound} from '@/helpers/wowSound'
import {contextMenuPoint} from '@/helpers/contextMenu'
import {openQuestMenu} from '@/composables/useQuestMenu'
import type {TaskFilterParams, TaskResponse} from '@/client/queries/tasks'
import type {ProjectView} from '@/client/generated'
import {createProjectViewUpdate, useUpdateProjectViewMutation} from '@/client/queries/projectViews'

const props = defineProps<{
	isLoadingProject: boolean,
	projectId: number,
	viewId: number,
	view: ProjectView,
}>()
const BucketDraggable = draggableFor<BucketResponse>()
const TaskDraggable = draggableFor<TaskResponse>()

const projectId = toRef(props, 'projectId')

const DRAG_OPTIONS = {
	// sortable options
	animation: 150,
	ghostClass: 'ghost',
	dragClass: 'task-dragging',
	delayOnTouchOnly: true,
	delay: 1000,
	// With native drag sortable leaves the board to the browser's auto-scroll: Chrome's edge zone is ~20px, Firefox has none.
	// Touch drags use forceFallback and useTouchDragAutoScroll instead (set per list).
	forceAutoScrollFallback: true,
	scrollSensitivity: 100,
} as const

const MIN_SCROLL_HEIGHT_PERCENT = 0.25

const {t} = useI18n({useScope: 'global'})
const isCurrentProject = ({projectId: id}: {projectId: number}) => projectId.value === id
const updateDefaultBucket = useUpdateProjectViewMutation(t('project.kanban.defaultBucketSavedSuccess'), isCurrentProject)
const updateDoneBucket = useUpdateProjectViewMutation(t('project.kanban.doneBucketSavedSuccess'), isCurrentProject)

const {createNewTask, isLoading: quickAddLoading} = useQuickAddTask()
const {setDraggedTask} = useTaskDragState()
const authStore = useAuthStore()

const alwaysShowBucketTaskCount = computed(() => authStore.settings.frontend_settings.always_show_bucket_task_count)
const {handleTaskDropToProject} = useTaskDragToProject()
const positionMutation = useUpdateTaskPositionMutation()
const moveMutation = useMoveTaskMutation()

const savedFilter = useQuery(computed(() => savedFilterQuery(getSavedFilterIdFromProjectId(projectId.value)))).data

const taskContainerRefs = ref<{ [id: number]: HTMLElement }>({})
const bucketLimitInputRef = ref<HTMLInputElement | null>(null)

const drag = ref(false)
const dragBucket = ref(false)
const sourceBucket = ref(0)

const showBucketDeleteModal = ref(false)
const bucketToDelete = ref(0)
const bucketTitleEditable = ref(false)

const newTaskText = useQuestDraft()
const showNewTaskInput = ref<number | null>(null)

const newBucketTitle = ref('')
const showNewBucketInput = ref(false)
const newTaskError = ref<{ [id: number]: boolean }>({})
const newTaskInputFocused = ref(false)

const showSetLimitInput = ref(false)
const collapsedBuckets = ref<CollapsedBuckets>({})
const dragExpandedBuckets = ref(new Set<number>())

// URL-synchronized filter parameters
const filter = useRouteQuery('filter')
const s = useRouteQuery('s')

const params = ref<TaskFilterParams>({
	sort_by: [],
	order_by: [],
	filter: '',
	filter_include_nulls: false,
	q: '',
})

watch([filter, s], ([filterValue, sValue]) => {
	params.value.filter = String(filterValue ?? '')
	params.value.q = String(sValue ?? '')
}, { immediate: true })

function updateFilters(newParams: TaskFilterParams) {
	// Update all params
	params.value = { ...newParams }
	
	// Sync only filter and s to URL
	filter.value = newParams.filter || undefined
	s.value = newParams.q || undefined
}

const getTaskDraggableTaskComponentData = computed(() => (bucket: BucketResponse) => {
	return {
		ref: (el: HTMLElement) => setTaskContainerRef(bucket.id, el),
		onScroll: (event: Event) => handleTaskContainerScroll(bucket.id, event.target as HTMLElement),
		type: 'transition-group',
		name: !drag.value ? 'move-card' : null,
		class: [
			'tasks',
			{'dragging-disabled': !canWrite.value},
		],
	}
})

const bucketDraggableComponentData = computed(() => ({
	type: 'transition-group',
	name: !dragBucket.value ? 'move-bucket' : null,
	class: [
		'kanban-bucket-container',
		{'dragging-disabled': !canWrite.value},
	],
}))
const {currentProject: project} = useCurrentProject()
const canWrite = computed(() =>
	typeof project.value?.max_permission === 'number' &&
	project.value.max_permission > Permissions.READ &&
	props.view.bucket_configuration_mode === 'manual',
)
const canCreateTasks = computed(() => canWrite.value && projectId.value > 0)

// Where "Accept a quest" is offered: always in the first stage, where quests start. An empty board
// offers it there only, and a quest is never accepted straight into the Complete stage.
function canAcceptInto(bucket: BucketResponse, index: number) {
	if (!canCreateTasks.value) return false
	if (index === 0) return true
	return bucket.id !== props.view.done_bucket_id && buckets.value.some(item => item.tasks.length > 0)
}

const isTouchDevice = ref(false)
if (typeof window !== 'undefined') {
	isTouchDevice.value = !window.matchMedia('(hover: hover) and (pointer: fine)').matches
}
const taskDragHandle = computed(() => isTouchDevice.value ? '.handle' : undefined)

const router = useRouter()

// The touch handle on a card's item slot opens the quest like a tap on the card.
function openTask(task: TaskResponse) {
	router.push({
		name: 'task.detail',
		params: {id: task.id},
		state: {backdropView: router.currentRoute.value.fullPath},
	})
}

const bucketMenus = new Map<number, InstanceType<typeof Dropdown>>()
function setBucketMenu(bucketId: number, el: unknown) {
	if (el) bucketMenus.set(bucketId, el as InstanceType<typeof Dropdown>)
	else bucketMenus.delete(bucketId)
}

// A right click (or a long press on touch screens) on a stage header opens its options
// menu at the pointer, like right clicking a unit frame; the arrow button stays the visible trigger.
function openBucketMenu(bucketId: number, event: MouseEvent) {
	const menu = bucketMenus.get(bucketId)
	const point = contextMenuPoint(event)
	if (!menu || point === null) {
		return
	}
	event.preventDefault()
	void menu.openAt(point)
}

// A right click on a card opens the quest menu, with the board's stages to move the card between.
function openCardMenu(task: TaskResponse, bucketId: number, event: MouseEvent) {
	openQuestMenu(task, event, {
		board: canWrite.value
			? {
				projectId: projectId.value,
				viewId: props.viewId,
				buckets: buckets.value.map(bucket => ({id: bucket.id, title: bucket.title})),
				currentBucketId: bucketId,
			}
			: undefined,
	})
}

const boardParams = computed(() => ({...params.value, filter_timezone: authStore.settings.timezone}))
const board = useKanban(projectId, () => props.viewId, boardParams)
const queryClient = useQueryClient()
const buckets = board.buckets
const createBucketMutation = useCreateBucketMutation()
const deleteBucketMutation = useDeleteBucketMutation(t('project.kanban.deleteBucketSuccess'))
const updateBucketMutation = useUpdateBucketMutation()
const saveBucketTitleMutation = useUpdateBucketMutation(t('project.kanban.bucketTitleSavedSuccess'))
const saveBucketLimitMutation = useUpdateBucketMutation(t('project.kanban.bucketLimitSavedSuccess'))
const bucketPageMutation = useLoadBucketPageMutation()
const getBucketById = (id: number) => buckets.value.find(bucket => bucket.id === id)

type BucketPatch = {id: number} & Partial<Pick<BucketResponse, 'title' | 'limit' | 'position'>>

// The update is a PUT: the fields the caller does not touch come from the cached bucket.
function updateBucket(patch: BucketPatch, mutation = updateBucketMutation) {
	const cached = getBucketById(patch.id)
	if (!cached) return
	return mutation.mutateAsync({
		project: projectId.value,
		view: props.viewId,
		bucket: {title: cached.title, limit: cached.limit, position: cached.position, ...patch},
	})
}
const initialLoading = board.isLoading
const projectIdWithFallback = computed<number>(() => project.value?.id || projectId.value)

const taskLoading = computed(() => quickAddLoading.value || positionMutation.isPending.value)
const showInitialLoading = useDelayedLoading(initialLoading)
const showTaskLoading = useDelayedLoading(() => initialLoading.value || taskLoading.value)

watch(
	projectId,
	id => {
		if (!id) {
			return
		}
		collapsedBuckets.value = getCollapsedBucketState(id)
	},
	{immediate: true},
)

function setTaskContainerRef(id: number, el: HTMLElement) {
	if (!el) return
	taskContainerRefs.value[id] = el
}

function handleTaskContainerScroll(id: number, el: HTMLElement) {
	if (!el) {
		return
	}
	const scrollTopMax = el.scrollHeight - el.clientHeight
	const threshold = el.scrollTop + el.scrollTop * MIN_SCROLL_HEIGHT_PERCENT
	if (scrollTopMax > threshold) {
		return
	}
	loadNextBucketPage(id)?.catch(() => { /* Mutation reports the error. */ })
}

function loadNextBucketPage(id: number) {
	// Mid-drag the copy in `buckets` is one task short, which would look like a missing page.
	const bucket = board.data.value?.buckets.find(item => item.id === id)
	if (bucketPageMutation.isPending.value || !bucket || !bucketHasMore(bucket)) return
	return bucketPageMutation.mutateAsync({
		project: projectId.value,
		view: props.viewId,
		params: boardParams.value,
		bucket: id,
		page: nextBucketPage(bucket),
	})
}

const loadedTaskCount = (id: number) => board.data.value?.buckets.find(bucket => bucket.id === id)?.tasks.length ?? 0

// A bucket without a scrollbar, e.g. after moving its tasks out, never fires the scroll that loads more.
let fillingBuckets = false
async function fillUnderfilledBuckets() {
	if (fillingBuckets) return
	fillingBuckets = true
	// A count the server can't satisfy would otherwise load forever.
	const exhausted = new Set<number>()
	try {
		while (!drag.value) {
			await nextTick()
			const bucket = board.data.value?.buckets.find(item => {
				const el = taskContainerRefs.value[item.id]
				return el
					&& !exhausted.has(item.id)
					&& !collapsedBuckets.value[item.id]
					&& bucketHasMore(item)
					&& el.scrollHeight <= el.clientHeight
			})
			if (!bucket) return
			const before = loadedTaskCount(bucket.id)
			const load = loadNextBucketPage(bucket.id)
			if (!load) return
			await load
			if (loadedTaskCount(bucket.id) <= before) exhausted.add(bucket.id)
		}
	} catch { /* Mutation reports the error. */ } finally {
		fillingBuckets = false
	}
}
watch([() => board.data.value, drag], fillUnderfilledBuckets, {flush: 'post'})

function updateTasks(bucketId: number, tasks: BucketResponse['tasks']) {
	if (!board.dragBuckets.value) board.startDrag()
	board.dragBuckets.value = board.dragBuckets.value!.map(bucket => bucket.id === bucketId
		? {...bucket, tasks}
		: bucket)
}

async function updateTaskPosition(e: SortableEvent & {originalEvent?: MouseEvent}) {
	const project = projectId.value
	const view = props.viewId
	// Moving a quest into the complete stage completes it, which has its own sound.
	const targetBucketId = buckets.value[Number(e.to.dataset.bucketIndex)]?.id
	const completes = targetBucketId !== undefined
		&& targetBucketId !== sourceBucket.value
		&& targetBucketId === props.view.done_bucket_id
	playSound(completes ? 'quest-complete' : 'drop')
	drag.value = false
	dragExpandedBuckets.value.clear()
	try {
		const {moved} = await handleTaskDropToProject(e, task => {
			// A moved task stays in a pseudo-project board (favorites, saved filters) until the board is re-read.
			if (project < 0) {
				removeTaskFromBoard(queryClient, kanbanKeys.board(project, view, boardParams.value), task.id)
			}
		})
		if (moved) return
		const bucket = buckets.value[Number(e.to.dataset.bucketIndex)]
		const index = bucket?.tasks.findIndex(task => task.id === Number(e.item.dataset.taskId)) ?? -1
		if (!bucket || index < 0) return
		const task = bucket.tasks[index]
		const before = bucket.tasks[index - 1]
		const after = bucket.tasks[index + 1]
		if (bucket.id !== sourceBucket.value) {
			const result = await moveMutation.mutateAsync({project, view, bucket: bucket.id, task})
			if (result.bucket_id !== undefined && result.bucket_id !== bucket.id) return
			// The same system line as completing a quest from the log.
			if (completes) success({message: t('task.doneSuccess')})
		}
		await positionMutation.mutateAsync({
			taskId: task.id,
			project_view_id: view,
			position: calculateItemPosition(before?.position ?? null, after?.position ?? null),
		})

		// Dropping at the top gives position 0, which the next task may already have.
		if (index === 0 && after?.position === 0) {
			const afterAfter = bucket.tasks[index + 2]
			await positionMutation.mutateAsync({
				taskId: after.id,
				project_view_id: view,
				position: calculateItemPosition(0, afterAfter?.position ?? null),
			})
		}
	} catch { return } finally {
		board.endDrag()
	}
}

function toggleShowNewTaskInput(bucketId: number) {
	if (initialLoading.value || taskLoading.value) {
		return
	}
	showNewTaskInput.value = showNewTaskInput.value === bucketId 
		? null
		: bucketId
	newTaskInputFocused.value = false
}

async function addTaskToBucket(bucketId: number) {
	if (newTaskText.value === '') {
		newTaskError.value[bucketId] = true
		return
	}
	newTaskError.value[bucketId] = false

	await createNewTask({
		title: newTaskText.value,
		bucket_id: bucketId,
		project_id: projectIdWithFallback.value,
	})
	newTaskText.value = ''
	scrollTaskContainerToTop(bucketId)

	const bucket = getBucketById(bucketId)
	if (bucket && isBucketFull(bucket)) {
		toggleShowNewTaskInput(bucketId)
	}
}

function scrollTaskContainerToTop(bucketId: number) {
	const bucketEl = taskContainerRefs.value[bucketId]
	if (!bucketEl) {
		return
	}
	bucketEl.scrollTop = 0
}

async function createNewBucket() {
	if (newBucketTitle.value === '') {
		return
	}

	await createBucketMutation.mutateAsync({
		project: projectId.value,
		view: props.viewId,
		bucket: {title: newBucketTitle.value},
	})
	newBucketTitle.value = ''
}

function deleteBucketModal(bucketId: number) {
	if (buckets.value.length <= 1) {
		return
	}

	bucketToDelete.value = bucketId
	showBucketDeleteModal.value = true
}

async function deleteBucket() {
	try {
		await deleteBucketMutation.mutateAsync({
			project: projectId.value,
			view: props.viewId,
			bucket: bucketToDelete.value,
		})
	} finally {
		showBucketDeleteModal.value = false
	}
}

/** This little helper allows us to drag a bucket around at the title without focusing on it right away. */
async function focusBucketTitle(e: Event) {
	bucketTitleEditable.value = true
	await nextTick()
	const target = e.target as HTMLInputElement
	target.focus()
}

async function saveBucketTitle(bucketId: number, bucketTitle: string) {
	
	const bucket = getBucketById(bucketId)
	if (bucket?.title === bucketTitle) {
		bucketTitleEditable.value = false
		return
	}
	
	await updateBucket({
		id: bucketId,
		title: bucketTitle,
	}, saveBucketTitleMutation)
	bucketTitleEditable.value = false
}

function updateBuckets(value: BucketResponse[]) {
	// (1) buckets get updated in store and tasks positions get invalidated
	board.dragBuckets.value = value
}

function handleRecurringTaskCompletion() {
	// Only reload if we're in a saved filter and the filter contains date fields
	if (!isSavedFilterProject(project.value)) {
		return
	}

	const savedFilterQueryString = savedFilter.value?.filters.filter ?? ''
	const filterContainsDateFields = savedFilterQueryString.includes('due_date') ||
		savedFilterQueryString.includes('start_date') ||
		savedFilterQueryString.includes('end_date')
		
	if (filterContainsDateFields) {
		// Reload the kanban board to refresh tasks that now match/don't match the filter
		board.refetch()
	}
}

// TODO: fix type
async function updateBucketPosition(e: { item: HTMLElement }) {
	// (2) bucket positon is changed
	dragBucket.value = false
	playSound('drop')

	// Sortable reports a DOM index which can point past the last bucket, for example while a
	// deleted bucket is still leaving the transition group. The buckets are already updated here.
	const movedBucketId = parseInt(e.item.dataset.bucketId ?? '', 10)
	const bucketIndex = buckets.value.findIndex(b => b.id === movedBucketId)

	if (bucketIndex === -1) {
		board.endDrag()
		return
	}

	const bucketBefore = buckets.value[bucketIndex - 1] ?? null
	const bucketAfter = buckets.value[bucketIndex + 1] ?? null

	try {
		await updateBucket({
			id: movedBucketId,
			position: calculateItemPosition(
				bucketBefore !== null ? bucketBefore.position : null,
				bucketAfter !== null ? bucketAfter.position : null,
			),
		})
	} catch { /* Mutation reports the error. */ } finally { board.endDrag() }
}

async function saveBucketLimit(bucketId: number, limit: number) {
	if (limit < 0) {
		return
	}

	await updateBucket({
		id: bucketId,
		limit,
	}, saveBucketLimitMutation)
}

const setBucketLimitCancel = ref<ReturnType<typeof setTimeout> | null>(null)

async function setBucketLimit(bucketId: number, now: boolean = false) {
	const limit = parseInt(bucketLimitInputRef.value?.value || '')

	if (setBucketLimitCancel.value !== null) {
		clearTimeout(setBucketLimitCancel.value)
	}

	if (now) {
		return saveBucketLimit(bucketId, limit)
	}

	setBucketLimitCancel.value = setTimeout(saveBucketLimit, 2500, bucketId, limit)
}

function isBucketFull(bucket: BucketResponse) {
	return bucket.limit > 0 && bucket.count >= bucket.limit
}

function shouldAcceptDrop(bucket: BucketResponse) {
	return (
		// When dragging from a bucket who has its limit reached, dragging should still be possible
		bucket.id === sourceBucket.value ||
		// If there is no limit set, dragging & dropping should always work
		bucket.limit === 0 ||
		// Disallow dropping to buckets which have their limit reached
		bucket.count < bucket.limit
	)
}

function dragstart(bucket: BucketResponse) {
	drag.value = true
	sourceBucket.value = bucket.id
}

function handleBucketDragStart() {
	dragBucket.value = true
	playSound('pickup')
}

// On a touch screen the long press lifts the card before the finger moves, so the pickup
// sounds then and the page starts scrolling at the screen edges; with a mouse a press may
// still turn out to be a click.
const touchDragAutoScroll = useTouchDragAutoScroll()

function handleTaskChoose() {
	if (isTouchDevice.value) {
		playSound('pickup')
		touchDragAutoScroll.start()
	}
}

function handleTaskDragStart(e: SortableEvent) {
	if (!isTouchDevice.value) {
		playSound('pickup')
	}
	const taskId = Number(e.item.dataset.taskId)
	const bucketIndex = Number(e.from.dataset.bucketIndex)
	const bucket = buckets.value[bucketIndex]
	const task = bucket?.tasks.find(t => t.id === taskId)

	if (task) {
		board.startDrag()
		setDraggedTask(task)
	}
	dragstart(bucket)
}

function toggleDefaultBucket(bucket: BucketResponse) {
	const currentView = props.view
	if (!currentView.id) {
		return
	}
	const defaultBucketId = currentView.default_bucket_id === bucket.id
		? 0
		: bucket.id

	updateDefaultBucket.mutate({
		projectId: projectId.value,
		viewId: currentView.id,
		view: createProjectViewUpdate({...currentView, default_bucket_id: defaultBucketId}),
	})
}

function toggleDoneBucket(bucket: BucketResponse) {
	const currentView = props.view
	if (!currentView.id) {
		return
	}
	const doneBucketId = currentView.done_bucket_id === bucket.id
		? 0
		: bucket.id

	updateDoneBucket.mutate({
		projectId: projectId.value,
		viewId: currentView.id,
		view: createProjectViewUpdate({...currentView, done_bucket_id: doneBucketId}),
	})
}

function collapseBucket(bucket: BucketResponse) {
	collapsedBuckets.value[bucket.id] = true
	saveCollapsedBucketState(projectIdWithFallback.value, collapsedBuckets.value)
}

function isCollapsed(bucket: BucketResponse) {
	return collapsedBuckets.value[bucket.id] && !dragExpandedBuckets.value.has(bucket.id)
}

// Collapsed buckets hide their task list, leaving nothing to drop on.
function expandWhileDragging(bucket: BucketResponse) {
	if (drag.value && collapsedBuckets.value[bucket.id]) {
		dragExpandedBuckets.value.add(bucket.id)
	}
}

function unCollapseBucket(bucket: BucketResponse) {
	if (!collapsedBuckets.value[bucket.id]) {
		return
	}

	collapsedBuckets.value[bucket.id] = false
	saveCollapsedBucketState(projectIdWithFallback.value, collapsedBuckets.value)
}
</script>

<style lang="scss" scoped>
.control.is-loading {
  &::after {
    inset-block-start: 30%;
    inset-inline-end: 50%;
    transform: translate(-50%, 0);

	--loader-border-color: var(--grey-500);
  }
}
</style>


<style lang="scss">
// Each stage is its own Classic dialog window standing beside the others, like the two
// panels of the trade window, its name on the dialog header plate. The stages share the
// board's whole width between a minimum and a maximum and scroll sideways inside the
// board only when there are too many to fit; New Stage sits in a button row under them.
// On phones the stages stack instead, each rolled up and down by its +/- button.
$bucket-width: 300px;
$bucket-min-width: 15rem;
$bucket-max-width: 28rem;
$bucket-right-margin: #{wow-px(8)};
// The viewport less the header, the board frame's title bar and band, its bottom edge
// and the view tabs that hang below it.
$board-height: '100dvh - 16.5rem';

// The board sits in a quest frame; the view tabs hang from the frame's bottom edge.
.project-kanban .quest-board {
	margin-block-end: 0;
}

.kanban {
	--bucket-header-height: #{wow-px(18)};
	// The quest cards' item slot, which is also their drag handle on touch screens.
	--kanban-slot-size: #{wow-px(30)};

	overflow-x: auto;
	overflow-y: hidden;
	block-size: calc(#{$board-height});
	min-block-size: 18rem;
	// Room above the stages for the header plates that stick out of the frames.
	padding: wow-px(18) wow-px(4) 0;

	&:focus, .bucket .tasks:focus {
		box-shadow: none;
	}

	&-bucket-container {
		display: flex;
		align-items: flex-start;
		list-style: none;
	}

	// The board itself stacks the row of stages over the New Stage button row.
	&.kanban-bucket-container {
		flex-direction: column;
		align-items: stretch;
	}

	// The stages' own list fills the board, so a stage's height limit has a reference.
	> .kanban-bucket-container {
		flex: 1 1 auto;
		min-block-size: 0;
	}

	.ghost {
		position: relative;

		* {
			opacity: 0;
		}

		&::after {
			content: '';
			position: absolute;
			inset: wow-px(2) 0;
			border: 1px solid rgba(255, 209, 0, .5);
			background: rgba(255, 209, 0, .08);
		}
	}

	.bucket {
		@include wow-dialog;
		position: relative;
		margin: 0 $bucket-right-margin 0 0;
		max-block-size: calc(100% - 1rem); // 1rem spacing to the bottom
		min-block-size: 20px;
		flex: 1 1 0;
		min-inline-size: $bucket-min-width;
		max-inline-size: $bucket-max-width;
		display: flex;
		flex-direction: column;

		.tasks {
			overflow: hidden auto;
			block-size: 100%;
			list-style: none;
			padding: 0 wow-px(4);
		}

		.task-item {
			padding: wow-px(3) 0;
			position: relative;

			// Covers only the card's item slot: hold the icon to pick the quest up, tap
			// anywhere to open it, swipe the rest of the card to scroll.
			.handle {
				position: absolute;
				inset-block-start: wow-px(3);
				inset-inline-start: 0;
				inline-size: var(--kanban-slot-size);
				block-size: var(--kanban-slot-size);
				z-index: 1;
				opacity: 0;
				touch-action: none;
				-webkit-touch-callout: none;
				user-select: none;
			}
		}

		.no-move {
			transition: transform 0s;
		}

		// A button row under the stages, so the stages keep the board's whole width.
		&.new-bucket {
			flex: 0 0 auto;
			align-self: flex-end;
			min-inline-size: 0;
			max-inline-size: none;
			margin: 0 0 wow-px(4);
			border: 0;
			border-image: none;
			background: transparent;

			.input {
				inline-size: 12rem;
			}
		}

		&.is-collapsed {
			flex: 0 0 $bucket-width;
			min-inline-size: $bucket-width;
			align-self: flex-start;
			transform: rotate(90deg) translateY(-100%);
			transform-origin: top left;
			// Using negative margins instead of translateY here to make all other buckets fill the empty space
			margin-inline-end: calc((#{$bucket-width} - var(--bucket-header-height) - #{$bucket-right-margin}) * -1);
			cursor: pointer;

			.tasks, .bucket-footer {
				display: none;
			}
		}
	}

	.bucket-header {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: .5rem;
		min-block-size: var(--bucket-header-height);
		padding: 0 wow-px(4) wow-px(2);
		flex-shrink: 0;

		.limit {
			@include wow-text-gold;
			margin-block-start: wow-px(14);
			white-space: nowrap;
			font-size: calc(var(--wow-font-size) * .9);

			.limit-value {
				color: var(--wow-white);
			}

			&.is-max .limit-value {
				color: var(--wow-red);
			}
		}

		// Sits in the top corner beside the plate, where a frame's close button would be.
		.options {
			position: absolute;
			inset-block-start: wow-px(-6);
			inset-inline-end: wow-px(-2);
		}
	}

	// The DialogHeader plate, centred on the top edge of the frame. Its ends keep
	// their shape while the middle stretches to fit the stage name.
	.bucket-plate {
		position: absolute;
		inset-block-start: wow-px(-28);
		inset-inline-start: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: wow-px(3);
		inline-size: max-content;
		min-inline-size: wow-px(150);
		max-inline-size: calc(100% - #{wow-px(8)});
		min-block-size: wow-px(41);
		padding-block-end: wow-px(5);
		border-style: solid;
		border-color: transparent;
		border-width: 0 wow-px(22);
		border-image: url('#{$wow-textures}/ui/dialog-header.png') 0 44 fill stretch;

		@at-root .no-wow-assets & {
			border: 1px solid var(--wow-metal);
			border-image: none;
			background: var(--wow-surface);
		}

		// The +/- button of the quest log's zone headers rolls the stage up and down.
		.collapse-toggle {
			position: relative;
			flex-shrink: 0;
			inline-size: wow-px(14);
			block-size: wow-px(14);
			padding: 0;
			border: 0;
			background: url('#{$wow-textures}/buttons/ui-minusbutton-up.png') center / 100% 100% no-repeat;
			cursor: pointer;

			// A finger-sized hit area around the small button.
			&::after {
				content: '';
				position: absolute;
				inset: -10px;
			}

			&:active {
				background-image: url('#{$wow-textures}/buttons/ui-minusbutton-down.png');
			}

			&.is-collapsed {
				background-image: url('#{$wow-textures}/buttons/ui-plusbutton-up.png');

				&:active {
					background-image: url('#{$wow-textures}/buttons/ui-plusbutton-down.png');
				}
			}
		}

		// A rolled up stage still tells how many quests it holds.
		.collapsed-count {
			color: var(--wow-white);
			text-shadow: 1px 1px 0 #000000;
		}

		.done-check {
			flex-shrink: 0;
			inline-size: wow-px(14);
			block-size: wow-px(14);
			background: url('#{$wow-textures}/ui/checkbox-check.png') center / contain no-repeat;
			cursor: pointer;
		}

		.title.input {
			@include wow-text-gold;
			block-size: auto;
			min-inline-size: 0;
			margin: 0;
			padding: 0 wow-px(2);
			border: 0;
			background: transparent;
			font-family: $wow-font;
			font-size: var(--wow-font-size);
			font-weight: 400;
			line-height: 1.2;
			// A long stage name wraps onto a second line of the plate, never cut short.
			overflow-wrap: anywhere;
			cursor: pointer;

			&[contenteditable] {
				color: var(--wow-white);
			}
		}
	}

	// The round gold arrow button of a UIDropDownMenu. The pseudo element widens its hit
	// area for touch.
	.bucket-menu-button {
		position: relative;
		display: block;
		inline-size: wow-px(24);
		block-size: wow-px(24);
		background: url('#{$wow-textures}/buttons/ui-scrollbar-scrolldownbutton-up.png') center / 100% 100% no-repeat;

		&::after {
			content: '';
			position: absolute;
			inset: -8px;
		}

		&:hover,
		&:focus-visible {
			background-image:
				url('#{$wow-textures}/buttons/ui-scrollbar-scrolldownbutton-highlight.png'),
				url('#{$wow-textures}/buttons/ui-scrollbar-scrolldownbutton-up.png');
			background-size: 100% 100%;
		}

		&:active,
		&[aria-expanded='true'] {
			background-image: url('#{$wow-textures}/buttons/ui-scrollbar-scrolldownbutton-down.png');
		}
	}

	.bucket-footer {
		position: sticky;
		inset-block-end: 0;
		z-index: 2;
		block-size: min-content;
		padding: wow-px(6) 0 wow-px(2);
		// The dialog's own tile, so cards scrolling under the footer disappear behind it.
		background: url('#{$wow-textures}/dialogframe/ui-dialogbox-background.png') var(--wow-surface);
		text-align: center;
		transform: none;

		.add-task-button {
			max-inline-size: 100%;
		}

		.input {
			inline-size: 100%;
		}
	}

	@media screen and (max-width: $tablet) {
		block-size: auto;
		overflow: visible;
		margin: 0;
		padding-inline: 0;

		&-bucket-container {
			flex-direction: column;
			align-items: stretch;
		}

		.kanban-bucket-container {
			gap: wow-px(30);
		}

		.bucket {
			flex: none;
			inline-size: 100%;
			min-inline-size: 0;
			max-inline-size: none;
			max-block-size: none;
			margin: 0;

			.tasks {
				max-block-size: 70vh;
			}

			&.new-bucket {
				min-inline-size: 0;
				margin-block-start: wow-px(14);
			}

			// Rolled up to its header plate, like a collapsed zone in the quest log.
			&.is-collapsed {
				flex: none;
				min-inline-size: 0;
				min-block-size: wow-px(24);
				transform: none;
				margin: 0;
			}
		}
	}
}

.move-card-move {
	transition: transform $transition-duration;
}

.move-card-leave-from,
.move-card-leave-to,
.move-card-leave-active {
	display: none;
}
</style>
