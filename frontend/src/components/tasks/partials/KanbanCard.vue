<template>
	<div
		ref="card"
		class="task loader-container draggable"
		:class="{
			'is-loading': showLoading,
			'draggable': !loadingInternal,
			'is-done': task.done,
			'has-color': color ?? undefined,
		}"
		:style="{'--task-color': color ?? undefined}"
		:data-task-id="task.id"
		:data-is-overdue="isOverdue || undefined"
		@click.exact="openTaskDetail()"
		@click.ctrl="() => toggleTaskDone(task)"
		@click.meta="() => toggleTaskDone(task)"
	>
		<img
			v-if="coverImageBlobUrl"
			:src="coverImageBlobUrl"
			alt=""
			class="cover"
		>
		<h3 class="tooltip-title">
			<RouterLink
				:to="{ name: 'task.detail', params: {id: task.id} }"
				class="kanban-card__title-link"
				:class="difficultyClass(task.priority, task.done)"
				draggable="false"
				@click.exact.prevent.stop="openTaskDetail()"
				@click.ctrl.stop
				@click.meta.stop
			>
				{{ task.title }}
			</RouterLink>
			<span
				v-if="task.done"
				class="complete-suffix"
			>({{ $t('task.attributes.done') }})</span>
		</h3>

		<div class="tooltip-line">
			<span
				v-if="showDifficulty"
				class="difficulty"
			>{{ difficultyLabel }}</span>
			<span class="task-id">
				{{ getTaskIdentifier(task) }}
				<span
					v-if="showTaskPosition"
					class="task-position"
				>{{ task.position }}</span>
			</span>
		</div>

		<p
			v-if="task.labels.length > 0"
			class="tooltip-line tags"
		>
			<span
				v-for="label in task.labels"
				:key="label.id"
				class="tag-text"
			>({{ label.title }})</span>
		</p>

		<p
			v-if="hasDueDate"
			class="tooltip-line due-date"
		>
			<span>
				<span class="field-label">{{ $t('task.attributes.dueDate') }}:</span>
				<time
					v-tooltip="formatDateLong(task.due_date)"
					:datetime="formatISO(task.due_date)"
					class="field-value"
				>{{ formatDisplayDate(task.due_date) }}</time>
			</span>
		</p>

		<p
			v-if="checklist.total > 0"
			class="tooltip-line"
		>
			<span>
				<span class="field-label">{{ $t('project.kanban.objectives') }}:</span>
				<span
					class="field-value"
					:class="{'is-all-done': checklist.checked === checklist.total}"
				>{{ checklist.checked }}/{{ checklist.total }}</span>
			</span>
		</p>

		<p
			v-if="task.percent_done > 0"
			class="tooltip-line"
		>
			<span>
				<span class="field-label">{{ $t('task.attributes.percentDone') }}:</span>
				<span class="field-value">{{ Math.round(task.percent_done * 100) }}%</span>
			</span>
		</p>

		<p
			v-if="projectTitle"
			class="tooltip-line project-title"
		>
			{{ projectTitle }}
		</p>

		<div
			v-if="hasFooter"
			class="tooltip-line footer"
		>
			<span class="party">
				<UserAvatar
					v-for="user in task.assignees"
					:key="user.id"
					v-tooltip="getDisplayName(user)"
					:user="user"
					:size="20"
					:alt="$t('misc.avatarOfUser', {user: getDisplayName(user)})"
					class="portrait"
				/>
			</span>
			<span class="markers">
				<span
					v-if="task.attachments.length > 0"
					v-tooltip="$t('task.attributes.attachment', task.attachments.length)"
					class="icon"
					role="img"
					:aria-label="$t('task.attributes.attachment', task.attachments.length)"
				>
					<Icon icon="paperclip" />
				</span>
				<span
					v-if="!isEditorContentEmpty(task.description)"
					class="icon"
				>
					<Icon icon="align-left" />
				</span>
				<span
					v-if="task.repeat_after > 0"
					class="icon"
				>
					<Icon icon="history" />
				</span>
				<CommentCount
					:task="task"
					class="project-task-icon"
				/>
			</span>
		</div>

		<p
			v-if="showUpdated"
			v-tooltip="{content: updatedTooltip, popperClass: 'is-multiline'}"
			class="tooltip-line updated"
		>
			<span>
				<span class="is-sr-only">{{ updatedLabel }}</span>
				<time :datetime="formatISO(task.updated)">
					{{ formatDateSince(task.updated) }}
				</time>
			</span>
		</p>
	</div>
</template>

<script lang="ts" setup>
import {computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch} from 'vue'
import {useRouter} from 'vue-router'
import {useI18n} from 'vue-i18n'

import {useGlobalNow} from '@/composables/useGlobalNow'

import UserAvatar from '@/components/misc/UserAvatar.vue'
import CommentCount from './CommentCount.vue'

import {getHexColor, getTaskIdentifier} from '@/helpers/task'
import {getDisplayName} from '@/helpers/user'
import type {Task as ITask} from '@/client/generated'
import type {TaskResponse} from '@/client/queries/tasks'
import {canPreviewImage} from '@/helpers/attachmentPreview'
import {fetchAttachmentUrl, releaseAttachmentUrl} from '@/helpers/attachments'
import {ApiError} from '@/client/problem'

import {formatDateLong, formatDateSince, formatDisplayDate, formatISO} from '@/helpers/time/formatDate'
import {useUpdateTaskMutation} from '@/client/queries/taskMutations'
import {playSound} from '@/helpers/wowSound'
import {difficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {getChecklistStatistics} from '@/helpers/checklistFromText'
import {PRIORITIES} from '@/constants/priorities'
import {isEditorContentEmpty} from '@/helpers/editorContentEmpty'
import {useProjects} from '@/composables/useProjects'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {TASK_REPEAT_MODES} from '@/types/IRepeatMode'
import {useAuthStore} from '@/stores/auth'

// A quest card on the kanban board, drawn as an item tooltip: the title in its difficulty
// colour, then white and gold detail lines. Ctrl or Cmd click completes the quest.
const props = defineProps<{
	task: TaskResponse,
	projectId: number,
}>()

const emit = defineEmits<{
	'taskCompletedRecurring': [task: ITask]
}>()

const router = useRouter()
const {t} = useI18n({useScope: 'global'})
const authStore = useAuthStore()
const updateTask = useUpdateTaskMutation()

const loadingInternal = ref(false)
const showLoading = useDelayedLoading(loadingInternal)

const color = computed(() => getHexColor(props.task.hex_color))

const projectList = useProjects()

const projectTitle = computed(() => {
	if (props.projectId === props.task.project_id) {
		return
	}
	
	const project = projectList.projects[props.task.project_id]
	return project?.title
})

const showTaskPosition = computed(() => window.DEBUG_TASK_POSITION)

const {now} = useGlobalNow()
const isOverdue = computed(() => (
	!props.task.done &&
	props.task.due_date !== null &&
	new Date(props.task.due_date ?? 0).getTime() > 0 &&
	new Date(props.task.due_date ?? 0).getTime() <= now.value.getTime()
))

const hasDueDate = computed(() => new Date(props.task.due_date ?? 0).getTime() > 0)

const checklist = computed(() => getChecklistStatistics(props.task.description ?? ''))

// Follows the user's minimum visible difficulty, like the quest log's difficulty label.
const minimumPriority = computed(() => authStore.settings.frontend_settings.minimum_priority || PRIORITIES.MEDIUM)
const showDifficulty = computed(() => !props.task.done && props.task.priority >= minimumPriority.value)
const difficultyLabel = computed(() => t(difficultyLabelKey(props.task.priority)))

const hasFooter = computed(() => props.task.assignees.length > 0
	|| props.task.attachments.length > 0
	|| !isEditorContentEmpty(props.task.description)
	|| props.task.repeat_after > 0
	|| (props.task.comment_count ?? 0) > 0)

const showUpdated = computed(() => authStore.settings.frontend_settings.show_kanban_card_updated)

// The server sets updated to created on creation, so equal values mean the task was never changed.
const wasUpdated = computed(() => +new Date(props.task.created ?? 0) !== +new Date(props.task.updated ?? 0))

const updatedLabel = computed(() => t(wasUpdated.value ? 'task.attributes.updated' : 'task.attributes.created'))

const updatedTooltip = computed(() => {
	const created = t('task.detail.created', [formatDateLong(props.task.created), getDisplayName(props.task.created_by)])
	if (!wasUpdated.value) {
		return created
	}
	return `${t('task.detail.updated', [formatDateLong(props.task.updated)])}\n${created}`
})

async function toggleTaskDone(task: TaskResponse) {
	const isRecurringTask = task.repeat_after > 0 || task.repeat_mode === TASK_REPEAT_MODES.REPEAT_MODE_MONTH
	const wasBeingMarkedDone = !task.done
	
	loadingInternal.value = true
	try {
		const updatedTask = await updateTask.mutateAsync({
			...task,
			done: !task.done,
		})

		if (updatedTask.done) {
			playSound('quest-complete')
		}
		
		// Emit event if this was a recurring task being marked as done
		if (isRecurringTask && wasBeingMarkedDone && updatedTask.done) {
			emit('taskCompletedRecurring', updatedTask)
		}
	} finally {
		loadingInternal.value = false
	}
}

function openTaskDetail() {
	router.push({
		name: 'task.detail',
		params: {id: props.task.id},
		state: {backdropView: router.currentRoute.value.fullPath},
	})
}

const coverImageBlobUrl = ref<string | null>(null)

function showCoverImage(url: string | null) {
	releaseAttachmentUrl(coverImageBlobUrl.value)
	coverImageBlobUrl.value = url
}

let coverRequest = 0
let coverRetry: ReturnType<typeof setTimeout> | undefined
// the server answers 503 while its preview queue is full
const COVER_RETRY_DELAY = 5000

async function maybeDownloadCoverImage(retryWhenBusy = true) {
	clearTimeout(coverRetry)
	const request = ++coverRequest
	if (!props.task.cover_image_attachment_id) {
		showCoverImage(null)
		return
	}

	const attachment = props.task.attachments.find(a => a.id === props.task.cover_image_attachment_id)
	if (!attachment || !canPreviewImage(attachment)) {
		return
	}

	try {
		const url = await fetchAttachmentUrl({id: attachment.id!, task_id: props.task.id}, 'lg')
		if (request !== coverRequest) {
			releaseAttachmentUrl(url)
			return
		}
		showCoverImage(url)
	} catch (error) {
		// the cover is decorative, the card works without it
		if (retryWhenBusy && request === coverRequest && error instanceof ApiError && error.status === 503) {
			coverRetry = setTimeout(() => maybeDownloadCoverImage(false), COVER_RETRY_DELAY)
		}
	}
}

const card = useTemplateRef<HTMLElement>('card')
const hasBeenVisible = ref(false)
let visibilityObserver: IntersectionObserver | undefined

// rootMargin only grows the viewport; buckets scroll on their own and need scrollMargin
const COVER_PRELOAD_MARGIN = '200px'

onMounted(() => {
	visibilityObserver = new IntersectionObserver(
		entries => {
			if (!entries.some(entry => entry.isIntersecting)) {
				return
			}
			hasBeenVisible.value = true
			visibilityObserver?.disconnect()
		},
		{
			rootMargin: COVER_PRELOAD_MARGIN,
			scrollMargin: COVER_PRELOAD_MARGIN,
		},
	)
	visibilityObserver.observe(card.value!)
})

watch(
	[hasBeenVisible, () => props.task.cover_image_attachment_id],
	([visible]) => {
		if (visible) {
			maybeDownloadCoverImage()
		}
	},
)

onBeforeUnmount(() => {
	visibilityObserver?.disconnect()
	clearTimeout(coverRetry)
	coverRequest++
	showCoverImage(null)
})
</script>

<style lang="scss" scoped>
// The card is a GameTooltip: the thin rounded tooltip box, tight lines, no chips.
.task {
	@include wow-tooltip;
	-webkit-touch-callout: none; // iOS Safari
	user-select: none;
	cursor: pointer;
	display: block;
	padding: wow-px(4) wow-px(6) wow-px(5);
	font-size: calc(var(--wow-font-size) * .9);
	line-height: 1.3;
	@include wow-text-highlight;

	&:hover {
		background-color: rgba(30, 30, 56, .95);
	}

	// The task colour as a thin stripe down the inner left edge.
	&.has-color {
		box-shadow: inset wow-px(3) 0 0 var(--task-color);
		padding-inline-start: wow-px(9);
	}

	&.loader-container.is-loading::after {
		inline-size: 1.5rem;
		block-size: 1.5rem;
		inset-block-start: calc(50% - .75rem);
		inset-inline-start: calc(50% - .75rem);
	}

	&.is-moving {
		opacity: .5;
	}
}

.cover {
	display: block;
	inline-size: 100%;
	margin-block-end: wow-px(3);
}

.tooltip-title {
	margin: 0;
	font-family: $wow-font;
	font-size: calc(var(--wow-font-size) * 1.05);
	font-weight: 400;
	line-height: 1.25;
	word-break: break-word;
	text-shadow: 1px 1px 0 #000000;
}

.kanban-card__title-link {
	color: var(--wow-gold);
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
}

// Specificity above `.kanban-card__title-link` so the difficulty colour wins.
.kanban-card__title-link.wow-difficulty-trivial { color: var(--wow-difficulty-trivial); }
.kanban-card__title-link.wow-difficulty-standard { color: var(--wow-difficulty-standard); }
.kanban-card__title-link.wow-difficulty-difficult { color: var(--wow-difficulty-difficult); }
.kanban-card__title-link.wow-difficulty-verydifficult { color: var(--wow-difficulty-verydifficult); }
.kanban-card__title-link.wow-difficulty-impossible { color: var(--wow-difficulty-impossible); }

.complete-suffix {
	margin-inline-start: .3em;
	color: var(--wow-gray);
}

// One tooltip line: left text, optional right-aligned text (like "Legs ... Cloth").
.tooltip-line {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0 .5rem;
	margin: 0;
	color: var(--wow-white);
}

.task-id {
	margin-inline-start: auto;
	color: var(--wow-gray);
}

.task-position {
	color: var(--wow-red);
	padding-inline-start: .5rem;
}

.tags {
	justify-content: flex-start;
	gap: 0 .35em;
}

.field-label {
	color: var(--wow-gold);
	margin-inline-end: .3em;
}

.field-value.is-all-done {
	color: var(--wow-gray);
}

.task[data-is-overdue] .due-date .field-value {
	color: var(--wow-red);
}

.project-title {
	color: var(--wow-gold);
}

.footer {
	margin-block-start: wow-px(3);
	min-block-size: wow-px(18);
}

.party {
	display: flex;
	gap: wow-px(2);
}

// A small round unit portrait inside the gold ring of the party frames.
.portrait {
	inline-size: wow-px(18);
	block-size: wow-px(18);
	border-radius: 50%;
	box-shadow: 0 0 0 1px #a08c46, 0 0 0 2px #000000;
	object-fit: cover;
}

.markers {
	display: flex;
	align-items: center;
	gap: wow-px(4);
	margin-inline-start: auto;
	color: var(--wow-gold);

	.icon {
		inline-size: auto;
		block-size: auto;
		font-size: .8em;
	}

	:deep(.comment-count) {
		color: var(--wow-gold);
		font-size: .85em;
	}
}

.updated {
	color: var(--wow-gray);
	font-size: .85em;
}
</style>
