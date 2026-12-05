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
		<span
			class="item-slot"
			:class="{'is-done': task.done}"
			aria-hidden="true"
		/>
		<div class="item-name">
			<h3 class="quest-title">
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
				</RouterLink>{{ ' ' }}<span
					v-if="task.done"
					class="complete-suffix"
				>({{ $t('task.attributes.done') }})</span>
			</h3>

			<p
				v-if="showDifficulty || task.labels.length > 0 || task.repeat_after > 0 || showTaskPosition"
				class="quest-line tags"
			>
				<span
					v-if="showDifficulty"
					class="difficulty"
				>{{ difficultyLabel }}</span>
				<span
					v-for="label in task.labels"
					:key="label.id"
					class="tag-text"
				>({{ label.title }})</span>
				<span
					v-if="task.repeat_after > 0"
					class="tag-text"
				>({{ $t('project.kanban.repeatable') }})</span>
				<span
					v-if="showTaskPosition"
					class="task-position"
				>{{ task.position }}</span>
			</p>

			<p
				v-if="hasDueDate"
				class="quest-line due-date"
			>
				<span class="line-label">{{ $t('task.attributes.dueDate') }}:</span>
				<time
					v-tooltip="formatDateLong(task.due_date)"
					:datetime="formatISO(task.due_date)"
					class="line-value"
				>{{ formatDisplayDate(task.due_date) }}</time>
			</p>

			<p
				v-if="checklist.total > 0 || task.percent_done > 0"
				class="quest-line objectives"
			>
				<span v-if="checklist.total > 0">
					<span class="line-label">{{ $t('project.kanban.objectives') }}:</span>
					<span
						class="line-value"
						:class="{'is-all-done': checklist.checked === checklist.total}"
					>{{ checklist.checked }}/{{ checklist.total }}</span>
				</span>
				<span v-if="task.percent_done > 0">
					<span class="line-label">{{ $t('task.attributes.percentDone') }}:</span>
					<span class="line-value">{{ Math.round(task.percent_done * 100) }}%</span>
				</span>
			</p>

			<p
				v-if="projectTitle"
				class="quest-line project-title"
			>
				{{ projectTitle }}
			</p>

			<p
				v-if="task.assignees.length > 0"
				class="quest-line party"
			>
				<UserAvatar
					v-for="user in task.assignees"
					:key="user.id"
					v-tooltip="getDisplayName(user)"
					:user="user"
					:size="20"
					:alt="$t('misc.avatarOfUser', {user: getDisplayName(user)})"
					class="portrait"
				/>
			</p>

			<p
				v-if="showUpdated"
				v-tooltip="{content: updatedTooltip, popperClass: 'is-multiline'}"
				class="quest-line updated"
			>
				<span>
					<span class="is-sr-only">{{ updatedLabel }}</span>
					<time :datetime="formatISO(task.updated)">
						{{ formatDateSince(task.updated) }}
					</time>
				</span>
			</p>
		</div>
	</div>
</template>

<script lang="ts" setup>
import {computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch} from 'vue'
import {useRouter} from 'vue-router'
import {useI18n} from 'vue-i18n'

import {useGlobalNow} from '@/composables/useGlobalNow'

import UserAvatar from '@/components/misc/UserAvatar.vue'

import {getHexColor} from '@/helpers/task'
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
import {useProjects} from '@/composables/useProjects'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {TASK_REPEAT_MODES} from '@/types/IRepeatMode'
import {useAuthStore} from '@/stores/auth'

// A quest card on the kanban board, drawn as an item row of the loot window and auction
// list: a scroll icon in an item slot beside a name frame holding the title in its
// difficulty colour and short gold and white detail lines. The slot is also the drag
// handle on touch screens. Ctrl or Cmd click completes the quest.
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
	playSound('quest-log-open')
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
// An item row: the slot on the left and the dark name frame beside it, as in the loot
// window and the auction browse list. The board sets --kanban-slot-size so its touch
// drag handle covers exactly the slot.
.task {
	--slot-size: var(--kanban-slot-size, #{wow-px(30)});

	-webkit-touch-callout: none; // iOS Safari
	user-select: none;
	cursor: pointer;
	display: grid;
	grid-template-columns: var(--slot-size) minmax(0, 1fr);
	align-items: start;
	gap: wow-px(3);
	font-size: calc(var(--wow-font-size) * .9);
	line-height: 1.3;
	@include wow-text-highlight;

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
	grid-column: 1 / -1;
	inline-size: 100%;
}

// The quest's item button: a scroll icon in a thin slot border, greyed with the gold check
// once complete. A quest colour tints the slot's rim.
.item-slot {
	position: relative;
	display: block;
	inline-size: var(--slot-size);
	block-size: var(--slot-size);
	border: 1px solid #000000;
	box-shadow: 0 0 0 1px rgba(107, 100, 87, .9);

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

	.has-color & {
		box-shadow: 0 0 0 1px var(--task-color);
	}
}

// The name frame. Hover and keyboard focus light it with the gold list highlight.
.item-name {
	min-block-size: var(--slot-size);
	padding: wow-px(2) wow-px(4) wow-px(3);
	border: wow-px(3) solid transparent;
	border-image: url('#{$wow-textures}/ui/item-name-frame.png') 6 fill stretch;

	.task:hover &,
	.task:focus-within & {
		background:
			linear-gradient(rgba(0, 0, 0, .45), rgba(0, 0, 0, .45)),
			url('#{$wow-textures}/friendsframe/ui-friendsframe-highlightbar.png') center / 100% 100% no-repeat;
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}

.quest-title {
	margin: 0;
	font-family: $wow-font;
	font-size: calc(var(--wow-font-size) * 1.05);
	font-weight: 400;
	line-height: 1.25;
	overflow-wrap: break-word;
	// Fill each line like the quest log does; balanced lines leave a lone first word.
	text-wrap: wrap;
	text-shadow: 1px 1px 0 #000000;
}

.kanban-card__title-link {
	color: var(--wow-gold);
	text-decoration: none;

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
	}
}

// Specificity above `.kanban-card__title-link` so the difficulty colour wins.
.kanban-card__title-link.wow-difficulty-trivial { color: var(--wow-difficulty-trivial); }
.kanban-card__title-link.wow-difficulty-standard { color: var(--wow-difficulty-standard); }
.kanban-card__title-link.wow-difficulty-difficult { color: var(--wow-difficulty-difficult); }
.kanban-card__title-link.wow-difficulty-verydifficult { color: var(--wow-difficulty-verydifficult); }
.kanban-card__title-link.wow-difficulty-impossible { color: var(--wow-difficulty-impossible); }

.complete-suffix {
	white-space: nowrap;
	color: var(--wow-gray);
}

// One short detail line under the title, gold label and white value. Items wrap whole.
.quest-line {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	gap: 0 .35em;
	margin: 0;
	color: var(--wow-white);
	font-size: .95em;
}

.task-position {
	color: var(--wow-red);
}

.line-label {
	color: var(--wow-gold);
	margin-inline-end: .3em;
}

// Objectives and progress share a line.
.objectives {
	column-gap: .6em;
}

.line-value.is-all-done {
	color: var(--wow-gray);
}

.task[data-is-overdue] .due-date .line-value {
	color: var(--wow-red);
}

.project-title {
	color: var(--wow-gold);
}

.party {
	gap: wow-px(3);
	margin-block-start: wow-px(2);
}

// A small round unit portrait inside the gold ring of the party frames.
.portrait {
	inline-size: wow-px(14);
	block-size: wow-px(14);
	border-radius: 50%;
	box-shadow: 0 0 0 1px #a08c46, 0 0 0 2px #000000;
	object-fit: cover;
}

.updated {
	color: var(--wow-gray);
	font-size: .85em;
}
</style>
