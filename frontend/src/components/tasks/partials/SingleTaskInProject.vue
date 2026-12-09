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
			@contextmenu="openMenu"
		>
			<span
				v-tooltip="!canMarkAsDone ? $t('task.readOnlyCheckbox') : ''"
				class="quest-check"
			>
				<FancyCheckbox
					:model-value="task.done ?? false"
					:disabled="isArchived || disabled || !canMarkAsDone"
					:aria-label="$t('task.detail.markAsDone', {task: task.title})"
					@update:modelValue="markAsDone"
					@click.stop
				/>
			</span>

			<div
				:class="{ 'done': task.done }"
				class="tasktext"
			>
				<span>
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

					<span class="quest-tags">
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
				</span>
			</div>

			<RouterLink
				v-if="zoneShown && project"
				:to="{ name: 'project.index', params: { projectId: task.project_id } }"
				class="task-project"
				@click.stop
			>
				{{ project.title }}
			</RouterLink>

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

			<BaseButton
				v-if="!selectable || task.is_favorite"
				:class="{'is-favorite': task.is_favorite}"
				class="favorite"
				@click.stop="toggleFavorite"
			>
				<span class="is-sr-only">{{
					task.is_favorite ? $t('task.detail.actions.unfavorite') : $t('task.detail.actions.favorite')
				}}</span>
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
						:hide-zone="hideZone"
						class="subtask-nested"
						@select="(selectedSubtask, options) => emit('select', selectedSubtask, options)"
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

import type {Task as ITask} from '@/client/generated'

import TaskGlanceTooltip from '@/components/tasks/partials/TaskGlanceTooltip.vue'
import DeferTask from '@/components/tasks/partials/DeferTask.vue'

import BaseButton from '@/components/base/BaseButton.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import Popup from '@/components/misc/Popup.vue'


import {formatDisplayDate, formatISO, formatDateLong} from '@/helpers/time/formatDate'
import {success} from '@/message'

import {useProjects} from '@/composables/useProjects'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {useUpdateTaskMutation, useFavoriteTaskMutation} from '@/client/queries/taskMutations'
import {useIntervalFn} from '@vueuse/core'
import {playSound} from '@/helpers/wowSound'
import {difficultyClass as questDifficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {TASK_REPEAT_MODES} from '@/types/IRepeatMode'
import {useGlobalNow} from '@/composables/useGlobalNow'
import {openQuestMenu} from '@/composables/useQuestMenu'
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
	hideZone?: boolean,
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
	// `reveal: false` selects without bringing the detail page into view, for a right click.
	'select': [task: ITask, options?: {reveal: boolean}],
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

// The zone prints at the end of the line wherever the list mixes quests of several zones.
// The quest log groups its lines under zone headers instead (`hideZone`).
const zoneShown = computed(() => !props.hideZone
	&& (props.showProject || currentProject.value?.id !== task.value.project_id))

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

// A right click opens the quest menu; in the quest log it also selects the quest, so the
// parchment shows the quest the menu acts on.
function openMenu(event: MouseEvent) {
	if (openQuestMenu(task.value, event) && props.selectable) {
		emit('select', task.value, {reveal: false})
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
// A quest line: the title in its difficulty colour and its tags in parentheses, then the
// zone in grey and the deadline. The white highlight bar follows the pointer and the gold
// one marks the selected quest. The line carries no icons, like the game's own lists.
.task {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	gap: 0 .9em;
	position: relative;
	padding: .15em .4em .15em 1.6em;
	min-block-size: 1.7em;
	cursor: pointer;
	color: var(--wow-gold);
	text-shadow: 1px 1px 0 #000000;

	@media (hover: hover) {
		&:hover {
			background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
			background-blend-mode: screen;
		}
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
		align-items: center;
	}

	.tasktext {
		flex: 1 1 12em;
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}

	.task-link {
		color: inherit;
	}

	// A tag keeps to one piece unless it is longer than the whole line.
	.quest-tag {
		display: inline-block;
		max-inline-size: 100%;
		margin-inline-start: .4em;
		overflow-wrap: anywhere;
	}

	.dueDate {
		flex: 0 0 auto;
		min-inline-size: 8.5em;
		font-size: .9em;
		color: var(--wow-white);
		text-align: end;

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
		flex: 0 0 auto;
		inline-size: auto;
		font-size: .9em;
		color: var(--wow-header);

		&:hover {
			color: var(--wow-white);
		}
	}

	// The game marks a watched quest with a tick. The tick is also the button that untracks
	// it; on a line that is not tracked it only shows under the pointer or keyboard focus.
	.favorite {
		flex: 0 0 auto;
		align-self: center;
		inline-size: 1.25em;
		block-size: 1.1em;
		background: url('#{$wow-textures}/ui/checkbox-check.png') center / 100% 100% no-repeat;
		opacity: 0;

		&.is-favorite {
			opacity: 1;
		}

		&:focus-visible {
			opacity: 1;
		}

		@at-root .no-wow-assets &::before {
			content: '\2713';
			color: var(--wow-gold);
		}
	}

	@media (hover: hover) and (pointer: fine) {
		&:hover .favorite:not(.is-favorite) {
			opacity: .45;
		}
	}

	@media (hover: none) {
		.favorite:not(.is-favorite) {
			display: none;
		}
	}

	// The game's quest log has no check boxes: a quest is completed with the Complete
	// button. The check stays for keyboard and pointer users and shows only under focus or
	// the pointer, in the margin left of the title, as the gossip quest icons: the yellow
	// turn-in "?" on an open quest, the grey one on a completed quest.
	.quest-check {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: .15em;
		transform: translateY(-50%);
		display: inline-flex;
		opacity: 0;

		&:has(:focus-visible) {
			opacity: 1;
		}
	}

	@media (hover: hover) and (pointer: fine) {
		&:hover .quest-check {
			opacity: 1;
		}
	}

	@media (hover: none) {
		.quest-check {
			display: none;
		}
	}

	:deep(.fancy-checkbox) {
		span.fancy-checkbox__content {
			display: none;
		}

		.fancy-checkbox__icon {
			inline-size: 1em;
			block-size: 1em;
			background: url('#{$wow-textures}/gossipframe/activequesticon.png') center / contain no-repeat;
		}

		input:checked + .fancy-checkbox__icon {
			background-image: url('#{$wow-textures}/gossipframe/incompletequesticon.png');
		}
	}

	&.loader-container.is-loading:after {
		inset-block-start: calc(50% - .5rem);
		inset-inline-start: calc(50% - .5rem);
		inline-size: 1rem;
		block-size: 1rem;
	}
}

// The quest log line: one row, tags at the right edge. A title too long for the line wraps
// onto a second one; it is never cut off.
.task.is-quest-line {
	flex-wrap: nowrap;
	gap: 0 .4em;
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
			align-items: baseline;
			min-inline-size: 0;
		}
	}

	:deep(.task-glance-trigger) {
		flex: 0 1 auto;
		min-inline-size: 0;
		margin-inline-end: auto;
		overflow-wrap: anywhere;
	}

	// Tags sit at the right edge and take at most half the line, so a long tag wraps
	// instead of squeezing the title.
	.quest-tags {
		display: flex;
		flex: 0 0 auto;
		flex-wrap: wrap;
		justify-content: flex-end;
		max-inline-size: 50%;
	}

	.quest-tag.is-failed {
		color: var(--wow-red);
	}

	.favorite {
		order: -1;
		position: absolute;
		inset-inline-start: .15em;
		inline-size: 1.1em;
		block-size: 1em;
	}

	// A tracked line shows its tick in the margin, so the check box yields the spot.
	&:has(.favorite) .quest-check {
		display: none;
	}
}

.quest-log.is-stacked .task.is-quest-line {
	padding-block: .2em;
}

// On a phone the line stacks: the title with its tags, then the zone and the deadline in a
// smaller second line, the way the friends list prints a second line under a name.
@media screen and (max-width: $tablet) {
	.task:not(.is-quest-line) {
		padding-block: .3em;

		.tasktext {
			flex-basis: 100%;
		}

		.task-project,
		.dueDate {
			min-inline-size: 0;
			font-size: .85em;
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
