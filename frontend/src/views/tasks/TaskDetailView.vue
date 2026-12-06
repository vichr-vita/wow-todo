<template>
	<div
		ref="taskViewContainer"
		tabindex="-1"
		class="loader-container task-view-container"
		:class="{
			'is-loading': taskBusy || (!visible && !hasTrashNotice),
			'is-modal': isModal,
		}"
	>
		<div
			v-if="hasTrashNotice"
			class="task-view"
		>
			<BaseButton
				v-if="isModal"
				class="is-pulled-end"
				:aria-label="$t('misc.close')"
				@click="$emit('close')"
			>
				<Icon icon="times" />
			</BaseButton>
			<TaskInTrashNotice
				v-if="trashedTask"
				:in-trash="trashedTask"
			/>
			<ProjectInTrashNotice
				v-else-if="trashedProject"
				:in-trash="trashedProject"
			/>
		</div>
		<!-- Removing everything until the task is loaded to prevent empty initialization of other components -->
		<div
			v-else-if="visible"
			class="task-view"
		>
			<div class="quest-frame">
				<section
					class="quest-frame__page quest-frame__text-page"
					:aria-label="$t('task.detail.title')"
				>
					<UserAvatar
						class="quest-frame__portrait"
						:user="task.created_by"
						:size="60"
					/>
					<!-- The bar names the frame, as the quest log's detail pane does; the portrait shows who gave the quest. -->
					<p class="quest-frame__title">
						{{ $t('task.detail.title') }}
					</p>
					<BaseButton
						class="quest-frame__close d-print-none"
						:aria-label="$t('task.detail.closeTaskDetail')"
						data-sound="quest-log-close"
						data-escape-close
						@click="isModal ? $emit('close') : goBack()"
					/>

					<div class="quest-frame__band">
						<XButton
							v-if="!isModal"
							class="back-button d-print-none"
							data-sound="quest-log-close"
							@click="goBack()"
						>
							{{ $t('task.detail.back') }}
						</XButton>
						<nav
							v-if="project?.id"
							aria-label="Breadcrumb"
							class="subtitle"
						>
							<template
								v-for="p in projectList.getAncestors(project)"
								:key="p.id"
							>
								<a
									v-if="typeof router.options.history.state.back === 'string' && router.options.history.state.back.includes('/projects/'+p.id+'/')"
									v-shortcut="p.id === project?.id ? SHORTCUTS.taskDetail.openProject : ''"
									@click="router.back()"
								>
									{{ getProjectTitle(p) }}
								</a>
								<RouterLink
									v-else
									v-shortcut="p.id === project?.id ? SHORTCUTS.taskDetail.openProject : ''"
									:to="{ name: 'project.index', params: { projectId: p.id } }"
								>
									{{ getProjectTitle(p) }}
								</RouterLink>
								<span
									v-if="p.id !== project?.id"
									class="breadcrumb-separator"
								> &gt; </span>
							</template>
							<BucketSelect
								:task="task"
								:can-write="canWrite"
							/>
						</nav>
					</div>

					<WowScrollArea
						ref="questText"
						class="quest-frame__text wow-parchment"
					>
						<header class="task-header">
							<Heading
								ref="heading"
								:task="task"
								:can-write="canWrite"
							/>
							<ChecklistSummary :task="task" />
						</header>

						<div class="detail-content">
							<!-- Description -->
							<div class="details content description">
								<Description
									:model-value="task"
									:can-write="canWrite"
								/>
							</div>

							<!-- Attachments -->
							<div
								v-show="activeSections.attachments || hasAttachments"
								class="content attachments"
							>
								<Attachments
									:ref="e => { setFieldRef('attachments', e); attachmentsRef = e as any }"
									:edit-enabled="canWrite"
									:task="task"
								/>
							</div>

							<!-- Time Tracking -->
							<div
								v-if="timeTrackingEnabled && activeSections.timeTracking"
								:ref="e => setFieldRef('timeTracking', e)"
								class="content time-tracking"
							>
								<TaskTimeTracking :task-id="task.id" />
							</div>

							<!-- Related Tasks -->
							<div
								v-if="activeSections.relatedTasks"
								class="content details mbe-0"
							>
								<h2 class="task-section-title">
									{{ $t('task.attributes.relatedTasks') }}
								</h2>
								<RelatedTasks
									:ref="e => setFieldRef('relatedTasks', e)"
									:edit-enabled="canWrite"
									:initial-related-tasks="task.related_tasks"
									:project-id="task.project_id"
									:show-no-relations-notice="true"
									:task-id="taskId"
								/>
							</div>

							<!-- Move Task -->
							<div
								v-if="activeSections.moveProject"
								class="content details"
							>
								<h2 class="task-section-title">
									{{ $t('task.detail.move') }}
								</h2>
								<div class="field has-addons">
									<div class="control is-expanded">
										<ProjectSearch
											:ref="e => setFieldRef('moveProject', e)"
											:filter="project => project.id !== task.project_id"
											@update:modelValue="changeProject"
										/>
									</div>
								</div>
							</div>

							<!-- Marker element for scroll-to-bottom button visibility -->
							<div
								ref="contentBottomMarker"
								class="content-bottom-marker"
							/>
						</div>
						<template #bar-end>
							<BaseButton
								v-if="showScrollToCommentsButton"
								v-tooltip="$t('task.detail.scrollToBottom')"
								class="scroll-to-comments-button d-print-none"
								:aria-label="$t('task.detail.scrollToBottom')"
								@click="scrollToBottom"
							/>
						</template>
					</WowScrollArea>

					<div class="quest-frame__actions is-text d-print-none">
						<XButton
							v-if="canWrite"
							v-shortcut="SHORTCUTS.taskDetail.done"
							class="button--mark-done"
							@click="toggleTaskDone()"
						>
							{{ task.done ? $t('project.list.reopen') : $t('task.attributes.done') }}
						</XButton>
						<!-- Stacked layout only: the right hand slot of the quest frame, where Decline sits. -->
						<XButton
							class="leave-button"
							data-sound="quest-log-close"
							@click="isModal ? $emit('close') : goBack()"
						>
							{{ $t('misc.close') }}
						</XButton>
					</div>
				</section>

				<aside
					class="quest-frame__page quest-frame__details-page action-buttons task-sidebar"
				>
					<img
						class="quest-frame__portrait"
						:src="'/wow/textures/questframe/ui-questlog-bookicon.png'"
						alt=""
					>
					<p class="quest-frame__title">
						{{ $t('task.detail.title') }}
					</p>
					<BaseButton
						class="quest-frame__close d-print-none"
						:aria-label="$t('task.detail.closeTaskDetail')"
						data-sound="quest-log-close"
						@click="isModal ? $emit('close') : goBack()"
					/>

					<div
						v-if="canWrite"
						class="sidebar-toolbar quest-frame__actions d-print-none"
					>
						<XButton
							data-sound="menu-open"
							@click="abandoning = true"
						>
							{{ $t('task.detail.actions.delete') }}
						</XButton>
						<XButton
							v-shortcut="SHORTCUTS.taskDetail.favorite"
							:aria-pressed="Boolean(task.is_favorite)"
							@click="toggleFavorite"
						>
							{{ favoriteLabel }}
						</XButton>
						<Dropdown
							class="task-actions-menu"
							:trigger-label="$t('task.detail.moreActions')"
						>
							<template #trigger="{toggleOpen, open}">
								<XButton
									v-cy="'taskDetail.moreActions'"
									:aria-expanded="open"
									@click="toggleOpen"
								>
									{{ $t('task.detail.more') }}
								</XButton>
							</template>
							<template #default="{close}">
								<div @click="close">
									<TaskSubscription
										entity="task"
										type="dropdown"
										:entity-id="task.id"
										:model-value="task.subscription ?? null"
										@toggle="toggleSubscription"
									/>
									<DropdownItem
										v-for="property in addableProperties"
										:key="property"
										@click="setFieldActive(property)"
									>
										{{ $t(`task.detail.actions.${property}`) }}
									</DropdownItem>
									<DropdownItem
										icon="paperclip"
										@click="openAttachments()"
									>
										{{ $t('task.detail.actions.attachments') }}
									</DropdownItem>
									<DropdownItem
										icon="sitemap"
										@click="setRelatedTasksActive()"
									>
										{{ $t('task.detail.actions.relatedTasks') }}
									</DropdownItem>
									<DropdownItem
										v-if="canWrite"
										@click="taskReactions?.openEmojiPicker()"
									>
										{{ $t('task.detail.actions.react') }}
									</DropdownItem>
									<DropdownItem
										v-if="timeTrackingEnabled"
										v-cy="'taskTrackTimeAction'"
										:icon="['far', 'clock']"
										@click="setFieldActive('timeTracking')"
									>
										{{ $t('task.detail.actions.timeTracking') }}
									</DropdownItem>
									<DropdownItem
										icon="list"
										@click="setFieldActive('moveProject')"
									>
										{{ $t('task.detail.actions.moveProject') }}
									</DropdownItem>
									<DropdownItem
										icon="copy"
										@click="duplicateCurrentTask"
									>
										{{ $t('task.detail.actions.duplicate') }}
									</DropdownItem>
								</div>
							</template>
						</Dropdown>
					</div>

					<WowScrollArea class="quest-frame__details">
						<dl
							v-if="canWrite || hasAnyProperty"
							class="property-list"
						>
							<TaskPropertyRow
								name="assignees"
								art="inv_misc_grouplooking"
								:label="$t('task.attributes.assignees')"
								:is-set="isSet.assignees"
								:can-write="canWrite"
							>
								<EditAssignees
									v-if="canWrite"
									:ref="e => setFieldRef('assignees', e)"
									v-model="task.assignees"
									:project-id="task.project_id"
									:task-id="task.id"
								/>
								<AssigneeList
									v-else
									:assignees="task.assignees ?? []"
								/>
							</TaskPropertyRow>

							<TaskPropertyRow
								name="labels"
								art="inv_misc_note_02"
								:label="$t('task.attributes.labels')"
								:is-set="isSet.labels"
								:can-write="canWrite"
							>
								<EditLabels
									:ref="e => setFieldRef('labels', e)"
									v-model="task.labels"
									:disabled="!canWrite"
									:task-id="taskId"
									:creatable="!authStore.isLinkShareAuth"
									:creation-disabled-message="authStore.isLinkShareAuth ? $t('task.label.linkShareCannotCreate') : ''"
								/>
							</TaskPropertyRow>

							<!-- On the row because FormSelect's fragment root leaves PrioritySelect without an $el. -->
							<TaskPropertyRow
								:ref="e => setFieldRef('priority', e)"
								name="priority"
								art="ability_warrior_challange"
								:label="$t('task.attributes.priority')"
								:is-set="isSet.priority"
								:can-write="canWrite"
							>
								<PrioritySelect
									v-model="task.priority"
									:disabled="!canWrite"
									@update:modelValue="setPriority"
								/>
							</TaskPropertyRow>

							<TaskPropertyRow
								v-if="shownProperties.percentDone"
								name="percent-done"
								art="inv_misc_gear_01"
								:label="$t('task.attributes.percentDone')"
								:is-set="isSet.percentDone"
								:can-write="canWrite"
							>
								<PercentDoneSelect
									:ref="e => setFieldRef('percentDone', e)"
									v-model="task.percent_done"
									:disabled="!canWrite"
									@update:modelValue="setPercentDone"
								/>
							</TaskPropertyRow>

							<TaskPropertyRow
								name="due-date"
								art="inv_misc_pocketwatch_01"
								:label="$t('task.detail.properties.dueDate')"
								:is-set="isSet.dueDate"
								:can-write="canWrite"
								:remove-label="$t('task.detail.removeDueDate')"
								@remove="task.due_date = ''; saveTask()"
							>
								<Datepicker
									ref="dueDatePicker"
									v-model="dueDateInput"
									aria-labelledby="task-property-due-date-label"
									:choose-date-label="$t('task.detail.chooseDueDate')"
									:empty-label="$t('misc.notSet')"
									:title="$t('task.detail.properties.dueDate')"
									:disabled="taskBusy || !canWrite"
									@closeOnChange="saveTask()"
								/>
							</TaskPropertyRow>

							<TaskPropertyRow
								v-if="shownProperties.startDate"
								name="start-date"
								art="ability_rogue_sprint"
								:label="$t('task.detail.properties.startDate')"
								:is-set="isSet.startDate"
								:can-write="canWrite"
								:remove-label="$t('task.detail.removeStartDate')"
								@remove="task.start_date = ''; saveTask()"
							>
								<Datepicker
									ref="startDatePicker"
									v-model="startDateInput"
									aria-labelledby="task-property-start-date-label"
									:choose-date-label="$t('task.detail.chooseStartDate')"
									:empty-label="$t('misc.notSet')"
									:title="$t('task.detail.properties.startDate')"
									:disabled="taskBusy || !canWrite"
									@closeOnChange="saveTask()"
								/>
							</TaskPropertyRow>

							<TaskPropertyRow
								v-if="shownProperties.endDate"
								name="end-date"
								art="inv_misc_pocketwatch_02"
								:label="$t('task.detail.properties.endDate')"
								:is-set="isSet.endDate"
								:can-write="canWrite"
								:remove-label="$t('task.detail.removeEndDate')"
								@remove="task.end_date = ''; saveTask()"
							>
								<Datepicker
									ref="endDatePicker"
									v-model="endDateInput"
									aria-labelledby="task-property-end-date-label"
									:choose-date-label="$t('task.detail.chooseEndDate')"
									:empty-label="$t('misc.notSet')"
									:title="$t('task.detail.properties.endDate')"
									:disabled="taskBusy || !canWrite"
									@closeOnChange="saveTask()"
								/>
							</TaskPropertyRow>

							<TaskPropertyRow
								v-if="shownProperties.reminders"
								name="reminders"
								art="inv_misc_bell_01"
								:label="$t('task.attributes.reminders')"
								:is-set="isSet.reminders"
								:can-write="canWrite"
							>
								<Reminders
									:ref="e => setFieldRef('reminders', e)"
									v-model="task.reminders"
									:default-relative-to="remindersDefaultRelativeTo"
									:disabled="!canWrite"
									@update:modelValue="saveTask()"
								/>
							</TaskPropertyRow>

							<TaskPropertyRow
								v-if="shownProperties.repeat"
								:ref="e => setFieldRef('repeat', e)"
								name="repeat"
								art="inv_misc_rune_01"
								:label="$t('task.attributes.repeat')"
								:is-set="isSet.repeatAfter"
								:can-write="canWrite"
								:remove-label="$t('task.detail.removeRepeat')"
								:class="{'is-expanded': repeatEditorOpen}"
								@remove="removeRepeatAfter"
							>
								<BaseButton
									id="task-property-repeat-value"
									aria-labelledby="task-property-repeat-label task-property-repeat-value"
									class="property-value-button"
									:class="{'property-empty': !isSet.repeatAfter}"
									:disabled="!canWrite"
									:aria-expanded="canWrite ? repeatEditorOpen : undefined"
									@click="repeatEditorOpen = !repeatEditorOpen"
								>
									{{ repeatSummary }}
								</BaseButton>
								<template #editor>
									<div
										v-if="repeatEditorOpen && canWrite"
										class="property-editor"
									>
										<RepeatAfter
											:model-value="task"
											@update:modelValue="saveTask($event)"
										/>
									</div>
								</template>
							</TaskPropertyRow>

							<TaskPropertyRow
								v-if="shownProperties.color"
								name="color"
								art="inv_misc_gem_variety_01"
								:label="$t('task.attributes.color')"
								:is-set="isSet.color"
								:can-write="canWrite"
								:remove-label="$t('task.detail.removeColor')"
								@remove="taskColor = ''; saveTask()"
							>
								<ColorPicker
									v-if="canWrite"
									:ref="e => setFieldRef('color', e)"
									v-model="taskColor"
									:resettable="false"
									@update:modelValue="saveTask()"
								/>
								<ColorBubble
									v-else
									:color="color"
								/>
							</TaskPropertyRow>
						</dl>

						<!-- The quest's emotes, added from the chat frame's menu button. -->
						<Reactions
							ref="taskReactions"
							:model-value="task.reactions"
							hide-add-button
							entity-kind="tasks"
							:entity-id="task.id"
							class="details d-print-none"
							:disabled="!canWrite"
						/>

						<!-- Comments, printed as the party's chat log. -->
						<Comments
							:can-write="canWrite"
							:task-id="taskId"
							:project-id="task.project_id"
						/>

						<!-- Created / Updated [by] -->
						<CreatedUpdated :task="task" />
					</WowScrollArea>
				</aside>
			</div>

			<AbandonQuestPopup
				:task="abandoning ? task : null"
				@close="abandoning = false"
				@abandoned="leaveAbandonedQuest"
			/>
		</div>
	</div>
</template>

<script lang="ts" setup>
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import {ref, reactive, computed, watch, nextTick, onBeforeUnmount, onMounted, useTemplateRef, type ComponentPublicInstance} from 'vue'
import {useRouter, useRoute, type RouteLocation, onBeforeRouteLeave} from 'vue-router'
import {closeWindow} from '@/router/windowOpener'
import {useI18n} from 'vue-i18n'
import {unrefElement, useDebounceFn, useElementSize, useIntersectionObserver, useMutationObserver} from '@vueuse/core'
import {klona} from 'klona/lite'

import {useTask} from '@/composables/useTask'
import {getHexColor} from '@/helpers/task'
import {createTaskDraft, mergeTask, parseRepeatAfter} from '@/helpers/task'

import type {Task as ITask} from '@/client/generated'
import type {ProjectResponse} from '@/client/queries/projects'

import {PRIORITIES} from '@/constants/priorities'
import {PERMISSIONS} from '@/constants/permissions'
import {PRO_FEATURE} from '@/constants/proFeatures'
import {SHORTCUTS} from '@/constants/shortcuts'

import BaseButton from '@/components/base/BaseButton.vue'

// partials
import Attachments from '@/components/tasks/partials/Attachments.vue'
import TaskTimeTracking from '@/components/time-tracking/TaskTimeTracking.vue'
import ChecklistSummary from '@/components/tasks/partials/ChecklistSummary.vue'
import {getChecklistStatistics} from '@/helpers/checklistFromText'
import ColorPicker from '@/components/input/ColorPicker.vue'
import Comments from '@/components/tasks/partials/Comments.vue'
import CreatedUpdated from '@/components/tasks/partials/CreatedUpdated.vue'
import Datepicker from '@/components/input/Datepicker.vue'
import Description from '@/components/tasks/partials/Description.vue'
import EditAssignees from '@/components/tasks/partials/EditAssignees.vue'
import EditLabels from '@/components/tasks/partials/EditLabels.vue'
import Heading from '@/components/tasks/partials/Heading.vue'
import ProjectSearch from '@/components/tasks/partials/ProjectSearch.vue'
import PercentDoneSelect from '@/components/tasks/partials/PercentDoneSelect.vue'
import PrioritySelect from '@/components/tasks/partials/PrioritySelect.vue'
import RelatedTasks from '@/components/tasks/partials/RelatedTasks.vue'
import Reminders from '@/components/tasks/partials/Reminders.vue'
import RepeatAfter from '@/components/tasks/partials/RepeatAfter.vue'
import TaskPropertyRow from '@/components/tasks/partials/TaskPropertyRow.vue'
import TaskSubscription from '@/components/misc/Subscription.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import UserAvatar from '@/components/misc/UserAvatar.vue'
import AbandonQuestPopup from '@/components/quest-log/AbandonQuestPopup.vue'
import WowScrollArea from '@/components/quest-log/WowScrollArea.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import ColorBubble from '@/components/misc/ColorBubble.vue'
import AssigneeList from '@/components/tasks/partials/AssigneeList.vue'
import BucketSelect from '@/components/tasks/partials/BucketSelect.vue'
import Reactions from '@/components/input/Reactions.vue'

import {getProjectTitle} from '@/helpers/getProjectTitle'
import {getDefaultProjectView, getProjectViewId} from '@/helpers/projectView'
import {scrollIntoView} from '@/helpers/scrollIntoView'
import {TASK_REPEAT_MODES} from '@/types/IRepeatMode'
import {REMINDER_PERIOD_RELATIVE_TO_TYPES} from '@/types/IReminderPeriodRelativeTo'
import {playSound} from '@/helpers/wowSound'
import {isTypingTarget, matchesKey, parseKey} from '@/helpers/shortcut'
import {taskLoadErrorAction} from './taskDetailError'
import TaskInTrashNotice from '@/components/tasks/partials/TaskInTrashNotice.vue'
import ProjectInTrashNotice from '@/components/project/ProjectInTrashNotice.vue'

import {
	useUpdateTaskMutation,
	useFavoriteTaskMutation,
	useDuplicateTaskMutation,
	useMarkTaskReadMutation,
} from '@/client/queries/taskMutations'
import {useProjects} from '@/composables/useProjects'
import {useAuthStore} from '@/stores/auth'
import {useBaseStore} from '@/stores/base'
import {useConfigStore} from '@/stores/config'

import {useTitle} from '@/composables/useTitle'
import {useTaskDetailShortcuts} from '@/composables/useTaskDetailShortcuts'
import {useDelayedLoading} from '@/composables/useDelayedLoading'

import {error, success} from '@/message'
import type {Action as MessageAction} from '@/message'
import {useSetTaskSubscriptionMutation} from '@/client/queries/subscriptions'
import {useFocusAfterRemoval} from '@/composables/useFocusAfterRemoval'

const props = defineProps<{
	taskId: number,
	backdropView?: RouteLocation['fullPath'],
}>()

defineEmits<{
	'close': [],
}>()

const router = useRouter()
const route = useRoute()
const {t} = useI18n({useScope: 'global'})

// Every way of opening a quest (a view, Mail, quick actions, a link) ends at this window, so the quest
// log's open sound plays here once, and again when the window switches to another quest.
onMounted(() => playSound('quest-log-open'))
watch(() => props.taskId, () => playSound('quest-log-open'))

const projectList = useProjects()
const updateTask = useUpdateTaskMutation()
const favoriteTask = useFavoriteTaskMutation()
const duplicateTask = useDuplicateTaskMutation()
const markTaskRead = useMarkTaskReadMutation()
const subscriptionMutation = useSetTaskSubscriptionMutation()
const taskMutating = computed(() => [
	updateTask,
	favoriteTask,
	duplicateTask,
	markTaskRead,
].some(mutation => mutation.isPending.value))
const configStore = useConfigStore()
const authStore = useAuthStore()
const timeTrackingEnabled = computed(() => configStore.isProFeatureEnabled(PRO_FEATURE.TIME_TRACKING)
	&& !authStore.isLinkShareAuth)
const baseStore = useBaseStore()

const taskQuery = useTask(
	() => props.taskId ?? 0,
	() => [
		'reactions',
		'is_unread',
		'buckets',
		...(timeTrackingEnabled.value ? ['time_entries_count' as const] : []),
	],
)
const task = ref(createTaskDraft())

// Only fields edited here stay local; the rest follows the cache.
function followServerFields(loaded: ITask) {
	const {priority, percent_done, due_date, start_date, end_date, reminders, repeat_after, repeat_mode} = task.value
	task.value = {
		...createTaskDraft(klona(loaded)),
		priority,
		percent_done,
		due_date,
		start_date,
		end_date,
		reminders,
		repeat_after,
		repeat_mode,
	}
}

function seedTask(loaded: ITask) {
	task.value = createTaskDraft(klona(loaded))
	taskColor.value = task.value.hex_color ?? ''
}

function dateInput(field: 'due_date' | 'start_date' | 'end_date') {
	return computed({
		get: () => parseDateOrNull(task.value[field]),
		set: (date: Date | string | null) => {
			task.value[field] = parseDateOrNull(date)?.toISOString() ?? ''
		},
	})
}
const dueDateInput = dateInput('due_date')
const startDateInput = dateInput('start_date')
const endDateInput = dateInput('end_date')
const hasAttachments = computed(() => (task.value.attachments?.length ?? 0) > 0)
const remindersDefaultRelativeTo = computed(() => {
	if (parseDateOrNull(task.value.due_date)) {
		return REMINDER_PERIOD_RELATIVE_TO_TYPES.DUEDATE
	}
	if (parseDateOrNull(task.value.start_date)) {
		return REMINDER_PERIOD_RELATIVE_TO_TYPES.STARTDATE
	}
	if (parseDateOrNull(task.value.end_date)) {
		return REMINDER_PERIOD_RELATIVE_TO_TYPES.ENDDATE
	}
	return null
})
const taskLoadError = computed(() => taskQuery.error.value ? taskLoadErrorAction(taskQuery.error.value) : null)
const trashedTask = computed(() => taskLoadError.value?.action === 'inTrash'
	? taskLoadError.value.inTrash
	: null)
const trashedProject = computed(() => taskLoadError.value?.action === 'projectInTrash'
	? taskLoadError.value.inTrash
	: null)
const hasTrashNotice = computed(() => trashedTask.value !== null || trashedProject.value !== null)
const taskNotFound = computed(() => hasTrashNotice.value || taskLoadError.value?.action === 'notFound')
const taskTitle = computed(() => {
	if (trashedProject.value) return t('trash.title')
	return trashedTask.value ? t('trash.taskInTrashTitle') : task.value.title
})
useTitle(taskTitle)

const lastProject = computed(() => {
	const backRoute = router.options.history.state?.back
	if (!backRoute || typeof backRoute !== 'string') {
		return null
	}

	const projectMatch = backRoute.match(/\/projects\/(-?\d+)/)
	if (!projectMatch || !projectMatch[1]) {
		return null
	}

	const id = parseInt(projectMatch[1])

	return projectList.projects[id] ?? null
})

const lastProjectOrTaskProject = computed(() => lastProject.value ?? project.value)

onBeforeRouteLeave(async () => {
	if (taskNotFound.value) {
		return
	}

	if (!lastProjectOrTaskProject.value) {
		await new Promise<void>((resolve) => {
			const timeout = setTimeout(() => {
				stop()
				resolve()
			}, 5000) // 5 second timeout

			const stop = watch(lastProjectOrTaskProject, (p) => {
				if (p) {
					clearTimeout(timeout)
					stop()
					resolve()
				}
			})
		})
	}

	if (lastProjectOrTaskProject.value) {
		baseStore.setCurrentProjectIfNotSet(lastProjectOrTaskProject.value)
	}
})

// We doubled the task color property here because verte does not have a real change property, leading
// to the color property change being triggered when the # is removed from it, leading to an update,
// which leads in turn to a change... This creates an infinite loop in which the task is updated, changed,
// updated, changed, updated and so on.
// To prevent this, we put the task color property in a separate value which is set to the task color
// when it is saved and loaded.
const taskColor = ref('')

// Used to avoid flashing of empty elements if the task content is not yet loaded.
const visible = ref(false)

const project = computed(() => projectList.projects[task.value.project_id ?? 0])

const projectRoute = computed(() => ({
	name: 'project.index',
	params: {projectId: task.value.project_id},
	hash: route.hash,
}))

const canWrite = computed(() => (
	(taskQuery.task.value?.max_permission ?? 0) > PERMISSIONS.READ
))

const color = computed(() => getHexColor(task.value.hex_color))

const isModal = computed(() => Boolean(props.backdropView))

const heading = ref<HTMLElement | null>(null)

async function scrollToHeading() {
	scrollIntoView(unrefElement(heading))
}

const attachmentsRef = ref<InstanceType<typeof Attachments> | null>(null)

const taskViewContainer = ref<HTMLElement | null>(null)
useFocusAfterRemoval(() => hasTrashNotice.value, () => taskViewContainer.value)
// The parchment scrolls inside the frame, like quest text in the game.
const questText = useTemplateRef<InstanceType<typeof WowScrollArea>>('questText')
// The More menu's React entry opens this row's emote picker; the row shows only given reactions.
const taskReactions = useTemplateRef<InstanceType<typeof Reactions>>('taskReactions')
const scrollContainer = computed(() => questText.value?.viewport ?? null)
const contentBottomMarker = ref<HTMLElement | null>(null)
const bottomMarkerVisible = ref(true)
const isScrollable = ref(false)

function updateScrollable() {
	const scroller = scrollContainer.value
	if (!scroller) {
		isScrollable.value = false
		return
	}

	isScrollable.value = scroller.scrollHeight > scroller.clientHeight + 1
}

const showScrollToCommentsButton = computed(() => {
	return isScrollable.value && !bottomMarkerVisible.value
})

function scrollToBottom() {
	if (!contentBottomMarker.value) {
		return
	}

	contentBottomMarker.value.scrollIntoView({
		behavior: 'smooth',
		block: 'end',
		inline: 'nearest',
	})
}

useIntersectionObserver(
	contentBottomMarker,
	([entry]) => {
		bottomMarkerVisible.value = entry?.isIntersecting ?? true
	},
	{threshold: 0.1},
)

const debouncedMutationHandler = useDebounceFn(async () => {
	await nextTick()
	updateScrollable()
}, 100)

useMutationObserver(
	taskViewContainer,
	debouncedMutationHandler,
	{subtree: true, childList: true},
)
onBeforeUnmount(() => debouncedMutationHandler.cancel())

const {height: scrollContainerHeight} = useElementSize(scrollContainer)

watch(scrollContainerHeight, () => updateScrollable())

onMounted(async () => {
	await nextTick()
	updateScrollable()
})

const taskBusy = useDelayedLoading(() => taskQuery.isFetching.value || taskMutating.value)


type FieldType =
	| 'assignees'
	| 'attachments'
	| 'color'
	| 'dueDate'
	| 'endDate'
	| 'labels'
	| 'moveProject'
	| 'percentDone'
	| 'priority'
	| 'relatedTasks'
	| 'reminders'
	| 'repeat'
	| 'startDate'
	| 'timeTracking'

type SectionType = 'attachments' | 'moveProject' | 'relatedTasks' | 'timeTracking'

const activeSections: Record<SectionType, boolean> = reactive({
	attachments: false,
	moveProject: false,
	relatedTasks: false,
	timeTracking: false,
})

// The attributes a quest only shows once it has them. The More menu adds one, and it then
// stays in view until another quest is opened. Progress is optional only on a quest with
// objectives, which already count its progress.
const OPTIONAL_PROPERTIES = ['percentDone', 'startDate', 'endDate', 'reminders', 'repeat', 'color'] as const
type OptionalProperty = typeof OPTIONAL_PROPERTIES[number]

const revealedProperties: Record<OptionalProperty, boolean> = reactive({
	percentDone: false,
	startDate: false,
	endDate: false,
	reminders: false,
	repeat: false,
	color: false,
})

// Only reveals sections: a save must not hide one the user just opened.
function revealSectionsWithData() {
	activeSections.attachments ||= hasAttachments.value
	activeSections.timeTracking ||= (task.value.time_entries_count ?? 0) > 0
	activeSections.relatedTasks ||= Object.keys(task.value.related_tasks ?? {}).length > 0
}

function resetSections() {
	for (const section of Object.keys(activeSections) as SectionType[]) {
		activeSections[section] = false
	}
	for (const property of OPTIONAL_PROPERTIES) {
		revealedProperties[property] = false
	}
	repeatEditorOpen.value = false
	revealSectionsWithData()
}

const isSet = computed(() => ({
	assignees: (task.value.assignees?.length ?? 0) > 0,
	labels: (task.value.labels?.length ?? 0) > 0,
	priority: task.value.priority !== PRIORITIES.UNSET,
	percentDone: (task.value.percent_done ?? 0) > 0,
	dueDate: Boolean(parseDateOrNull(task.value.due_date)),
	startDate: Boolean(parseDateOrNull(task.value.start_date)),
	endDate: Boolean(parseDateOrNull(task.value.end_date)),
	reminders: (task.value.reminders?.length ?? 0) > 0,
	repeatAfter: (task.value.repeat_after ?? 0) > 0
		|| task.value.repeat_mode !== TASK_REPEAT_MODES.REPEAT_MODE_DEFAULT,
	color: Boolean(color.value),
}))
const hasAnyProperty = computed(() => Object.values(isSet.value).some(Boolean))
const hasObjectives = computed(() => getChecklistStatistics(task.value.description ?? '').total > 0)
const shownProperties = computed(() => ({
	percentDone: isSet.value.percentDone || revealedProperties.percentDone || !hasObjectives.value,
	startDate: isSet.value.startDate || revealedProperties.startDate,
	endDate: isSet.value.endDate || revealedProperties.endDate,
	reminders: isSet.value.reminders || revealedProperties.reminders,
	repeat: isSet.value.repeatAfter || revealedProperties.repeat,
	color: isSet.value.color || revealedProperties.color,
}))
const addableProperties = computed(() => OPTIONAL_PROPERTIES.filter(property => !shownProperties.value[property]))

const favoriteLabel = computed(() => task.value.is_favorite
	? t('task.detail.actions.unfavorite')
	: t('task.detail.actions.favorite'))

const repeatEditorOpen = ref(false)
const repeatSummary = computed(() => {
	if (!isSet.value.repeatAfter) {
		return t('misc.notSet')
	}
	if (task.value.repeat_mode === TASK_REPEAT_MODES.REPEAT_MODE_MONTH) {
		return t('task.repeat.monthly')
	}
	const fromCurrentDate = task.value.repeat_mode === TASK_REPEAT_MODES.REPEAT_MODE_FROM_CURRENT_DATE
	const {amount, type} = parseRepeatAfter(task.value.repeat_after ?? 0)
	if (amount === 0) {
		return t('task.repeat.fromCurrentDate')
	}
	const interval = t(`task.repeat.summary.${type}`, {count: amount}, amount)
	return fromCurrentDate
		? t('task.repeat.summary.fromCurrentDate', {interval})
		: interval
})

watch(taskQuery.task, async (loaded, previous) => {
	if (!loaded) return
	if (loaded.id !== previous?.id) {
		seedTask(loaded)
		resetSections()
	} else {
		followServerFields(loaded)
		revealSectionsWithData()
	}
	if (loaded.is_unread) markTaskRead.mutateAsync(loaded.id).catch(() => {})
	if (lastProject.value) baseStore.setCurrentProjectIfNotSet(lastProject.value)
	await nextTick()
	if (loaded.id !== previous?.id) scrollToHeading()
	updateScrollable()
	visible.value = true
}, {immediate: true})
watch(taskLoadError, loadError => {
	switch (loadError?.action) {
		case 'notFound':
			router.replace({name: 'not-found'})
			break
		case 'report':
			error(taskQuery.error.value)
			visible.value = true
			break
	}
})

const activeFieldElements: { [id in FieldType]: HTMLElement | null } = reactive({
	assignees: null,
	attachments: null,
	color: null,
	dueDate: null,
	endDate: null,
	labels: null,
	moveProject: null,
	percentDone: null,
	priority: null,
	relatedTasks: null,
	reminders: null,
	repeat: null,
	startDate: null,
	timeTracking: null,
})

const datepickers = {
	dueDate: useTemplateRef<InstanceType<typeof Datepicker>>('dueDatePicker'),
	startDate: useTemplateRef<InstanceType<typeof Datepicker>>('startDatePicker'),
	endDate: useTemplateRef<InstanceType<typeof Datepicker>>('endDatePicker'),
}

function setFieldRef(name: FieldType, e: Element | ComponentPublicInstance | null) {
	const element = e instanceof Element ? e : e?.$el
	activeFieldElements[name] = element instanceof HTMLElement ? element : null
}

const FOCUSABLE = 'input, select, textarea, button, [tabindex]:not([tabindex="-1"])'

function setFieldActive(fieldName: FieldType) {
	if (fieldName in activeSections) {
		activeSections[fieldName as SectionType] = true
	}
	if (fieldName in revealedProperties) {
		revealedProperties[fieldName as OptionalProperty] = true
	}
	if (fieldName === 'repeat') {
		repeatEditorOpen.value = true
	}
	nextTick(() => {
		const datepicker = fieldName in datepickers ? datepickers[fieldName as keyof typeof datepickers].value : null
		const el: HTMLElement | null = datepicker?.$el ?? activeFieldElements[fieldName]

		if (!el) {
			return
		}

		// Multiselect's tabindex=-1 root forwards focus to its search input.
		const focusable = el.matches(`[tabindex], ${FOCUSABLE}`) ? el : el.querySelector<HTMLElement>(FOCUSABLE)
		focusable?.focus()

		// Finish scrolling before the datepicker sheet locks the page.
		scrollIntoView(el, datepicker ? 'instant' : 'smooth')

		datepicker?.open()
	})
}

// v-shortcut only clicks; these need focus, or live in the closed actions menu.
const fieldShortcuts = ([
	[SHORTCUTS.taskDetail.labels, () => setFieldActive('labels')],
	[SHORTCUTS.taskDetail.priority, () => setFieldActive('priority')],
	[SHORTCUTS.taskDetail.color, () => setFieldActive('color')],
	[SHORTCUTS.taskDetail.assignees, () => setFieldActive('assignees')],
	[SHORTCUTS.taskDetail.dueDate, () => setFieldActive('dueDate')],
	[SHORTCUTS.taskDetail.reminder, () => setFieldActive('reminders')],
	[SHORTCUTS.taskDetail.attachments, () => openAttachments()],
	[SHORTCUTS.taskDetail.relatedTasks, () => setRelatedTasksActive()],
	[SHORTCUTS.taskDetail.moveProject, () => setFieldActive('moveProject')],
	[SHORTCUTS.taskDetail.delete, () => { abandoning.value = true }],
] as const).map(([key, run]) => [parseKey(key), run] as const)

function handleFieldShortcut(event: KeyboardEvent) {
	if (!canWrite.value || event.defaultPrevented || event.repeat || event.isComposing || isTypingTarget(event)) {
		return
	}
	for (const [parsed, run] of fieldShortcuts) {
		if (matchesKey(event, parsed)) {
			event.preventDefault()
			run()
			return
		}
	}
}

onMounted(() => document.addEventListener('keydown', handleFieldShortcut))
onBeforeUnmount(() => document.removeEventListener('keydown', handleFieldShortcut))

function openAttachments() {
	activeSections.attachments = true
	nextTick(() => {
		const el = activeFieldElements.attachments
		if (el) {
			scrollIntoView(el)
		}
		attachmentsRef.value?.openFilePicker()
	})
}

async function saveTask(
	currentTask: ITask | null = null,
	undoCallback?: () => void,
	successMessage = t('task.detail.updateSuccess'),
) {
	if (currentTask === null) {
		currentTask = klona(task.value)
	}

	if (!canWrite.value) {
		return
	}

	// Called from the field handlers; Complete and Reopen play their own sound first, which wins.
	playSound('quest-update')

	currentTask.hex_color = taskColor.value

	// If no end date is being set, but a start date and due date,
	// use the due date as the end date
	if (
		!parseDateOrNull(currentTask.end_date) &&
		Boolean(parseDateOrNull(currentTask.start_date)) &&
		Boolean(parseDateOrNull(currentTask.due_date))
	) {
		currentTask.end_date = currentTask.due_date
	}

	seedTask(mergeTask(task.value, await updateTask.mutateAsync({...currentTask, id: currentTask.id!})))
	revealSectionsWithData()

	let actions: MessageAction[] = []
	if (undoCallback) {
		actions = [{
			title: t('task.undo'),
			callback: undoCallback,
		}]
	}
	success({message: successMessage}, actions)
}

useTaskDetailShortcuts({
	task: () => task.value,
	taskTitle: () => taskTitle.value,
	onSave: saveTask,
	onDoneAndBack: markDoneAndGoBack,
})

const abandoning = ref(false)

// The abandon popup deleted the quest; go back to the zone it was in.
async function leaveAbandonedQuest() {
	abandoning.value = false
	const projectId = task.value.project_id
	let viewId: number | undefined
	try {
		const destinationProject = await projectList.loadProject(projectId)
		const view = destinationProject.views.find(view => view.id === getProjectViewId(projectId))
			?? getDefaultProjectView(destinationProject.views, authStore.settings.frontend_settings.default_view)
		viewId = view?.id
	} catch {
		// Without the zone's views the zone itself still routes to its default view.
	}
	await router.push(viewId
		? {
			name: 'project.view',
			params: {
				projectId,
				viewId,
			},
		}
		: {
			name: 'project.index',
			params: {projectId},
		})
}

async function toggleTaskDone() {
	const done = !task.value.done
	playSound(done ? 'quest-complete' : 'quest-update')

	await saveTask(
		{...task.value, done},
		toggleTaskDone,
		t(done ? 'task.doneSuccess' : 'task.undoneSuccess'),
	)
	// Completing or reopening moves the quest to another stage, and the write response
	// carries no stages, so the stage in the breadcrumb comes from a fresh read.
	await taskQuery.refetch()
}

async function markDoneAndGoBack() {
	if (!canWrite.value || task.value.done) {
		return
	}

	// Keydown handlers bypass Vue's errorHandler, so surface save errors here.
	try {
		await toggleTaskDone()
	} catch (e) {
		error(e)
		return
	}
	goBack()
}

// Closes the quest page back to the window it was opened over, or into its zone when entered directly.
function goBack() {
	closeWindow(router, projectRoute.value)
}

async function changeProject(project: ProjectResponse | null) {
	if (project === null) {
		return
	}
	await saveTask({
		...task.value,
		project_id: project.id,
	})
	baseStore.setCurrentProject(project)
}

function toggleSubscription(subscribed: boolean) {
	if (subscriptionMutation.isPending.value) return
	subscriptionMutation.mutate({taskId: task.value.id!, subscribed})
}

async function toggleFavorite() {
	await favoriteTask.mutateAsync({...task.value, id: task.value.id!})
}

async function duplicateCurrentTask() {
	const duplicatedTask = await duplicateTask.mutateAsync(task.value.id!)
	if (duplicatedTask) {
		success({message: t('task.detail.duplicateSuccess')})
		router.push({
			name: 'task.detail',
			params: {id: duplicatedTask.id},
		})
	}
}

async function setPriority(priority: number) {
	const newTask: ITask = {
		...task.value,
		priority,
	}

	return saveTask(newTask)
}

async function setPercentDone(percentDone: number) {
	const newTask: ITask = {
		...task.value,
		percent_done: percentDone,
	}

	return saveTask(newTask)
}

async function removeRepeatAfter() {
	task.value.repeat_after = 0
	task.value.repeat_mode = TASK_REPEAT_MODES.REPEAT_MODE_DEFAULT
	await saveTask()
}

function setRelatedTasksActive() {
	setFieldActive('relatedTasks')

	// If the related tasks are already available, show the form again
	const el = activeFieldElements['relatedTasks']
	if (!el) {
		return
	}
	for (const child of Array.from(el.children)) {
		if ((child as HTMLElement).id === 'showRelatedTasksFormButton') {
			(child as HTMLElement).click()
			break
		}
	}
}
</script>

<style lang="scss" scoped>
// The Classic quest frame, two pages wide: the quest text on parchment and its details on
// the dark list page. Wide enough, the pages share the stitched quest log art (684x442 art
// pixels, stretched from its plain middle); narrower, they stack as separate frames.
.task-view-container {
	padding-block-end: 0;

	// The window itself takes focus only from script (tabindex -1), such as when a dialog over it closes,
	// so it draws no focus ring around the whole frame; its controls keep theirs.
	&:focus-visible {
		box-shadow: none;
	}

	@media screen and (min-width: $desktop) {
		padding-block-end: 1rem;
	}
}

.task-view {
	container: task-view / inline-size;
	padding: .5rem;

	@media screen and (min-width: $desktop) {
		padding: 1rem;
	}
}

.is-loading .task-view * {
	opacity: 0;
}

.quest-frame {
	position: relative;
	isolation: isolate;
	display: grid;
	gap: 1rem;
	max-inline-size: 34rem;
	margin-inline: auto;
	font-family: $wow-font;
	text-align: start;
}

.quest-frame__page {
	position: relative;
	display: grid;
	grid-template-rows: wow-px(20) wow-px(37) minmax(0, 1fr) auto;
	grid-template-columns: minmax(0, 1fr);
	min-inline-size: 0;
	padding-block: wow-px(13) wow-px(8);

	&::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		border-style: solid;
		border-color: transparent;

		@at-root .no-wow-assets & {
			border: 2px solid var(--wow-metal);
			background: var(--wow-surface);
		}
	}
}

.quest-frame__text-page {
	block-size: calc(100dvh - 6.5rem);
	min-block-size: 26rem;

	&::before {
		border-width: wow-px(80) wow-px(46) wow-px(44) wow-px(70);
		border-image: url('#{$wow-textures}/frames/parchment.png') 80 46 44 70 fill stretch;
	}
}

.quest-frame__details-page {
	container: task-sidebar / inline-size;

	&::before {
		border-width: wow-px(74) wow-px(32) wow-px(32) wow-px(70);
		border-image: url('#{$wow-textures}/frames/panel.png') 74 32 32 70 fill stretch;
	}
}

// stylelint-disable csstools/use-logical -- the frame art is not mirrored for right-to-left pages
.quest-frame__portrait {
	position: absolute;
	z-index: -2;
	inset-block-start: wow-px(5);
	left: wow-px(7);
	inline-size: wow-px(60);
	block-size: wow-px(60);
	border-radius: 50%;
	object-fit: cover;
}

.quest-frame__title {
	@include wow-text-gold;
	grid-row: 1;
	margin: 0 wow-px(34) 0 wow-px(72);
	font-size: var(--wow-font-size);
	line-height: wow-px(20);
	text-align: center;
	overflow-wrap: anywhere;
}

.quest-frame__close {
	position: absolute;
	inset-block-start: wow-px(12);
	right: wow-px(6);
	inline-size: wow-px(22);
	block-size: wow-px(21);
	background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/ui/close-down.png');
	}
}

.quest-frame__band {
	grid-row: 2;
	display: flex;
	align-items: center;
	gap: wow-px(10);
	min-inline-size: 0;
	margin: 0 wow-px(12) 0 wow-px(76);

	.back-button {
		display: none;
		flex: 0 0 auto;
	}
}

.subtitle {
	@include wow-text-highlight;
	flex: 1 1 auto;
	min-inline-size: 0;
	margin: 0;
	font-size: var(--wow-font-size);
	line-height: 1.15;
	overflow-wrap: anywhere;

	a {
		color: var(--wow-gold);

		&:hover {
			color: var(--wow-white);
		}
	}

	.breadcrumb-separator {
		color: var(--wow-header);
	}
}

.quest-frame__text {
	--bar-width: #{wow-px(17)};
	--knob-size: #{wow-px(16)};
	--bar-gap: #{wow-px(9)};

	grid-row: 3;
	min-block-size: 0;
	margin: wow-px(10) wow-px(8) wow-px(4) wow-px(20);
	font-size: var(--wow-font-size);

	:deep(.wow-scroll__viewport) {
		padding: wow-px(4) wow-px(16) wow-px(12) wow-px(10);
	}
}

.quest-frame__details {
	--bar-width: #{wow-px(17)};
	--knob-size: #{wow-px(16)};
	--bar-gap: #{wow-px(8)};

	grid-row: 3;
	min-block-size: 0;
	margin: wow-px(8) wow-px(8) wow-px(6) wow-px(22);
}

.quest-frame__actions {
	grid-row: 4;
	display: flex;
	align-items: center;
	gap: wow-px(4);
	min-block-size: wow-px(25);
	margin: wow-px(4) wow-px(14) 0 wow-px(16);

	// Stacked, the parchment frame has a button slot at each end: Complete left, Close right.
	&.is-text {
		justify-content: space-between;
	}

	.leave-button {
		margin-inline-start: auto;
	}

	:deep(.button) {
		flex: 1 1 0;
		min-inline-size: 0;
		min-block-size: wow-px(22);
		padding-inline: wow-px(4);
		white-space: nowrap;
	}

	.task-actions-menu {
		flex: 1 1 0;
		min-inline-size: 0;
		display: flex;
	}

	&.is-text :deep(.button) {
		flex: 0 0 auto;
		min-inline-size: wow-px(100);
	}
}

@container task-view (min-width: 54rem) {
	.quest-frame {
		display: block;
		max-inline-size: none;
		block-size: calc(100dvh - 7.5rem);
		min-block-size: 28rem;
	}

	.quest-frame__page {
		position: static;
		display: block;
		padding: 0;

		&::before {
			inset-inline: auto;
		}
	}

	.quest-frame__details-page::before {
		left: 0;
		inline-size: wow-px(347);
		border-width: wow-px(76) wow-px(30) wow-px(34) wow-px(70);
		border-image: url('#{$wow-textures}/frames/questlog-list.png') 76 30 34 70 fill stretch;
	}

	.quest-frame__text-page {
		block-size: auto;
		min-block-size: 0;

		&::before {
			left: wow-px(347);
			right: 0;
			border-width: wow-px(80) wow-px(90) wow-px(42) wow-px(8);
			border-image: url('#{$wow-textures}/frames/questlog-detail.png') 80 90 42 8 fill stretch;
		}
	}

	// Side by side the two pages share one frame, so the details page has no title bar
	// of its own and the text page keeps only its corner close box.
	.quest-frame__details-page .quest-frame__portrait,
	.quest-frame__details-page .quest-frame__title,
	.quest-frame__details-page .quest-frame__close,
	.leave-button {
		display: none;
	}

	.quest-frame__title {
		position: absolute;
		inset-block-start: wow-px(14);
		left: wow-px(72);
		right: wow-px(32);
		margin: 0;
	}

	.quest-frame__band {
		position: absolute;
		inset-block-start: wow-px(37);
		left: wow-px(76);
		right: wow-px(36);
		block-size: wow-px(34);
		margin: 0;

		.back-button {
			display: inline-flex;
		}
	}

	.quest-frame__details {
		position: absolute;
		inset-block: wow-px(77) wow-px(36);
		left: wow-px(20);
		inline-size: wow-px(324);
		margin: 0;

		:deep(.wow-scroll__viewport) {
			padding: wow-px(4) wow-px(2) wow-px(8) wow-px(6);
		}
	}

	.quest-frame__text {
		--bar-gap: #{wow-px(10)};

		position: absolute;
		inset-block: wow-px(79) wow-px(38);
		left: wow-px(349);
		right: wow-px(9);
		margin: 0;

		:deep(.wow-scroll__viewport) {
			padding: wow-px(8) wow-px(16) wow-px(12) wow-px(12);
		}
	}

	.quest-frame__actions {
		position: absolute;
		inset-block-end: wow-px(8);
		left: wow-px(19);
		gap: wow-px(2);
		margin: 0;
		min-block-size: 0;

		:deep(.button) {
			flex: 0 0 auto;
			inline-size: wow-px(95);
		}

		> :deep(.button:first-child) {
			inline-size: wow-px(107);
		}

		.task-actions-menu {
			flex: 0 0 auto;
		}

		&.is-text {
			left: auto;
			right: wow-px(11);

			:deep(.button) {
				inline-size: wow-px(78);
				min-inline-size: 0;
			}
		}
	}
}
// stylelint-enable csstools/use-logical

.is-modal .quest-frame__text-page {
	block-size: calc(100dvh - 3rem);
}

@container task-view (min-width: 54rem) {
	.is-modal .quest-frame {
		block-size: calc(100dvh - 5rem);
	}

	.is-modal .quest-frame__text-page {
		block-size: auto;
	}
}

.task-header {
	min-inline-size: 0;
	margin-block-end: .75rem;
}

.checklist-summary {
	padding-inline-start: 0;
}

// Classic headings carry no icons.
.icon.is-grey,
.quest-frame__text :deep(.task-section-title .icon.is-grey) {
	display: none;
}

.details {
	padding-block-end: 0.75rem;
	margin-block-end: 0;
}

.attachments {
	margin-block-end: 0;
}

.detail-content {
	min-inline-size: 0;
}

.task-sidebar {
	@media print {
		.property:not(.is-set),
		.chevron,
		:deep(.multiselect input),
		:deep(.remove-assignee),
		:deep(.tag .delete),
		:deep(.reminders .remove),
		:deep(.reminders > :not(.reminder-input)) {
			display: none;
		}
	}
}

// The quest's attributes are the item buttons of a reward list, two to a row where the
// page is wide enough. The party and the tags can run long, so they take a whole row.
.property-list {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
	gap: wow-px(5) wow-px(6);
	margin: 0 0 wow-px(8);
	font-size: var(--wow-font-size);
}

.property-assignees,
.property-labels,
.property-reminders,
.property-repeat.is-expanded {
	grid-column: 1 / -1;
}

.property-empty,
.property:not(.is-set) > :deep(dd select) {
	color: var(--wow-header);
}

.property-value-button {
	display: inline-flex;
	align-items: center;
	gap: .375rem;
	flex: 1;
	min-block-size: 1.5rem;
	text-align: start;
	color: var(--text);

	&:not(:disabled):hover {
		color: var(--wow-gold);
	}
}

.property-editor {
	grid-column: 2;
	padding: .25rem wow-px(8) .5rem;

	// Bulma addons don't shrink, which pushes the unit select out of the narrow slot.
	:deep(.field.has-addons) {
		min-inline-size: 0;

		.control:first-child {
			flex: 1 1 auto;
			min-inline-size: 0;
		}
	}
}

.property > dd {
	.multiselect {
		inline-size: 100%;
		min-inline-size: 0;

		:deep(input) {
			flex: 1 1 5rem;
			min-inline-size: 5rem;
			inline-size: auto;
		}

		:deep(.tag) {
			max-inline-size: 100%;

			> span {
				min-inline-size: 0;
				overflow-wrap: anywhere;
			}
		}

		:deep(.input-wrapper) {
			min-block-size: 1.5rem;
			padding-block: 0;
		}

		:deep(.input-wrapper:not(:focus-within)) {
			// Beats Multiselect's !important hover border.
			border-color: transparent !important;

			&:not(:hover) {
				background: transparent;
			}
		}
	}

	.user-is-tabbing & .multiselect :deep(.input-wrapper:focus-within) {
		@include focus-ring;

		.input {
			box-shadow: none;
		}
	}

	.datepicker {
		flex: 1;
		min-inline-size: 0;

		:deep(.show) {
			color: var(--text);
			display: block;
			inline-size: 100%;
			min-block-size: 1.5rem;
			text-align: start;

			i {
				color: var(--wow-header);
			}

			&:hover:not(:disabled) {
				color: var(--wow-gold);
			}
		}
	}

	// The selects' border, so keyboard focus looks the same without moving the text.
	.datepicker :deep(.show),
	.reminders :deep(.simple-button:not(.option-button)),
	.property-value-button {
		border: 1px solid transparent;
		padding: 0 calc(.25rem - 1px);

		&:not(:disabled):focus-visible {
			border-color: var(--primary);
		}
	}

	.reminders {
		inline-size: 100%;

		:deep(.reminder-input:last-child) {
			margin-block-end: 0;
		}
	}

	.color-picker-container {
		justify-content: flex-start;
		min-block-size: 1.5rem;
		padding-inline-start: .5rem;

		:deep(.picker:has(:focus-visible)) {
			border-color: var(--primary);
			@include focus-ring;
		}
	}

	.color-bubble {
		inline-size: 1.1rem;
		block-size: 1.1rem;
		margin: .2rem .5rem;
	}
}

.property-assignees > dd {
	.edit-assignees {
		:deep(.input-wrapper) {
			gap: .25rem .6rem;
			padding: 0 .5rem;
		}

		:deep(input) {
			padding: 0;
		}
	}

	// Read-only list, without the Multiselect wrapper.
	> .assignees-list {
		min-block-size: 1.5rem;
		padding-inline: calc(.5rem + 1px);
	}
}

// A select's value reads as plain text, so the dropdown's arrow and its room go.
// The dd belongs to the row component, hence :deep from the row's root.
.property :deep(dd .select) {
	inline-size: 100%;

	&::after {
		display: none;
	}

	select {
		inline-size: 100%;
		block-size: 1.5rem;
		min-block-size: 0;
		padding-block: 0;
		padding-inline: .25rem;
		line-height: 1.5rem;
		white-space: nowrap;
	}
}

// At rest a value reads as plain white text on its name plate; the edit box and its
// prompt appear on hover and focus.
.property > dd .multiselect :deep(.input-wrapper:not(:focus-within, :hover)),
.property > :deep(dd .select select:not(:focus, :hover)) {
	border-image-source: none;
	background: transparent;
}

// A set party or tag list keeps its (empty) search box on the same line until it is used.
.property.is-set > dd .multiselect :deep(.input-wrapper:not(:focus-within) input) {
	flex-basis: 1rem;
	min-inline-size: 1rem;
	// The shadow would still print a transparent placeholder.
	text-shadow: none;

	&::placeholder {
		color: transparent;
	}
}

// The quest's emotes sit between its attributes and the chat.
.quest-frame__details .reactions {
	margin-block-end: wow-px(4);
	padding-block-end: 0;
}

// The log's first entries, in the small grey print of a chat timestamp.
:deep(.created) {
	margin-block: .75rem 0;
	font-size: .8125rem;
	line-height: 1.3;
	color: var(--wow-gray);
	text-align: start;
}

// The chat frame's jump-to-bottom arrow, under the parchment's scroll bar.
.scroll-to-comments-button {
	flex: 0 0 auto;
	inline-size: var(--bar-width);
	block-size: var(--bar-width);
	margin-block-start: wow-px(2);
	padding: 0;
	background: url('#{$wow-textures}/chatframe/ui-chaticon-scrollend-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/chatframe/ui-chaticon-scrollend-down.png');
	}
}
</style>
