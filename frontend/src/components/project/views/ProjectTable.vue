<template>
	<ProjectWrapper
		class="project-table"
		:is-loading-project="isLoadingProject"
		:project-id="projectId"
		:view-id
	>
		<template #header>
			<div class="filter-container">
				<Popup
					placement="bottom-start"
					:anchor="columnsTriggerEl"
				>
					<template #trigger="{toggle}">
						<XButton
							ref="columnsTrigger"
							icon="th"
							variant="secondary"
							class="mie-2"
							@click.prevent.stop="toggle()"
						>
							{{ $t('project.table.columns') }}
						</XButton>
					</template>
					<template #content="{isOpen}">
						<Card
							class="columns-filter"
							:class="{'is-open': isOpen}"
						>
							<FancyCheckbox v-model="activeColumns.index">
								#
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.done">
								{{ $t('task.attributes.done') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.project">
								{{ $t('task.attributes.project') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.title">
								{{ $t('task.attributes.title') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.priority">
								{{ $t('task.attributes.priority') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.labels">
								{{ $t('task.attributes.labels') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.assignees">
								{{ $t('task.attributes.assignees') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.commentCount">
								{{ $t('task.attributes.commentCount') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.dueDate">
								{{ $t('task.attributes.dueDate') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.startDate">
								{{ $t('task.attributes.startDate') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.endDate">
								{{ $t('task.attributes.endDate') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.percentDone">
								{{ $t('task.attributes.percentDone') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.doneAt">
								{{ $t('task.attributes.doneAt') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.created">
								{{ $t('task.attributes.created') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.updated">
								{{ $t('task.attributes.updated') }}
							</FancyCheckbox>
							<FancyCheckbox v-model="activeColumns.createdBy">
								{{ $t('task.attributes.createdBy') }}
							</FancyCheckbox>
						</Card>
					</template>
				</Popup>
				<FilterPopup
					v-if="!isSavedFilterProject({id: projectId})"
					v-model="params"
					:view
					@update:modelValue="taskList.loadTasks()"
				/>
			</div>
		</template>

		<template #default>
			<div
				:class="{'is-loading': loading}"
				class="loader-container"
			>
				<Card
					:padding="false"
					:has-content="false"
				>
					<div class="has-horizontal-overflow">
						<table class="table quest-roster is-fullwidth mbe-0">
							<thead>
								<tr>
									<th
										v-if="activeColumns.index"
										:aria-sort="ariaSort('index')"
									>
										#
										<Sort
											:order="sortBy.index"
											label="#"
											@click="sort('index', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.done"
										:aria-sort="ariaSort('done')"
									>
										{{ $t('task.attributes.done') }}
										<Sort
											:order="sortBy.done"
											:label="$t('task.attributes.done')"
											@click="sort('done', $event)"
										/>
									</th>
									<th v-if="activeColumns.project">
										{{ $t('task.attributes.project') }}
									</th>
									<th
										v-if="activeColumns.title"
										:aria-sort="ariaSort('title')"
									>
										{{ $t('task.attributes.title') }}
										<Sort
											:order="sortBy.title"
											:label="$t('task.attributes.title')"
											@click="sort('title', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.priority"
										:aria-sort="ariaSort('priority')"
									>
										{{ $t('task.attributes.priority') }}
										<Sort
											:order="sortBy.priority"
											:label="$t('task.attributes.priority')"
											@click="sort('priority', $event)"
										/>
									</th>
									<th v-if="activeColumns.labels">
										{{ $t('task.attributes.labels') }}
									</th>
									<th v-if="activeColumns.assignees">
										{{ $t('task.attributes.assignees') }}
									</th>
									<th
										v-if="activeColumns.dueDate"
										:aria-sort="ariaSort('due_date')"
									>
										{{ $t('task.attributes.dueDate') }}
										<Sort
											:order="sortBy.due_date"
											:label="$t('task.attributes.dueDate')"
											@click="sort('due_date', $event)"
										/>
									</th>
									<th v-if="activeColumns.commentCount">
										{{ $t('task.attributes.commentCount') }}
									</th>
									<th
										v-if="activeColumns.startDate"
										:aria-sort="ariaSort('start_date')"
									>
										{{ $t('task.attributes.startDate') }}
										<Sort
											:order="sortBy.start_date"
											:label="$t('task.attributes.startDate')"
											@click="sort('start_date', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.endDate"
										:aria-sort="ariaSort('end_date')"
									>
										{{ $t('task.attributes.endDate') }}
										<Sort
											:order="sortBy.end_date"
											:label="$t('task.attributes.endDate')"
											@click="sort('end_date', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.percentDone"
										:aria-sort="ariaSort('percent_done')"
									>
										{{ $t('task.attributes.percentDone') }}
										<Sort
											:order="sortBy.percent_done"
											:label="$t('task.attributes.percentDone')"
											@click="sort('percent_done', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.doneAt"
										:aria-sort="ariaSort('done_at')"
									>
										{{ $t('task.attributes.doneAt') }}
										<Sort
											:order="sortBy.done_at"
											:label="$t('task.attributes.doneAt')"
											@click="sort('done_at', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.created"
										:aria-sort="ariaSort('created')"
									>
										{{ $t('task.attributes.created') }}
										<Sort
											:order="sortBy.created"
											:label="$t('task.attributes.created')"
											@click="sort('created', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.updated"
										:aria-sort="ariaSort('updated')"
									>
										{{ $t('task.attributes.updated') }}
										<Sort
											:order="sortBy.updated"
											:label="$t('task.attributes.updated')"
											@click="sort('updated', $event)"
										/>
									</th>
									<th v-if="activeColumns.createdBy">
										{{ $t('task.attributes.createdBy') }}
									</th>
								</tr>
							</thead>
							<tbody>
								<tr
									v-for="t in tasks"
									:key="t.id"
								>
									<td
										v-if="activeColumns.index"
										class="cell-index"
									>
										<RouterLink :to="taskDetailRoutes[t.id]">
											{{ getTaskIdentifier(t) }}
										</RouterLink>
									</td>
									<td
										v-if="activeColumns.done"
										class="cell-done"
									>
										<span
											v-if="t.done"
											class="done-mark"
											role="img"
											:aria-label="$t('task.attributes.done')"
										/>
									</td>
									<td v-if="activeColumns.project">
										<RouterLink
											v-if="projectList.projects[t.project_id]"
											:to="{ name: 'project.index', params: { projectId: t.project_id } }"
										>
											{{ projectList.projects[t.project_id].title }}
										</RouterLink>
									</td>
									<td
										v-if="activeColumns.title"
										class="cell-title"
									>
										<TaskGlanceTooltip :task="t">
											<RouterLink
												:to="taskDetailRoutes[t.id]"
												class="quest-title"
												:class="difficultyClass(t.priority, t.done)"
											>
												{{ t.title }}
											</RouterLink>
										</TaskGlanceTooltip>
									</td>
									<td
										v-if="activeColumns.priority"
										:class="difficultyClass(t.priority)"
									>
										{{ $t(difficultyLabelKey(t.priority)) }}
									</td>
									<td
										v-if="activeColumns.labels"
										class="cell-tags"
									>
										<span
											v-for="label in t.labels"
											:key="label.id"
										>({{ label.title }})</span>
									</td>
									<td
										v-if="activeColumns.assignees"
										class="cell-party"
									>
										<UserAvatar
											v-for="user in t.assignees"
											:key="user.id"
											v-tooltip="getDisplayName(user)"
											:user="user"
											:size="20"
											:alt="$t('misc.avatarOfUser', {user: getDisplayName(user)})"
											class="portrait"
										/>
									</td>
									<DateTableCell
										v-if="activeColumns.dueDate"
										:date="t.due_date"
									/>
									<td v-if="activeColumns.commentCount">
										<CommentCount :task="t" />
									</td>
									<DateTableCell
										v-if="activeColumns.startDate"
										:date="t.start_date"
									/>
									<DateTableCell
										v-if="activeColumns.endDate"
										:date="t.end_date"
									/>
									<td v-if="activeColumns.percentDone">
										{{ t.percent_done * 100 }}%
									</td>
									<DateTableCell
										v-if="activeColumns.doneAt"
										:date="t.done_at"
									/>
									<DateTableCell
										v-if="activeColumns.created"
										:date="t.created"
									/>
									<DateTableCell
										v-if="activeColumns.updated"
										:date="t.updated"
									/>
									<td
										v-if="activeColumns.createdBy"
										class="cell-party"
									>
										<UserAvatar
											v-if="t.created_by"
											v-tooltip="getDisplayName(t.created_by)"
											:user="t.created_by"
											:size="20"
											:alt="$t('misc.avatarOfUser', {user: getDisplayName(t.created_by)})"
											class="portrait"
										/>
									</td>
								</tr>
							</tbody>
						</table>
					</div>

					<AddTask
						v-if="canWrite"
						class="table-view__add-task d-print-none"
						:autofocus="false"
					/>

					<Pagination
						:total-pages="totalPages"
						:current-page="currentPage"
					/>
				</Card>
			</div>
		</template>
	</ProjectWrapper>
</template>

<script setup lang="ts">
import {computed, ref, type ComponentPublicInstance, type Ref, watch} from 'vue'

import {useStorage} from '@vueuse/core'

import ProjectWrapper from '@/components/project/ProjectWrapper.vue'
import UserAvatar from '@/components/misc/UserAvatar.vue'
import TaskGlanceTooltip from '@/components/tasks/partials/TaskGlanceTooltip.vue'
import DateTableCell from '@/components/tasks/partials/DateTableCell.vue'
import CommentCount from '@/components/tasks/partials/CommentCount.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import Sort from '@/components/tasks/partials/Sort.vue'
import FilterPopup from '@/components/project/partials/FilterPopup.vue'
import Pagination from '@/components/misc/Pagination.vue'
import Popup from '@/components/misc/Popup.vue'
import AddTask from '@/components/tasks/AddTask.vue'

import type {SortBy} from '@/composables/useTaskList'
import {useTaskList} from '@/composables/useTaskList'
import type {TaskResponse} from '@/client/queries/tasks'
import type {ProjectView} from '@/client/generated'
import {useTableSort} from '@/composables/useTableSort'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {getDisplayName} from '@/helpers/user'
import {difficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {getTaskIdentifier} from '@/helpers/task'
import { camelCase } from 'change-case'
import {isSavedFilterProject} from '@/client/queries/projects'
import {useProjects} from '@/composables/useProjects'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {PERMISSIONS as Permissions} from '@/constants/permissions'

const props = defineProps<{
	isLoadingProject: boolean,
	projectId: number,
	viewId: number,
	view: ProjectView,
}>()

const projectList = useProjects()
const {currentProject: project} = useCurrentProject()

const canWrite = computed(() => typeof project.value?.max_permission === 'number' &&
	project.value.max_permission > Permissions.READ &&
	project.value.id > 0 &&
	!project.value.is_archived)

const columnsTrigger = ref<ComponentPublicInstance | null>(null)
const columnsTriggerEl = computed<HTMLElement | null>(() => (columnsTrigger.value?.$el as HTMLElement) ?? null)

const ACTIVE_COLUMNS_DEFAULT = {
	index: true,
	done: true,
	project: false,
	title: true,
	priority: false,
	labels: true,
	assignees: true,
	dueDate: true,
	startDate: false,
	endDate: false,
	percentDone: false,
	created: false,
	updated: false,
	createdBy: false,
	doneAt: false,
	commentCount: false,
}

const SORT_BY_DEFAULT: SortBy = {
	index: 'desc',
}

const activeColumns = useStorage('tableViewColumns', {...ACTIVE_COLUMNS_DEFAULT})
const sortBy = useStorage<SortBy>('tableViewSortBy', {...SORT_BY_DEFAULT})

const taskList = useTaskList(
	() => props.projectId, 
	() => props.viewId, 
	sortBy.value,
	() => ['comment_count', 'is_unread'],
	() => props.view,
)

const {
	params,
	totalPages,
	currentPage,
	sortByParam,
} = taskList
const loading = useDelayedLoading(taskList.loading)
const tasks: Ref<TaskResponse[]> = taskList.tasks

watch(
	() => activeColumns.value,
	() => setActiveColumnsSortParam(),
	{deep: true},
)

const {sort, ariaSort} = useTableSort<keyof SortBy>(sortBy, setActiveColumnsSortParam)

function setActiveColumnsSortParam() {
	sortByParam.value = (Object.keys(sortBy.value) as (keyof SortBy)[])
		.filter(prop => activeColumns.value[camelCase(prop) as keyof typeof activeColumns.value])
		.reduce<SortBy>((obj, key) => {
			obj[key] = sortBy.value[key]
			return obj
		}, {})
}

// TODO: re-enable opening task detail in modal
// const router = useRouter()
const taskDetailRoutes = computed(() => Object.fromEntries(
	tasks.value.map(({id}) => ([
		id,
		{
			name: 'task.detail',
			params: {id},
			// state: { backdropView: router.currentRoute.value.fullPath },
		},
	])),
))
</script>

<style lang="scss" scoped>
// A Classic roster list (Who list, guild roster, auction browse): dark column tabs
// with gold names and sort arrows over tight single-line rows without cell borders.
.quest-roster {
	background: transparent;
	border-collapse: collapse;
	font-size: calc(var(--wow-font-size) * .93);

	th {
		position: relative;
		isolation: isolate;
		padding: wow-px(3) wow-px(8);
		border: 0;
		@include wow-text-gold;
		font-weight: 400;
		white-space: nowrap;
		vertical-align: middle;

		// The column tab texture, inset so neighbouring tabs show a small gap.
		&::before {
			content: '';
			position: absolute;
			inset: 0 wow-px(1);
			z-index: -1;
			border: wow-px(3) solid transparent;
			border-image: url('#{$wow-textures}/ui/column-tab.png') 3 fill stretch;
		}
	}

	thead tr {
		border-block-end: wow-px(4) solid transparent;
	}

	td {
		padding: wow-px(1) wow-px(8);
		border: 0;
		vertical-align: middle;
		color: var(--wow-white);
		text-shadow: 1px 1px 0 #000000;
		white-space: nowrap;
	}

	tbody tr {
		background: none;

		&:hover,
		&:focus-within {
			background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
			background-blend-mode: screen;
		}
	}

	a {
		color: inherit;
		text-decoration: none;

		&:hover {
			text-decoration: underline;
		}
	}

	.cell-index {
		color: var(--wow-gray);
	}

	.cell-title {
		white-space: normal;
	}

	.quest-title {
		color: var(--wow-gold);
	}

	.quest-title.wow-difficulty-trivial { color: var(--wow-difficulty-trivial); }
	.quest-title.wow-difficulty-standard { color: var(--wow-difficulty-standard); }
	.quest-title.wow-difficulty-difficult { color: var(--wow-difficulty-difficult); }
	.quest-title.wow-difficulty-verydifficult { color: var(--wow-difficulty-verydifficult); }
	.quest-title.wow-difficulty-impossible { color: var(--wow-difficulty-impossible); }

	td.wow-difficulty-trivial { color: var(--wow-difficulty-trivial); }
	td.wow-difficulty-standard { color: var(--wow-difficulty-standard); }
	td.wow-difficulty-difficult { color: var(--wow-difficulty-difficult); }
	td.wow-difficulty-verydifficult { color: var(--wow-difficulty-verydifficult); }
	td.wow-difficulty-impossible { color: var(--wow-difficulty-impossible); }

	.done-mark {
		display: inline-block;
		inline-size: wow-px(16);
		block-size: wow-px(16);
		vertical-align: middle;
		background: url('#{$wow-textures}/ui/checkbox-check.png') center / contain no-repeat;
	}

	.cell-tags span + span {
		margin-inline-start: .3em;
	}

	.cell-party {
		line-height: 0;
	}

	.portrait {
		inline-size: wow-px(16);
		block-size: wow-px(16);
		margin-inline-end: wow-px(3);
		border-radius: 50%;
		box-shadow: 0 0 0 1px #a08c46, 0 0 0 2px #000000;
		vertical-align: middle;
	}

	:deep(.comment-count) {
		color: var(--wow-white);
	}

	// On phones each quest folds into two lines: number, mark and title first, the other
	// columns after it. The header tabs wrap the same way and keep their sort buttons.
	@media screen and (max-width: $tablet) {
		&,
		thead,
		tbody {
			display: block;
		}

		thead tr {
			display: flex;
			flex-wrap: wrap;
			gap: wow-px(2) 0;
		}

		th {
			display: block;
			padding: wow-px(2) wow-px(6);
		}

		tbody tr {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0 wow-px(8);
			padding: wow-px(3) wow-px(6);

			// Ends the first line after the title.
			&::after {
				content: '';
				order: -1;
				flex-basis: 100%;
			}
		}

		td {
			display: block;
			padding: 0;

			&:empty {
				display: none;
			}
		}

		.cell-index,
		.cell-done {
			order: -2;
		}

		.cell-title {
			order: -1;
			flex: 1 1 0;
		}
	}
}

.table-view__add-task {
	padding: wow-px(8) wow-px(8) 0;
}

.columns-filter {
	margin: 0;

	:deep(.card-content .content) {
		display: flex;
		flex-direction: column;
	}
}

.link-share-view .card {
	border: none;
	box-shadow: none;
}
</style>
