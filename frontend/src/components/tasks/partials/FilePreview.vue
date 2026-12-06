<!-- The icon inside a quest item slot: the image thumbnail, or a Classic item icon for the file type. -->
<template>
	<img
		v-if="blobUrl"
		:src="blobUrl"
		class="item-thumbnail"
		alt="Attachment preview"
	>
	<img
		v-else
		class="item-icon"
		:src="`/wow/textures/icons/${itemIcon}.png`"
		alt=""
	>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, ref, watch} from 'vue'
import {fetchAttachmentUrl, releaseAttachmentUrl} from '@/helpers/attachments'
import type {TaskAttachment as IAttachment} from '@/client/generated'
import type {AttachmentIdentity} from '@/client/queries/attachments'
import {canPreviewAudio, canPreviewImage, canPreviewPdf, canPreviewVideo} from '@/helpers/attachmentPreview'

const props = defineProps<{
	modelValue?: IAttachment
}>()

const blobUrl = ref<string | undefined>(undefined)

const ARCHIVE_MIME = /zip|tar|rar|7z|compressed/

// Picks an item that reads as the file: a book for pdfs, a bell for audio, a spyglass for
// video, a note for text, a crate for archives and a scroll for everything else.
const itemIcon = computed(() => {
	const attachment = props.modelValue
	const mime = (attachment?.file?.mime ?? '').toLowerCase()
	if (attachment && canPreviewPdf(attachment)) return 'inv_misc_book_09'
	if (attachment && canPreviewAudio(attachment)) return 'inv_misc_bell_01'
	if (attachment && canPreviewVideo(attachment)) return 'inv_misc_spyglass_02'
	if (mime.startsWith('text/')) return 'inv_misc_note_01'
	if (ARCHIVE_MIME.test(mime)) return 'inv_crate_01'
	return 'inv_scroll_03'
})

function isPreviewable(attachment?: IAttachment): attachment is IAttachment & AttachmentIdentity {
	return Boolean(attachment?.id && attachment.task_id && canPreviewImage(attachment))
}

// Keyed on the ids, not the prop object: a list refetch hands over an equal attachment as a new object.
watch(
	() => isPreviewable(props.modelValue) ? `${props.modelValue.task_id}-${props.modelValue.id}` : null,
	async (key, _previous, onCleanup) => {
		releaseAttachmentUrl(blobUrl.value)
		blobUrl.value = undefined
		const attachment = props.modelValue
		if (key === null || !isPreviewable(attachment)) {
			return
		}

		let stale = false
		onCleanup(() => {
			stale = true
		})

		try {
			const url = await fetchAttachmentUrl(attachment, 'md')
			if (stale) {
				releaseAttachmentUrl(url)
				return
			}
			blobUrl.value = url
		} catch {
			// keep the generic file icon
		}
	},
	{immediate: true},
)

onBeforeUnmount(() => releaseAttachmentUrl(blobUrl.value))
</script>

<style scoped lang="scss">
img {
	display: block;
	inline-size: 100%;
	block-size: 100%;
}

.item-thumbnail {
	object-fit: cover;
}
</style>
