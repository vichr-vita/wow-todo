<template>
	<Teleport to="body">
		<Dropdown
			ref="menu"
			class="quest-context-menu"
			:title="task?.title"
			@openChange="onOpenChange"
		>
			<template #trigger>
				<span />
			</template>
			<template
				v-if="task"
				#default="{close}"
			>
				<DropdownItem
					data-sound="window-open"
					@click="run(close, openDetail)"
				>
					{{ $t('task.contextMenu.open') }}
				</DropdownItem>
				<DropdownItem
					data-sound="click"
					@click="run(close, openInNewTab)"
				>
					{{ $t('task.contextMenu.openInNewTab') }}
				</DropdownItem>

				<template v-if="canEdit">
					<DropdownItem @click="run(close, toggleDone)">
						{{ task.done ? $t('task.contextMenu.reopen') : $t('task.contextMenu.complete') }}
					</DropdownItem>
					<DropdownItem @click="run(close, toggleTracked)">
						{{ task.is_favorite ? $t('task.detail.actions.unfavorite') : $t('task.detail.actions.favorite') }}
					</DropdownItem>

					<div
						class="dropdown-divider"
						role="separator"
					/>

					<DropdownSubmenu
						:label="$t('task.attributes.dueDate')"
						:hint="dueDate ? formatDate(dueDate, 'ddd D MMM') : undefined"
					>
						<DropdownItem
							v-for="shortcut in dateShortcuts"
							:key="shortcut.key"
							:choice="dueDate !== null && isSameDay(dueDate, shortcut.date) ? 'checked' : 'unchecked'"
							:hint="formatDate(shortcut.date, 'ddd D MMM')"
							data-sound="click"
							@click="run(close, () => setDeadline(shortcut.date))"
						>
							{{ $t(`input.datepicker.${shortcut.key}`) }}
						</DropdownItem>
						<div
							class="dropdown-divider"
							role="separator"
						/>
						<DropdownItem
							:choice="dueDate === null ? 'checked' : 'unchecked'"
							data-sound="click"
							@click="run(close, () => setDeadline(null))"
						>
							{{ $t('task.contextMenu.noDeadline') }}
						</DropdownItem>
					</DropdownSubmenu>

					<DropdownSubmenu
						:label="$t('task.attributes.priority')"
						:hint="$t(difficultyLabelKey(task.priority))"
					>
						<DropdownItem
							v-for="priority in priorities"
							:key="priority"
							:choice="(task.priority ?? PRIORITIES.UNSET) === priority ? 'checked' : 'unchecked'"
							data-sound="click"
							@click="run(close, () => setPriority(priority))"
						>
							<span :class="difficultyClass(priority)">{{ $t(difficultyLabelKey(priority)) }}</span>
						</DropdownItem>
					</DropdownSubmenu>

					<DropdownSubmenu
						v-if="board && board.buckets.length > 1"
						:label="$t('task.contextMenu.moveToStage')"
						:hint="board.buckets.find(bucket => bucket.id === board?.currentBucketId)?.title"
					>
						<DropdownItem
							v-for="bucket in board.buckets"
							:key="bucket.id"
							:choice="bucket.id === board.currentBucketId ? 'checked' : 'unchecked'"
							data-sound="click"
							@click="run(close, () => moveToBucket(bucket.id))"
						>
							{{ bucket.title }}
						</DropdownItem>
					</DropdownSubmenu>

					<DropdownSubmenu
						v-if="zones.length > 1"
						:label="$t('task.contextMenu.moveToZone')"
						:hint="currentZone ? getProjectTitle(currentZone) : undefined"
					>
						<DropdownItem
							v-for="option in zones"
							:key="option.zone.id"
							:choice="option.zone.id === task.project_id ? 'checked' : 'unchecked'"
							:style="{paddingInlineStart: `${1 + option.depth * .75}rem`}"
							data-sound="click"
							@click="run(close, () => moveToZone(option.zone))"
						>
							{{ getProjectTitle(option.zone) }}
						</DropdownItem>
					</DropdownSubmenu>
				</template>

				<div
					class="dropdown-divider"
					role="separator"
				/>

				<DropdownItem
					data-sound="click"
					@click="run(close, copyLink)"
				>
					{{ $t('task.contextMenu.copyLink') }}
				</DropdownItem>
				<DropdownItem
					v-if="canEdit"
					data-sound="click"
					@click="run(close, duplicate)"
				>
					{{ $t('task.detail.actions.duplicate') }}
				</DropdownItem>

				<template v-if="canEdit">
					<div
						class="dropdown-divider"
						role="separator"
					/>
					<DropdownItem
						class="has-text-danger"
						data-sound="menu-open"
						@click="run(close, () => { abandoning = task })"
					>
						{{ $t('task.detail.actions.delete') }}
					</DropdownItem>
				</template>
				<DropdownItem
					data-sound="menu-close"
					@click="close()"
				>
					{{ $t('misc.cancel') }}
				</DropdownItem>
			</template>
		</Dropdown>
	</Teleport>
	<AbandonQuestPopup
		:task="abandoning"
		@close="abandoning = null"
		@abandoned="abandoning = null"
	/>
</template>

<script setup lang="ts">
// The right-click menu of a quest, shared by every place that lists quests: the quest log, the
// overview, kanban cards, table rows and gantt bars. Mounted once for the whole app; surfaces open it
// with `openQuestMenu()` from `useQuestMenu`. Like the game's unit menu it prints the quest's name in
// gold on top, then the common actions, the attribute submenus, and Abandon and Cancel at the bottom.
// Without write access to the quest's zone only the entries that change nothing remain.
import {computed, onBeforeUnmount, onMounted, ref, shallowRef, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRouter} from 'vue-router'
import {useEventListener} from '@vueuse/core'

import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import DropdownSubmenu from '@/components/misc/DropdownSubmenu.vue'
import AbandonQuestPopup from '@/components/quest-log/AbandonQuestPopup.vue'

import type {Task as ITask} from '@/client/generated'
import type {ProjectResponse} from '@/client/queries/projects'
import {
	useDuplicateTaskMutation,
	useFavoriteTaskMutation,
	useMoveTaskMutation,
	useUpdateTaskMutation,
} from '@/client/queries/taskMutations'
import {useProjects} from '@/composables/useProjects'
import {useCopyToClipboard} from '@/composables/useCopyToClipboard'
import {questMenuHost, questMenuRequest, type QuestMenuBoard} from '@/composables/useQuestMenu'
import {PERMISSIONS} from '@/constants/permissions'
import {PRIORITIES} from '@/constants/priorities'
import {getProjectTitle} from '@/helpers/getProjectTitle'
import {isSameDay} from '@/helpers/time/dateMath'
import {buildDateShortcuts} from '@/helpers/time/dateShortcuts'
import {formatDate} from '@/helpers/time/formatDate'
import {getDateWithTime} from '@/helpers/time/getDateWithTime'
import {difficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {playSound} from '@/helpers/wowSound'
import {success} from '@/message'

const {t} = useI18n({useScope: 'global'})
const router = useRouter()
const projectList = useProjects()
const copy = useCopyToClipboard()

const updateTask = useUpdateTaskMutation(true)
const favoriteTask = useFavoriteTaskMutation()
const duplicateTask = useDuplicateTaskMutation()
const moveTask = useMoveTaskMutation()

const menu = ref<InstanceType<typeof Dropdown> | null>(null)
const task = shallowRef<ITask | null>(null)
const board = shallowRef<QuestMenuBoard | undefined>(undefined)
const abandoning = ref<ITask | null>(null)
let target: HTMLElement | null = null

onMounted(() => { questMenuHost.mounted++ })
onBeforeUnmount(() => { questMenuHost.mounted-- })

watch(questMenuRequest, request => {
	if (request === null) {
		return
	}
	target?.removeAttribute('data-menu-target')
	task.value = request.task
	board.value = request.board
	target = request.target
	target?.setAttribute('data-menu-target', '')
	void menu.value?.openAt(request.point)
})

function onOpenChange(isOpen: boolean) {
	if (!isOpen) {
		target?.removeAttribute('data-menu-target')
		target = null
		questMenuRequest.value = null
	}
}

// The menu hangs where the quest was, so scrolling the quest away closes it. Scrolling another
// pane, such as the quest log's detail page that a right click selects into, leaves it open.
useEventListener(window, 'scroll', (event: Event) => {
	const scrolled = event.target
	if (target === null || !(scrolled instanceof Node)) {
		return
	}
	if (scrolled === document || scrolled.contains(target)) {
		menu.value?.close()
	}
}, {capture: true, passive: true})

useEventListener(window, 'resize', () => menu.value?.close())

// Every entry closes the menu first, so a toast or popup it opens is not covered by it.
function run(close: () => void, action: () => unknown) {
	close()
	void action()
}

const zone = computed(() => projectList.projects[task.value?.project_id ?? 0])
const canEdit = computed(() => zone.value !== undefined
	&& !zone.value.is_archived
	&& (zone.value.max_permission ?? PERMISSIONS.READ) > PERMISSIONS.READ)

const detailRoute = computed(() => ({name: 'task.detail', params: {id: task.value?.id}}))

function openDetail() {
	void router.push(detailRoute.value)
}

function openInNewTab() {
	window.open(router.resolve(detailRoute.value).href, '_blank', 'noopener')
}

async function copyLink() {
	await copy(new URL(router.resolve(detailRoute.value).href, window.location.origin).href)
	success({message: t('task.contextMenu.linkCopied')})
}

function hasDate(value: string | null | undefined): value is string {
	return typeof value === 'string' && value !== '' && new Date(value).getTime() > 0
}

const dueDate = computed(() => hasDate(task.value?.due_date) ? new Date(task.value.due_date) : null)
// Built when the menu opens, so "Today" never goes stale while the app stays open overnight.
// In date order, so "Later This Week" comes before "This Weekend".
const dateShortcuts = computed(() => task.value
	? buildDateShortcuts().sort((a, b) => a.date.getTime() - b.date.getTime())
	: [])
const priorities = Object.values(PRIORITIES)

function save(changes: Partial<ITask>) {
	const current = task.value
	if (current?.id === undefined) {
		return Promise.resolve(undefined)
	}
	return updateTask.mutateAsync({...current, ...changes, id: current.id})
}

// A picked day keeps the quest's own time of day; a quest without a deadline gets the default time.
// The toast after a change made from a submenu, with Undo restoring the quest as it was before.
function confirmChange(message: string, before: ITask) {
	success({message}, [{
		title: t('task.undo'),
		callback: () => updateTask.mutate({...before, id: before.id!}),
	}])
}

async function setDeadline(day: Date | null) {
	const before = task.value
	if (before === null) {
		return
	}
	if (day === null) {
		await save({due_date: ''})
		confirmChange(t('task.contextMenu.deadlineCleared'), before)
		return
	}
	let date = getDateWithTime(day)
	if (dueDate.value !== null) {
		date = new Date(day)
		date.setHours(dueDate.value.getHours(), dueDate.value.getMinutes(), 0, 0)
	}
	await save({due_date: date.toISOString()})
	confirmChange(t('task.contextMenu.deadlineSet', {date: formatDate(date, 'dddd D MMMM')}), before)
}

async function setPriority(priority: number) {
	const before = task.value
	if (before === null) {
		return
	}
	await save({priority})
	confirmChange(t('task.contextMenu.difficultySet', {difficulty: t(difficultyLabelKey(priority))}), before)
}

async function toggleDone() {
	const original = task.value
	if (original?.id === undefined) {
		return
	}
	const done = !original.done
	await updateTask.mutateAsync({...original, id: original.id, done})
	if (done) {
		playSound('quest-complete')
	}
	success({message: done ? t('task.doneSuccess') : t('task.undoneSuccess')}, [{
		title: t('task.undo'),
		callback: () => updateTask.mutate({...original, id: original.id!}),
	}])
}

async function toggleTracked() {
	const current = task.value
	if (current?.id === undefined) {
		return
	}
	playSound('quest-update')
	const updated = await favoriteTask.mutateAsync({...current, id: current.id})
	success({message: updated.is_favorite ? t('task.contextMenu.tracked') : t('task.contextMenu.untracked')})
}

async function moveToBucket(bucketId: number) {
	const current = task.value
	const currentBoard = board.value
	if (current?.id === undefined || currentBoard === undefined || bucketId === currentBoard.currentBucketId) {
		return
	}
	await moveTask.mutateAsync({project: currentBoard.projectId, view: currentBoard.viewId, bucket: bucketId, task: current})
}

// The writable, unarchived zones as a tree: each child follows its parent, indented one step.
const zones = computed(() => {
	const result: {zone: ProjectResponse, depth: number}[] = []
	const visit = (projects: ProjectResponse[], depth: number) => {
		for (const project of projects) {
			if (project.is_archived) {
				continue
			}
			if ((project.max_permission ?? PERMISSIONS.READ) > PERMISSIONS.READ) {
				result.push({zone: project, depth})
			}
			visit(projectList.getChildProjects(project.id), depth + 1)
		}
	}
	visit(projectList.notArchivedRootProjects, 0)
	return result
})
const currentZone = computed(() => zone.value)

async function moveToZone(target: ProjectResponse) {
	const current = task.value
	if (current?.id === undefined || target.id === current.project_id) {
		return
	}
	const fromZone = current.project_id
	await save({project_id: target.id})
	success({message: t('task.contextMenu.movedToZone', {zone: getProjectTitle(target)})}, [{
		title: t('task.undo'),
		callback: () => updateTask.mutate({...current, id: current.id!, project_id: fromZone}),
	}])
}

async function duplicate() {
	const current = task.value
	if (current?.id === undefined) {
		return
	}
	const copied = await duplicateTask.mutateAsync(current.id)
	success({message: t('task.detail.duplicateSuccess')}, [{
		title: t('task.contextMenu.open'),
		callback: () => router.push({name: 'task.detail', params: {id: copied.id}}),
	}])
}
</script>

<style scoped lang="scss">
// Detached from any trigger, the menu hangs from the page itself.
.quest-context-menu {
	position: absolute;
	inset-block-start: 0;
	inset-inline-start: 0;

	:deep(.dropdown-menu) {
		z-index: 40;
		min-inline-size: 13rem;
		max-inline-size: min(20rem, calc(100vw - 1rem));
	}
}
</style>
