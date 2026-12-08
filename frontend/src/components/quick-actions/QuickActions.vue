<template>
	<Modal
		:enabled="active"
		:overflow="isNewTaskCommand"
		variant="top"
		:aria-label="$t('quickActions.title')"
		@close="dismissQuickActions"
	>
		<div
			ref="quickActionsCard"
			class="card quick-actions"
			:class="{'is-quick-add-mode': isQuickAddMode}"
			:style="isQuickAddMode ? {maxHeight: quickEntryMaxHeight + 'px', overflowY: 'auto'} : undefined"
		>
			<div
				v-if="!isQuickAddMode"
				class="quick-actions__header"
				aria-hidden="true"
			>
				{{ $t('quickActions.heading') }}
			</div>
			<div
				class="action-input"
				:class="{'has-active-cmd': selectedCmd !== null}"
			>
				<div
					v-if="selectedCmd !== null"
					class="active-cmd tag"
				>
					{{ selectedCmd.title }}
				</div>
				<input
					ref="searchInput"
					v-focus
					:value="query"
					class="input"
					:class="{'is-loading': loading}"
					:placeholder="placeholder"
					:aria-label="$t('quickActions.heading')"
					@input="updateQuery"
					@keyup="search"
					@keydown.down.prevent="select(0, 0)"
					@keyup.prevent.delete="unselectCmd"
					@keydown.prevent.enter="onEnter"
					@keydown.prevent.esc="dismissQuickActions"
				>
				<QuickAddMagic
					v-if="isNewTaskCommand"
				/>
				<BaseButton
					:aria-label="$t('misc.closeQuickActions')"
					class="close"
					@click="dismissQuickActions"
				>
					<Icon icon="times" />
				</BaseButton>
			</div>

			<div
				v-if="isNewTaskCommand && prefillDescription !== null"
				class="prefill-description"
			>
				<Icon icon="link" />
				<span class="prefill-description-title">{{ prefillDescription.url || prefillDescription.description }}</span>
				<BaseButton
					:aria-label="$t('quickActions.removePrefillDescription')"
					class="prefill-description-remove"
					@click="removePrefillDescription"
				>
					<Icon icon="times" />
				</BaseButton>
			</div>

			<div
				v-if="hintText !== '' && !isNewTaskCommand"
				v-tooltip="hintTooltip"
				class="help"
			>
				{{ hintText }}
			</div>

			<div
				class="is-sr-only"
				role="status"
				aria-live="polite"
			>
				{{ resultAnnouncement }}
			</div>

			<div
				v-if="selectedCmd === null"
				class="results"
			>
				<div
					v-for="(r, k) in results"
					:key="k"
					class="result"
				>
					<span class="result-title">
						{{ r.title }}
					</span>
					<div class="result-items">
						<BaseButton
							v-for="(i, key) in r.items"
							:key="key"
							:ref="(el: Element | ComponentPublicInstance | null) => setResultRefs(el, k, key)"
							class="result-item-button"
							:class="{'is-strikethrough': isDone(i)}"
							data-sound="click"
							@keydown.up.prevent="select(k, key - 1)"
							@keydown.down.prevent="select(k, key + 1)"
							@click.prevent.stop="doAction(r.type, i)"
							@keyup.prevent.enter="doAction(r.type, i)"
							@keydown.prevent.esc="dismissQuickActions"
						>
							<template v-if="r.type === ACTION_TYPE.TASK">
								<SingleTaskInlineReadonly
									:task="i as ITask"
									:show-project="true"
								/>
								<span
									v-if="isDone(i)"
									class="is-sr-only"
								>{{ $t('task.attributes.done') }}</span>
							</template>
							<template v-else>
								<img
									class="result-icon"
									:src="resultIcon(r.type, i)"
									alt=""
								>
								{{ i.title }}
							</template>
							<span class="is-sr-only">{{ r.typeLabel }}</span>
						</BaseButton>
					</div>
				</div>
				<!-- Like the auction house's empty browse list. The live region above
				     already announces it, so screen readers skip this copy. -->
				<p
					v-if="showNoResults"
					class="no-results"
					aria-hidden="true"
				>
					{{ $t('quickActions.noResults') }}
				</p>
			</div>
		</div>
	</Modal>
</template>

<script setup lang="ts">
import {type ComponentPublicInstance, computed, ref, watch, watchEffect, onBeforeUnmount} from 'vue'
import {useQuickAddMode} from '@/composables/useQuickAddMode'
import {useI18n} from 'vue-i18n'
import {useRouter} from 'vue-router'

import {useTasks} from '@/composables/useTasks'
import {useQueries} from '@tanstack/vue-query'
import {teamSearchQuery, useCreateTeamMutation} from '@/client/queries/teams'
import type {Team as ITeam} from '@/client/generated'
import {refDebounced} from '@vueuse/core'

import BaseButton from '@/components/base/BaseButton.vue'
import QuickAddMagic from '@/components/tasks/partials/QuickAddMagic.vue'
import SingleTaskInlineReadonly from '@/components/tasks/partials/SingleTaskInlineReadonly.vue'

import {useBaseStore} from '@/stores/base'
import {useProjects} from '@/composables/useProjects'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {NoProjectError, useQuickAddTask} from '@/composables/useQuickAddTask'
import {useAuthStore} from '@/stores/auth'
import {useLabels} from '@/composables/useLabels'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {quickAddPrefillDescription, type QuickAddPrefill} from '@/helpers/quickAddPrefill'

import {getHistory} from '@/modules/projectHistory'
import {parseTaskText, PREFIXES, PrefixMode} from '@/modules/quickAddMagic'
import {error, success} from '@/message'
import {playSound} from '@/helpers/wowSound'

import type {Task as ITask, Label} from '@/client/generated'
import type {TaskFilterParams} from '@/client/queries/tasks'
import {
	createProjectDraft,
	isSavedFilterProject,
	useCreateProjectMutation,
	type ProjectResponse,
} from '@/client/queries/projects'

const {t} = useI18n({useScope: 'global'})
const router = useRouter()

const baseStore = useBaseStore()
const projectList = useProjects()
const createProjectMutation = useCreateProjectMutation()
const {currentProject: selectedProject} = useCurrentProject()
const {filterLabelsByQuery, getLabelsByExactTitles} = useLabels()
const {createNewTask} = useQuickAddTask()
const authStore = useAuthStore()

const {isQuickAddMode} = useQuickAddMode()

type QuickActionItem = Command | ITask | ProjectResponse | (ITeam & {title: string}) | Label

enum ACTION_TYPE {
	CMD = 'cmd',
	TASK = 'task',
	PROJECT = 'project',
	TEAM = 'team',
	LABELS = 'labels',
}

enum COMMAND_TYPE {
	NEW_TASK = 'newTask',
	NEW_PROJECT = 'newProject',
	NEW_TEAM = 'newTeam',
}

enum SEARCH_MODE {
	ALL = 'all',
	TASKS = 'tasks',
	PROJECTS = 'projects',
	TEAMS = 'teams',
}

const query = ref('')
const selectedCmd = ref<Command | null>(null)
const prefillDescription = ref<Pick<QuickAddPrefill, 'url' | 'description'> | null>(null)

const taskSearchParams = ref<TaskFilterParams | null>(null)
const taskQuery = useTasks(
	() => ({params: taskSearchParams.value ?? {}}),
	{enabled: () => taskSearchParams.value !== null},
)
const foundTasks = computed(() => taskSearchParams.value
	? taskQuery.tasks.value
	: [])

const createTeamMutation = useCreateTeamMutation()

const active = computed(() => baseStore.quickActionsActive)

watchEffect(() => {
	if (!active.value) {
		reset()
	}
})

let focusRafId: number | null = null

watchEffect(() => {
	if (active.value) {
		if (isQuickAddMode) {
			selectedCmd.value = commands.value.newTask
		}

		// The input may not be focusable yet due to:
		// 1. Modal mounts the <dialog> via v-if and then calls showModal() in a
		//    follow-up flush, so v-focus fires while the dialog is still closed
		//    and the focus() call is dropped.
		// 2. In quick-add mode the Electron window isn't visible until
		//    did-finish-load.
		// Retry with rAF until focus actually lands on the input.
		const tryFocus = () => {
			if (!active.value) {
				focusRafId = null
				return
			}
			if (searchInput.value) {
				searchInput.value.focus()
				if (document.activeElement === searchInput.value) {
					focusRafId = null
					return
				}
			}
			focusRafId = requestAnimationFrame(tryFocus)
		}
		focusRafId = requestAnimationFrame(tryFocus)
	} else if (focusRafId !== null) {
		cancelAnimationFrame(focusRafId)
		focusRafId = null
	}
})

function closeQuickActions() {
	baseStore.setQuickActionsActive(false)
}

// Closes the dialog on the user's own request (close box, Escape, click outside), with the menu sound.
// Closes the search from its close button, the dialog's close request, and Escape anywhere in it.
// Escape handlers prevent the keydown default, so the Modal does not blur the search box first
// and closing does not leave fullscreen.
function dismissQuickActions() {
	playSound('menu-close')
	closeQuickActions()
}

function removePrefillDescription() {
	prefillDescription.value = null
	searchInput.value?.focus()
}

const foundProjects = computed(() => {
	const {project, text, labels, assignees} = parsedQuery.value

	if (project !== null) {
		return projectList.searchProjectAndFilter(project ?? text)
			.filter(p => Boolean(p))
	}

	if (labels.length > 0 || assignees.length > 0) {
		return []
	}

	if (text === '') {
		const history = getHistory()
		return history.map((p) => projectList.projects[p.id])
			.filter(p => Boolean(p))
	}

	return projectList.searchProjectAndFilter(project ?? text)
		.filter(p => Boolean(p))
})

const foundLabels = computed(() => {
	const {labels, text} = parsedQuery.value
	if (text === '' && labels.length === 0) {
		return []
	}

	if (labels.length > 0) {
		return filterLabelsByQuery([], labels[0])
	}

	return filterLabelsByQuery([], text)
})

// FIXME: use fuzzysearch
const foundCommands = computed(() => availableCmds.value.filter((a) =>
	a.title.toLowerCase().includes(query.value.toLowerCase()),
))

interface Result {
	type: ACTION_TYPE
	title: string
	// singular, unlike the plural group heading in `title`: it is announced per item
	typeLabel: string
	items: QuickActionItem[]
}

const results = computed<Result[]>(() => {
	return [
		{
			type: ACTION_TYPE.CMD,
			title: t('quickActions.commands'),
			typeLabel: t('quickActions.resultTypes.command'),
			items: foundCommands.value,
		},
		{
			type: ACTION_TYPE.PROJECT,
			title: t('quickActions.projects'),
			typeLabel: t('quickActions.resultTypes.project'),
			items: foundProjects.value,
		},
		{
			type: ACTION_TYPE.TASK,
			title: t('quickActions.tasks'),
			typeLabel: t('quickActions.resultTypes.task'),
			items: foundTasks.value,
		},
		{
			type: ACTION_TYPE.LABELS,
			title: t('quickActions.labels'),
			typeLabel: t('quickActions.resultTypes.label'),
			items: foundLabels.value,
		},
		{
			type: ACTION_TYPE.TEAM,
			title: t('quickActions.teams'),
			typeLabel: t('quickActions.resultTypes.team'),
			items: foundTeams.value,
		},
	].filter((i) => i.items.length > 0)
})

function isDone(item: QuickActionItem): boolean {
	return 'done' in item && Boolean(item.done)
}

interface Command {
	type: COMMAND_TYPE
	title: string
	placeholder: string
	action: () => Promise<void>
}

const commands = computed<{ [key in COMMAND_TYPE]: Command }>(() => ({
	newTask: {
		type: COMMAND_TYPE.NEW_TASK,
		title: t('quickActions.cmds.newTask'),
		placeholder: t('quickActions.newTask'),
		action: newTask,
	},
	newProject: {
		type: COMMAND_TYPE.NEW_PROJECT,
		title: t('quickActions.cmds.newProject'),
		placeholder: t('quickActions.newProject'),
		action: newProject,
	},
	newTeam: {
		type: COMMAND_TYPE.NEW_TEAM,
		title: t('quickActions.cmds.newTeam'),
		placeholder: t('quickActions.newTeam'),
		action: newTeam,
	},
}))

// Classic edit boxes are empty; only a chosen command says what to type.
const placeholder = computed(() => selectedCmd.value?.placeholder ?? '')

watch(active, isActive => {
	const prefill = baseStore.quickAddPrefill
	if (!isActive || prefill === null) {
		return
	}
	selectedCmd.value = commands.value.newTask
	// Quoted so quick add magic leaves a page title like "Plan for tomorrow" alone.
	query.value = prefill.title === '' ? '' : `"${prefill.title}"`
	prefillDescription.value = prefill.url === '' && prefill.description === '' ? null : {url: prefill.url, description: prefill.description}
}, {immediate: true})

const currentProject = computed(() => {
	if (!selectedProject.value || isSavedFilterProject(selectedProject.value)) {
		return null
	}

	return selectedProject.value
})

const hintText = computed(() => {
	if (selectedCmd.value !== null && currentProject.value !== null) {
		switch (selectedCmd.value.type) {
			case COMMAND_TYPE.NEW_TASK:
				return t('quickActions.createTask', {
					title: currentProject.value.title,
				})
			case COMMAND_TYPE.NEW_PROJECT:
				return t('quickActions.createProject')
		}
	}
	return t('quickActions.hintShort')
})

// The prefix help stays one hover away, in the tooltip of the hint line.
const hintTooltip = computed(() => {
	if (selectedCmd.value !== null) {
		return ''
	}
	const prefixes =
		PREFIXES[authStore.settings.frontend_settings.quick_add_magic_mode] ?? PREFIXES[PrefixMode.Default]
	return t('quickActions.hint', {...prefixes})
})

const COMMAND_ICONS: Record<COMMAND_TYPE, string> = {
	[COMMAND_TYPE.NEW_TASK]: 'gossipframe/availablequesticon',
	[COMMAND_TYPE.NEW_PROJECT]: 'icons/inv_misc_map_01',
	[COMMAND_TYPE.NEW_TEAM]: 'icons/inv_misc_tabardpvp_01',
}

// The item icon of a non-quest result row, matching the icons of the sidebar pages.
function resultIcon(type: ACTION_TYPE, item: QuickActionItem): string {
	let icon = 'icons/inv_misc_map_01'
	if (type === ACTION_TYPE.CMD) {
		icon = COMMAND_ICONS[(item as Command).type]
	} else if (type === ACTION_TYPE.TEAM) {
		icon = 'icons/inv_misc_tabardpvp_01'
	} else if (type === ACTION_TYPE.LABELS) {
		icon = 'icons/inv_misc_ribbon_01'
	} else if (isSavedFilterProject(item as Partial<ProjectResponse>)) {
		icon = 'icons/inv_misc_spyglass_02'
	}
	return `/wow/textures/${icon}.png`
}

const availableCmds = computed(() => {
	return [
		commands.value.newTask,
		commands.value.newProject,
		commands.value.newTeam,
	]
})

const parsedQuery = computed(() => parseTaskText(query.value, authStore.settings.frontend_settings.quick_add_magic_mode))

const searchMode = computed(() => {
	if (query.value === '') {
		return SEARCH_MODE.ALL
	}

	const {text, project, labels, assignees} = parsedQuery.value
	if (assignees.length === 0 && text !== '') {
		return SEARCH_MODE.TASKS
	}

	if (
		assignees.length === 0 &&
		project !== null &&
		text === '' &&
		labels.length === 0
	) {
		return SEARCH_MODE.PROJECTS
	}

	if (
		assignees.length > 0 &&
		project === null &&
		text === '' &&
		labels.length === 0
	) {
		return SEARCH_MODE.TEAMS
	}

	return SEARCH_MODE.ALL
})

const isNewTaskCommand = computed(() => (
	selectedCmd.value !== null &&
	selectedCmd.value.type === COMMAND_TYPE.NEW_TASK
))

const taskSearchTimeout = ref<ReturnType<typeof setTimeout> | null>(null)

function searchTasks() {
	if (
		searchMode.value !== SEARCH_MODE.ALL &&
		searchMode.value !== SEARCH_MODE.TASKS &&
		searchMode.value !== SEARCH_MODE.PROJECTS
	) {
		taskSearchParams.value = null
		return
	}

	if (selectedCmd.value !== null) {
		return
	}

	if (taskSearchTimeout.value !== null) {
		clearTimeout(taskSearchTimeout.value)
		taskSearchTimeout.value = null
	}

	const {text, project: projectName, labels} = parsedQuery.value

	const filters: string[] = []

	if (projectName !== null) {
		const project = projectList.findProjectByExactname(projectName)
		// A partial zone name matches no zone yet, and an empty filter would list every quest.
		if (project === null) {
			taskSearchParams.value = null
			return
		}
		filters.push('project = ' + project.id)
	}

	if (labels.length > 0) {
		const labelIds = getLabelsByExactTitles(labels)
			.map(label => label.id)
			.filter((id): id is number => typeof id === 'number')
		// No tag by that name means no quest carries it; an empty filter would list every quest.
		if (labelIds.length === 0) {
			taskSearchParams.value = null
			return
		}
		filters.push('labels in ' + labelIds.join(', '))
	}
	const filter = filters.join(' && ')

	const params: Partial<TaskFilterParams> = {
		q: text,
		// undone tasks first, most relevant first within each group (relevance is
		// only honored on backends that can score the search, see the API docs)
		sort_by: ['done', 'relevance'],
		filter,
	}

	taskSearchTimeout.value = setTimeout(async () => {
		taskSearchParams.value = params
	}, 150)
}

// Guilds are found by the assignee prefix, or by plain text the way zones and tags are.
const teamSearchTerms = computed(() => {
	const {assignees, text} = parsedQuery.value
	if (assignees.length > 0) {
		return assignees
	}
	return text !== '' ? [text] : []
})
const teamSearches = refDebounced(teamSearchTerms, 150)
const teamQueries = useQueries({
	queries: computed(() => active.value && query.value !== '' && selectedCmd.value === null &&
		searchMode.value !== SEARCH_MODE.PROJECTS
		? teamSearches.value.map(search => teamSearchQuery(search)) : []),
})
const foundTeams = computed(() => teamQueries.value.flatMap(result => result.data ?? []).map(team => ({...team, title: team.name ?? ''})))
const teamSearchLoading = computed(() => teamQueries.value.some(result => result.isFetching))
const loading = useDelayedLoading(() =>
	taskQuery.isFetching.value ||
	projectList.isLoading ||
	teamSearchLoading.value || createTeamMutation.isPending.value,
)

// Not v-model: it ignores input during IME composition, and Android keyboards
// compose every word. The query would lag behind and the results re-render
// under the finger once tapping one commits the composition.
function updateQuery(event: Event) {
	query.value = (event.target as HTMLInputElement).value
}

function search() {
	searchTasks()
}

const searchInput = ref<HTMLElement | null>(null)
const quickActionsCard = ref<HTMLElement | null>(null)

const QUICK_ENTRY_WIDTH = 680
const quickEntryMaxHeight = Math.round(window.screen.availHeight * 0.7)
let resizeObserver: ResizeObserver | null = null

if (isQuickAddMode) {
	watch(quickActionsCard, (el) => {
		resizeObserver?.disconnect()
		if (!el) return
		resizeObserver = new ResizeObserver((entries) => {
			for (const entry of entries) {
				const height = Math.min(
					Math.ceil(entry.borderBoxSize[0].blockSize),
					quickEntryMaxHeight,
				)
				window.quickEntry?.resize?.(QUICK_ENTRY_WIDTH, height)
			}
		})
		resizeObserver.observe(el)
	})

	onBeforeUnmount(() => {
		resizeObserver?.disconnect()
	})
}

async function doAction(type: ACTION_TYPE, item: QuickActionItem) {
	switch (type) {
		case ACTION_TYPE.PROJECT:
			closeQuickActions()
			if (!isQuickAddMode) {
				await router.push({
					name: 'project.index',
					params: {projectId: (item as ProjectResponse).id},
				})
			}
			break
		case ACTION_TYPE.TASK:
			if (isQuickAddMode) {
				const channel = new BroadcastChannel('vikunja-task-updates')
				channel.postMessage({type: 'task-created-open', taskId: (item as ITask).id})
				channel.close()
				window.quickEntry?.showMainWindow()
			} else {
				await router.push({
					name: 'task.detail',
					params: {id: (item as ITask).id},
				})
			}
			closeQuickActions()
			break
		case ACTION_TYPE.TEAM:
			closeQuickActions()
			if (!isQuickAddMode) {
				await router.push({
					name: 'teams.edit',
					params: {id: (item as ITeam).id},
				})
			}
			break
		case ACTION_TYPE.CMD:
			query.value = ''
			selectedCmd.value = item as Command
			searchInput.value?.focus()
			break
		case ACTION_TYPE.LABELS: {
			const title = item.title ?? ''
			if (/\s/.test(title)) {
				query.value = '*"' + title + '"'
			} else {
				query.value = '*' + title
			}
			searchInput.value?.focus()
			searchTasks()
			break
		}
	}
}

let openTaskAfterCreate = false

function onEnter(event: KeyboardEvent) {
	openTaskAfterCreate = event.ctrlKey || event.metaKey
	doCmd()
}

async function doCmd() {
	// Enter on a search runs the top result, the row a player would pick first. Without a
	// search it only runs a lone result, so an empty box never fires a command by accident.
	const result = results.value[0]
	const isOnlyResult = results.value.length === 1 && result?.items.length === 1
	if (selectedCmd.value === null && result && (isOnlyResult || query.value !== '')) {
		doAction(result.type, result.items[0])
		openTaskAfterCreate = false
		return
	}

	if (selectedCmd.value === null || query.value === '') {
		openTaskAfterCreate = false
		return
	}

	if (!isQuickAddMode) {
		closeQuickActions()
	}
	await selectedCmd.value.action()
}

async function newTask() {
	let projectId = authStore.settings.default_project_id
	if (currentProject.value?.id && currentProject.value.id > 0) {
		projectId = currentProject.value.id
	}
	let task
	try {
		task = await createNewTask({
			title: query.value,
			project_id: projectId,
			description: prefillDescription.value === null ? undefined : quickAddPrefillDescription(prefillDescription.value),
		})
	} catch (e) {
		if (!(e instanceof NoProjectError)) throw e
		error({message: t('project.create.addProjectRequired')})
		return
	}
	success({message: t('task.createSuccess')})

	if (isQuickAddMode) {
		const channel = new BroadcastChannel('vikunja-task-updates')
		const type = openTaskAfterCreate ? 'task-created-open' : 'task-created'
		channel.postMessage({type, taskId: task.id})
		channel.close()

		if (openTaskAfterCreate) {
			window.quickEntry?.showMainWindow()
		}

		closeQuickActions()
		openTaskAfterCreate = false
		return
	}

	await router.push({name: 'task.detail', params: {id: task.id}})
}

async function newProject() {
	const parentProjectId = currentProject.value?.id ?? 0
	const created = await createProjectMutation.mutateAsync(createProjectDraft({
		title: query.value,
		parent_project_id: Math.max(parentProjectId, 0),
	}))
	await router.push({name: 'project.index', params: {projectId: created.id}})
}

async function newTeam() {
	let team
	try {
		team = await createTeamMutation.mutateAsync({name: query.value})
	} catch {
		return
	}
	await router.push({
		name: 'teams.edit',
		params: {id: team.id},
	})
}

type BaseButtonInstance = InstanceType<typeof BaseButton>
const resultRefs = ref<(BaseButtonInstance | null)[][]>([])

function setResultRefs(el: Element | ComponentPublicInstance | null, index: number, key: number) {
	if (resultRefs.value[index] === undefined) {
		resultRefs.value[index] = []
	}

	resultRefs.value[index][key] = el as (BaseButtonInstance | null)
}

function select(parentIndex: number, index: number) {
	if (index < 0 && parentIndex === 0) {
		searchInput.value?.focus()
		return
	}
	if (index < 0) {
		parentIndex--
		index = results.value[parentIndex].items.length - 1
	}
	let elems: BaseButtonInstance | null | undefined = resultRefs.value[parentIndex][index]
	if (results.value[parentIndex].items.length === index) {
		elems = resultRefs.value[parentIndex + 1] ? resultRefs.value[parentIndex + 1][0] : undefined
	}
	if (
		typeof elems === 'undefined'
		/* || elems.length === 0 */
	) {
		return
	}
	if (Array.isArray(elems)) {
		elems[0].focus()
		return
	}
	elems?.focus()
}

function unselectCmd() {
	if (query.value !== '') {
		return
	}
	selectedCmd.value = null
}

function reset() {
	query.value = ''
	selectedCmd.value = null
	prefillDescription.value = null
}

const resultCount = computed(() => results.value.reduce((total, group) => total + group.items.length, 0))
const showNoResults = computed(() => query.value.trim() !== '' && resultCount.value === 0 && !taskQuery.isFetching.value)

// Announce the result count to assistive technology, debounced so it doesn't
// fire on every keystroke while the user is still typing.
const resultAnnouncement = ref('')
let announceTimeout: ReturnType<typeof setTimeout> | null = null
watch(resultCount, count => {
	if (!active.value || selectedCmd.value !== null) {
		return
	}
	if (announceTimeout !== null) {
		clearTimeout(announceTimeout)
	}
	announceTimeout = setTimeout(() => {
		resultAnnouncement.value = t('quickActions.results', count)
	}, 300)
})
watch(active, isActive => {
	if (!isActive) {
		resultAnnouncement.value = ''
	}
})
onBeforeUnmount(() => {
	if (announceTimeout !== null) {
		clearTimeout(announceTimeout)
	}
})
</script>

<style lang="scss" scoped>
// The dialog is a Classic dialog box with the stone header plate on its top edge,
// an edit box for the query and the results as list rows under gold section headers.
.quick-actions {
	@include wow-dialog;
	position: relative;
	// Room for the header plate, which straddles the top edge inside the scrolling modal content.
	margin-block-start: wow-px(26);
	padding: wow-px(22) wow-px(8) wow-px(8);
	color: var(--wow-white);
	text-align: start;
	justify-content: flex-start !important;

	&.is-quick-add-mode {
		padding: 0;
		margin: 0;
		border: none;
		border-image: none;
		background: var(--wow-surface);
	}
}

// The header plate is centred on the top border, as UI-DialogBox-Header sits on the
// Game Menu and the options frames.
.quick-actions__header {
	position: absolute;
	z-index: 1;
	inset-block-start: wow-px(-27);
	inset-inline-start: 50%;
	transform: translateX(-50%);
	inline-size: wow-px(160);
	block-size: wow-px(41);
	padding-block-start: wow-px(10);
	background: url('#{$wow-textures}/ui/dialog-header.png') center / 100% 100% no-repeat;
	@include wow-text-gold;
	font-size: var(--wow-font-size);
	text-align: center;
	white-space: nowrap;
	pointer-events: none;

	[dir="rtl"] & {
		transform: translateX(50%);
	}
}

.action-input {
	display: flex;
	align-items: center;
	gap: wow-px(6);

	.input {
		flex: 1 1 auto;
		min-inline-size: 0;
		block-size: auto;
		padding-block: wow-px(4);
		font-size: 1.1rem;
	}

	// The red close box sits on the dialog's top right corner, like on every Classic frame.
	.close {
		position: absolute;
		z-index: 1;
		inset-block-start: wow-px(-9);
		inset-inline-end: wow-px(-9);
		inline-size: wow-px(28);
		block-size: wow-px(27);
		background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

		&:active {
			background-image: url('#{$wow-textures}/ui/close-down.png');
		}

		:deep(svg) {
			display: none;
		}

		@at-root .no-wow-assets & :deep(svg) {
			display: inline;
			color: var(--wow-gold);
		}
	}
}

.is-quick-add-mode .action-input .close {
	display: none;
}

.active-cmd {
	flex: 0 0 auto;
	padding: wow-px(2) wow-px(6);
	border: 1px solid var(--wow-metal);
	background: rgba(0, 0, 0, .6);
	@include wow-text-gold;
	font-size: var(--wow-font-size);
}

.prefill-description {
	display: flex;
	align-items: center;
	gap: .5rem;
	padding: .35rem .25rem 0;
	color: var(--wow-header);
	font-size: .9rem;
}

.prefill-description-title {
	flex: 1;
	min-inline-size: 0;
	overflow-wrap: anywhere;
}

.prefill-description-remove {
	padding: 0 .5rem;
	color: var(--wow-gold);
}

// GameFontNormalSmall: one line of explanatory text, as under an options panel title.
.help {
	padding: wow-px(6) wow-px(4) 0;
	color: var(--wow-header);
	font-size: .8rem;
	line-height: 1.35;
	text-shadow: 1px 1px 0 #000000;
	cursor: help;
}

.results {
	inline-size: 100%;
}

.result {
	margin-block-start: wow-px(6);
}

.result-title {
	display: block;
	padding: wow-px(2) wow-px(4);
	@include wow-text-gold;
	font-size: var(--wow-font-size);
}

.no-results {
	margin: wow-px(10) 0 wow-px(4);
	@include wow-text-gold;
	text-align: center;
}

.result-items {
	display: flex;
	flex-direction: column;
}

.result-item-button {
	display: flex;
	align-items: center;
	inline-size: 100%;
	min-block-size: wow-px(18);
	padding: wow-px(2) wow-px(8) wow-px(2) wow-px(16);
	border: 0;
	border-radius: 0;
	background: none;
	box-shadow: none;
	@include wow-text-highlight;
	font-family: $wow-font;
	font-size: .95rem;
	text-align: start;
	cursor: pointer;

	&:hover {
		// The game tints this grey texture with the row's colour; multiply does the same here.
		background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat var(--wow-gold);
		background-blend-mode: multiply;
	}

	// Keyboard selection moves focus through the rows; the focused row carries the selection bar.
	&:focus,
	&:focus-visible {
		outline: none;
		background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;
	}

	&.is-strikethrough {
		color: var(--wow-gray);
	}

	.result-icon {
		flex: 0 0 auto;
		inline-size: 1em;
		block-size: 1em;
		margin-inline-end: .5rem;
		border: 1px solid #000000;
	}

	// Quest rows bring their own colours: gray zone, difficulty title, gray deadline.
	:deep(.task) {
		flex: 1 1 auto;
	}

	@at-root .no-wow-assets &:hover,
	.no-wow-assets &:focus {
		background: rgba(255, 209, 0, .2);
	}
}
</style>

<style lang="scss">
// The dialog has its own close box, so the modal's floating one stays hidden.
.modal-container:has(.quick-actions) > .close {
	display: none;
}

// On small screens the modal strips card chrome and stretches cards to full height;
// the search dialog keeps its frame and its natural height.
@media screen and (max-width: $tablet) {
	.modal-content .card.quick-actions:not(.is-quick-add-mode) {
		// The modal's `border: none !important` shorthand also clears the border image.
		border: wow-px(11) solid transparent !important;
		border-image: url('#{$wow-textures}/frames/dialog-border.png') 32 / wow-px(32) round !important;
		min-block-size: 0;
		margin: wow-px(26) .5rem 0 !important;
		inline-size: auto;
	}
}
</style>
