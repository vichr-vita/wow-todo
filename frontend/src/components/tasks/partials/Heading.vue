<!-- The quest title at the top of the parchment, edited in place. -->
<template>
	<div class="heading">
		<BaseButton
			class="task-id-button"
			@click="copyUrl"
		>
			<span class="title task-id">
				{{ textIdentifier }}
			</span>
		</BaseButton>
		<ColorBubble
			v-if="task.hex_color"
			:color="getHexColor(task.hex_color)"
		/>
		<h1
			ref="titleElement"
			class="title input"
			:class="{'disabled': !canWrite}"
			:contenteditable="canWrite ? true : undefined"
			:tabindex="canWrite ? 0 : undefined"
			:aria-label="canWrite ? $t('task.attributes.title') : undefined"
			:spellcheck="false"
			@input="handleTitleInput"
			@blur="save($event.target as HTMLElement)"
			@keydown.enter.prevent.stop="!$event.isComposing && ($event.target as HTMLInputElement).blur()"
			@keydown.esc.prevent.stop="!$event.isComposing && ($event.target as HTMLInputElement).blur()"
		>
			{{ (task.title ?? '').trim() }}
		</h1>
		<Done :is-done="task.done" />
		<CustomTransition name="fade">
			<span
				v-if="loading && saving"
				class="save-status"
			>
				{{ $t('misc.saving') }}
			</span>
			<span
				v-else-if="!loading && showSavedMessage"
				class="save-status"
			>
				{{ $t('misc.saved') }}
			</span>
		</CustomTransition>
	</div>
</template>

<script setup lang="ts">
import {ref, computed, onMounted, onBeforeUnmount, watch} from 'vue'
import {onBeforeRouteLeave, useRouter} from 'vue-router'
import {useI18n} from 'vue-i18n'

import {error} from '@/message'
import {playSound} from '@/helpers/wowSound'
import BaseButton from '@/components/base/BaseButton.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'
import ColorBubble from '@/components/misc/ColorBubble.vue'
import Done from '@/components/misc/Done.vue'

import {useCopyToClipboard} from '@/composables/useCopyToClipboard'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {useUpdateTaskMutation} from '@/client/queries/taskMutations'

import type {Task as ITask} from '@/client/generated'
import {getHexColor, getTaskIdentifier} from '@/helpers/task'
import {clearEditorDraft, restorableEditorDraft, saveEditorDraft} from '@/helpers/editorDraftStorage'

const props = defineProps<{
	task: ITask,
	canWrite: boolean,
}>()

const emit = defineEmits<{
	'update:task': [task: ITask],
}>()

const router = useRouter()
const copy = useCopyToClipboard()
const {t} = useI18n({useScope: 'global'})

async function copyUrl() {
	const route = router.resolve({name: 'task.detail', query: {taskId: props.task.id}})
	const absoluteURL = new URL(route.href, window.location.href).href

	await copy(absoluteURL)
}

const updateTask = useUpdateTaskMutation()
const loading = useDelayedLoading(updateTask.isPending)

const textIdentifier = computed(() => getTaskIdentifier(props.task))

// Since loading is global state, this variable ensures we're only showing the saving icon when saving the description.
const saving = ref(false)

const showSavedMessage = ref(false)

// Track if title has unsaved changes
const titleHasChanges = ref(false)

function handleBeforeUnload(e: BeforeUnloadEvent) {
	if (titleHasChanges.value) {
		e.preventDefault()
		// Modern browsers ignore custom messages but this is still required
		e.returnValue = ''
		return ''
	}
}

onMounted(() => {
	window.addEventListener('beforeunload', handleBeforeUnload)
	restoreTitleDraft()
})

onBeforeUnmount(() => {
	window.removeEventListener('beforeunload', handleBeforeUnload)
})

const titleElement = ref<HTMLElement | null>(null)

// Leaving the quest (browser Back, a link, the modal closing) saves a title still being typed.
// The blur that normally saves it does not reliably fire when the focused title is removed.
function saveTypedTitle() {
	if (titleHasChanges.value && titleElement.value !== null) {
		return save(titleElement.value)
	}
}

onBeforeRouteLeave(saveTypedTitle)
onBeforeUnmount(saveTypedTitle)

// A title typed but not saved when the page unloads (the browser's "Leave site?" accepted) is kept as a
// draft, as the description is, and comes back on the next visit. A draft typed over a title that has
// since changed, on another device for example, is dropped rather than overwrite the newer title.
const titleDraftKey = computed(() => `task-title-${props.task.id}`)

function restoreTitleDraft() {
	const saved = props.task.title ?? ''
	const draft = restorableEditorDraft(titleDraftKey.value, saved)
	if (draft === null || titleElement.value === null) {
		return
	}
	if (draft === saved) {
		clearEditorDraft(titleDraftKey.value)
		return
	}
	titleElement.value.textContent = draft
	titleHasChanges.value = true
}

// Reset titleHasChanges when the task changes
watch(() => props.task.id, () => {
	titleHasChanges.value = false
	restoreTitleDraft()
}, {flush: 'post'})

function handleTitleInput(event: Event) {
	const target = event.target as HTMLInputElement
	const title = target.textContent ?? ''
	titleHasChanges.value = title !== (props.task.title ?? '')
	if (titleHasChanges.value) {
		saveEditorDraft(titleDraftKey.value, title, props.task.title ?? '')
	} else {
		clearEditorDraft(titleDraftKey.value)
	}
}

// The title a request is already saving, so leaving the page and the blur that follows it send one request.
let titleBeingSaved: string | null = null

async function save(element: HTMLElement) {
	const title = element.textContent ?? ''

	// An empty title would be discarded by the api, so revert and tell the user instead of failing silently.
	if (title.trim() === '') {
		element.textContent = props.task.title ?? ''
		titleHasChanges.value = false
		clearEditorDraft(titleDraftKey.value)
		error({message: t('task.detail.titleRequired')})
		return
	}

	// We only want to save if the title was actually changed.
	// so we only continue if the task title changed.
	if (title === props.task.title || title === titleBeingSaved) {
		return
	}

	try {
		titleBeingSaved = title
		saving.value = true
		const newTask = await updateTask.mutateAsync({
			...props.task,
			id: props.task.id!,
			title,
		})
		emit('update:task', newTask)
		titleHasChanges.value = false
		clearEditorDraft(titleDraftKey.value)
		playSound('quest-update')
		showSavedMessage.value = true
		setTimeout(() => {
			showSavedMessage.value = false
		}, 2000)
	} finally {
		titleBeingSaved = null
		saving.value = false
	}
}
</script>

<style lang="scss" scoped>
.heading {
	position: relative;
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-start;
	align-items: baseline;
	column-gap: .5rem;
	text-transform: none;
}

.title {
	margin-block-end: 0;
	font-size: 1.75rem;
	line-height: 1.15;

	@media screen and (max-width: $tablet) {
		font-size: 1.4rem;
	}
}

// Out of flow so it doesn't squeeze the title while visible.
.save-status {
	position: absolute;
	inset-block-start: 100%;
	inset-inline-end: 0;
	color: var(--text-muted);
	font-size: .75rem;
}

// Sized to its text, so a completed quest's "(Complete)" follows the title as in the log.
.title.input {
	flex: 0 1 auto;
	inline-size: auto;
	min-inline-size: 0;
	block-size: auto;
	min-block-size: 0;
	margin-inline: 0;
	padding: .1rem 0;
	border-width: 0;
	white-space: normal;

	// Lines up with the section headings; the dotted ink outline marks it while edited.
	&:focus {
		outline: 1px dotted var(--text-muted);
		outline-offset: 2px;
	}
}

// Classic quest titles carry no number. The button that copies the quest link stays
// reachable by keyboard and screen readers and shows only while it has focus.
.task-id-button:not(:focus-visible) {
	position: absolute;
	inline-size: 1px;
	block-size: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

.title.task-id {
	color: var(--text-muted);
	font-size: 1rem;
	white-space: nowrap;
}

.color-bubble {
	block-size: .75rem;
	inline-size: .75rem;
}
</style>
