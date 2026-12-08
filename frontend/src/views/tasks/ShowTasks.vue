<template>
	<QuestLogFrame
		v-cy="'showTasks'"
		:title="frameTitle"
		class="show-tasks-frame"
		:collapsible="showAll"
	>
		<template #controls>
			<span class="quest-count">
				<span class="quest-count__label">{{ $t('task.show.countLabel') }}</span>
				{{ tasks?.length ?? 0 }}
			</span>
			<div
				v-if="$slots.accept"
				class="quest-accept"
			>
				<slot name="accept" />
			</div>
			<template v-if="!showAll">
				<DateRangeMenu
					:start="rangeStart"
					:end="rangeEnd"
					:presets="rangePresets"
					:label="$t('misc.dateRange')"
					@update:range="setDate"
				/>
				<FancyCheckbox
					:model-value="showNulls"
					@update:modelValue="setShowNulls"
				>
					{{ $t('task.show.noDates') }}
				</FancyCheckbox>
				<FancyCheckbox
					:model-value="showOverdue"
					@update:modelValue="setShowOverdue"
				>
					{{ $t('task.show.overdue') }}
				</FancyCheckbox>
			</template>
		</template>

		<Message
			v-if="filteredLabels.length > 0"
			class="label-filter-info mbe-2"
		>
			<i18n-t
				keypath="task.show.filterByLabel"
				tag="span"
				class="filter-label-text"
			>
				<template #label>
					<span
						v-for="label in filteredLabels"
						:key="label.id"
						class="filter-tag"
						:style="{'--filter-tag-color': getLabelColor(label) || 'var(--wow-white)'}"
					>{{ label.title }}</span>
				</template>
			</i18n-t>
			<BaseButton
				v-tooltip="$t('task.show.clearLabelFilter')"
				class="clear-filter-button"
				:aria-label="$t('task.show.clearLabelFilter')"
				@click="clearLabelFilter"
			>
				<Icon icon="times" />
			</BaseButton>
		</Message>
		<Message
			v-if="savedFilterIgnored"
			class="mbe-2"
		>
			{{ $t('task.show.savedFilterIgnored') }}
		</Message>

		<WowScrollArea
			v-if="hasTasks"
			class="quest-list loader-container"
			:class="{'is-loading': showLoading}"
		>
			<section
				v-for="group in taskGroups"
				:key="group.key"
				class="quest-group"
			>
				<h3 class="quest-group__header">
					<button
						type="button"
						class="quest-group__toggle"
						:aria-expanded="!collapsedGroups.has(group.key)"
						@click="toggleGroup(group.key)"
					>
						<span
							class="quest-group__icon"
							:class="{'is-collapsed': collapsedGroups.has(group.key)}"
							aria-hidden="true"
						/>
						{{ group.label }}
					</button>
				</h3>
				<ul
					v-show="!collapsedGroups.has(group.key)"
					class="tasks"
				>
					<li
						v-for="task in group.tasks"
						:key="task.id"
					>
						<SingleTaskInProject
							:show-project="true"
							:the-task="task"
							:can-mark-as-done="(projectList.projects[task.project_id]?.max_permission ?? 0) > PERMISSIONS.READ"
							@taskUpdated="updateTasks"
						/>
					</li>
				</ul>
			</section>
		</WowScrollArea>
		<div
			v-else-if="!loading && showNothingToDo"
			class="no-quests"
		>
			<p>{{ $t('task.show.noTasks') }}</p>
			<XButton @click="baseStore.setQuickActionsActive(true)">
				{{ $t('task.show.acceptQuest') }}
			</XButton>
		</div>
		<div
			v-else
			:class="{ 'is-loading': showLoading}"
			class="spinner"
		/>
	</QuestLogFrame>
</template>

<script setup lang="ts">
import {computed, ref, shallowReactive, watch, watchEffect} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {useI18n} from 'vue-i18n'

import {formatDate} from '@/helpers/time/formatDate'
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import {parseDateMath} from '@/helpers/time/parseDateMath'
import {setTitle} from '@/helpers/setTitle'

import BaseButton from '@/components/base/BaseButton.vue'
import Icon from '@/components/misc/Icon'
import Message from '@/components/misc/Message.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import WowScrollArea from '@/components/quest-log/WowScrollArea.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import SingleTaskInProject from '@/components/tasks/partials/SingleTaskInProject.vue'
import DateRangeMenu from '@/components/date/DateRangeMenu.vue'
import type {DateRangePreset, DayRange} from '@/components/date/dayRange'
import {DATE_RANGES} from '@/components/date/dateRanges'
import {useAuthStore} from '@/stores/auth'
import {useBaseStore} from '@/stores/base'
import {useProjects} from '@/composables/useProjects'
import {useLabels} from '@/composables/useLabels'
import {getLabelColor} from '@/composables/useLabelStyles'
import type {TaskFilterParams} from '@/client/queries/tasks'
import {useTasks} from '@/composables/useTasks'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import type {TaskScope} from '@/client/queries/tasks'
import {PERMISSIONS} from '@/constants/permissions'

const props = withDefaults(defineProps<{
	dateFrom?: Date | string,
	dateTo?: Date | string,
	showNulls?: boolean,
	showOverdue?: boolean,
	labelIds?: string[],
}>(), {
	showNulls: false,
	showOverdue: false,
	dateFrom: undefined,
	dateTo: undefined,
	labelIds: undefined,
})

const emit = defineEmits<{
	'tasksLoaded': [loaded: true],
	'clearLabelFilter': [],
}>()

const authStore = useAuthStore()
const baseStore = useBaseStore()
const projectList = useProjects()
const {getLabelById} = useLabels()

const route = useRoute()
const router = useRouter()
const {t} = useI18n({useScope: 'global'})

const taskScope = ref<TaskScope | null>(null)
const taskQuery = useTasks(
	() => taskScope.value ?? {},
	{enabled: () => authStore.authenticated && taskScope.value !== null},
)
const tasks = taskQuery.tasks
const showNothingToDo = ref<boolean>(false)


setTimeout(() => showNothingToDo.value = true, 100)

const showAll = computed(() => typeof props.dateFrom === 'undefined' || typeof props.dateTo === 'undefined')

const filteredLabels = computed(() => {
	if (!props.labelIds || props.labelIds.length === 0) {
		return []
	}
	return props.labelIds
		.map(id => getLabelById(Number(id)))
		.filter(label => label !== null && label !== undefined)
})

const savedFilterIgnored = computed(() => {
	return filteredLabels.value.length > 0
		&& filterIdUsedOnOverview.value
		&& typeof projectList.projects[filterIdUsedOnOverview.value] !== 'undefined'
})

const predefinedRangeTitle = computed(() => {
	// We need to define "key" because it is the first parameter in the array and we need the second
	const predefinedRange = Object.entries(DATE_RANGES)
		.find(([, value]) => props.dateFrom === value[0] && props.dateTo === value[1])
		?.[0]
	return typeof predefinedRange === 'undefined'
		? null
		: t(`input.datepickerRange.ranges.${predefinedRange}`)
})

const pageTitle = computed(() => {
	if (predefinedRangeTitle.value !== null) {
		return predefinedRangeTitle.value
	}

	return showAll.value
		? t('task.show.titleCurrent')
		: t('task.show.fromuntil', {
			from: formatDate(props.dateFrom, 'LL'),
			until: formatDate(props.dateTo, 'LL'),
		})
})
// The frame title stays short so it fits the title bar; the full range is in the dropdown.
const frameTitle = computed(() => {
	if (showAll.value) {
		return t('task.show.titleCurrent')
	}
	return predefinedRangeTitle.value ?? t('navigation.upcoming')
})

const rangePresets = computed<DateRangePreset[]>(() => Object.entries(DATE_RANGES).map(([key, [from, to]]) => ({
	key,
	label: t(`input.datepickerRange.ranges.${key}`),
	from,
	to,
})))

// The range menu shows days: the route's ends as dates, the exclusive end stepped back into its last day.
function asDate(value: Date | string | undefined): Date | null {
	if (value instanceof Date) {
		return value
	}
	return typeof value === 'string' ? parseDateOrNull(value) ?? parseDateMath(value) : null
}

const rangeStart = computed(() => asDate(props.dateFrom))
const rangeEnd = computed(() => {
	const end = asDate(props.dateTo)
	return end && new Date(end.getTime() - 1)
})

const hasTasks = computed(() => tasks.value && tasks.value.length > 0)

// Mirrors the request's sort (due date ascending with undated last, priority and id descending).
// An edit patches the cached list in place without moving the quest, so the list is sorted again here.
const sortedTasks = computed(() => [...(tasks.value ?? [])].sort((a, b) => {
	const dueA = parseDateOrNull(a.due_date)?.getTime() ?? Infinity
	const dueB = parseDateOrNull(b.due_date)?.getTime() ?? Infinity
	if (dueA !== dueB) {
		return dueA < dueB ? -1 : 1
	}
	return (b.priority ?? 0) - (a.priority ?? 0) || (b.id ?? 0) - (a.id ?? 0)
}))

// Quests grouped under one header row per due day, like the zone headers of the quest log.
// The list is sorted by due date, so groups keep the order of their first quest.
const taskGroups = computed(() => {
	const startOfToday = new Date()
	startOfToday.setHours(0, 0, 0, 0)
	const dayLength = 24 * 60 * 60 * 1000
	const groups = new Map<string, {key: string, label: string, tasks: NonNullable<typeof tasks.value>}>()

	for (const task of sortedTasks.value) {
		const due = parseDateOrNull(task.due_date)
		let key = 'none'
		let label = t('task.show.noDeadline')
		if (due !== null && due < startOfToday) {
			key = 'overdue'
			label = t('task.detail.overdue')
		} else if (due !== null) {
			const day = Math.floor((due.getTime() - startOfToday.getTime()) / dayLength)
			key = `day-${day}`
			label = day === 0
				? t('input.datepickerRange.ranges.today')
				: day === 1
					? t('input.datepickerRange.ranges.tomorrow')
					: formatDate(due, 'dddd, ll')
		}

		const group = groups.get(key) ?? {key, label, tasks: []}
		group.tasks.push(task)
		groups.set(key, group)
	}

	return [...groups.values()]
})

const collapsedGroups = shallowReactive(new Set<string>())

function toggleGroup(key: string) {
	if (collapsedGroups.has(key)) {
		collapsedGroups.delete(key)
	} else {
		collapsedGroups.add(key)
	}
}
const userAuthenticated = computed(() => authStore.authenticated)
const loading = taskQuery.isFetching
const showLoading = useDelayedLoading(loading)
const filterIdUsedOnOverview = computed(() => authStore.settings?.frontend_settings?.filter_id_used_on_overview)

// A preset keeps its datemath in the url, so "This Week" stays this week; other ranges become
// whole days, the end as the midnight after the last day (the filter's end is exclusive).
function setDate({start, end}: DayRange, preset: DateRangePreset | null) {
	const dayAfterEnd = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1)
	router.push({
		name: route.name as string,
		query: {
			from: preset?.from ?? start.toISOString(),
			to: preset?.to ?? dayAfterEnd.toISOString(),
			showOverdue: props.showOverdue ? 'true' : 'false',
			showNulls: props.showNulls ? 'true' : 'false',
		},
	})
}

function setShowOverdue(show: boolean) {
	router.push({
		name: route.name as string,
		query: {
			...route.query,
			showOverdue: show ? 'true' : 'false',
		},
	})
}

function setShowNulls(show: boolean) {
	router.push({
		name: route.name as string,
		query: {
			...route.query,
			showNulls: show ? 'true' : 'false',
		},
	})
}

function clearLabelFilter() {
	emit('clearLabelFilter')
}

async function loadPendingTasks(from: Date|string|undefined, to: Date|string|undefined, filterId: number | null | undefined) {
	// FIXME: HACK! This should never happen.
	// Since this route is authentication only, users would get an error message if they access the page unauthenticated.
	// Since this component is mounted as the home page before unauthenticated users get redirected
	// to the login page, they will almost always see the error message.
	if (!userAuthenticated.value) {
		return
	}

	const params: TaskFilterParams = {
		sort_by: ['due_date', 'priority', 'id'],
		order_by: ['asc', 'desc', 'desc'],
		filter: 'done = false',
		filter_include_nulls: props.showNulls,
		q: '',
		expand: ['comment_count', 'is_unread'],
	}

	if (!showAll.value) {

		params.filter += ` && due_date < '${to instanceof Date ? to.toISOString() : to}'`

		// NOTE: Ideally we could also show tasks with a start or end date in the specified range, but the api
		//       is not capable (yet) of combining multiple filters with 'and' and 'or'.

		if (!props.showOverdue) {
			params.filter += ` && due_date > '${from instanceof Date ? from.toISOString() : from}'`
		}
	}

	// Add label filtering
	if (props.labelIds && props.labelIds.length > 0) {
		const labelFilter = `labels in ${props.labelIds.join(', ')}`
		params.filter += params.filter ? ` && ${labelFilter}` : labelFilter
	}

	let projectId = null
	if (showAll.value && filterId && typeof projectList.projects[filterId] !== 'undefined'
		&& (!props.labelIds || props.labelIds.length === 0)) {
		projectId = filterId
	}

	taskScope.value = {project: projectId, params: {...params, filter_timezone: authStore.settings.timezone}}
}

watch(taskQuery.data, data => { if (data) emit('tasksLoaded', true) })

function updateTasks() { return taskQuery.refetch() }

// Keep sidebar setting changes from reloading tasks.
watch(
	[
		() => props.dateFrom,
		() => props.dateTo,
		filterIdUsedOnOverview,
		() => props.showOverdue,
		() => props.showNulls,
		() => props.labelIds,
	],
	([from, to, filterId]) => loadPendingTasks(from, to, filterId),
	{immediate: true},
)
watchEffect(() => setTitle(pageTitle.value))
</script>

<style lang="scss" scoped>
.show-tasks-frame {
	margin-inline: auto;
	max-inline-size: 60rem;
}

// "Quests: 12" in the small dark counter box above the list.
.quest-count {
	@include wow-tooltip;
	@include wow-text-highlight;
	padding: 0 .5rem;
	line-height: 1.6;
	white-space: nowrap;
}

.quest-count__label {
	color: var(--wow-gold);
}

// The "accept a quest" edit box beside the counter, as in a zone's quest log. It takes
// its own row when the frame is too narrow for the edit box and its button.
.quest-accept {
	flex: 1 1 18rem;
	min-inline-size: min(100%, 18rem);
}

// The list scrolls inside the frame, as the quest log does, so the frame stays on screen.
// The offsets are what sits above and below the list: header, title bar, controls, margin.
.quest-list {
	min-block-size: wow-px(40);

	:deep(.wow-scroll__viewport) {
		max-block-size: calc(100dvh - 17.5rem);

		@media screen and (min-width: $tablet) {
			max-block-size: calc(100dvh - 15rem);
		}
	}
}

.quest-group + .quest-group {
	margin-block-start: wow-px(2);
}

// The grey zone header row with its red minus button.
.quest-group__header {
	margin: 0;
	font-size: inherit;
	font-weight: 400;
}

.quest-group__toggle {
	display: flex;
	align-items: center;
	gap: wow-px(4);
	inline-size: 100%;
	padding: wow-px(1) wow-px(2);
	border: 0;
	background: none;
	color: var(--wow-header);
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	text-align: start;
	text-shadow: 1px 1px 0 #000000;
	cursor: pointer;

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
		background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
	}
}

.quest-group__icon {
	flex: none;
	inline-size: wow-px(16);
	block-size: wow-px(16);
	background: url('#{$wow-textures}/buttons/ui-minusbutton-up.png') center / contain no-repeat;

	&.is-collapsed {
		background-image: url('#{$wow-textures}/buttons/ui-plusbutton-up.png');
	}
}

.tasks {
	list-style: none;
	margin: 0;
	padding-inline-start: wow-px(12);
}

// The empty quest log: one line of text and the button for the first quest.
.no-quests {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 1rem;
	padding-block: wow-px(24);
	color: var(--wow-white);
	text-align: center;
	text-shadow: 1px 1px 0 #000000;

	p {
		margin: 0;
	}
}

.label-filter-info {
	margin-block-end: 1rem;
	
	.clear-filter-button {
		margin-inline-start: auto;
		padding: 0.25rem 0.5rem;
		
		&:hover {
			color: var(--danger);
		}
	}

	// The tag in its own colour on a dark plate, like a tag in the Tags window.
	.filter-tag {
		padding: 0 .4rem;
		margin-inline: .25rem;
		background: rgba(0, 0, 0, .6);
		border: 1px solid var(--filter-tag-color);
		color: var(--filter-tag-color);
		font-family: $wow-font;
	}

	:deep(.message.info) {
		inline-size: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
	}
}
</style>
