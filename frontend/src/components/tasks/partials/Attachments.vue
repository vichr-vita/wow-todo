<!-- The quest items of a quest detail: each attachment is a reward item slot with its name plate, as in the QuestFrame reward box. -->
<template>
	<div class="attachments">
		<h2 class="task-section-title attachments-heading">
			<button
				class="attachments-toggle"
				:class="{'is-collapsed': collapsed}"
				:aria-expanded="!collapsed"
				aria-controls="attachments-body"
				data-sound="click"
				@click="collapsed = !collapsed"
			>
				{{ $t('task.attachment.title') }}
				<span
					v-if="collapsed && attachments.length > 0"
					class="attachments-count"
				>({{ attachments.length }})</span>
			</button>
		</h2>

		<input
			v-if="editEnabled"
			id="files"
			ref="filesRef"
			multiple
			type="file"
			@change="uploadNewAttachment()"
		>

		<ProgressBar
			v-if="uploadBatch !== null"
			class="upload-bar"
			:value="uploadProgress"
			:aria-label="$t('task.attachment.upload')"
			is-primary
		/>

		<Expandable :open="!collapsed">
			<div id="attachments-body">
				<div
					v-if="attachments.length > 0"
					class="files"
				>
					<div
						v-for="a in attachments"
						:key="a.id"
						class="attachment"
						@contextmenu="openAttachmentMenu(a.id, $event)"
					>
						<!-- Redundant mouse-only click target; the real control is button.attachment-open. -->
						<button
							class="item-slot"
							tabindex="-1"
							aria-hidden="true"
							@click="viewOrDownload(a)"
						>
							<FilePreview :model-value="a" />
						</button>
						<div class="item-plate">
							<button
								v-tooltip="attachmentMetaTooltip(a)"
								class="attachment-open"
								@click="viewOrDownload(a)"
							>
								<span class="filename">{{ a.file?.name }}</span>
							</button>
							<span class="attachment-meta">
								{{ getHumanSize(a.file?.size ?? 0) }}<template v-if="task.cover_image_attachment_id === a.id">
									· <span class="is-task-cover">{{ $t('task.attachment.usedAsCover') }}</span>
								</template>
							</span>
							<Dropdown
								:ref="el => setAttachmentMenu(a.id, el)"
								class="attachment-menu"
								:title="a.file?.name"
								:trigger-label="$t('task.attachment.menu', {file: a.file?.name})"
							>
								<template #default="{close}">
									<DropdownItem
										v-if="previewKind(a) !== null || canPreviewAudio(a)"
										@click="close(); viewOrDownload(a)"
									>
										{{ $t('task.attachment.open') }}
									</DropdownItem>
									<DropdownItem @click="close(); download(a)">
										{{ $t('task.attachment.download') }}
									</DropdownItem>
									<DropdownItem @click="close(); copyUrl(a)">
										{{ $t('task.attachment.copyLink') }}
									</DropdownItem>
									<DropdownItem
										v-if="editEnabled && canPreviewImage(a)"
										@click="close(); setCoverImage(task.cover_image_attachment_id === a.id ? null : a)"
									>
										{{ task.cover_image_attachment_id === a.id
											? $t('task.attachment.unsetAsCover')
											: $t('task.attachment.setAsCover') }}
									</DropdownItem>
									<DropdownItem
										v-if="editEnabled"
										@click="close(); setAttachmentToDelete(a)"
									>
										{{ $t('task.attachment.delete') }}
									</DropdownItem>
								</template>
							</Dropdown>
						</div>
						<AudioPreview
							v-if="canPreviewAudio(a)"
							:ref="el => setAudioPlayerRef(a, el)"
							class="attachment-audio"
							:attachment="a"
						/>
					</div>
				</div>

				<XButton
					v-if="editEnabled"
					:aria-disabled="loading || undefined"
					class="upload-button"
					:shadow="false"
					@click="openFilePicker()"
				>
					{{ $t('task.attachment.upload') }}
				</XButton>
			</div>
		</Expandable>

		<!-- Dropzone -->
		<Teleport :to="dropzoneTeleportTarget">
			<div
				v-if="editEnabled"
				:class="{hidden: !showDropzone}"
				class="dropzone"
			>
				<p class="drop-hint">
					{{ $t('task.attachment.drop') }}
				</p>
			</div>
		</Teleport>

		<!-- Delete modal -->
		<Modal
			:enabled="attachmentToDelete !== null"
			@close="setAttachmentToDelete(null)"
			@submit="deleteAttachment()"
		>
			<template #header>
				<span>{{ $t('task.attachment.delete') }}</span>
			</template>

			<template #text>
				<p v-if="attachmentToDelete">
					{{ $t('task.attachment.deleteText1', {filename: attachmentToDelete.file?.name}) }}<br>
					<strong class="has-text-white">{{ $t('misc.cannotBeUndone') }}</strong>
				</p>
			</template>
		</Modal>

		<ImageLightbox
			v-if="preview?.kind === 'image'"
			:key="preview.blobUrl"
			:blob-url="preview.blobUrl"
			:alt="preview.name"
			@close="closePreview"
		/>

		<!-- Attachment PDF modal -->
		<Modal
			:enabled="preview?.kind === 'pdf'"
			:wide="true"
			:aria-label="$t('misc.pdfPreview')"
			@close="closePreview"
		>
			<iframe
				v-if="preview?.kind === 'pdf'"
				:src="preview.blobUrl"
				:title="preview.name"
				class="pdf-preview-iframe"
			/>
		</Modal>

		<!-- Attachment video modal -->
		<Modal
			:enabled="previewLoading || preview?.kind === 'video'"
			:wide="true"
			:aria-label="$t('misc.videoPreview')"
			@close="closePreview"
		>
			<Loading v-if="previewLoading" />
			<div
				v-else-if="previewFailed"
				class="video-preview-error"
			>
				<p>{{ $t('misc.videoLoadFailed') }}</p>
				<XButton @click="downloadVideoPreview">
					{{ $t('misc.download') }}
				</XButton>
			</div>
			<video
				v-else-if="preview?.kind === 'video'"
				:src="preview.blobUrl"
				:aria-label="preview.name"
				class="video-preview"
				controls
				playsinline
				@error="onVideoError"
			/>
		</Modal>
	</div>
</template>

<script setup lang="ts">
import {ref, computed, nextTick, watch, onMounted, onBeforeUnmount, type ComponentPublicInstance} from 'vue'
import {useDropZone, useStorage} from '@vueuse/core'

import ProgressBar from '@/components/misc/ProgressBar.vue'
import Loading from '@/components/misc/Loading.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import Expandable from '@/components/base/Expandable.vue'
import {contextMenuPoint} from '@/helpers/contextMenu'

import {useUploadAttachmentsMutation, useDeleteAttachmentMutation} from '@/client/queries/attachments'
import {canPreviewAudio, canPreviewImage, previewKind, type PreviewKind} from '@/helpers/attachmentPreview'
import {getDisplayName} from '@/helpers/user'
import type {TaskAttachment as IAttachment} from '@/client/generated'
import type {Task as ITask} from '@/client/generated'

import {formatDateLong} from '@/helpers/time/formatDate'
import {downloadAttachment, fetchAttachmentUrl, generateAttachmentUrl, releaseAttachmentUrl} from '@/helpers/attachments'
import {downloadBlob} from '@/helpers/downloadBlob'
import {getHumanSize} from '@/helpers/getHumanSize'
import {useCopyToClipboard} from '@/composables/useCopyToClipboard'
import {error, success} from '@/message'
import {isRequestContextAbort} from '@/client/requestContext'
import {useUpdateTaskMutation} from '@/client/queries/taskMutations'
import {useI18n} from 'vue-i18n'
import FilePreview from '@/components/tasks/partials/FilePreview.vue'
import ImageLightbox from '@/components/misc/ImageLightbox.vue'
import AudioPreview from '@/components/tasks/partials/AudioPreview.vue'
import {playSound} from '@/helpers/wowSound'

type AudioPreviewInstance = InstanceType<typeof AudioPreview>

const props = withDefaults(defineProps<{
	task: ITask,
	editEnabled?: boolean,
}>(), {
	editEnabled: true,
})

const EDITOR_SELECTOR = '.tiptap, .tiptap__editor, [contenteditable]'

function eventTargetsEditor(event: Event | null | undefined): boolean {
	if (!event) {
		return false
	}

	const target = event.target
	if (target instanceof HTMLElement && target.closest(EDITOR_SELECTOR)) {
		return true
	}

	if (typeof event.composedPath === 'function') {
		return event.composedPath().some(element =>
			element instanceof HTMLElement && element.matches(EDITOR_SELECTOR),
		)
	}

	return false
}

const updateTask = useUpdateTaskMutation()
const {t} = useI18n({useScope: 'global'})

const attachments = computed(() => props.task.attachments ?? [])

const collapsed = useStorage('taskAttachmentsCollapsed', false)
const uploadMutation = useUploadAttachmentsMutation()
const deleteMutation = useDeleteAttachmentMutation()
const uploadBatch = ref<{
	completed: number,
	total: number,
} | null>(null)
// the fetch client reports no byte progress, so the first file can only be shown as indeterminate
const uploadProgress = computed(() => uploadBatch.value === null || uploadBatch.value.completed === 0
	? undefined
	: (uploadBatch.value.completed / uploadBatch.value.total) * 100)
const loading = computed(() => uploadBatch.value !== null
	|| uploadMutation.isPending.value
	|| deleteMutation.isPending.value
	|| updateTask.isPending.value)

const isDraggingFiles = ref(false)
const isDragOverEditor = ref(false)

function resetDragState() {
	isDraggingFiles.value = false
	isDragOverEditor.value = false
}

/**
 * Check if a drag event contains actual files (not text being dragged).
 * This prevents the file upload overlay from appearing when dragging text
 * from within the editor to outside it.
 */
function eventContainsFiles(event: Event | null | undefined): boolean {
	if (!event || !(event instanceof DragEvent)) {
		return false
	}
	return event.dataTransfer?.types.includes('Files') ?? false
}

const {isOverDropZone} = useDropZone(document, {
	onEnter(files, event) {
		if (!props.editEnabled) {
			return
		}

		// Only show dropzone if actual files are being dragged, not text
		if (!eventContainsFiles(event)) {
			return
		}

		isDraggingFiles.value = true
		isDragOverEditor.value = eventTargetsEditor(event)
	},
	onOver(files, event) {
		if (!props.editEnabled) {
			return
		}

		isDragOverEditor.value = eventTargetsEditor(event)
	},
	onLeave(files, event) {
		if (!props.editEnabled) {
			return
		}

		if (!isOverDropZone.value) {
			resetDragState()
			return
		}

		isDragOverEditor.value = eventTargetsEditor(event)
	},
	onDrop(files, event) {
		if (!props.editEnabled) {
			return
		}

		const dropOverEditor = eventTargetsEditor(event)
		resetDragState()

		// Ignore drops over editor - let TipTap handle them
		if (dropOverEditor || !files || files.length === 0) {
			return
		}

		uploadFilesToTask(files)
	},
})

const showDropzone = computed(() =>
	props.editEnabled && isDraggingFiles.value && !isDragOverEditor.value,
)

// A <dialog> opened with showModal() (e.g. the Kanban task detail) renders in
// the browser's top layer, so the full-screen dropzone overlay teleported to
// <body> would paint behind it regardless of z-index. Teleport it into the
// topmost open dialog instead, mirroring Notification.vue.
const dropzoneTeleportTarget = ref<string | HTMLElement>('body')
let dialogObserver: MutationObserver | null = null

function syncDropzoneTeleportTarget() {
	const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog.modal-dialog[open]')
	dropzoneTeleportTarget.value = dialogs.item(dialogs.length - 1) ?? 'body'
}

onMounted(() => {
	syncDropzoneTeleportTarget()
	dialogObserver = new MutationObserver(syncDropzoneTeleportTarget)
	dialogObserver.observe(document.body, {
		attributes: true,
		attributeFilter: ['open'],
		childList: true,
		subtree: true,
	})
})

onBeforeUnmount(() => {
	dialogObserver?.disconnect()
	dialogObserver = null
})

watch(() => props.editEnabled, enabled => {
	if (!enabled) {
		resetDragState()
	}
})

function attachmentMetaTooltip(attachment: IAttachment): string {
	const createdBy = t('task.attachment.createdBy', [
		formatDateLong(attachment.created),
		getDisplayName(attachment.created_by ?? {}),
	])

	return attachment.file?.mime
		? `${attachment.file?.mime} · ${createdBy}`
		: createdBy
}

const filesRef = ref<HTMLInputElement | null>(null)

function openFilePicker() {
	if (loading.value) {
		return
	}

	collapsed.value = false
	filesRef.value?.click()
}

async function uploadNewAttachment() {
	const input = filesRef.value
	const files = input?.files

	if (files && files.length > 0) {
		await uploadFilesToTask(files)
	}

	// without this, re-picking the same file fires no change event
	if (input) input.value = ''
}

async function uploadFilesToTask(files: File[] | FileList) {
	if (loading.value) {
		return
	}

	// The item lands in the bag: called from the file picker and from a drop on the page.
	playSound('drop')

	const taskId = props.task.id!
	const batch = Array.from(files)
	uploadBatch.value = {
		completed: 0,
		total: batch.length,
	}
	for (const [index, file] of batch.entries()) {
		try {
			const result = await uploadMutation.mutateAsync({taskId, files: [file]})
			for (const err of result.errors ?? []) error(err)
		} catch {
			// mutation already toasts; keep uploading the remaining files
		}
		uploadBatch.value = {
			completed: index + 1,
			total: batch.length,
		}
	}
	// render the finished bar before it disappears
	await nextTick()
	uploadBatch.value = null
}

const attachmentToDelete = ref<IAttachment | null>(null)

function setAttachmentToDelete(attachment: IAttachment | null) {
	attachmentToDelete.value = attachment
}

async function deleteAttachment() {
	if (attachmentToDelete.value === null) {
		return
	}

	const target = attachmentToDelete.value
	try {
		await deleteMutation.mutateAsync({taskId: props.task.id!, id: target.id!})
	} catch {
		return
	}
	if (attachmentToDelete.value === target) setAttachmentToDelete(null)
}

interface Preview {
	kind: PreviewKind
	blobUrl: string
	name: string
}

const preview = ref<Preview | null>(null)
const previewLoading = ref(false)
const previewFailed = ref(false)
let previewRequestToken = 0

function replacePreview(next: Preview | null) {
	releaseAttachmentUrl(preview.value?.blobUrl)
	preview.value = next
}

function closePreview() {
	// an in-flight blob must not re-open the dismissed modal
	previewRequestToken++
	replacePreview(null)
	previewLoading.value = false
	previewFailed.value = false
}

// a detached <video> can still fire error after its blob url was revoked
function onVideoError(e: Event) {
	if ((e.target as HTMLVideoElement).src !== preview.value?.blobUrl) {
		return
	}
	previewFailed.value = true
}

function downloadVideoPreview() {
	const current = preview.value
	if (current === null) {
		return
	}

	// downloadBlob revokes the url itself, so hand over ownership before closing
	preview.value = null
	downloadBlob(current.blobUrl, current.name)
	closePreview()
}

onBeforeUnmount(closePreview)

const audioPlayers = new Map<IAttachment['id'], AudioPreviewInstance>()

function setAudioPlayerRef(attachment: IAttachment, el: Element | ComponentPublicInstance | null) {
	if (el === null) {
		audioPlayers.delete(attachment.id!)
		return
	}

	audioPlayers.set(attachment.id, el as AudioPreviewInstance)
}

async function download(attachment: IAttachment) {
	try {
		await downloadAttachment(attachment)
	} catch (e) {
		if (!isRequestContextAbort(e)) {
			error(e)
		}
	}
}

async function viewOrDownload(attachment: IAttachment) {
	if (canPreviewAudio(attachment) && audioPlayers.has(attachment.id!)) {
		await audioPlayers.get(attachment.id!)!.play()
		return
	}

	const kind = previewKind(attachment)
	if (kind === null) {
		await download(attachment)
		return
	}

	closePreview()

	previewRequestToken++
	const requestToken = previewRequestToken

	// only video is big enough that the full-buffer wait reads as a dead click
	previewLoading.value = kind === 'video'

	try {
		const blobUrl = await fetchAttachmentUrl({id: attachment.id!, task_id: attachment.task_id!})
		// stale response: release without assigning, the img may still be decoding the current url
		if (requestToken !== previewRequestToken) {
			releaseAttachmentUrl(blobUrl)
			return
		}
		previewLoading.value = false
		replacePreview({kind, blobUrl, name: attachment.file?.name ?? ''})
	} catch (e) {
		if (requestToken !== previewRequestToken) {
			return
		}
		previewLoading.value = false
		if (!isRequestContextAbort(e)) {
			error(e)
		}
	}
}

const copy = useCopyToClipboard()

function copyUrl(attachment: IAttachment) {
	copy(generateAttachmentUrl(props.task.id!, attachment.id!))
}

async function setCoverImage(attachment: IAttachment | null) {
	await updateTask.mutateAsync({...props.task, id: props.task.id!, cover_image_attachment_id: attachment?.id ?? 0})
	success({message: t('task.attachment.successfullyChangedCoverImage')})
}

defineExpose({openFilePicker})

const attachmentMenus = new Map<number, InstanceType<typeof Dropdown>>()
function setAttachmentMenu(id: number | undefined, el: unknown) {
	if (id === undefined) return
	if (el) attachmentMenus.set(id, el as InstanceType<typeof Dropdown>)
	else attachmentMenus.delete(id)
}

// A right click on an item opens its options menu at the pointer; the arrow button stays the visible trigger.
function openAttachmentMenu(id: number | undefined, event: MouseEvent) {
	const menu = id === undefined ? undefined : attachmentMenus.get(id)
	const point = contextMenuPoint(event)
	if (!menu || point === null) return
	event.preventDefault()
	void menu.openAt(point)
}
</script>

<style lang="scss" scoped>
.attachments {
	input[type="file"] {
		display: none;
	}
}

// The quest log's collapse button: a minus before an open header, a plus before a closed one.
.attachments-toggle {
	display: inline-flex;
	align-items: center;
	gap: .35em;
	padding: 0;
	border: 0;
	background: transparent;
	color: inherit;
	font: inherit;
	text-align: start;
	cursor: pointer;

	&::before {
		content: '';
		flex: 0 0 auto;
		inline-size: wow-px(14);
		block-size: wow-px(14);
		background: url('#{$wow-textures}/buttons/ui-minusbutton-up.png') center / 100% 100% no-repeat;
	}

	&.is-collapsed::before {
		background-image: url('#{$wow-textures}/buttons/ui-plusbutton-up.png');
	}

	&:hover::before {
		filter: brightness(1.25);
	}

	@at-root .no-wow-assets &::before {
		content: '-';
		background: none;
	}

	@at-root .no-wow-assets &.is-collapsed::before {
		content: '+';
	}
}

.attachments-count {
	font-size: .7em;
}

.upload-bar {
	display: block;
	inline-size: 100%;
	max-inline-size: 20rem;
	margin: 0 0 .75rem;
}

// Reward items: two plates a row where the parchment is wide enough, one on a phone.
.files {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
	gap: .5rem .75rem;
	margin-block-end: .75rem;
}

.attachment {
	display: grid;
	grid-template-columns: wow-px(39) minmax(0, 1fr);
	grid-template-areas:
		"slot plate"
		"audio audio";
	align-items: stretch;
	min-inline-size: 0;
}

// The item button: the icon framed by the action bar slot border, which is drawn
// larger than the icon so its bevel sits around it.
.item-slot {
	grid-area: slot;
	position: relative;
	inline-size: wow-px(39);
	block-size: wow-px(39);
	padding: 0;
	border: 0;
	background: #000000;
	cursor: pointer;

	&::after {
		content: '';
		position: absolute;
		inset: calc(#{wow-px(39)} * -13 / 37);
		background: url('#{$wow-textures}/buttons/ui-quickslot2.png') center / 100% 100% no-repeat;
		pointer-events: none;
	}

	&:hover::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		background: url('#{$wow-textures}/buttons/buttonhilight-square.png') center / 100% 100% no-repeat;
		mix-blend-mode: screen;
		pointer-events: none;
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);

		&::after {
			display: none;
		}
	}
}

// The dark name plate beside the item: name in white, size in gray, menu arrow at the end.
.item-plate {
	grid-area: plate;
	display: grid;
	grid-template-columns: minmax(0, 1fr) auto;
	grid-template-areas:
		"name menu"
		"meta menu";
	align-items: center;
	align-content: center;
	column-gap: wow-px(4);
	min-inline-size: 0;
	min-block-size: wow-px(39);
	padding: 0 wow-px(2) 0 wow-px(6);
	border-style: solid;
	border-color: transparent;
	border-width: wow-px(4);
	border-image: url('#{$wow-textures}/ui/item-name-frame.png') 6 fill stretch;
	font-family: $wow-font;
	font-size: .85em;
	line-height: 1.2;
	text-shadow: 1px 1px 0 #000000;

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		background: rgba(0, 0, 0, .7);
	}
}

.attachment-open {
	grid-area: name;
	min-inline-size: 0;
	padding: 0;
	border: 0;
	background: transparent;
	color: var(--wow-white);
	font: inherit;
	text-align: start;
	overflow-wrap: anywhere;
	cursor: pointer;

	&:hover,
	&:focus-visible {
		color: var(--wow-gold);
	}
}

.attachment-meta {
	grid-area: meta;
	color: var(--wow-header);
	font-size: .85em;
}

.is-task-cover {
	color: var(--wow-gold);
}

.attachment-menu {
	grid-area: menu;
}

// The player appears under the plate once the item is opened; until then the slot,
// the name and the menu's Open entry start it, so its own Play label stays hidden.
.attachment-audio {
	grid-area: audio;
	margin-block-start: .25rem;

	&.audio-play {
		display: none;
	}
}

.upload-button {
	margin-block-end: 1rem;
}

.dropzone {
	position: fixed;
	inset: 0;
	z-index: 4001; // above app chrome when teleported to body (no modal open)
	display: flex;
	align-items: flex-end;
	justify-content: center;
	padding: 1rem 1rem 2rem;
	background: rgba(0, 0, 0, .6);

	&.hidden {
		display: none;
	}
}

// The hint reads like a tooltip box at the bottom of the screen.
.drop-hint {
	@include wow-tooltip;

	margin: 0;
	padding: .6rem 1.25rem;
	color: var(--wow-gold);
	font-family: $wow-font;
	text-align: center;
	text-shadow: 1px 1px 0 #000000;
}

.pdf-preview-iframe {
	inline-size: 100%;
	max-inline-size: calc(100% - 4rem);
	block-size: calc(100vh - 40px);
	border: none;
	margin: 0 auto;
	display: block;
}

.video-preview {
	inline-size: auto;
	max-inline-size: calc(100% - 4rem);
	max-block-size: calc(100vh - 40px);
	margin: 0 auto;
	display: block;
}

// unlike the video and iframe branches, the error state has no opaque media of its own to sit on
.video-preview-error {
	@include wow-tooltip;

	max-inline-size: 25rem;
	margin: 0 auto;
	padding: 1.5rem;
	color: var(--wow-white);
	text-align: center;

	p {
		margin-block-end: 1rem;
	}
}
</style>
