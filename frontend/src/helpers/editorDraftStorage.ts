import {isEditorContentEmpty} from '@/helpers/editorContentEmpty'

const STORAGE_KEY_PREFIX = 'editorDraft'

// Unsaved text kept in localStorage across reloads and visits. base is the saved text the draft was typed over,
// null for a field with no saved text to go stale, such as a new comment.
export interface EditorDraft {
	content: string
	base: string | null
}

function storageKeyOf(storageKey: string) {
	return `${STORAGE_KEY_PREFIX}-${storageKey}`
}

/**
 * Load a draft. Drafts stored before the base was kept come back with no base.
 */
export function loadEditorDraft(storageKey: string): EditorDraft | null {
	if (!storageKey) {
		return null
	}

	let stored: string | null
	try {
		stored = localStorage.getItem(storageKeyOf(storageKey))
	} catch (error) {
		console.warn('Failed to load editor draft:', error)
		return null
	}
	if (stored === null) {
		return null
	}

	try {
		const parsed: unknown = JSON.parse(stored)
		if (parsed !== null && typeof parsed === 'object' && 'content' in parsed && typeof parsed.content === 'string') {
			const base = 'base' in parsed && typeof parsed.base === 'string' ? parsed.base : null
			return {content: parsed.content, base}
		}
	} catch {
		// A draft from before the base was kept is the bare text.
	}
	return {content: stored, base: null}
}

/**
 * Save a draft typed over `base`. A draft keeps the base it started from, so text saved
 * elsewhere while it is being typed does not become its base.
 */
export function saveEditorDraft(storageKey: string, content: string, base: string | null = null) {
	if (!storageKey) {
		return
	}

	const key = storageKeyOf(storageKey)

	try {
		if (!content || isEditorContentEmpty(content)) {
			// Remove empty drafts
			localStorage.removeItem(key)
			return
		}

		const draft: EditorDraft = {content, base: loadEditorDraft(storageKey)?.base ?? base}
		localStorage.setItem(key, JSON.stringify(draft))
	} catch (error) {
		console.warn('Failed to save editor draft:', error)
	}
}

/**
 * The draft to show over `saved`, the text saved now. A draft typed over other text than `saved`
 * would overwrite a newer save, from another device for example, so it is dropped instead.
 * Pass null for a field with no saved text, where any draft comes back.
 */
export function restorableEditorDraft(storageKey: string, saved: string | null): string | null {
	const draft = loadEditorDraft(storageKey)
	if (draft === null) {
		return null
	}
	if (saved !== null && draft.base !== saved) {
		clearEditorDraft(storageKey)
		return null
	}
	return draft.content
}

/**
 * Clear editor content from local storage
 */
export function clearEditorDraft(storageKey: string) {
	if (!storageKey) {
		return
	}

	try {
		localStorage.removeItem(storageKeyOf(storageKey))
	} catch (error) {
		console.warn('Failed to clear editor draft:', error)
	}
}
