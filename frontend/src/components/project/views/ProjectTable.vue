<template>
	<ProjectWrapper
		class="project-table"
		:is-loading-project="isLoadingProject"
		:project-id="projectId"
		:view-id
	>
		<template #default>
			<div
				:class="{'is-loading': loading}"
				class="loader-container"
			>
				<QuestLogFrame
					class="quest-browser"
					:title="$t('project.table.frameTitle')"
					portrait="/wow/textures/icons/inv_scroll_03.png"
				>
					<template #controls>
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

					<WowScrollArea class="quest-browser__scroll">
						<table class="table quest-roster">
							<thead>
								<tr>
									<th
										v-if="activeColumns.index"
										class="is-detail"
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
										class="cell-done"
										:aria-sort="ariaSort('done')"
									>
										{{ $t('task.attributes.done') }}
										<Sort
											:order="sortBy.done"
											:label="$t('task.attributes.done')"
											@click="sort('done', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.project"
										class="is-detail"
									>
										{{ $t('task.attributes.project') }}
									</th>
									<th
										v-if="!activeColumns.title"
										class="cell-icon"
									>
										<span class="is-sr-only">{{ $t('project.table.icon') }}</span>
									</th>
									<th
										v-else
										class="cell-title"
										colspan="2"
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
										class="is-detail"
										:aria-sort="ariaSort('priority')"
									>
										{{ $t('task.attributes.priority') }}
										<Sort
											:order="sortBy.priority"
											:label="$t('task.attributes.priority')"
											@click="sort('priority', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.labels"
										class="is-detail"
									>
										{{ $t('task.attributes.labels') }}
									</th>
									<th
										v-if="activeColumns.assignees"
										class="is-detail"
									>
										{{ $t('task.attributes.assignees') }}
									</th>
									<th
										v-if="activeColumns.dueDate"
										class="cell-aside"
										:aria-sort="ariaSort('due_date')"
									>
										{{ $t('task.attributes.dueDate') }}
										<Sort
											:order="sortBy.due_date"
											:label="$t('task.attributes.dueDate')"
											@click="sort('due_date', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.commentCount"
										class="is-detail"
									>
										{{ $t('task.attributes.commentCount') }}
									</th>
									<th
										v-if="activeColumns.startDate"
										class="is-detail"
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
										class="is-detail"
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
										class="is-detail"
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
										class="is-detail"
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
										class="is-detail"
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
										class="is-detail"
										:aria-sort="ariaSort('updated')"
									>
										{{ $t('task.attributes.updated') }}
										<Sort
											:order="sortBy.updated"
											:label="$t('task.attributes.updated')"
											@click="sort('updated', $event)"
										/>
									</th>
									<th
										v-if="activeColumns.createdBy"
										class="is-detail"
									>
										{{ $t('task.attributes.createdBy') }}
									</th>
								</tr>
							</thead>
							<tbody>
								<tr
									v-for="t in tasks"
									:key="t.id"
									@contextmenu="openQuestMenu(t, $event)"
								>
									<td
										v-if="activeColumns.index"
										class="cell-index is-detail"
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
									<td
										v-if="activeColumns.project"
										class="is-detail"
										:data-label="$t('task.attributes.project')"
									>
										<RouterLink
											v-if="projectList.projects[t.project_id]"
											:to="{ name: 'project.index', params: { projectId: t.project_id } }"
										>
											{{ projectList.projects[t.project_id].title }}
										</RouterLink>
									</td>
									<td class="cell-icon">
										<span
											class="item-slot"
											:class="{'is-done': t.done}"
											:role="t.done ? 'img' : undefined"
											:aria-label="t.done ? $t('task.attributes.done') : undefined"
										/>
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
										class="is-detail"
										:class="difficultyClass(t.priority)"
									>
										{{ t.priority ? $t(difficultyLabelKey(t.priority)) : '' }}
									</td>
									<td
										v-if="activeColumns.labels"
										class="cell-tags is-detail"
									>
										<span
											v-for="label in t.labels"
											:key="label.id"
										>({{ label.title }})</span>
									</td>
									<td
										v-if="activeColumns.assignees"
										class="cell-party is-detail"
										:data-label="t.assignees.length ? $t('task.attributes.assignees') : undefined"
									>
										<span class="portraits">
											<UserAvatar
												v-for="user in t.assignees"
												:key="user.id"
												v-tooltip="getDisplayName(user)"
												:user="user"
												:size="20"
												:alt="$t('misc.avatarOfUser', {user: getDisplayName(user)})"
												class="portrait"
											/>
										</span>
										<span
											v-if="t.assignees.length"
											class="party-names"
										>{{ partyNames(t.assignees) }}</span>
									</td>
									<DateTableCell
										v-if="activeColumns.dueDate"
										class="cell-aside"
										:class="{'is-overdue': isOverdue(t)}"
										:date="t.due_date"
									/>
									<td
										v-if="activeColumns.commentCount"
										class="is-detail"
									>
										<CommentCount :task="t" />
									</td>
									<DateTableCell
										v-if="activeColumns.startDate"
										class="is-detail"
										:data-label="$t('task.attributes.startDate')"
										:date="t.start_date"
									/>
									<DateTableCell
										v-if="activeColumns.endDate"
										class="is-detail"
										:data-label="$t('task.attributes.endDate')"
										:date="t.end_date"
									/>
									<td
										v-if="activeColumns.percentDone"
										class="is-detail"
										:data-label="t.percent_done ? $t('task.attributes.percentDone') : undefined"
									>
										{{ t.percent_done ? `${t.percent_done * 100}%` : '' }}
									</td>
									<DateTableCell
										v-if="activeColumns.doneAt"
										class="is-detail"
										:data-label="$t('task.attributes.doneAt')"
										:date="t.done_at"
									/>
									<DateTableCell
										v-if="activeColumns.created"
										class="is-detail"
										:data-label="$t('task.attributes.created')"
										:date="t.created"
									/>
									<DateTableCell
										v-if="activeColumns.updated"
										class="is-detail"
										:data-label="$t('task.attributes.updated')"
										:date="t.updated"
									/>
									<td
										v-if="activeColumns.createdBy"
										class="cell-party is-detail"
										:data-label="t.created_by ? $t('task.attributes.createdBy') : undefined"
									>
										<span
											v-if="t.created_by"
											class="portraits"
										>
											<UserAvatar
												v-tooltip="getDisplayName(t.created_by)"
												:user="t.created_by"
												:size="20"
												:alt="$t('misc.avatarOfUser', {user: getDisplayName(t.created_by)})"
												class="portrait"
											/>
										</span>
										<span
											v-if="t.created_by"
											class="party-names"
										>{{ getDisplayName(t.created_by) }}</span>
									</td>
								</tr>
							</tbody>
						</table>
						<Nothing v-if="tasks.length === 0 && !loading">
							{{ $t('project.list.empty') }}
						</Nothing>
					</WowScrollArea>

					<template #footer>
						<AddTask
							v-if="canWrite"
							class="table-view__add-task d-print-none"
							:autofocus="false"
						/>
						<Pagination
							class="table-view__pages"
							:total-pages="totalPages"
							:current-page="currentPage"
						/>
					</template>
				</QuestLogFrame>
			</div>
		</template>
	</ProjectWrapper>
</template>

<script setup lang="ts">
import {computed, ref, type ComponentPublicInstance, type Ref, watch} from 'vue'

import {useStorage} from '@vueuse/core'

import ProjectWrapper from '@/components/project/ProjectWrapper.vue'
import Nothing from '@/components/misc/Nothing.vue'
import UserAvatar from '@/components/misc/UserAvatar.vue'
import TaskGlanceTooltip from '@/components/tasks/partials/TaskGlanceTooltip.vue'
import DateTableCell from '@/components/tasks/partials/DateTableCell.vue'
import CommentCount from '@/components/tasks/partials/CommentCount.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import Sort from '@/components/tasks/partials/Sort.vue'
import FilterPopup from '@/components/project/partials/FilterPopup.vue'
import Pagination from '@/components/misc/Pagination.vue'
import Popup from '@/components/misc/Popup.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import WowScrollArea from '@/components/quest-log/WowScrollArea.vue'
import AddTask from '@/components/tasks/AddTask.vue'

import type {SortBy} from '@/composables/useTaskList'
import {useTaskList} from '@/composables/useTaskList'
import type {TaskResponse} from '@/client/queries/tasks'
import type {ProjectView} from '@/client/generated'
import {useTableSort} from '@/composables/useTableSort'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {openQuestMenu} from '@/composables/useQuestMenu'
import {getDisplayName} from '@/helpers/user'
import {difficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {getTaskIdentifier} from '@/helpers/task'
import {dateIsValid} from '@/helpers/time/formatDate'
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

// The default columns follow the auction browse list: name, level (difficulty), tags,
// party and time left. Completion shows on the row's icon, so its column starts hidden.
const ACTIVE_COLUMNS_DEFAULT = {
	index: false,
	done: false,
	project: false,
	title: true,
	priority: true,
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

// An open quest whose deadline has passed prints its deadline in red.
function isOverdue(task: TaskResponse) {
	return !task.done && dateIsValid(task.due_date) && new Date(task.due_date as string | Date) < new Date()
}

// The party printed as names, for the second roster line on phones.
function partyNames(users: TaskResponse['assignees']) {
	return users.map(user => getDisplayName(user)).join(', ')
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
// The table is the auction browse list inside a Classic frame: the title bar with the
// Columns and Filters buttons in the band under it, column tabs, one row per quest with
// an item slot icon, the scroll bar in the frame's gutter and Accept in the button row.
// The view tabs hang from the frame's bottom edge, so the frame keeps no margin below.
.loader-container > .quest-browser {
	margin-block-end: 0;
}

.quest-browser :deep(.controls) {
	justify-content: flex-end;
}

.filter-container {
	display: flex;
	flex-wrap: wrap;
	gap: wow-px(4) wow-px(8);

	.mie-2 {
		margin-inline-end: 0 !important;
	}
}

// The scroll bar sits in the gutter on the right of the frame art (x 327-345 of 354).
.quest-browser__scroll {
	--bar-gap: #{wow-px(9)};

	margin-inline-end: wow-px(-27);

	@media screen and (min-width: $tablet) {
		:deep(.wow-scroll__viewport) {
			max-block-size: calc(100dvh - 22rem);
		}
	}
}

.quest-roster {
	--slot-size: #{wow-px(20)};

	inline-size: 100%;
	margin: 0;
	background: transparent;
	border-collapse: separate;
	border-spacing: 0;
	font-size: calc(var(--wow-font-size) * .93);

	th {
		position: sticky;
		z-index: 1;
		inset-block-start: 0;
		isolation: isolate;
		padding: wow-px(3) wow-px(8);
		border: 0;
		background: #000000;
		@include wow-text-gold;
		font-weight: 400;
		white-space: nowrap;
		vertical-align: middle;

		// The column tab texture, inset so neighbouring tabs show a small gap.
		&::before {
			content: '';
			position: absolute;
			inset: 0 wow-px(1) wow-px(3);
			z-index: -1;
			border: wow-px(3) solid transparent;
			border-image: url('#{$wow-textures}/ui/column-tab.png') 3 fill stretch;
		}

		&.cell-icon::before {
			content: none;
		}
	}

	th,
	td {
		padding-block-end: wow-px(3);
	}

	td {
		padding: wow-px(2) wow-px(8);
		border: 0;
		vertical-align: middle;
		color: var(--wow-white);
		text-shadow: 1px 1px 0 #000000;
		white-space: nowrap;
	}

	.cell-icon {
		inline-size: 1px;
		padding-inline: wow-px(4) wow-px(2);
		line-height: 0;
	}

	tbody tr {
		background: none;

		&:hover,
		&:focus-within {
			background:
				linear-gradient(rgba(0, 0, 0, .5), rgba(0, 0, 0, .5)),
				url('#{$wow-textures}/friendsframe/ui-friendsframe-highlightbar.png') center / 100% 100% no-repeat;
		}
	}

	a {
		color: inherit;
		text-decoration: none;

		&:hover,
		&:focus-visible {
			color: var(--wow-white);
		}
	}

	.cell-index {
		color: var(--wow-gray);
	}

	.is-overdue {
		color: var(--wow-red);
	}

	.cell-title {
		white-space: normal;
	}

	// The title column takes the spare width, as the item name does in the auction list.
	td.cell-title {
		inline-size: 100%;
	}

	// A long unbroken word wraps instead of widening the row.
	.quest-title {
		color: var(--wow-gold);
		overflow-wrap: anywhere;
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

	// The quest's item button: a scroll icon in a thin slot border. A completed quest
	// greys its icon and carries the gold check.
	.item-slot {
		position: relative;
		display: inline-block;
		inline-size: var(--slot-size);
		block-size: var(--slot-size);
		border: 1px solid #000000;
		box-shadow: 0 0 0 1px rgba(107, 100, 87, .9);
		vertical-align: middle;

		&::before,
		&::after {
			content: '';
			position: absolute;
			inset: 0;
			background: url('#{$wow-textures}/icons/inv_scroll_03.png') center / cover no-repeat;
		}

		&::after {
			content: none;
		}

		&.is-done::before {
			filter: grayscale(1) brightness(.6);
		}

		&.is-done::after {
			content: '';
			inset: 8%;
			background-image: url('#{$wow-textures}/ui/checkbox-check.png');
			background-size: contain;
		}
	}

	.cell-tags span + span {
		margin-inline-start: .3em;
	}

	td.cell-party {
		line-height: 0;
		white-space: nowrap;
	}

	.party-names {
		display: none;
	}

	// Small round party portraits side by side; the flex row keeps them from wrapping
	// or spilling into the next column.
	.portraits {
		display: inline-flex;
		gap: wow-px(3);
		vertical-align: middle;
	}

	.portrait {
		flex: 0 0 auto;
		inline-size: wow-px(16);
		block-size: wow-px(16);
		border-radius: 50%;
		box-shadow: 0 0 0 1px #a08c46, 0 0 0 2px #000000;
		vertical-align: middle;
	}

	:deep(.comment-count) {
		color: var(--wow-white);
	}

	// On phones the roster keeps two columns, title and deadline, under one line of
	// column tabs. Every other column prints as a second, smaller line under the title,
	// gold label and white value, the way the guild roster prints its notes.
	@media screen and (max-width: $tablet) {
		--slot-size: #{wow-px(28)};

		&,
		thead,
		tbody {
			display: block;
		}

		thead tr {
			display: flex;
		}

		th {
			position: relative;
			display: block;
			padding: wow-px(3) wow-px(6) wow-px(5);

			&.cell-title {
				flex: 1 1 auto;
			}

			&.cell-icon,
			&.cell-done,
			&.is-detail {
				display: none;
			}
		}

		tbody tr {
			position: relative;
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0 wow-px(6);
			min-block-size: calc(var(--slot-size) + #{wow-px(6)});
			padding: wow-px(3) wow-px(6) wow-px(3) calc(var(--slot-size) + #{wow-px(12)});

			// Ends the first line after the deadline.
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

		.cell-icon {
			position: absolute;
			inset-block-start: wow-px(4);
			inset-inline-start: wow-px(4);
		}

		.cell-title {
			order: -2;
			flex: 1 1 0;
			min-inline-size: 0;
			inline-size: auto;
		}

		td.cell-aside {
			order: -1;
			font-size: .85em;
		}

		.cell-done {
			display: none;
		}

		.is-detail,
		td.cell-party {
			font-size: .8em;
			line-height: 1.4;
			color: var(--wow-gray);
			white-space: normal;
		}

		.is-detail[data-label]::before {
			content: attr(data-label) ': ';
			color: var(--wow-gold);
		}

		.portraits {
			display: none;
		}

		.party-names {
			display: inline;
			color: var(--wow-white);
		}
	}
}

// The quest entry fills the bottom button row beside the page buttons.
.table-view__add-task {
	flex: 1 1 16rem;
	min-inline-size: 0;
}

.table-view__pages {
	margin: 0;
}

.columns-filter {
	margin: 0;

	:deep(.card-content .content) {
		display: flex;
		flex-direction: column;
	}
}
</style>
