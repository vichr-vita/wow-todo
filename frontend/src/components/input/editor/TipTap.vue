<template>
	<div
		ref="tiptapInstanceRef"
		class="tiptap"
	>
		<div
			class="tiptap__wrapper"
			:class="{'tiptap__wrapper-is-editing': isEditing}"
		>
			<BubbleMenu
				v-if="editor"
				v-show="isEditing"
				:editor="editor"
				:should-show="showTextBubbleMenu"
			>
				<div class="editor-bubble__wrapper">
					<BaseButton
						class="editor-bubble__button editor-bubble__button--text"
						:class="{ 'is-active': editor.isActive('bold') }"
						:aria-pressed="editor.isActive('bold')"
						@click="() => editor?.chain().focus().toggleBold().run()"
					>
						{{ $t('input.editor.bold') }}
					</BaseButton>
					<BaseButton
						class="editor-bubble__button editor-bubble__button--text"
						:class="{ 'is-active': editor.isActive('italic') }"
						:aria-pressed="editor.isActive('italic')"
						@click="() => editor?.chain().focus().toggleItalic().run()"
					>
						{{ $t('input.editor.italic') }}
					</BaseButton>
					<BaseButton
						class="editor-bubble__button editor-bubble__button--text"
						:class="{ 'is-active': editor.isActive('underline') }"
						:aria-pressed="editor.isActive('underline')"
						@click="() => editor?.chain().focus().toggleUnderline().run()"
					>
						{{ $t('input.editor.underline') }}
					</BaseButton>
					<BaseButton
						class="editor-bubble__button editor-bubble__button--text"
						:class="{ 'is-active': editor.isActive('strike') }"
						:aria-pressed="editor.isActive('strike')"
						@click="() => editor?.chain().focus().toggleStrike().run()"
					>
						{{ $t('input.editor.strikethrough') }}
					</BaseButton>
					<BaseButton
						class="editor-bubble__button editor-bubble__button--text"
						:class="{ 'is-active': editor.isActive('code') }"
						:aria-pressed="editor.isActive('code')"
						@click="() => editor?.chain().focus().toggleCode().run()"
					>
						{{ $t('input.editor.code') }}
					</BaseButton>
					<BaseButton
						class="editor-bubble__button editor-bubble__button--text"
						:class="{ 'is-active': editor.isActive('link') }"
						@click="setLink"
					>
						{{ $t('input.editor.link') }}
					</BaseButton>
				</div>
			</BubbleMenu>
			<BubbleMenu
				v-if="editor"
				v-show="isEditing"
				plugin-key="imageBubbleMenu"
				:editor="editor"
				:should-show="showImageBubbleMenu"
			>
				<div class="editor-bubble__wrapper">
					<BaseButton
						class="editor-bubble__button editor-bubble__button--text"
						@click="setImageAlt"
					>
						{{ $t('input.editor.altText') }}
					</BaseButton>
				</div>
			</BubbleMenu>

			<EditorContent
				class="tiptap__editor"
				data-user-content
				:class="{'tiptap__editor-is-edit-enabled': isEditing}"
				:editor="editor"
				@dblclick="setEditIfApplicable"
				@click="handleContentClick"
			/>

			<ImageLightbox
				v-if="lightboxBlobUrl !== null"
				:key="lightboxBlobUrl"
				:blob-url="lightboxBlobUrl"
				:alt="lightboxAlt"
				@close="closeLightbox"
			/>
		</div>

		<input
			v-if="isEditing"
			id="tiptap__image-upload"
			ref="uploadInputRef"
			type="file"
			class="is-hidden"
			@change="addImage"
		>

		<!-- A red Edit button under the text, the same as Save once editing. -->
		<div
			v-if="showEditButton && bottomActions.length === 0 && !isEditing && isEditEnabled"
			class="tiptap__edit-bar d-print-none"
		>
			<XButton
				class="done-edit"
				variant="secondary"
				:shadow="false"
				@click="() => setEdit()"
			>
				{{ $t('input.editor.edit') }}
			</XButton>
		</div>
		<!-- Save and the Format menu sit under the text like a frame's bottom button row.
		 v-show instead of v-if keeps the toolbar mounted, avoiding a race with tiptap's DOM
		 manipulation. See: https://github.com/ueberdosis/tiptap/issues/7342 -->
		<div
			v-show="isEditing"
			class="tiptap__edit-bar d-print-none"
		>
			<XButton
				v-if="isEditing && showSave && bottomActions.length === 0"
				v-cy="'saveEditor'"
				variant="secondary"
				:shadow="false"
				:disabled="!contentHasChanged"
				@click="bubbleSave"
			>
				{{ $t('misc.save') }}
			</XButton>
			<EditorToolbar
				v-if="editor"
				:editor="editor"
				@imageUploadClicked="triggerImageInput"
			/>
		</div>
		<ul
			v-if="bottomActions.length > 0"
			class="tiptap__editor-actions d-print-none"
		>
			<li v-if="isEditing && showSave">
				<BaseButton
					class="done-edit"
					@click="bubbleSave"
				>
					{{ $t('misc.save') }}
				</BaseButton>
			</li>
			<li v-if="!isEditing && isEditEnabled">
				<BaseButton
					class="done-edit"
					@click="() => setEdit()"
				>
					{{ $t('input.editor.edit') }}
				</BaseButton>
			</li>
			<li
				v-for="(action, k) in bottomActions"
				:key="k"
			>
				<BaseButton @click="action.action">
					{{ action.title }}
				</BaseButton>
			</li>
		</ul>
	</div>
</template>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch, watchEffect} from 'vue'
import {useI18n} from 'vue-i18n'
import {eventToShortcutString} from '@/helpers/shortcut'

import EditorToolbar from './EditorToolbar.vue'

import {Extension, isTextSelection, mergeAttributes, type SetContentOptions} from '@tiptap/core'
import {EditorContent, type Extensions, useEditor, VueNodeViewRenderer} from '@tiptap/vue-3'
import type {EditorState} from '@tiptap/pm/state'
import type {EditorView} from '@tiptap/pm/view'
import {BubbleMenu} from '@tiptap/vue-3/menus'

import Mention from '@tiptap/extension-mention'

import {taskLinkCurrentProjectIdKey} from './taskLinkContext'
import {createEditorExtensions, parseEditorHTML} from './editorExtensions'
import mentionSuggestionSetup from './mention/mentionSuggestion'
import MentionUser from './mention/MentionUser.vue'
import ImageLightbox from '@/components/misc/ImageLightbox.vue'

import type {BottomAction, UploadCallback} from './types'
import BaseButton from '@/components/base/BaseButton.vue'
import XButton from '@/components/input/Button.vue'

import {isEditorContentEmpty} from '@/helpers/editorContentEmpty'
import inputPrompt from '@/helpers/inputPrompt'
import {getScrollParent} from '@/helpers/getScrollParent'
import {setLinkInEditor} from '@/components/input/editor/setLinkInEditor'
import {saveEditorDraft, restorableEditorDraft, clearEditorDraft} from '@/helpers/editorDraftStorage'
import {error} from '@/message'

const props = withDefaults(defineProps<{
	uploadCallback?: UploadCallback,
	isEditEnabled?: boolean,
	bottomActions?: BottomAction[],
	// False keeps a single click on the text for the parent, such as a chat line's menu.
	editOnClick?: boolean,
	// False hides the Edit button under the text when the parent offers Edit elsewhere, such as a chat line's menu.
	showEditButton?: boolean,
	showSave?: boolean,
	placeholder?: string,
	editShortcut?: string,
	// Escape leaves edit mode and saves, like Escape in a game edit box: it drops focus and keeps the text.
	saveOnEscape?: boolean,
	enableMentions?: boolean,
	projectId?: number,
	storageKey?: string,
	// The saved text a draft under storageKey is typed over, such as a quest's description on the server.
	// A draft typed over other text is stale and is dropped instead of restored. Undefined for a field
	// with no saved text, such as a new comment.
	draftBase?: string,
}>(), {
	uploadCallback: undefined,
	isEditEnabled: true,
	bottomActions: () => [],
	editOnClick: true,
	showEditButton: true,
	showSave: false,
	placeholder: '',
	editShortcut: '',
	saveOnEscape: false,
	enableMentions: false,
	projectId: 0,
	storageKey: '',
	draftBase: undefined,
})

const emit = defineEmits(['save'])

provide(taskLinkCurrentProjectIdKey, computed(() => props.projectId || undefined))

const modelValue = defineModel<string>({ default: '' })

const tiptapInstanceRef = ref<HTMLInputElement | null>(null)

const {t} = useI18n()

const defaultSetContentOptions: SetContentOptions = {
	parseOptions: {
		preserveWhitespace: true,
	},
}

type Mode = 'edit' | 'preview'

const internalMode = ref<Mode>('preview')
const isEditing = computed(() => internalMode.value === 'edit' && props.isEditEnabled)
const contentHasChanged = ref<boolean>(false)

// TipTap crashes when inserting an image into an empty editor.
// To work around this, we're inserting an element first, then insert the image, then remove the element.
const UPLOAD_PLACEHOLDER_ELEMENT = '<p>UPLOAD_PLACEHOLDER</p>'

let lastSavedState = ''

watch(
	modelValue,
	(newValue) => {
		if (!contentHasChanged.value) {
			lastSavedState = newValue
		}
	},
	{ immediate: true },
)

watch(
	internalMode,
	mode => {
		if (mode === 'preview') {
			contentHasChanged.value = false
		}
	},
)

const extensions: Extensions = createEditorExtensions({
	t,
	isEditing,
	isEditEnabled: () => props.isEditEnabled,
	placeholder: () => props.placeholder,
	contentHasChanged,
	bubbleSave,
	getEditor: () => editor.value,
	uploadCallback: () => props.uploadCallback,
	uploadAndInsertFiles,
})

// Add mention extension if enabled
if (props.enableMentions && props.projectId > 0) {
	extensions.push(
		Mention.configure({
			HTMLAttributes: {
				class: 'mention',
			},
			suggestion: mentionSuggestionSetup(props.projectId),
		}).extend({

			parseHTML() {
				return [
					{
						tag: 'mention-user',
					},
				]
			},

			renderHTML({ HTMLAttributes }) {
				return ['mention-user', mergeAttributes(HTMLAttributes)]
			},

			addNodeView() {
				return VueNodeViewRenderer(MentionUser)
			},
		}),
	)
}

// Escape never discards what was typed. With saveOnEscape it saves and leaves edit mode; otherwise,
// as in a chat edit box, it only drops focus (a new comment is not sent). ProseMirror cancels every
// Escape it sees, so the window's Escape handling leaves this press alone and the next one closes the window.
extensions.push(Extension.create({
	name: 'escapeKey',
	// Below the suggestion plugins, so Escape closes an open slash or emoji menu before it leaves the editor.
	priority: 1,

	addKeyboardShortcuts() {
		return {
			'Escape': () => {
				if (!isEditing.value) {
					return false
				}
				if (props.saveOnEscape) {
					saveAndExitEditMode()
				} else {
					editor.value?.commands.blur()
				}
				return true
			},
		}
	},
}))

// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const editor = useEditor({
	// eslint-disable-next-line vue/no-ref-object-reactivity-loss
	editable: isEditing.value,
	extensions: extensions,
	onUpdate: bubbleNow,
	editorProps: {
		attributes: {
			'aria-label': props.placeholder || t('input.editor.label'),
		},
	},
	parseOptions: {
		preserveWhitespace: true,
	},
})

// useEditor destroys the editor on unmount but leaves the ref populated, so `editor.value?.`
// still hands out a dead instance to anything resuming after an await.
function liveEditor() {
	const instance = editor.value
	return instance && !instance.isDestroyed ? instance : undefined
}

watchEffect(() => editor.value?.setEditable(isEditing.value, false))

watch(
	modelValue,
	value => {
		if (!editor?.value) return

		if (editor.value.getHTML() === value) {
			return
		}

		setModeAndValue(value)
	},
	{immediate: true},
)

function bubbleNow() {
	const instance = liveEditor()
	if (!instance) {
		return
	}

	const editorVal = instance.getHTML()
	if (editorVal === modelValue.value ||
		(editorVal === '<p></p>') && modelValue.value === '') {
		return
	}

	contentHasChanged.value = true

	// Save to localStorage if storageKey is provided
	if (props.storageKey) {
		saveEditorDraft(props.storageKey, editorVal, props.draftBase ?? null)
	}

	modelValue.value = editorVal
}

function bubbleSave() {
	bubbleNow()
	lastSavedState = editor.value?.getHTML() ?? ''

	// Clear draft from localStorage when saved
	if (props.storageKey) {
		clearEditorDraft(props.storageKey)
	}

	emit('save', lastSavedState)
	if (isEditing.value) {
		internalMode.value = 'preview'
	}
}

// Escape's save: an unchanged editor just returns to preview, so it sends no empty save.
function saveAndExitEditMode() {
	if (contentHasChanged.value) {
		bubbleSave()
	}
	internalMode.value = 'preview'
	editor.value?.commands.blur()
}

async function setEditIfApplicable(event: MouseEvent) {
	if (!props.isEditEnabled) return
	if (isEditing.value) return
	if (getLightboxImage(event.target) !== null) return

	const view = editor.value?.view
	const pos = view?.posAtCoords({left: event.clientX, top: event.clientY})?.pos
	if (view === undefined || pos === undefined) {
		setEdit()
		return
	}

	// The toolbar appearing above pushes the content down; scroll it back so the clicked text stays under the pointer.
	const topBefore = view.coordsAtPos(pos).top
	internalMode.value = 'edit'
	await nextTick()
	getScrollParent(view.dom).scrollBy(0, view.coordsAtPos(pos).top - topBefore)
	editor.value?.commands.focus(pos)
}

function setEdit(focus: boolean = true) {
	internalMode.value = 'edit'
	if (focus) {
		editor.value?.commands.focus()
	}
}

onBeforeUnmount(() => {
	if (props.saveOnEscape) {
		tiptapInstanceRef.value?.removeEventListener('keydown', handleEscapeKey)
	}

	editor.value?.destroy()
})

const uploadInputRef = ref<HTMLInputElement | null>(null)

function uploadAndInsertFiles(files: File[] | FileList) {
	if (typeof props.uploadCallback === 'undefined') {
		throw new Error('Can\'t add files here')
	}

	// The server reports failed uploads (quota, disk full) in the response body,
	// so a rejection here is a message for the user, not a bug to report.
	props.uploadCallback(files).then(async urls => {
		urls?.forEach(url => {
			if (liveEditor()?.isEmpty) {
				liveEditor()
					?.chain()
					.focus()
					.insertContent(UPLOAD_PLACEHOLDER_ELEMENT)
					.run()
			}
			liveEditor()
				?.chain()
				.focus()
				.setImage({src: url})
				.run()
		})

		const html = liveEditor()?.getHTML().replace(UPLOAD_PLACEHOLDER_ELEMENT, '') ?? ''

		liveEditor()?.commands.setContent(html, {
			...defaultSetContentOptions,
			emitUpdate: false,
		})

		bubbleNow()

		// Prompt for alt text right after insertion. setContent above resets node
		// positions, so reliably locating each image is fragile for multi-uploads —
		// prompt only when a single image was inserted.
		if (urls?.length === 1) {
			await promptImageAlt(urls[0])
		}
	}).catch(e => error(e))
}

function triggerImageInput(event: Event) {
	if (typeof props.uploadCallback !== 'undefined') {
		uploadInputRef.value?.click()
		return
	}

	addImage(event)
}

async function addImage(event: Event) {

	if (typeof props.uploadCallback !== 'undefined') {
		const files = uploadInputRef.value?.files

		if (!files || files.length === 0) {
			return
		}

		uploadAndInsertFiles(files)

		return
	}

	if (!(event.target instanceof Element)) return
	const url = await inputPrompt(event.target.getBoundingClientRect(), t('input.editor.urlPlaceholder'), '', editor.value)

	if (url) {
		liveEditor()?.chain().focus().setImage({src: url}).run()
		bubbleNow()
		await promptImageAlt(url)
	}
}

function setLink(event: MouseEvent) {
	const target = event.target as HTMLElement
	setLinkInEditor(target.getBoundingClientRect(), editor.value)
}

// Compose the plugin's default predicate: keep its focus and empty-text-block
// guards (a doubleclicked empty paragraph reports a non-empty range; focus
// prevents a sibling editor's menu from lingering), but also hide the menu over
// a selected image node so only the image menu shows there.
function showTextBubbleMenu({view, element, state, from, to}: {view: EditorView, element: HTMLElement, state: EditorState, from: number, to: number}) {
	const isEmptyTextBlock = !state.doc.textBetween(from, to).length && isTextSelection(state.selection)
	const hasEditorFocus = view.hasFocus() || element.contains(document.activeElement)
	return hasEditorFocus && from !== to && !isEmptyTextBlock && !editor.value?.isActive('image') && !editor.value?.isActive('taskLink')
}

function showImageBubbleMenu() {
	return editor.value?.isActive('image') ?? false
}

async function promptAndApplyImageAlt(rect: DOMRect, previous: string) {
	const alt = await inputPrompt(rect, t('input.editor.altTextPlaceholder'), previous, editor.value ?? undefined)

	if (alt === null) {
		return
	}

	liveEditor()?.chain().focus().updateAttributes('image', {alt}).run()
	bubbleNow()
}

async function setImageAlt(event: MouseEvent) {
	const target = event.target as HTMLElement
	const previousAlt = editor.value?.getAttributes('image').alt || ''
	await promptAndApplyImageAlt(target.getBoundingClientRect(), previousAlt)
}

// Cancelling leaves the image without alt text.
async function promptImageAlt(src: string) {
	const instance = liveEditor()
	if (!instance) {
		return
	}

	let pos: number | null = null
	instance.state.doc.descendants((node, p) => {
		if (node.type.name === 'image' && (node.attrs.src === src || node.attrs['data-src'] === src)) {
			pos = p
		}
	})
	if (pos === null) {
		return
	}

	instance.chain().setNodeSelection(pos).run()
	await nextTick()

	const dom = liveEditor()?.view.nodeDOM(pos) as HTMLElement | null
	const rect = dom?.getBoundingClientRect() ?? new DOMRect()
	await promptAndApplyImageAlt(rect, '')

	// Drop the node selection the prompt relied on so the next insert appends a new
	// image instead of replacing this one.
	liveEditor()?.chain().setTextSelection(pos + 1).run()
}

onMounted(async () => {
	if (props.editShortcut !== '') {
		document.addEventListener('keydown', setFocusToEditor)
	}

	// Add Escape key handler to prevent event bubbling when editing
	if (props.saveOnEscape) {
		tiptapInstanceRef.value?.addEventListener('keydown', handleEscapeKey)
	}

	await nextTick()

	// An unsaved draft left by a reload or by leaving the page comes back in edit mode, over the saved
	// text it was typed over, so typed text is never lost. A draft that already matches the saved text
	// is spent, and one typed over text that has since changed is stale; both are dropped.
	if (props.storageKey && editor.value) {
		const draft = restorableEditorDraft(props.storageKey, props.draftBase ?? null)
		if (draft) {
			editor.value.commands.setContent(parseEditorHTML(editor.value, draft), {
				...defaultSetContentOptions,
				emitUpdate: false,
			})
			// The normalized HTML, not the raw draft: a mismatch would make the
			// modelValue watcher reset the editor into preview mode.
			const restored = editor.value.getHTML()
			if (restored !== modelValue.value) {
				internalMode.value = 'edit'
				contentHasChanged.value = true
				modelValue.value = restored
				return
			}
			clearEditorDraft(props.storageKey)
		}
	}

	setModeAndValue(modelValue.value)
})

onBeforeUnmount(() => {
	if (props.editShortcut !== '') {
		document.removeEventListener('keydown', setFocusToEditor)
	}
})

function setModeAndValue(value: string) {
	internalMode.value = isEditorContentEmpty(value) ? 'edit' : 'preview'
	editor.value?.commands.setContent(parseEditorHTML(editor.value, value), {
		...defaultSetContentOptions,
		emitUpdate: false,
	})
}

// Replace the editor content with a reply draft (prefilled blockquote + empty
// paragraph) and enter edit mode immediately so the user can start typing.
// Returns synchronously after the next tick to let DOM updates settle.
async function setReplyContent(value: string) {
	if (!editor.value) return
	editor.value.commands.setContent(parseEditorHTML(editor.value, value), {
		...defaultSetContentOptions,
		emitUpdate: false,
	})
	internalMode.value = 'edit'
	modelValue.value = editor.value.getHTML()
	contentHasChanged.value = true
	await nextTick()
	editor.value.commands.focus('end')
}

defineExpose({setReplyContent, setEdit})


// See https://github.com/github/hotkey/discussions/85#discussioncomment-5214660
function setFocusToEditor(event: KeyboardEvent) {
	const target = event.target
	if (!(target instanceof HTMLElement)) return
	if (target.shadowRoot) {
		return
	}

	const shortcutString = eventToShortcutString(event)
	if (!shortcutString) return
	if (shortcutString !== props.editShortcut ||
		target.tagName.toLowerCase() === 'input' ||
		target.tagName.toLowerCase() === 'textarea' ||
		target.contentEditable === 'true') {
		return
	}

	event.preventDefault()

	if (!isEditing.value && props.isEditEnabled) {
		internalMode.value = 'edit'
	}

	editor.value?.commands.focus()
}

function focusIfEditing() {
	if (isEditing.value) {
		editor.value?.commands.focus()
	}
}

const lightboxBlobUrl = ref<string | null>(null)
const lightboxAlt = ref('')

function getLightboxImage(target: EventTarget | null): HTMLImageElement | null {
	if (
		target instanceof HTMLImageElement
		&& target.dataset.src !== undefined
		&& target.src.startsWith('blob:')
	) {
		return target
	}

	return null
}

function handleContentClick(event: MouseEvent) {
	focusIfEditing()
	if (isEditing.value) {
		return
	}

	const image = getLightboxImage(event.target)
	if (image !== null) {
		lightboxBlobUrl.value = image.src
		lightboxAlt.value = image.alt
		return
	}

	if (clickOpensEditing(event)) {
		setEditIfApplicable(event)
	}
}

// A single click on standalone text (a quest description) opens editing in place.
// Editors with bottom actions or editOnClick off (comments) keep their Edit action instead, and links,
// check boxes, mentions and a fresh text selection keep their own meaning.
function clickOpensEditing(event: MouseEvent): boolean {
	const target = event.target
	if (!props.editOnClick || props.bottomActions.length > 0 || !(target instanceof Element)) {
		return false
	}
	if (target.closest('a, button, input, label, [data-type="mention"]')) {
		return false
	}
	return window.getSelection()?.isCollapsed ?? true
}

function closeLightbox() {
	lightboxBlobUrl.value = null
}

function handleEscapeKey(event: KeyboardEvent) {
	// Only an Escape the editor used (leaving edit mode, closing a menu) stays here, and
	// ProseMirror has already left edit mode by the time it bubbles up. In preview it closes the window as usual.
	if (event.key !== 'Escape' || !props.saveOnEscape || !(isEditing.value || event.defaultPrevented)) {
		return
	}

	// Check if the event originated from within the ProseMirror editor
	const target = event.target as HTMLElement
	const isInEditor = target.contentEditable === 'true' || target.closest('.ProseMirror')
	if (!isInEditor) {
		return
	}

	// Stop propagation to prevent modal/parent handlers from firing
	event.stopPropagation()
	// Don't preventDefault - let ProseMirror's extension handle the actual exit
}

function clickTasklistCheckbox(event: Event) {
	event.stopImmediatePropagation()

	const target = event.target
	if (!(target instanceof HTMLElement)) return
	if (target.localName !== 'p') {
		return
	}

	const label = target.parentElement?.parentElement?.firstElementChild
	if (label instanceof HTMLElement) label.click()
}

watch(
	() => isEditing.value,
	async editing => {
		await nextTick()

		let checkboxes = tiptapInstanceRef.value?.querySelectorAll('[data-checked]')
		if (typeof checkboxes === 'undefined' || checkboxes.length === 0) {
			// For some reason, this works when we check a second time.
			await nextTick()

			checkboxes = tiptapInstanceRef.value?.querySelectorAll('[data-checked]')
			if (typeof checkboxes === 'undefined' || checkboxes.length === 0) {
				return
			}
		}

		if (editing) {
			checkboxes.forEach(check => {
				if (check.children.length < 2) {
					return
				}

				// We assume the first child contains the label element with the checkbox and the second child the actual label
				// When the actual label is clicked, we forward that click to the checkbox.
				const secondChild = check.children[1]
				if (secondChild) {
					secondChild.removeEventListener('click', clickTasklistCheckbox)
				}
			})

			return
		}

		checkboxes.forEach(check => {
			if (check.children.length < 2) {
				return
			}

			// We assume the first child contains the label element with the checkbox and the second child the actual label
			// When the actual label is clicked, we forward that click to the checkbox.
			const secondChild = check.children[1]
			if (secondChild) {
				secondChild.removeEventListener('click', clickTasklistCheckbox)
				secondChild.addEventListener('click', clickTasklistCheckbox)
			}
		})
	},
	{immediate: true},
)
</script>

<style lang="scss">
// The editor uses the colour tokens throughout, so it reads on dark frames and, with the
// parchment ink tokens, as dark ink on parchment.
// While editing, the text stays on the page like a letter on Classic stationery: no box,
// only a faint wash under the lines and the Save and Format buttons below.
.tiptap__wrapper {
	border-radius: 0;

	&.tiptap__wrapper-is-editing {
		background: var(--grey-50);
		box-shadow: 0 1px 0 var(--border);
	}
}

.tiptap__edit-bar {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: .5rem;
	margin-block-start: .75rem;
}

.tiptap__editor {
	&.tiptap__editor-is-edit-enabled {
		min-block-size: 10rem;

		.ProseMirror {
			padding: .5rem;
		}

		ul[data-type='taskList'] li > div {
			cursor: text;
		}
	}
}

.tiptap p::before {
	content: attr(data-placeholder);
	color: var(--grey-400);
	pointer-events: none;
	block-size: 0;
	float: inline-start;
}

// Basic editor styles
.ProseMirror {
	padding: .5rem .5rem .5rem 0;
	overflow-wrap: break-word;

	&:focus-within, &:focus {
		box-shadow: none;
	}

	> * + * {
		margin-block-start: 0.75em;
	}

	ul,
	ol {
		padding: 0 1rem;
	}

	h1,
	h2,
	h3,
	h4,
	h5,
	h6 {
		line-height: 1.1;
	}

	code {
		background-color: var(--grey-200);
		color: var(--grey-700);
		border-radius: 0;
	}

	pre {
		background: var(--grey-200);
		color: var(--grey-700);
		font-family: JetBrainsMono, monospace;
		padding: 0.75rem 1rem;
		border-radius: 0;

		code {
			color: inherit;
			padding: 0;
			background: none;
			font-size: 0.8rem;
		}

		.hljs-comment,
		.hljs-quote {
			color: var(--grey-500);
		}

		.hljs-variable,
		.hljs-template-variable,
		.hljs-attribute,
		.hljs-tag,
		.hljs-name,
		.hljs-regexp,
		.hljs-link,
		.hljs-selector-id,
		.hljs-selector-class {
			color: var(--code-variable);
		}

		.hljs-number,
		.hljs-meta,
		.hljs-built_in,
		.hljs-builtin-name,
		.hljs-literal,
		.hljs-type,
		.hljs-params {
			color: var(--code-literal);
		}

		.hljs-string,
		.hljs-symbol,
		.hljs-bullet {
			color: var(--code-symbol);
		}

		.hljs-title,
		.hljs-section {
			color: var(--code-section);
		}

		.hljs-keyword,
		.hljs-selector-tag {
			color: var(--code-keyword);
		}

		.hljs-emphasis {
			font-style: italic;
		}

		.hljs-strong {
			font-weight: 700;
		}
	}

	img {
		max-inline-size: 100%;
		block-size: auto;

		&.ProseMirror-selectednode {
			outline: 3px solid var(--input-focus-border-color);
		}
	}

	blockquote {
		padding-inline-start: 1rem;
		border-inline-start: 2px solid var(--border);
	}

	hr {
		border: none;
		border-block-start: 2px solid var(--border);
		margin: 2rem 0;
	}
	
	// Table-specific styling
	table {
		border-collapse: collapse;
		table-layout: fixed;
		inline-size: 100%;
		margin: 0;
		overflow: hidden;

		td,
		th {
			min-inline-size: 1em;
			border: 2px solid var(--grey-300) !important;
			padding: 3px 5px;
			vertical-align: top;
			box-sizing: border-box;
			position: relative;

			> * {
				margin-block-end: 0;
			}
		}

		th {
			font-weight: bold;
			text-align: start;
			background-color: var(--grey-200);
		}

		.selectedCell:after {
			z-index: 2;
			position: absolute;
			content: '';
			inset-inline-start: 0;
			inset-inline-end: 0;
			inset-block-start: 0;
			inset-block-end: 0;
			background: rgba(255, 209, 0, .25);
			pointer-events: none;
		}

		.column-resize-handle {
			position: absolute;
			inset-inline-end: -2px;
			inset-block-start: 0;
			inset-block-end: -2px;
			inline-size: 4px;
			background-color: var(--input-focus-border-color);
			pointer-events: none;
		}

		p {
			margin: 0;
		}
	}

	// Lists

	ul {
		margin-inline-start: .5rem;
		margin-block-start: 0 !important;

		li {
			margin-block-start: 0;
		}

		p {
			margin-block-end: 0 !important;
		}
	}
}

.tableWrapper {
	overflow-x: auto;
}

.resize-cursor {
	cursor: ew-resize;
	cursor: col-resize;
}

// tasklist
ul[data-type='taskList'] {
	list-style: none;
	padding: 0;
	margin-inline-start: 0;

	li[data-checked='true'] > div > :not(ul, ol) {
		color: var(--grey-500);
		text-decoration: line-through;
	}

	li {
		display: flex;
		margin-block-start: 0.25rem;

		> label {
			flex: 0 0 auto;
			margin-inline-end: 0.5rem;
			user-select: none;
		}

		> div {
			flex: 1 1 auto;
			cursor: pointer;
		}
	}

	input[type='checkbox'] {
		cursor: pointer;
	}
}

// The selection menu floats in a Classic tooltip box and names each style in gold words.
// It stays narrower than the narrowest frame page it opens in, wrapping onto a second line.
.editor-bubble__wrapper {
	@include wow-tooltip;
	background: rgba(10, 10, 22, .97) padding-box;
	display: flex;
	flex-wrap: wrap;
	max-inline-size: min(21rem, calc(100vw - 7.5rem));
}

.editor-bubble__button {
	color: var(--wow-gold);
	background: transparent;
	font-family: $wow-font;
	text-shadow: 1px 1px 0 #000000;

	&:hover,
	&.is-active {
		color: var(--wow-white);
	}

	&.is-active {
		background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;
	}

	&--text {
		padding: .35rem .45rem;
		font-size: .8rem;
		white-space: nowrap;
	}
}

// Edit and the comment actions are small plain words in the surrounding text colour
// (ink on parchment), not web links.
ul.tiptap__editor-actions {
	font-family: $wow-font;
	font-size: .8rem;
	margin: .25rem 0 0;

	li {
		display: inline-block;

		&::after {
			content: '·';
			padding: 0 .25rem;
		}

		&:last-child:after {
			content: '';
		}
	}

	&, button {
		color: var(--text-muted);
	}

	button:hover,
	button:focus-visible {
		color: var(--text);
	}
}
</style>
