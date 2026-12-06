import {describe, it, expect, beforeEach} from 'vitest'
import {defineComponent, h, ref} from 'vue'
import {mount, flushPromises} from '@vue/test-utils'
import {createI18n} from 'vue-i18n'

import TipTap from './TipTap.vue'
import en from '@/i18n/lang/en.json'

const i18n = createI18n({legacy: false, locale: 'en', messages: {en}})

// saved: the text the field already holds, such as an existing quest description.
// draftBase: the saved text the draft was typed over, for a field that passes one.
function mountWithDraft(draft: string, saved = '', draftBase?: {stored: string, now: string}) {
	localStorage.setItem('editorDraft-task-comment-1', draftBase ? JSON.stringify({content: draft, base: draftBase.stored}) : draft)
	const text = ref(saved)
	const Parent = defineComponent({
		setup: () => () => h(TipTap, {
			modelValue: text.value,
			'onUpdate:modelValue': (v: string) => { text.value = v },
			storageKey: 'task-comment-1',
			draftBase: draftBase?.now,
		}),
	})
	return {wrapper: mount(Parent, {global: {plugins: [i18n]}, attachTo: document.body}), text}
}

describe('TipTap draft restore', () => {
	beforeEach(() => localStorage.clear())

	it.each([
		'<p>hello</p>',
		'<p>hello  world</p>',
		'<p>hello</p><p></p>',
		'<p>a</p><ul><li><p>b</p></li></ul>',
	])('stays in edit mode for %s', async draft => {
		const {wrapper} = mountWithDraft(draft)
		await flushPromises()
		await flushPromises()
		expect(wrapper.find('.tiptap__editor-is-edit-enabled').exists()).toBe(true)
	})

	it('drops the grid of a table whose spans imply too many cells', async () => {
		const {wrapper} = mountWithDraft('<table><tr><td colspan="100000000">x</td></tr></table>')
		await flushPromises()

		expect(wrapper.find('table').exists()).toBe(false)
		expect(wrapper.text()).toContain('x')
	})

	it('restores an unsaved draft over the saved text', async () => {
		const {wrapper, text} = mountWithDraft('<p>saved text and more</p>', '<p>saved text</p>')
		await flushPromises()
		await flushPromises()

		expect(text.value).toBe('<p>saved text and more</p>')
		expect(wrapper.find('.tiptap__editor-is-edit-enabled').exists()).toBe(true)
		expect(localStorage.getItem('editorDraft-task-comment-1')).toBe('<p>saved text and more</p>')
	})

	it('restores a draft typed over the text that is still saved', async () => {
		const {text} = mountWithDraft('<p>saved text and more</p>', '<p>saved text</p>', {stored: '<p>saved text</p>', now: '<p>saved text</p>'})
		await flushPromises()
		await flushPromises()

		expect(text.value).toBe('<p>saved text and more</p>')
	})

	it('drops a draft typed over text that was saved again since, and shows the newer text', async () => {
		const {wrapper, text} = mountWithDraft('<p>old text and more</p>', '<p>newer text</p>', {stored: '<p>old text</p>', now: '<p>newer text</p>'})
		await flushPromises()
		await flushPromises()

		expect(text.value).toBe('<p>newer text</p>')
		expect(wrapper.text()).toContain('newer text')
		expect(localStorage.getItem('editorDraft-task-comment-1')).toBeNull()
	})

	it('drops a draft that matches the saved text', async () => {
		const {wrapper, text} = mountWithDraft('<p>saved text</p>', '<p>saved text</p>')
		await flushPromises()
		await flushPromises()

		expect(text.value).toBe('<p>saved text</p>')
		expect(wrapper.find('.tiptap__editor-is-edit-enabled').exists()).toBe(false)
		expect(localStorage.getItem('editorDraft-task-comment-1')).toBeNull()
	})
})
