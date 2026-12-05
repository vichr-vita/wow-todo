<template>
	<div
		:data-task-id="task.id"
	>
		<div
			ref="taskRoot"
			:class="[{'is-loading': isLoading, 'is-selected': selected, 'is-quest-line': selectable}, difficultyClass]"
			class="task loader-container single-task"
			tabindex="-1"
			:data-is-overdue="isOverdue || undefined"
			:aria-selected="selectable ? selected : undefined"
			@click.capture="keepSelectableLinkFromNavigating"
			@click="activate"
			@dblclick="openTaskDetail"
			@keyup.enter="activate"
		>
			<span
				v-tooltip="!canMarkAsDone ? $t('task.readOnlyCheckbox') : ''"
				class="is-inline-flex is-align-items-center"
			>
				<FancyCheckbox
					:model-value="task.done ?? false"
					:disabled="isArchived || disabled || !canMarkAsDone"
					:aria-label="$t('task.detail.markAsDone', {task: task.title})"
					@update:modelValue="markAsDone"
					@click.stop
				/>
			</span>

			<ColorBubble
				v-if="!showProjectSeparately && projectColor !== '' && currentProject?.id !== task.project_id"
				:color="projectColor"
				class="mie-1"
			/>

			<div
				:class="{ 'done': task.done, 'show-project': showProject && project}"
				class="tasktext"
			>
				<span>
					<RouterLink
						v-if="showProject && typeof project !== 'undefined'"
						v-tooltip="$t('task.detail.belongsToProject', {project: project.title})"
						:to="{ name: 'project.index', params: { projectId: task.project_id } }"
						class="task-project mie-1"
						:class="{'mie-2': task.hex_color !== ''}"
						@click.stop
					>
						{{ project.title }}
					</RouterLink>

					<ColorBubble
						v-if="task.hex_color !== ''"
						:color="getHexColor(task.hex_color)"
						class="mie-1"
					/>
	
					<span
						v-if="task.priority"
						class="is-sr-only"
					>{{ $t('task.attributes.priority') }}: {{ priorityName }}</span>

					<TaskGlanceTooltip :task="task">
						<RouterLink
							ref="taskLinkRef"
							:to="taskDetailRoute"
							class="task-link"
						>
							{{ task.title }}
						</RouterLink>
					</TaskGlanceTooltip>

					<span
						v-for="label in task.labels ?? []"
						:key="label.id"
						class="quest-tag"
					>({{ label.title }})</span>
					<span
						v-if="task.done"
						class="quest-tag"
					>({{ $t('task.attributes.done') }})</span>
					<span
						v-else-if="selectable && isOverdue"
						class="quest-tag is-failed"
					>({{ $t('task.detail.overdue') }})</span>
				</span>

				<AssigneeList
					v-if="!selectable && (task.assignees?.length ?? 0) > 0"
					:assignees="task.assignees ?? []"
					:avatar-size="25"
					class="mis-1"
					:inline="true"
				/>

				<Popup
					v-if="!selectable && task.due_date && +new Date(task.due_date) > 0"
					placement="bottom-start"
					:anchor="dueDateTriggerEl"
					sheet-on-mobile
					:sheet-title="$t('task.deferDueDate.title')"
				>
					<template #trigger="{toggle, isOpen}">
						<BaseButton
							ref="dueDateTrigger"
							v-tooltip="formatDateLong(task.due_date)"
							class="dueDate"
							@click.prevent.stop="toggle()"
						>
							<OverdueIndicator
								v-if="isOverdue"
								class="mie-1"
							/>
							<time
								:datetime="formatISO(task.due_date)"
								:aria-expanded="isOpen ? 'true' : 'false'"
							>
								{{ $t('task.detail.due', {at: dueDateFormatted}) }}
							</time>
						</BaseButton>
					</template>
					<template #content="{isOpen}">
						<DeferTask
							v-if="isOpen"
							:model-value="task"
						/>
					</template>
				</Popup>

				<span v-if="!selectable">
					<span
						v-if="(task.attachments?.length ?? 0) > 0"
						class="project-task-icon"
						role="img"
						:aria-label="$t('task.attributes.attachment', (task.attachments?.length ?? 0))"
					>
						<Icon icon="paperclip" />
					</span>
					<span
						v-if="!isEditorContentEmpty((task.description ?? ''))"
						class="project-task-icon is-mirrored-rtl"
					>
						<Icon icon="align-left" />
					</span>
					<span
						v-if="isRepeating"
						class="project-task-icon"
					>
						<Icon icon="history" />
					</span>
					<CommentCount
						:task="task"
						class="project-task-icon"
					/>
				</span>

				<ChecklistSummary
					v-if="!selectable"
					:task="task"
				/>
			</div>

			<ProgressBar
				v-if="!selectable && (task.percent_done ?? 0) > 0"
				:value="(task.percent_done ?? 0) * 100"
				is-small
			/>

			<ColorBubble
				v-if="showProjectSeparately && projectColor !== '' && currentProject?.id !== task.project_id"
				:color="projectColor"
				class="mie-1"
			/>

			<RouterLink
				v-if="showProjectSeparately && project"
				v-tooltip="$t('task.detail.belongsToProject', {project: project.title})"
				:to="{ name: 'project.index', params: { projectId: task.project_id } }"
				class="task-project"
				@click.stop
			>
				{{ project.title }}
			</RouterLink>

			<BaseButton
				v-if="!selectable || task.is_favorite"
				:class="{'is-favorite': task.is_favorite}"
				class="favorite"
				@click.stop="toggleFavorite"
			>
				<span class="is-sr-only">{{
					task.is_favorite ? $t('task.detail.actions.unfavorite') : $t('task.detail.actions.favorite')
				}}</span>
				<Icon
					v-if="task.is_favorite"
					icon="star"
				/>
				<Icon
					v-else
					:icon="['far', 'star']"
				/>
			</BaseButton>
			<slot />
		</div>
		<template v-if="expandsSubtasks && typeof task.related_tasks?.subtask !== 'undefined'">
			<template v-for="subtask in task.related_tasks.subtask">
				<template v-if="getTaskById(subtask.id)">
					<single-task-in-project
						:key="subtask.id"
						:the-task="getTaskById(subtask.id)!"
						:disabled="disabled"
						:can-mark-as-done="canMarkAsDone"
						:all-tasks="allTasks"
						:selectable="selectable"
						:selected-task-id="selectedTaskId"
						class="subtask-nested"
						@select="selectedSubtask => emit('select', selectedSubtask)"
					/>
				</template>
			</template>
		</template>
	</div>
</template>

<script lang="ts">
import type {InjectionKey} from 'vue'

// Subtasks form a DAG: without dedup, a task shared by several parents renders once per path.
const MAX_SUBTASK_DEPTH = 5
const subtaskTreeKey: InjectionKey<{expandedTaskIds: Set<number>, depth: number}> = Symbol('subtaskTree')
</script>

<script setup lang="ts">
import {ref, watch, onMounted, onBeforeUnmount, computed, inject, provide} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRouter} from 'vue-router'

import {getHexColor} from '@/helpers/task'
import type {Task as ITask} from '@/client/generated'

import TaskGlanceTooltip from '@/components/tasks/partials/TaskGlanceTooltip.vue'
import DeferTask from '@/components/tasks/partials/DeferTask.vue'
import OverdueIndicator from '@/components/tasks/partials/OverdueIndicator.vue'
import ChecklistSummary from '@/components/tasks/partials/ChecklistSummary.vue'
import CommentCount from '@/components/tasks/partials/CommentCount.vue'

import ProgressBar from '@/components/misc/ProgressBar.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import ColorBubble from '@/components/misc/ColorBubble.vue'
import Popup from '@/components/misc/Popup.vue'


import {formatDisplayDate, formatISO, formatDateLong} from '@/helpers/time/formatDate'
import {success} from '@/message'

import {useProjects} from '@/composables/useProjects'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {useUpdateTaskMutation, useFavoriteTaskMutation} from '@/client/queries/taskMutations'
import AssigneeList from '@/components/tasks/partials/AssigneeList.vue'
import {useIntervalFn} from '@vueuse/core'
import {playSound} from '@/helpers/wowSound'
import {difficultyClass as questDifficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {isEditorContentEmpty} from '@/helpers/editorContentEmpty'
import {TASK_REPEAT_MODES} from '@/types/IRepeatMode'
import {useGlobalNow} from '@/composables/useGlobalNow'
import {useDelayedLoading} from '@/composables/useDelayedLoading'

const props = withDefaults(defineProps<{
	theTask: ITask,
	isArchived?: boolean,
	showProject?: boolean,
	disabled?: boolean,
	canMarkAsDone?: boolean,
	allTasks?: ITask[],
	// In the quest log a click selects the quest for the detail pane instead of opening it,
	// and the row is a single line: its deadline, party and progress show on the parchment.
	selectable?: boolean,
	selectedTaskId?: number,
}>(), {
	selectable: false,
	selectedTaskId: undefined,
	isArchived: false,
	showProject: false,
	disabled: false,
	canMarkAsDone: true,
	allTasks: () => [],
})

const emit = defineEmits<{
	'taskUpdated': [task: ITask],
	'select': [task: ITask],
}>()

function getTaskById(taskId: number | undefined): ITask | undefined {
	if (typeof props.allTasks === 'undefined' || props.allTasks.length === 0) {
		return undefined
	}

	return props.allTasks.find(t => t.id === taskId)
}

const {t} = useI18n({useScope: 'global'})
const router = useRouter()

const task = computed(() => props.theTask)

const selected = computed(() => props.selectable && props.selectedTaskId === task.value.id)
const difficultyClass = computed(() => questDifficultyClass(task.value.priority, task.value.done))
const priorityName = computed(() => t(difficultyLabelKey(task.value.priority)))

const parentTree = inject(subtaskTreeKey, null)
const subtaskTree = {
	expandedTaskIds: parentTree?.expandedTaskIds ?? new Set<number>(),
	depth: parentTree ? parentTree.depth + 1 : 0,
}
provide(subtaskTreeKey, subtaskTree)

// Claimed once at setup, which runs in depth-first render order, so re-renders keep the first occurrence expanded.
function claimSubtaskExpansion(taskId: number | undefined): boolean {
	if (taskId === undefined || subtaskTree.depth >= MAX_SUBTASK_DEPTH || subtaskTree.expandedTaskIds.has(taskId)) {
		return false
	}
	subtaskTree.expandedTaskIds.add(taskId)
	onBeforeUnmount(() => subtaskTree.expandedTaskIds.delete(taskId))
	return true
}
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- claim is intentionally fixed per instance
const expandsSubtasks = claimSubtaskExpansion(props.theTask.id)

const isRepeating = computed(() => (task.value.repeat_after ?? 0) > 0
	|| ((task.value.repeat_after ?? 0) === 0
		&& task.value.repeat_mode === TASK_REPEAT_MODES.REPEAT_MODE_MONTH))

const projectList = useProjects()
const updateTask = useUpdateTaskMutation(true)
const favoriteTask = useFavoriteTaskMutation()
const isLoading = useDelayedLoading(() => updateTask.isPending.value || favoriteTask.isPending.value)

const project = computed(() => projectList.projects[task.value.project_id ?? 0])
const projectColor = computed(() => project.value?.hex_color ?? '')

const showProjectSeparately = computed(() => !props.showProject
	&& currentProject.value?.id !== task.value.project_id
	&& project.value)

const {currentProject} = useCurrentProject()

const taskDetailRoute = computed(() => ({
	name: 'task.detail',
	params: {id: task.value.id},
	// TODO: re-enable opening task detail in modal
	// state: { backdropView: router.currentRoute.value.fullPath },
}))

function updateDueDate() {
	if (!task.value.due_date) {
		return
	}

	dueDateFormatted.value = formatDisplayDate(task.value.due_date)
}

const dueDateFormatted = ref('')
useIntervalFn(updateDueDate, 60_000, {
	immediateCallback: true,
})
onMounted(updateDueDate)

watch(() => task.value.due_date, updateDueDate)

const {now} = useGlobalNow()
const isOverdue = computed(() => (
	!task.value.done &&
	task.value.due_date !== null &&
	new Date(task.value.due_date ?? 0).getTime() > 0 &&
	new Date(task.value.due_date ?? 0).getTime() <= now.value.getTime()
))

let oldTask: ITask

async function markAsDone(checked: boolean, wasReverted: boolean = false) {
	if (!wasReverted) oldTask = {...task.value}

	// Fire the request immediately and with the intended done value snapshotted, so a re-render or
	// teardown during the animation delay can neither drop the save nor make it send a stale state.
	const source = wasReverted && isRepeating.value ? oldTask : task.value
	const updatePromise = updateTask.mutateAsync({
		...source,
		id: source.id!,
		done: checked,
	}).catch(() => undefined)

	const finish = async () => {
		const newTask = await updatePromise
		if (!newTask) return

		updateDueDate()

		if (wasReverted) {
			return
		}

		if (checked) {
			playSound('quest-complete')
		}
		emit('taskUpdated', newTask)

		let message = t('task.doneSuccess')
		if (!task.value.done && !isRepeating.value) {
			message = t('task.undoneSuccess')
		}

		success({message}, [{
			title: t('task.undo'),
			callback: () => undoDone(checked),
		}])
	}

	if (checked) {
		setTimeout(finish, 300) // Delay only the follow-up to show the animation when marking a task as done
	} else {
		await finish() // Don't delay it when un-marking it as it doesn't have an animation the other way around
	}
}

function undoDone(checked: boolean) {
	markAsDone(!checked, true)
}

async function toggleFavorite() {
	const updated = await favoriteTask.mutateAsync({...task.value, id: task.value.id!})
	emit('taskUpdated', updated)
}

const taskRoot = ref<HTMLElement | null>(null)
const dueDateTrigger = ref<InstanceType<typeof BaseButton> | null>(null)
const dueDateTriggerEl = computed<HTMLElement | null>(() => dueDateTrigger.value?.$el ?? null)
const taskLinkRef = ref<InstanceType<typeof BaseButton> | null>(null)

function hasTextSelected() {
	const isTextSelected = window.getSelection()?.toString()
	return !(typeof isTextSelected === 'undefined' || isTextSelected === '' || isTextSelected === '\n')
}

function isTitleLink(target: EventTarget | null) {
	return target instanceof HTMLElement && target.closest('.task-link') !== null
}

function isOtherControl(event: Event) {
	return event.target instanceof HTMLElement
		&& !isTitleLink(event.target)
		&& event.target.closest('a, button, label, input[type="checkbox"], .favorite, [role="button"]') !== null
}

// RouterLink skips navigation for a click that is already default-prevented.
function keepSelectableLinkFromNavigating(event: MouseEvent) {
	if (props.selectable && isTitleLink(event.target) && !event.ctrlKey && !event.metaKey) {
		event.preventDefault()
	}
}

// A click on the row: selects the quest in the quest log, opens it everywhere else.
function activate(event: MouseEvent | KeyboardEvent) {
	if (isOtherControl(event) || hasTextSelected()) {
		return
	}

	if (props.selectable) {
		emit('select', task.value)
		return
	}

	if (!isTitleLink(event.target)) {
		taskLinkRef.value?.$el.click()
	}
}

function openTaskDetail(event: MouseEvent | KeyboardEvent) {
	if (isOtherControl(event)) {
		return
	}

	router.push(taskDetailRoute.value)
}

defineExpose({
	focus: () => taskRoot.value?.focus(),
	click: (e: MouseEvent | KeyboardEvent) => activate(e),
})
</script>

<style lang="scss" scoped>
// A quest log line: the title in its difficulty colour, tags in parentheses,
// the white highlight bar under the pointer and the gold one on the selected quest.
.task {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	padding: .15em .4em;
	min-block-size: 1.7em;
	cursor: pointer;
	color: var(--wow-gold);
	text-shadow: 1px 1px 0 #000000;

	&:hover {
		background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
		background-blend-mode: screen;
	}

	&.is-selected {
		background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;

		.task-link {
			color: var(--wow-white);
		}
	}

	&:has(*:focus-visible), &:focus {
		box-shadow: 0 0 0 1px hsla(var(--primary-hsl), 0.7);

		a.task-link {
			box-shadow: none;
		}
	}

	@media (pointer: coarse) {
		min-block-size: 2.4em;
	}

	.tasktext,
	&.tasktext {
		text-overflow: ellipsis;
		word-wrap: break-word;
		word-break: break-word;
		display: -webkit-box;
		hyphens: auto;
		-webkit-line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;

		flex: 1 0 50%;
	}

	.task-link {
		color: inherit;
	}

	.quest-tag {
		margin-inline-start: .4em;
		white-space: nowrap;
	}

	.dueDate {
		display: inline-block;
		margin-inline-start: .5em;
		font-size: .85em;
		color: var(--wow-header);

		&:focus-visible {
			box-shadow: none;

			time {
				box-shadow: 0 0 0 1px hsla(var(--primary-hsl), 0.5);
			}
		}
	}

	&[data-is-overdue] .dueDate {
		color: var(--wow-red);
	}

	.task-project {
		inline-size: auto;
		color: var(--wow-header);
		white-space: nowrap;

		&:hover {
			color: var(--wow-white);
		}
	}

	.tasktext :deep(.color-bubble),
	.tasktext :deep(.avatar-wrapper) {
		vertical-align: middle;
		transform: translateY(-1px);
	}

	.project-task-icon {
		margin-inline-start: .5em;
		font-size: .8em;
		color: var(--wow-header);
	}

	.favorite {
		opacity: 1;
		text-align: center;
		inline-size: 1.7em;
		color: var(--wow-header);

		&:hover,
		&.is-favorite {
			color: var(--wow-gold);
		}
	}

	@media(hover: hover) and (pointer: fine) {
		& .favorite:not(.is-favorite) {
			opacity: 0;
		}

		&:hover .favorite {
			opacity: 1;
		}
	}

	.favorite:focus {
		opacity: 1;
	}

	:deep(.fancy-checkbox) {
		padding-inline-end: .4em;

		span.fancy-checkbox__content {
			display: none;
		}

		.fancy-checkbox__icon {
			inline-size: 1.25em;
			block-size: 1.1em;
		}

		// Extend the hit target to >=44x44 without affecting layout (WCAG 2.5.5).
		.base-checkbox__label {
			position: relative;

			&::before {
				content: '';
				position: absolute;
				inset-block-start: 50%;
				inset-inline-start: 50%;
				min-block-size: 44px;
				min-inline-size: 44px;
				block-size: 100%;
				inline-size: 100%;
				transform: translate(-50%, -50%);
			}
		}
	}

	span.parent-tasks {
		color: var(--wow-header);
		inline-size: auto;
	}

	.show-project .parent-tasks {
		padding-inline-start: .25rem;
	}

	&.loader-container.is-loading:after {
		inset-block-start: calc(50% - .5rem);
		inset-inline-start: calc(50% - .5rem);
		inline-size: 1rem;
		block-size: 1rem;
	}
}

// The quest log line: one row, the title cut with an ellipsis and the tags at the right edge.
.task.is-quest-line {
	flex-wrap: nowrap;
	padding-block: 0;
	min-block-size: 1.45em;

	@media (pointer: coarse) {
		min-block-size: 2.4em;
	}

	.tasktext {
		display: block;
		flex: 1 1 auto;
		min-inline-size: 0;

		> span {
			display: flex;
			align-items: center;
			min-inline-size: 0;
		}
	}

	:deep(.task-glance-trigger) {
		flex: 0 1 auto;
		min-inline-size: 0;
		margin-inline-end: auto;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.quest-tag {
		flex: 0 0 auto;
	}

	.quest-tag.is-failed {
		color: var(--wow-red);
	}

	.favorite {
		inline-size: 1.3em;
		font-size: .8em;
	}
}

// On a phone the row stacks: zone name, title with its tags, then the party, deadline and icons.
// The checkbox stays level with the zone name.
@media screen and (max-width: $tablet) {
	.task:not(.is-quest-line) {
		align-items: flex-start;
		padding-block: .3em;

		.tasktext > span:first-child {
			display: block;
		}

		.tasktext .task-project {
			display: block;
			font-size: .85em;
		}

		.tasktext .dueDate:first-of-type,
		.tasktext :deep(.assignees-list) {
			margin-inline-start: 0;
		}

		// The overlapping avatars leave no room for the names the list shows on phones.
		.tasktext :deep(.assignees-list .username) {
			display: none;
		}

		.favorite {
			align-self: center;
		}
	}
}

// The scoped default above outranks the global difficulty classes, so restate them.
.task.wow-difficulty-trivial { color: var(--wow-difficulty-trivial); }
.task.wow-difficulty-standard { color: var(--wow-difficulty-standard); }
.task.wow-difficulty-difficult { color: var(--wow-difficulty-difficult); }
.task.wow-difficulty-verydifficult { color: var(--wow-difficulty-verydifficult); }
.task.wow-difficulty-impossible { color: var(--wow-difficulty-impossible); }

.subtask-nested {
	margin-inline-start: 1.25em;
}

:deep(.popup.is-open) {
	@include wow-tooltip;
	padding: .75rem;
	color: var(--text);
}
</style>
