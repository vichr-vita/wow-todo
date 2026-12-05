<!--
	A quest as one line of a Classic list, used by the search results and the trash:
	the quest state icon, the zone in gray, the title in its difficulty colour, tags in
	parentheses like "(Elite)", then the deadline and objectives as plain text.
-->
<template>
	<div
		class="task"
		:data-is-overdue="isOverdue() || undefined"
	>
		<img
			class="quest-icon"
			:src="questIcon"
			alt=""
		>
		<span class="task-text">
			<span
				v-if="showProject && typeof project !== 'undefined'"
				v-tooltip="$t('task.detail.belongsToProject', {project: project.title})"
				class="task-project"
			>{{ project.title }}</span>

			<span
				v-if="task.priority"
				class="is-sr-only"
			>{{ $t('task.attributes.priority') }}: {{ $t(difficultyLabelKey(task.priority)) }}</span>

			<!-- Show any parent tasks to make it clear this task is a sub task of something -->
			<span
				v-if="typeof task.related_tasks?.parenttask !== 'undefined'"
				class="parent-tasks"
			>
				<template v-for="(pt, i) in task.related_tasks.parenttask">
					{{ pt.title }}<template v-if="(i + 1) < (task.related_tasks.parenttask?.length ?? 0)">,&nbsp;</template>
				</template>
				&rsaquo;
			</span>
			<span
				class="task-title"
				:class="difficultyClass(task.priority, task.done)"
			>{{ task.title }}</span>
			<span
				v-for="label in task.labels ?? []"
				:key="label.id"
				class="task-tag"
			>({{ label.title }})</span>

			<span
				v-if="dueDate"
				v-tooltip="formatDateLong(task.due_date)"
				class="due-date"
			>
				<span
					v-if="isOverdue()"
					class="is-sr-only"
				>{{ $t('task.detail.overdue') }}</span>
				<time :datetime="formatISO(task.due_date)">
					{{ $t('task.detail.due', {at: formatDisplayDate(task.due_date)}) }}
				</time>
			</span>

			<span
				v-if="checklist.total > 0"
				class="task-progress"
			>{{ checklist.total === checklist.checked
				? $t('task.checklistAllDone', {...checklist})
				: $t('task.checklistTotal', {...checklist}) }}</span>
			<span
				v-if="percentDone > 0"
				class="task-progress"
			>{{ $t('task.attributes.percentDone') }}: {{ percentDone }}%</span>
		</span>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import {getChecklistStatistics} from '@/helpers/checklistFromText'

import type {Task as ITask} from '@/client/generated'

import {difficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {formatDisplayDate, formatISO, formatDateLong} from '@/helpers/time/formatDate'

import {useProjects} from '@/composables/useProjects'

const props = withDefaults(defineProps<{
	task: ITask,
	showProject?: boolean,
}>(), {
	showProject: false,
})

const projectList = useProjects()

const dueDate = computed(() => parseDateOrNull(props.task.due_date))
// Not a computed: `new Date()` is no reactive dependency, so it would never refresh.
function isOverdue() {
	return dueDate.value !== null && dueDate.value <= new Date() && !props.task.done
}
const project = computed(() => projectList.projects[props.task.project_id ?? 0])

const checklist = computed(() => getChecklistStatistics(props.task.description ?? ''))
const percentDone = computed(() => Math.round((props.task.percent_done ?? 0) * 100))

// The gossip quest icons: a yellow ? for a finished quest, a blue ! for a repeating
// one and a gray ? for one still in progress.
const questIcon = computed(() => {
	if (props.task.done) {
		return '/wow/textures/gossipframe/activequesticon.png'
	}
	return (props.task.repeat_after ?? 0) > 0
		? '/wow/textures/gossipframe/dailyquesticon.png'
		: '/wow/textures/gossipframe/incompletequesticon.png'
})
</script>

<style lang="scss" scoped>
// The icon hangs beside the first line; the text and its details wrap as one flow.
.task {
	display: grid;
	grid-template-columns: auto minmax(0, 1fr);
	gap: .5rem;
	min-inline-size: 0;
	cursor: pointer;
	text-shadow: 1px 1px 0 #000000;
	overflow-wrap: break-word;
}

.quest-icon {
	inline-size: 1em;
	block-size: 1em;
	margin-block-start: .15em;
}

.task-project,
.parent-tasks {
	margin-inline-end: .35rem;
	color: var(--wow-gray);
	font-size: .85em;
}

// The global difficulty classes colour the rest; an unset priority is quest gold.
.task-title:not([class*='wow-difficulty-']) {
	color: var(--wow-gold);
}

.task-tag {
	margin-inline-start: .35rem;
	color: var(--wow-gold);
}

.due-date,
.task-progress {
	display: inline-block;
	margin-inline-start: .6rem;
	color: var(--wow-gray);
	font-size: .85em;
	white-space: nowrap;
}

[data-is-overdue] .due-date {
	color: var(--wow-red);
}
</style>
