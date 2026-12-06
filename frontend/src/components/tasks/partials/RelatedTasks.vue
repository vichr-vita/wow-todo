<!-- The related quests of a quest, grouped by kind and printed as quest log lines, with the form to add one. -->
<template>
	<div class="task-relations">
		<XButton
			v-if="editEnabled && Object.keys(relatedTasks).length > 0"
			id="showRelatedTasksFormButton"
			v-tooltip="$t('task.relation.add')"
			:aria-label="$t('task.relation.add')"
			:aria-expanded="showNewRelationForm"
			class="is-pulled-end add-task-relation-button d-print-none"
			:shadow="false"
			@click="showNewRelationForm = !showNewRelationForm"
		>
			{{ $t('task.relation.addShort') }}
		</XButton>
		<transition-group name="fade">
			<template v-if="editEnabled && showCreate">
				<label
					key="label"
					class="label"
				>
					{{ $t('task.relation.new') }}
					<CustomTransition name="fade">
						<span
							v-if="isSaving"
							class="save-status"
						>
							{{ $t('misc.saving') }}
						</span>
						<span
							v-else-if="saved"
							class="save-status"
						>
							{{ $t('misc.saved') }}
						</span>
					</CustomTransition>
				</label>
				<div
					key="field-search"
					class="field task-relation-search-field"
				>
					<Multiselect
						v-model="newTaskRelation.task"
						v-focus
						:placeholder="$t('task.relation.searchPlaceholder')"
						:loading="isSearching"
						:search-results="mappedFoundTasks"
						:show-empty="true"
						label="title"
						:creatable="true"
						:confirm-create-on-enter="true"
						:create-placeholder="$t('task.relation.createPlaceholder')"
						@search="findTasks"
						@create="createAndRelateTask"
						@focusin="suggestionsRequested = true"
					>
						<template #searchResult="{option: task}">
							<span
								class="search-result"
								:class="{'is-strikethrough': task.done}"
							>
								<span
									v-if="task.project_id !== projectId"
									class="different-project"
								>
									<span
										v-if="projectList.projects[task.project_id ?? 0]?.title"
										v-tooltip="$t('task.relation.differentProject')"
									>
										{{ projectList.projects[task.project_id ?? 0]?.title }} >
									</span>
								</span>
								<span class="task-identifier">{{ getTaskIdentifier(task) }}</span>
								{{ task.title }}
							</span>
						</template>
					</Multiselect>
					<QuickAddMagic />
				</div>
				<div
					key="field-kind"
					class="field has-addons mbe-4"
				>
					<div class="control is-expanded">
						<div class="select is-fullwidth has-defaults">
							<select
								v-model="newTaskRelation.kind"
								:aria-label="$t('task.relation.select')"
							>
								<option value="unset">
									{{ $t('task.relation.select') }}
								</option>
								<option
									v-for="rk in RELATION_KINDS"
									:key="`option_${rk}`"
									:value="rk"
								>
									{{ $t(`task.relation.kinds.${rk}`, 1) }}
								</option>
							</select>
						</div>
					</div>
					<div class="control">
						<XButton @click="addTaskRelation()">
							{{ $t('task.relation.add') }}
						</XButton>
					</div>
				</div>
			</template>
		</transition-group>

		<div
			v-for="rts in mappedRelatedTasks"
			:key="rts.kind"
			class="related-tasks"
		>
			<span class="title">{{ rts.title }}</span>
			<div class="tasks">
				<div
					v-for="task in rts.tasks"
					:key="task.id"
					class="task"
				>
					<div class="is-flex is-align-items-center">
						<FancyCheckbox
							:model-value="task.done ?? false"
							class="task-done-checkbox"
							@update:modelValue="toggleTaskDone({...task, done: $event})"
						/>
						<RouterLink
							:to="{ name: route.name as string, params: { id: task.id }, state: { backdropView: route.fullPath } }"
							:class="{ 'is-strikethrough': task.done}"
						>
							<span
								v-if="task.project_id !== projectId"
								class="different-project"
							>
								<span
									v-if="projectList.projects[task.project_id ?? 0]?.title"
									v-tooltip="$t('task.relation.differentProject')"
								>
									{{ projectList.projects[task.project_id ?? 0]?.title }} >
								</span>
							</span>
							{{ task.title }}
						</RouterLink>
					</div>
					<BaseButton
						v-if="editEnabled"
						class="remove"
						:aria-label="$t('task.relation.delete')"
						@click="setRelationToDelete({
							relation_kind: rts.kind,
							other_task_id: task.id
						})"
					>
						{{ $t('task.relation.remove') }}
					</BaseButton>
				</div>
			</div>
		</div>
		<p
			v-if="showNoRelationsNotice && Object.keys(relatedTasks).length === 0"
			class="none"
		>
			{{ $t('task.relation.noneYet') }}
		</p>

		<Modal
			:enabled="relationToDelete !== undefined"
			@close="relationToDelete = undefined"
			@submit="removeTaskRelation()"
		>
			<template #header>
				<span>{{ $t('task.relation.delete') }}</span>
			</template>

			<template #text>
				<p>
					{{ $t('task.relation.deleteText1') }}<br>
					<strong class="has-text-white">{{ $t('misc.cannotBeUndone') }}</strong>
				</p>
			</template>
		</Modal>
	</div>
</template>

<script setup lang="ts">
import {ref, reactive, computed} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRoute} from 'vue-router'

import {useTasks} from '@/composables/useTasks'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {useCreateTaskRelationMutation, useDeleteTaskRelationMutation, useUpdateTaskMutation} from '@/client/queries/taskMutations'
import {createTaskDraft, getTaskIdentifier} from '@/helpers/task'
import type {Task as ITask} from '@/client/generated'
import type {TaskRelation as ITaskRelation} from '@/client/generated'
import {RELATION_KINDS, type IRelationKind} from '@/types/IRelationKind'


import CustomTransition from '@/components/misc/CustomTransition.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import Multiselect from '@/components/input/Multiselect.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import QuickAddMagic from '@/components/tasks/partials/QuickAddMagic.vue'

import {error, success} from '@/message'
import {useQuickAddTask} from '@/composables/useQuickAddTask'
import {useProjects} from '@/composables/useProjects'
import {useAuthStore} from '@/stores/auth'
import {playSound} from '@/helpers/wowSound'

const props = withDefaults(defineProps<{
	taskId: number,
	initialRelatedTasks?: ITask['related_tasks'],
	showNoRelationsNotice?: boolean,
	projectId: number,
	editEnabled: boolean,
}>(), {
	initialRelatedTasks: () => ({}),
	showNoRelationsNotice: false,
})

const {createNewTask} = useQuickAddTask()
const updateTask = useUpdateTaskMutation()
const projectList = useProjects()
const authStore = useAuthStore()
const route = useRoute()
const {t} = useI18n({useScope: 'global'})

type TaskRelation = {kind: IRelationKind, task: ITask}

const createRelation = useCreateTaskRelationMutation()
const deleteRelation = useDeleteTaskRelationMutation()
const isSaving = useDelayedLoading(() => createRelation.isPending.value || deleteRelation.isPending.value)

const relatedTasks = computed(() => props.initialRelatedTasks ?? {})

const newTaskRelation: TaskRelation = reactive({
	kind: authStore.settings.frontend_settings.default_task_relation_type as IRelationKind,
	task: createTaskDraft(),
})


const showNewRelationForm = ref(false)
const showCreate = computed(() => Object.keys(relatedTasks.value).length === 0 || showNewRelationForm.value)

const query = ref('')
const taskQuery = useTasks(() => ({params: {q: query.value, sort_by: ['done']}}), {enabled: () => query.value !== ''})
const foundTasks = taskQuery.tasks
function findTasks(value: string) { query.value = value }

const SUGGESTION_COUNT = 10
const suggestionsRequested = ref(false)
const suggestionQuery = useTasks(() => ({
	project: props.projectId,
	params: {
		sort_by: ['updated'],
		order_by: ['desc'],
		// One extra so dropping the current task still leaves a full list.
		per_page: SUGGESTION_COUNT + 1,
	},
}), {enabled: () => suggestionsRequested.value && query.value === ''})
const suggestedTasks = computed(() => suggestionQuery.tasks.value
	.filter(t => t.id !== props.taskId)
	.slice(0, SUGGESTION_COUNT))
const isSearching = computed(() => query.value === ''
	? suggestionQuery.isFetching.value
	: taskQuery.isFetching.value)

function sortTasksForRelationSearch(tasks: ITask[]) {
	return [...tasks].sort((a, b) => {
		if (a.done !== b.done) {
			return a.done ? 1 : -1
		}

		const aIsCurrentProject = a.project_id === props.projectId
		const bIsCurrentProject = b.project_id === props.projectId

		if (aIsCurrentProject === bIsCurrentProject) {
			return 0
		}

		return aIsCurrentProject ? -1 : 1
	})
}

const mapRelationKindsTitleGetter = computed(() => ({
	'subtask': (count: number) => t('task.relation.kinds.subtask', count),
	'parenttask': (count: number) => t('task.relation.kinds.parenttask', count),
	'related': (count: number) => t('task.relation.kinds.related', count),
	'duplicateof': (count: number) => t('task.relation.kinds.duplicateof', count),
	'duplicates': (count: number) => t('task.relation.kinds.duplicates', count),
	'blocking': (count: number) => t('task.relation.kinds.blocking', count),
	'blocked': (count: number) => t('task.relation.kinds.blocked', count),
	'precedes': (count: number) => t('task.relation.kinds.precedes', count),
	'follows': (count: number) => t('task.relation.kinds.follows', count),
	'copiedfrom': (count: number) => t('task.relation.kinds.copiedfrom', count),
	'copiedto': (count: number) => t('task.relation.kinds.copiedto', count),
}))

const mappedRelatedTasks = computed(() => Object.entries(relatedTasks.value).map(
	([kind, tasks]) => ({
		title: mapRelationKindsTitleGetter.value[kind as IRelationKind]((tasks ?? []).length),
		tasks: tasks ?? [],
		kind: kind as IRelationKind,
	}),
))
const mappedFoundTasks = computed(() => query.value === ''
	? suggestedTasks.value
	: sortTasksForRelationSearch(foundTasks.value.filter(t => t.id !== props.taskId)))


const saved = ref(false)

async function addTaskRelation() {
	if (newTaskRelation.task.id === 0 && query.value !== '') {
		return createAndRelateTask(query.value)
	}

	if (!newTaskRelation.task.id) {
		error({message: t('task.relation.taskRequired')})
		return
	}

	await createRelation.mutateAsync({
		taskId: props.taskId,
		other_task_id: newTaskRelation.task.id,
		relation_kind: newTaskRelation.kind,
	})
	newTaskRelation.task = createTaskDraft()
	newTaskRelation.kind = authStore.settings.frontend_settings.default_task_relation_type as IRelationKind
	saved.value = true
	showNewRelationForm.value = false
	setTimeout(() => {
		saved.value = false
	}, 2000)
}

const relationToDelete = ref<Partial<ITaskRelation>>()

function setRelationToDelete(relation: Partial<ITaskRelation>) {
	relationToDelete.value = relation
}

async function removeTaskRelation() {
	const relation = relationToDelete.value
	if (!relation || !relation.relation_kind || !relation.other_task_id) {
		relationToDelete.value = undefined
		return
	}
	try {
		const relationKind = relation.relation_kind
		await deleteRelation.mutateAsync({relationKind, task: props.taskId!, otherTask: relation.other_task_id})

		saved.value = true
		setTimeout(() => {
			saved.value = false
		}, 2000)
	} finally {
		relationToDelete.value = undefined
	}
}

async function createAndRelateTask(title: string) {
	const newTask = await createNewTask({title, project_id: props.projectId})
	newTaskRelation.task = newTask
	await addTaskRelation()
}

async function toggleTaskDone(task: ITask) {
	if (task.done) {
		playSound('quest-complete')
	}
	await updateTask.mutateAsync({...task, id: task.id!})

	success({message: t('task.detail.updateSuccess')})
}
</script>

<style lang="scss" scoped>
// Sits beside the section heading the detail view prints above this component.
.add-task-relation-button {
	margin-block-start: -2.75rem;
}

.save-status {
	margin-inline-start: .5rem;
	color: var(--text-muted);
	font-size: .75rem;
	font-weight: normal;
}

.different-project {
	color: var(--text-muted);
	inline-size: auto;
}

// The search results show the identifier to tell quests with the same title apart.
.task-identifier {
	color: var(--text-muted);
	margin-inline-end: .35rem;
}

.title {
	font-size: 1rem;
	margin: 0;
}

.tasks {
	padding: .2rem 0 .5rem;
}

// One quest log line: the done box, the quest title, and a small text link to remove it.
.task {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	justify-content: space-between;
	column-gap: .75rem;
	padding: .15rem 0;

	a {
		color: var(--text);

		&:hover,
		&:focus-visible {
			color: var(--link);
		}
	}
}

.remove {
	color: var(--text-muted);
	font-size: .75rem;

	&:hover,
	&:focus-visible {
		color: var(--link);
	}
}

.none {
	color: var(--text-muted);
}

:deep(.multiselect .search-results button) {
	padding: 0.5rem;
}

.task-relation-search-field {
	position: relative;

	:deep(.quick-add-magic-trigger-btn) {
		position: absolute;
		inset-block-start: .75rem;
		inset-inline-end: .75rem;
		z-index: 4;
	}
}

// FIXME: The height of the actual checkbox in the <FancyCheckbox/> component is too much resulting in a 
//  weired positioning of the checkbox. Setting the height here is a workaround until we fix the styling 
//  of the component.
.task-done-checkbox {
	padding: 0;
	block-size: 18px; // The exact height of the checkbox in the container
	margin-inline-end: .75rem;
}
</style>
