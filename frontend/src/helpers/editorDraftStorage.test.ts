import {describe, it, expect, beforeEach} from 'vitest'

import {loadEditorDraft, restorableEditorDraft, saveEditorDraft} from './editorDraftStorage'

describe('editor drafts', () => {
	beforeEach(() => localStorage.clear())

	it('restores a draft typed over the text that is still saved', () => {
		saveEditorDraft('desc', '<p>old and more</p>', '<p>old</p>')
		expect(restorableEditorDraft('desc', '<p>old</p>')).toBe('<p>old and more</p>')
	})

	it('drops a draft when the saved text changed since it was typed', () => {
		saveEditorDraft('desc', '<p>old and more</p>', '<p>old</p>')
		expect(restorableEditorDraft('desc', '<p>newer, from another device</p>')).toBeNull()
		expect(loadEditorDraft('desc')).toBeNull()
	})

	it('keeps the base the draft started from while it is typed', () => {
		saveEditorDraft('desc', '<p>old a</p>', '<p>old</p>')
		saveEditorDraft('desc', '<p>old ab</p>', '<p>saved elsewhere meanwhile</p>')
		expect(loadEditorDraft('desc')).toEqual({content: '<p>old ab</p>', base: '<p>old</p>'})
		expect(restorableEditorDraft('desc', '<p>saved elsewhere meanwhile</p>')).toBeNull()
	})

	it('restores any draft of a field with no saved text, such as a new comment', () => {
		saveEditorDraft('comment', '<p>hello</p>')
		expect(restorableEditorDraft('comment', null)).toBe('<p>hello</p>')
	})

	it('treats a draft stored before bases were kept as stale for a saved field', () => {
		localStorage.setItem('editorDraft-desc', '<p>legacy</p>')
		expect(loadEditorDraft('desc')).toEqual({content: '<p>legacy</p>', base: null})
		expect(restorableEditorDraft('desc', '<p>old</p>')).toBeNull()
	})

	it('removes the draft when the text is emptied', () => {
		saveEditorDraft('desc', '<p>x</p>', '')
		saveEditorDraft('desc', '<p></p>', '')
		expect(loadEditorDraft('desc')).toBeNull()
	})
})
