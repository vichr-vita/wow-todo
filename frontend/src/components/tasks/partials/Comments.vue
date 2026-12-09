<!-- The comment thread of a quest, printed as the party's chat log on the dark page of the
     quest frame, with the chat edit box for a new line below. On a touch screen the line's
     actions live in a right-click style menu that a tap on the line or the speaker opens. -->
<template>
	<div
		v-if="enabled"
		ref="commentsRef"
		class="content details comments-container"
		:class="{'is-touch': isTouch}"
	>
		<h2
			v-if="canWrite || comments.length > 0"
			class="comments-heading task-section-title"
			:class="{'d-print-none': comments.length === 0}"
		>
			<span>{{ $t('task.comment.title') }}</span>
			<BaseButton
				v-if="comments.length > 0 && !isTouch"
				class="comment-sort-button"
				@click="toggleSortOrder"
			>
				{{ commentSortOrder === 'asc' ? $t('task.comment.sortOldestFirst') : $t('task.comment.sortNewestFirst') }}
			</BaseButton>
		</h2>
		<div class="comments">
			<span
				v-if="listPending"
				class="comment-status"
			>
				{{ $t('task.comment.loading') }}
			</span>
			<div
				v-for="c in comments"
				:id="`comment-${c.id}`"
				:key="c.id"
				class="media comment"
				@click="isTouch && openCommentMenu(c.id, $event)"
				@contextmenu="openCommentContextMenu(c.id, $event)"
			>
				<div class="media-content">
					<div class="comment-info">
						<Dropdown
							:ref="el => setRef(commentMenus, c.id, el)"
							class="comment-menu"
							:title="getDisplayName(c.author)"
						>
							<template #trigger="{toggleOpen, open}">
								<strong
									v-if="!isTouch"
									class="comment-author"
								>[{{ getDisplayName(c.author) }}]:</strong>
								<BaseButton
									v-else
									class="comment-author"
									aria-haspopup="menu"
									:aria-expanded="open"
									@click.stop="toggleOpen"
								>
									[{{ getDisplayName(c.author) }}]:
								</BaseButton>
							</template>
							<template #default="{close}">
								<DropdownItem
									v-for="entry in getMenuEntries(c)"
									:key="entry.title"
									@click="() => { close(); entry.action() }"
								>
									{{ entry.title }}
								</DropdownItem>
							</template>
						</Dropdown>
						<span
							v-tooltip="formatDateLong(c.created)"
							class="comment-date"
						>
							{{ formatDisplayDate(c.created) }}
						</span>
						<span
							v-if="c.created && c.updated && +new Date(c.created) !== +new Date(c.updated)"
							v-tooltip="formatDateLong(c.updated)"
							class="comment-date"
						>
							· {{ $t('task.comment.edited', {date: formatDisplayDate(c.updated)}) }}
						</span>
						<a
							v-if="!isTouch"
							v-tooltip="$t('task.comment.permalink')"
							:href="`#comment-${c.id}`"
							class="comment-permalink"
							@click.prevent.stop="copy(getCommentUrl(`${c.id}`))"
						>{{ $t('task.comment.permalinkShort') }}</a>
						<CustomTransition name="fade">
							<span
								v-if="
									showLoading &&
										saving === c.id
								"
								class="comment-date"
							>
								{{ $t('misc.saving') }}
							</span>
							<span
								v-else-if="
									!showLoading &&
										saved === c.id
								"
								class="comment-date"
							>
								{{ $t('misc.saved') }}
							</span>
						</CustomTransition>
					</div>
					<Editor
						:ref="el => setRef(commentEditors, c.id, el)"
						:model-value="commentDrafts[c.id] ?? c.comment"
						:is-edit-enabled="canWrite && c.author?.id === currentUserId"
						:upload-callback="attachmentUpload"
						:upload-enabled="true"
						:bottom-actions="isTouch ? [] : actions[c.id]"
						:show-edit-button="!isTouch"
						:edit-on-click="false"
						:show-save="true"
						:save-on-escape="true"
						:enable-mentions="true"
						:project-id="projectId"
						initial-mode="preview"
						@update:modelValue="value => changeComment(c, value)"
						@save="() => {
							captureEditDraft(c)
							editComment(taskId)
						}"
					/>
					<Reactions
						:ref="el => setRef(commentReactions, c.id, el)"
						:model-value="c.reactions"
						hide-add-button
						class="mbs-2 d-print-none"
						entity-kind="comments"
						:entity-id="c.id"
						:task-id="taskId"
						:disabled="!canWrite"
					/>
				</div>
			</div>

			<PaginationEmit
				v-if="totalPages > 1"
				:total-pages="totalPages"
				:current-page="currentPage"
				@pageChanged="changePage"
			/>

			<div
				v-if="canWrite"
				class="media comment new-comment d-print-none"
				:class="{'new-comment-top': commentSortOrder === 'desc'}"
			>
				<div class="media-content">
					<div class="form">
						<CustomTransition name="fade">
							<span
								v-if="showLoading && creating"
								class="comment-status"
							>
								{{ $t('task.comment.creating') }}
							</span>
						</CustomTransition>
						<div class="field">
							<Editor
								v-if="editorActive"
								:key="taskId"
								ref="newCommentEditor"
								v-model="newCommentText"
								:class="{
									'is-loading':
										showLoading &&
										!isCommentEdit,
								}"
								:upload-callback="attachmentUpload"
								:placeholder="$t('task.comment.placeholder')"
								:enable-mentions="true"
								:project-id="projectId"
								:storage-key="commentStorageKey"
								@save="addComment()"
							/>
						</div>
						<div class="field">
							<XButton
								:loading="loading && !isCommentEdit"
								:aria-disabled="newCommentText === '' || creating"
								@click="addComment()"
							>
								{{ $t('task.comment.comment') }}
							</XButton>
						</div>
					</div>
				</div>
			</div>
		</div>


		<Modal
			:enabled="showDeleteModal"
			@close="showDeleteModal = false"
			@submit="() => deleteComment(commentToDelete)"
		>
			<template #header>
				<span>{{ $t('task.comment.delete') }}</span>
			</template>

			<template #text>
				<p>
					{{ $t('task.comment.deleteText1') }}<br>
					<strong class="has-text-white">{{ $t('misc.cannotBeUndone') }}</strong>
				</p>
			</template>
		</Modal>
	</div>
</template>

<script setup lang="ts">
import {useUpdateFrontendSettingsMutation} from '@/client/queries/account'
import {ref, computed, nextTick, provide, watch, onBeforeUnmount} from 'vue'
import {useI18n} from 'vue-i18n'
import {useMediaQuery} from '@vueuse/core'

import BaseButton from '@/components/base/BaseButton.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'
import Editor from '@/components/input/AsyncEditor'
import PaginationEmit from '@/components/misc/PaginationEmit.vue'

import {useQuery} from '@tanstack/vue-query'
import {
	commentsQuery,
	useCreateCommentMutation,
	useUpdateCommentMutation,
	useDeleteCommentMutation,
	type CommentResponse,
} from '@/client/queries/comments'

import type {Task as ITask} from '@/client/generated'

import {generateAttachmentUrl} from '@/helpers/attachments'
import {useUploadAttachmentsMutation} from '@/client/queries/attachments'
import {formatDateLong, formatDisplayDate} from '@/helpers/time/formatDate'
import {clearEditorDraft} from '@/helpers/editorDraftStorage'
import {getDisplayName} from '@/helpers/user'
import {useConfigStore} from '@/stores/config'
import {useAuthStore} from '@/stores/auth'
import {playSound} from '@/helpers/wowSound'
import {contextMenuPoint} from '@/helpers/contextMenu'
import Reactions from '@/components/input/Reactions.vue'
import {useCopyToClipboard} from '@/composables/useCopyToClipboard'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {commentReplyContextKey, scrollAndHighlightComment} from '@/components/tasks/partials/commentReplyContext'

const props = withDefaults(defineProps<{
	taskId: number,
	projectId: number,
	canWrite?: boolean,
}>(), {
	canWrite: true,
})

const copy = useCopyToClipboard()

const {t} = useI18n({useScope: 'global'})
const configStore = useConfigStore()
const authStore = useAuthStore()
const updateFrontendSettings = useUpdateFrontendSettingsMutation()

const localSortOrder = ref<'asc' | 'desc' | null>(null)
const commentSortOrder = computed(() => localSortOrder.value ?? authStore.settings.frontend_settings.comment_sort_order ?? 'asc')

const currentPage = ref(1)
const commentQuery = useQuery(computed(() => ({
	...commentsQuery(props.taskId, commentSortOrder.value, currentPage.value),
	enabled: configStore.task_comments_enabled && props.taskId > 0,
})))
const comments = computed(() => commentQuery.data.value?.items ?? [])
const totalPages = computed(() => commentQuery.data.value?.total_pages ?? 0)
const createMutation = useCreateCommentMutation()
const updateMutation = useUpdateCommentMutation()
const deleteMutation = useDeleteCommentMutation()
const listPending = useDelayedLoading(commentQuery.isLoading)
const loading = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
const showLoading = useDelayedLoading(loading)
const commentDrafts = ref<Record<number, string>>({})

const showDeleteModal = ref(false)
const commentToDelete = ref<number | null>(null)

const isCommentEdit = ref(false)
const commentEdit = ref<CommentResponse | null>(null)

const newCommentText = ref('')

const saved = ref<ITask['id'] | null>(null)
const saving = ref<ITask['id'] | null>(null)

const currentUserId = computed(() => authStore.info?.id ?? null)
const enabled = computed(() => configStore.task_comments_enabled)
const actions = computed(() => {
	if (!props.canWrite) {
		return {}
	}
	return Object.fromEntries(comments.value.map((comment) => {
		const list: {action: () => void, title: string}[] = [{
			action: () => startReplyTo(comment),
			title: t('task.comment.reply'),
		}, {
			action: () => commentReactions.get(comment.id)?.openEmojiPicker(),
			title: t('task.comment.react'),
		}]
		if (comment.author?.id === currentUserId.value) {
			list.push({
				action: () => toggleDelete(comment.id),
				title: t('misc.delete'),
			})
		}
		return [comment.id, list]
	}))
})

// Touch screens cannot point at a line to show its actions, so they get the line's menu instead.
const isTouch = useMediaQuery('not (hover: hover)')

const commentMenus = new Map<number, InstanceType<typeof Dropdown>>()
const commentEditors = new Map<number, {setEdit: () => void}>()
const commentReactions = new Map<number, InstanceType<typeof Reactions>>()

// Keeps the per-comment component refs of the v-for, dropping the ones that unmount.
function setRef<T>(refs: Map<number, T>, id: number, el: unknown) {
	if (el) refs.set(id, el as T)
	else refs.delete(id)
}

// The entries of a chat line's menu, ending in Cancel like the game's player menu.
function getMenuEntries(comment: CommentResponse): {action: () => void, title: string}[] {
	const isOwn = comment.author?.id === currentUserId.value
	const entries: {action: () => void, title: string}[] = []
	if (props.canWrite) {
		entries.push({action: () => startReplyTo(comment), title: t('task.comment.reply')})
		if (isOwn) entries.push({action: () => commentEditors.get(comment.id)?.setEdit(), title: t('input.editor.edit')})
		entries.push({action: () => commentReactions.get(comment.id)?.openEmojiPicker(), title: t('task.comment.react')})
	}
	entries.push(
		{action: () => copy(getCommentUrl(`${comment.id}`)), title: t('task.comment.permalinkShort')},
		{
			action: toggleSortOrder,
			title: commentSortOrder.value === 'asc' ? t('task.comment.showNewestFirst') : t('task.comment.showOldestFirst'),
		},
	)
	if (props.canWrite && isOwn) entries.push({action: () => toggleDelete(comment.id), title: t('misc.delete')})
	entries.push({action: () => {}, title: t('misc.cancel')})
	return entries
}

// A tap on the text of a line opens its menu. Taps on links, checkboxes, images, reactions
// and a line being edited keep doing what they do.
function openCommentMenu(id: number, event: MouseEvent) {
	const target = event.target as Element
	if (target.closest('a, button, input, label, img, [role="button"], .reactions, .dropdown-menu, .tiptap__wrapper-is-editing')) return
	if (window.getSelection()?.toString()) return
	playSound('click')
	commentMenus.get(id)?.show()
}

// A right click on a comment opens the same menu a tap opens on touch screens. Links and
// images in the text and a comment being edited keep the browser's menu.
function openCommentContextMenu(id: number, event: MouseEvent) {
	const target = event.target as Element
	if (target.closest('.tiptap a[href], img, .tiptap__wrapper-is-editing, .dropdown-menu')) return
	const point = contextMenuPoint(event)
	if (point === null) return
	event.preventDefault()
	void commentMenus.get(id)?.openAt(point)
}

const commentStorageKey = computed(() => `task-comment-${props.taskId}`)

const commentsRef = ref<HTMLElement | null>(null)
const newCommentEditor = ref<{setReplyContent: (html: string) => Promise<void>} | null>(null)

provide(commentReplyContextKey, {
	findComment: (id: number) => comments.value.find(c => c.id === id),
	scrollToComment: scrollAndHighlightComment,
})

// Strip <mention-user> elements from a reply quote so reposting the parent
// body doesn't trigger fresh notifications for users mentioned in the
// original. The inner text is kept so the quote still reads correctly.
function stripMentionsForQuote(html: string): string {
	if (!html) {
		return ''
	}
	const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
	doc.querySelectorAll('mention-user').forEach((el) => {
		const label = (el.getAttribute('data-label') ?? el.textContent ?? '').trim()
		el.replaceWith(label ? `@${label.replace(/^@+/, '')}` : '')
	})
	return doc.body.firstElementChild?.innerHTML ?? ''
}

async function startReplyTo(parent: CommentResponse) {
	const body = stripMentionsForQuote(parent.comment ?? '')
	const draft = `<blockquote data-comment-id="${parent.id}">${body}</blockquote><p></p>`
	if (!editorActive.value) {
		editorActive.value = true
	}
	// Editor mounts asynchronously through defineAsyncComponent; wait until
	// the ref is populated before pushing content in. Bail with a warning
	// rather than fall back to `newCommentText = draft` — the modelValue
	// watcher in TipTap.vue would land the editor in preview mode, leaving
	// the user unable to type without clicking the editor first.
	const editor = await waitForEditorRef()
	if (!editor) {
		console.warn('Reply editor did not mount in time; aborting reply prefill.')
		return
	}
	await editor.setReplyContent(draft)
}

async function waitForEditorRef() {
	const start = performance.now()
	while (!newCommentEditor.value && performance.now() - start < 2000) {

		await nextTick()
	}
	return newCommentEditor.value
}


// the editor toasts the rejection itself, a mutation toast would duplicate it
const uploadAttachments = useUploadAttachmentsMutation(() => false)

function attachmentUpload(files: File[] | FileList): Promise<string[]> {
	return Promise.all(Array.from(files).map(async file => {
		const result = await uploadAttachments.mutateAsync({
			taskId: props.taskId,
			files: [file],
		})
		const [uploaded] = result.success ?? []
		// forwarded verbatim: the editor's toast translates the error code, which a rewrapped message would lose
		if (uploaded?.id === undefined) throw result.errors?.[0] ?? new Error('Attachment upload returned no file')
		return generateAttachmentUrl(props.taskId, uploaded.id)
	}))
}

async function changePage(page: number) {
	commentsRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' })
	currentPage.value = page
}

async function toggleSortOrder() {
	const newOrder = commentSortOrder.value === 'asc' ? 'desc' : 'asc'
	const session = authStore.session
	if (session && !authStore.isLinkShareAuth) {
		localSortOrder.value = newOrder
		try {
			await updateFrontendSettings.mutateAsync({
				id: session.id,
				type: session.type,
				frontendSettings: {comment_sort_order: newOrder},
			})
		} catch {
			return
		} finally {
			localSortOrder.value = null
		}
	} else {
		localSortOrder.value = newOrder
	}
	currentPage.value = 1
}

watch(() => props.taskId, (_taskId, previousTaskId) => {
	// Reads the pending draft, so it has to run before the resets below drop it.
	flushPendingEdit(previousTaskId)
	currentPage.value = 1
	newCommentText.value = ''
	commentDrafts.value = {}
	commentEdit.value = null
	commentToDelete.value = null
	showDeleteModal.value = false
})

const editorActive = ref(true)
const creating = ref(false)

async function addComment() {
	if (!newCommentText.value || creating.value) return
	const taskId = props.taskId
	const text = newCommentText.value
	// Sending a whisper is silent in the game; only a received one sounds.
	creating.value = true
	try {
		await createMutation.mutateAsync({taskId, comment: text})
		if (props.taskId !== taskId) return
		currentPage.value = commentSortOrder.value === 'desc' ? 1 : Math.max(1, totalPages.value)
		if (newCommentText.value === text) {
			newCommentText.value = ''
			clearEditorDraft(commentStorageKey.value)
		}
		if (commentSortOrder.value === 'desc') commentsRef.value?.scrollIntoView({behavior: 'smooth', block: 'start'})
	} catch {
		return
	} finally {
		creating.value = false
	}
}

function captureEditDraft(comment: CommentResponse) {
	isCommentEdit.value = true
	commentEdit.value = {...comment, comment: commentDrafts.value[comment.id] ?? comment.comment}
}

function changeComment(comment: CommentResponse, text: string) {
	commentDrafts.value[comment.id] = text
	captureEditDraft(comment)
	editCommentWithDelay()
}

function toggleDelete(id: number) {
	commentToDelete.value = id
	showDeleteModal.value = true
}

const changeTimeout = ref<ReturnType<typeof setTimeout> | null>(null)
let savedTimeout: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => {
	flushPendingEdit(props.taskId)
	clearTimeout(savedTimeout)
})

function cancelPendingEdit() {
	if (changeTimeout.value === null) return
	clearTimeout(changeTimeout.value)
	changeTimeout.value = null
}

function flushPendingEdit(taskId: number) {
	if (changeTimeout.value === null) return
	cancelPendingEdit()
	void editComment(taskId)
}

function editCommentWithDelay() {
	cancelPendingEdit()
	changeTimeout.value = setTimeout(() => editComment(props.taskId), 5000)
}

async function editComment(taskId: number) {
	const draft = commentEdit.value
	if (!draft?.comment) {
		isCommentEdit.value = false
		return
	}
	cancelPendingEdit()
	saving.value = draft.id
	try {
		await updateMutation.mutateAsync({taskId, id: draft.id, comment: draft.comment})
		if (props.taskId !== taskId) return
		if (commentDrafts.value[draft.id] === draft.comment) delete commentDrafts.value[draft.id]
		saved.value = draft.id
		clearTimeout(savedTimeout)
		savedTimeout = setTimeout(() => { saved.value = null }, 2000)
	} catch {
		return
	} finally {
		isCommentEdit.value = false
		saving.value = null
	}
}

async function deleteComment(id: number | null) {
	if (id === null) return
	const taskId = props.taskId
	try {
		await deleteMutation.mutateAsync({taskId, id})
	} catch {
		return
	}
	if (props.taskId === taskId && commentToDelete.value === id) {
		showDeleteModal.value = false
		commentToDelete.value = null
		currentPage.value = Math.min(currentPage.value, Math.max(1, totalPages.value))
	}
}

function getCommentUrl(commentId: string) {
	const frontendUrl = configStore.frontend_url
	const baseUrl = frontendUrl.endsWith('/') ? frontendUrl.slice(0, -1) : frontendUrl
	const url = new URL(location.pathname + location.search, baseUrl)
	url.hash = `comment-${commentId}`
	return url.toString()
}
</script>

<style lang="scss" scoped>
// Each comment is a line of party chat: the speaker in brackets and the text in the pale
// blue of the party channel, the time in small grey print. The links that act on a line
// (reply, edit, copy link) stay out of sight until the line is pointed at or focused.
.comments-container {
	--chat-party: #aaaaff;

	scroll-margin-block-start: 4rem;
	margin-block-start: wow-px(6);
	padding-block-end: 0;
	font-size: var(--wow-font-size);
}

.comments-container .comments-heading {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	justify-content: space-between;
	column-gap: .5rem;
	margin: 0 0 wow-px(4);
	padding-block-end: wow-px(2);
	border-block-end: 1px solid rgba(107, 100, 87, .6);
	@include wow-text-gold;
	font-family: $wow-font;
	font-size: 1em;
	font-weight: 400;
}

.comment-sort-button {
	color: var(--wow-gray);
	font-family: $wow-font;
	font-size: .8em;
	font-weight: normal;

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
	}
}

.comments {
	display: flex;
	flex-direction: column;
}

.media {
	display: flex;
	align-items: flex-start;
	text-align: inherit;
	padding-block: .15rem;
}

.media.comment {
	// The editor prints its text in --text.
	--text: var(--chat-party);

	scroll-margin-block-start: 4rem;
	transition: background-color .3s ease-out;
}

.media.comment.comment-highlight {
	background-color: rgba(255, 209, 0, .18);
	transition: background-color .15s ease-in;
}

.media-content {
	flex: 1 1 auto;
	min-inline-size: 0;
	text-align: inherit;
}

.comment-info {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	column-gap: .5rem;
}

.comment-author {
	color: var(--chat-party);
	font-family: $wow-font;
	font-weight: normal;
	text-shadow: 1px 1px 0 #000000;
}

.comment-date,
.comment-permalink,
.comment-status {
	color: var(--wow-gray);
	font-size: .8em;
	line-height: 1.2;
}

.comment-permalink:hover,
.comment-permalink:focus-visible {
	color: var(--wow-white);
}

.comment :deep(.tiptap__editor) {
	color: var(--text);
	text-shadow: 1px 1px 0 #000000;
}

.comment :deep(.tiptap__editor-actions) {
	margin-block: 0;
	font-size: .8em;
}

@media (hover: hover) {
	.comment-permalink,
	.comment :deep(.tiptap__editor-actions) {
		opacity: 0;
		transition: opacity $transition;
	}

	.comment:hover,
	.comment:focus-within {
		.comment-permalink,
		:deep(.tiptap__editor-actions) {
			opacity: 1;
		}
	}
}

// On a touch screen the line's menu holds Edit, so the editor's own Edit link stays out.
.comments-container.is-touch .comment:not(.new-comment) :deep(.tiptap__editor-actions) {
	display: none;
}

// The chat edit box: a thin rounded border around a black field, the Send button under it.
.media.comment.new-comment {
	--text: var(--wow-white);

	margin-block-start: wow-px(6);

	:deep(.tiptap__wrapper) {
		@include wow-tooltip;
		padding: wow-px(2) wow-px(6);
	}

	// A chat line is short; the box grows with what is typed.
	:deep(.tiptap__editor.tiptap__editor-is-edit-enabled) {
		min-block-size: 3.5rem;
	}

	// Send sits on the Font button's line, at the other end of the edit box.
	.form {
		position: relative;
	}

	.field {
		margin-block-end: 0;
	}

	.field:last-child {
		position: absolute;
		inset-block-end: 0;
		inset-inline-end: 0;
	}
}

.new-comment-top {
	order: -1;
}
</style>
